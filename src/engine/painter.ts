/**
 * The crayon and ballpoint painter. Scenes describe their drawing in scene units
 * (the square from -800 to 800 on both axes, y pointing down); the painter turns
 * that into wax crayon hatching with paper tooth and wobbly blue ballpoint lines.
 *
 * The same scene is drawn several times at different crops and resolutions (levels
 * of detail). The paper grain is defined in scene units, so every level shows the
 * same kind of tooth and switching level while zooming does not pop.
 */
import { Pt, bbox, resample, smooth } from './geom';
import { C, INK, Ink, hexToRgb, shade } from './palette';
import { Rng, TAU, clamp, hashKeys, rng, seeded } from './rng';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
export type MakeCanvas = (w: number, h: number) => AnyCanvas;

export interface View {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface WaxOpts {
  /** Stroke width in scene units. */
  w?: number;
  /** Pressure 0..1.2: how much pigment covers the paper tooth. */
  p?: number;
  /** Hatching angle in degrees. */
  angle?: number;
  /** Space between hatch lines, as a fraction of the width. */
  gap?: number;
  /** Number of overlapping passes. */
  passes?: number;
  /** Cross-hatch pass at a second angle. */
  cross?: boolean;
  /** Opacity of a flat under-colour laid before the hatching (hides most paper). */
  under?: number;
  /** Colour wobble between passes (0..0.2). */
  vary?: number;
  /** Average dash length; long hatch lines get broken into dashes. */
  len?: number;
  /** Crayon edge around the shape outline, as a width in scene units (0 = none). */
  edge?: number;
  /** Seed salt so two identical shapes are not hatched identically. */
  seed?: string | number;
}

export interface PenOpts {
  ink?: Ink | string;
  w?: number;
  p?: number;
  closed?: boolean;
  wobble?: number;
  dots?: boolean;
  smooth?: number;
  seed?: string | number;
}

export interface Stop {
  t: number;
  color: string;
}

const GRAIN_SIZE = 256;

export class Painter {
  readonly ctx: Ctx2D;
  /** Device pixels per scene unit at this level of detail. */
  readonly px: number;
  readonly view: View;
  private readonly makeCanvas: MakeCanvas;
  private masks: AnyCanvas[] = [];
  private patterns = new Map<string, CanvasPattern>();
  private salt = 0;

  constructor(ctx: Ctx2D, makeCanvas: MakeCanvas, px: number, view: View) {
    this.ctx = ctx;
    this.px = px;
    this.view = view;
    this.makeCanvas = makeCanvas;
    this.buildMasks();
  }

  // ---------------------------------------------------------------- paper & grain

  private buildMasks(): void {
    const S = GRAIN_SIZE;
    const px = this.px;
    // Periodic value noise so the 256 px tile repeats without seams.
    const octaves = [
      { cell: 2.4, amp: 0.45 },
      { cell: 0.9, amp: 0.35 },
      { cell: 0.36, amp: 0.2 },
    ].map((o, i) => {
      const period = clamp(Math.round(S / Math.max(1, o.cell * px)), 4, S);
      const R = seeded(hashKeys(['grain', i]));
      const lattice = new Float32Array(period * period);
      for (let k = 0; k < lattice.length; k++) lattice[k] = R();
      return { period, amp: o.amp, lattice };
    });
    const field = new Float32Array(S * S);
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        let v = 0;
        for (const o of octaves) {
          const fx = (i / S) * o.period;
          const fy = (j / S) * o.period;
          const x0 = Math.floor(fx);
          const y0 = Math.floor(fy);
          const tx = fx - x0;
          const ty = fy - y0;
          const sx = tx * tx * (3 - 2 * tx);
          const sy = ty * ty * (3 - 2 * ty);
          const P = o.period;
          const a = o.lattice[(y0 % P) * P + (x0 % P)];
          const b = o.lattice[(y0 % P) * P + ((x0 + 1) % P)];
          const c = o.lattice[((y0 + 1) % P) * P + (x0 % P)];
          const d = o.lattice[((y0 + 1) % P) * P + ((x0 + 1) % P)];
          v += o.amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
        }
        field[j * S + i] = v;
      }
    }
    // Three pressures: light leaves lots of paper, heavy covers almost all of it.
    const thresholds = [0.5, 0.4, 0.3];
    for (const th of thresholds) {
      const cv = this.makeCanvas(S, S);
      const cx = cv.getContext('2d') as Ctx2D;
      const img = cx.createImageData(S, S);
      for (let k = 0; k < S * S; k++) {
        const v = field[k];
        const a = clamp((v - (th - 0.07)) / 0.14, 0, 1);
        img.data[k * 4] = 255;
        img.data[k * 4 + 1] = 255;
        img.data[k * 4 + 2] = 255;
        img.data[k * 4 + 3] = Math.round(a * 255);
      }
      cx.putImageData(img, 0, 0);
      this.masks.push(cv);
    }
  }

  private pattern(color: string, p: number): CanvasPattern {
    const level = p < 0.6 ? 0 : p < 0.9 ? 1 : 2;
    const key = `${color}|${level}`;
    let pat = this.patterns.get(key);
    if (!pat) {
      const cv = this.makeCanvas(GRAIN_SIZE, GRAIN_SIZE);
      const cx = cv.getContext('2d') as Ctx2D;
      cx.fillStyle = color;
      cx.fillRect(0, 0, GRAIN_SIZE, GRAIN_SIZE);
      cx.globalCompositeOperation = 'destination-in';
      cx.drawImage(this.masks[level] as CanvasImageSource, 0, 0);
      pat = this.ctx.createPattern(cv as CanvasImageSource, 'repeat')!;
      this.patterns.set(key, pat);
    }
    return pat;
  }

  private placePattern(pat: CanvasPattern, R: () => number): CanvasPattern {
    const inv = 1 / this.px;
    pat.setTransform(new DOMMatrix([inv, 0, 0, inv, R() * 400, R() * 400]));
    return pat;
  }

  /** Paper: cream base with soft fibres and a little colour drift. */
  paper(color: string = C.paper): void {
    const { ctx, view } = this;
    ctx.fillStyle = color;
    ctx.fillRect(view.x0 - 10, view.y0 - 10, view.x1 - view.x0 + 20, view.y1 - view.y0 + 20);
  }

  private next(seed?: string | number): Rng {
    this.salt++;
    return rng('stroke', this.salt, seed ?? '');
  }

  private visible(b: { x0: number; y0: number; x1: number; y1: number }, margin = 0): boolean {
    const v = this.view;
    return !(b.x1 + margin < v.x0 || b.x0 - margin > v.x1 || b.y1 + margin < v.y0 || b.y0 - margin > v.y1);
  }

  // ---------------------------------------------------------------- wax crayon

  /** A single crayon stroke along a polyline. */
  wax(pts: Pt[], color: string, o: { w?: number; p?: number; hand?: number; alpha?: number; seed?: string | number } = {}): void {
    if (pts.length < 2) return;
    const w = o.w ?? 10;
    if (!this.visible(bbox(pts), w)) return;
    const R = this.next(o.seed);
    const hand = o.hand ?? 1;
    const line = hand > 0 ? wobblePath(resample(pts, Math.max(4, w * 0.8)), hand * w * 0.12, R) : pts;
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = w;
    ctx.globalAlpha = o.alpha ?? 1;
    const p = o.p ?? 0.9;
    ctx.strokeStyle = this.placePattern(this.pattern(color, p), R);
    ctx.beginPath();
    tracePath(ctx, line);
    ctx.stroke();
    if (p > 0.95) {
      ctx.strokeStyle = this.placePattern(this.pattern(color, p), R);
      ctx.lineWidth = w * 0.7;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Fill a closed shape with crayon hatching. */
  fill(shape: Pt[], color: string, o: WaxOpts = {}): void {
    this.bands(shape, [{ t: 0, color }], o);
  }

  /**
   * Fill a shape with hatching whose colour changes along the hatch normal,
   * dithered between stops like real crayon blending. `axis` gives the direction
   * of the gradient in degrees (default 90: top to bottom).
   */
  bands(shape: Pt[], stops: Stop[], o: WaxOpts & { axis?: number } = {}): void {
    const b = bbox(shape);
    const w = o.w ?? 14;
    if (!this.visible(b, w)) return;
    const R = this.next(o.seed);
    const { ctx } = this;
    const p = o.p ?? 0.9;
    const path = toPath(shape);
    ctx.save();
    ctx.clip(path);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const under = o.under ?? 0.55;
    if (under > 0) {
      if (stops.length === 1) {
        ctx.globalAlpha = under;
        ctx.fillStyle = stops[0].color;
        ctx.fill(path);
      } else {
        const ax = ((o.axis ?? 90) * Math.PI) / 180;
        const { t0, t1 } = project(b, Math.cos(ax), Math.sin(ax));
        const cxm = (b.x0 + b.x1) / 2;
        const cym = (b.y0 + b.y1) / 2;
        const mid = (t0 + t1) / 2;
        const ux = Math.cos(ax);
        const uy = Math.sin(ax);
        const g = ctx.createLinearGradient(
          cxm + ux * (t0 - mid),
          cym + uy * (t0 - mid),
          cxm + ux * (t1 - mid),
          cym + uy * (t1 - mid)
        );
        // project() measures from origin; shift stops to the bbox centre frame.
        for (const s of stops) g.addColorStop(clamp(s.t, 0, 1), s.color);
        ctx.globalAlpha = under;
        ctx.fillStyle = g;
        ctx.fill(path);
      }
      ctx.globalAlpha = 1;
    }

    const passes = o.passes ?? 2;
    const vary = o.vary ?? 0.06;
    const baseAngle = o.angle ?? 18 + R() * 20;
    const axis = ((o.axis ?? 90) * Math.PI) / 180;
    const gax = Math.cos(axis);
    const gay = Math.sin(axis);
    const gproj = project(b, gax, gay);

    for (let pass = 0; pass < passes + (o.cross ? 1 : 0); pass++) {
      const isCross = o.cross && pass === passes;
      const ang = ((baseAngle + (isCross ? 62 + R() * 20 : (R() - 0.5) * 14)) * Math.PI) / 180;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const nx = -dy;
      const ny = dx;
      const pn = project(b, nx, ny);
      const pd = project(b, dx, dy);
      const gap = w * (o.gap ?? 0.7) * (isCross ? 1.5 : 1);
      const buckets = new Map<string, Pt[][]>();
      const len = o.len ?? 0;
      for (let t = pn.t0 - w * 0.5 + R() * gap; t < pn.t1 + w * 0.5; t += gap * (0.75 + R() * 0.5)) {
        const s0 = pd.t0 - w;
        const s1 = pd.t1 + w;
        // break long lines into dashes so big areas read as hand hatching
        const segs: Array<[number, number]> = [];
        if (len > 0) {
          let s = s0 - R() * len;
          while (s < s1) {
            const l = len * (0.6 + R() * 0.8);
            segs.push([s, s + l]);
            s += l + w * (R() < 0.3 ? 0.6 + R() : -0.2);
          }
        } else {
          segs.push([s0, s1]);
        }
        for (const [a, c] of segs) {
          const ax0 = nx * t + dx * a;
          const ay0 = ny * t + dy * a;
          const ax1 = nx * t + dx * c;
          const ay1 = ny * t + dy * c;
          const bend = (R() - 0.5) * w * 0.9;
          const mx = (ax0 + ax1) / 2 + nx * bend;
          const my = (ay0 + ay1) / 2 + ny * bend;
          // colour from the gradient position of the dash midpoint
          let color = stops[0].color;
          if (stops.length > 1) {
            const gt = (mx * gax + my * gay - gproj.t0) / Math.max(1e-6, gproj.t1 - gproj.t0);
            color = pickStop(stops, gt + (R() - 0.5) * 0.08, R);
          }
          const key = vary > 0 ? `${color}|${R() < 0.5 ? 0 : 1}` : `${color}|0`;
          let list = buckets.get(key);
          if (!list) buckets.set(key, (list = []));
          list.push([
            [ax0, ay0],
            [mx, my],
            [ax1, ay1],
          ]);
        }
      }
      ctx.lineWidth = w * (isCross ? 0.8 : 1);
      ctx.globalAlpha = isCross ? 0.55 : 1;
      for (const [key, lines] of buckets) {
        const [color, v] = key.split('|');
        const c = vary > 0 ? shade(color, (v === '0' ? 1 : -1) * vary * (pass % 2 === 0 ? 1 : 0.6)) : color;
        ctx.strokeStyle = this.placePattern(this.pattern(c, isCross ? p * 0.7 : p), R);
        ctx.beginPath();
        for (const [s, m, e] of lines) {
          ctx.moveTo(s[0], s[1]);
          ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    if (o.edge && o.edge > 0) {
      this.wax(shape.concat([shape[0]]), stops[stops.length - 1].color, { w: o.edge, p: p * 0.9, hand: 0.6 });
    }
  }

  /**
   * Concentric crayon rings around a point, like a hand-coloured halo
   * around a sun, a moon or a lamp.
   */
  rings(
    cx: number,
    cy: number,
    stops: Array<{ r: number; color: string }>,
    o: { w?: number; p?: number; a0?: number; a1?: number; len?: number; clip?: Pt[]; seed?: string | number } = {}
  ): void {
    const R = this.next(o.seed);
    const w = o.w ?? 22;
    const r0 = stops[0].r;
    const r1 = stops[stops.length - 1].r;
    if (!this.visible({ x0: cx - r1, y0: cy - r1, x1: cx + r1, y1: cy + r1 }, w)) return;
    const a0 = o.a0 ?? 0;
    const a1 = o.a1 ?? TAU;
    const len = o.len ?? 140;
    const { ctx } = this;
    ctx.save();
    if (o.clip) ctx.clip(toPath(o.clip));
    ctx.lineCap = 'round';
    ctx.lineWidth = w;
    const rs = stops.map((s) => ({ t: (s.r - r0) / Math.max(1, r1 - r0), color: s.color }));
    // under-colour as a radial gradient so gaps never show raw paper in the halo
    const g = ctx.createRadialGradient(cx, cy, Math.max(0, r0 - w), cx, cy, r1 + w * 0.5);
    for (const s of rs) g.addColorStop(clamp(s.t, 0, 1), s.color);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r1 + w * 0.4, a0, a1);
    ctx.arc(cx, cy, Math.max(0.1, r0 - w * 0.4), a1, a0, true);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    for (let pass = 0; pass < 2; pass++) {
      const buckets = new Map<string, Array<[number, number, number]>>();
      for (let r = r0 + (pass ? w * 0.35 : 0); r <= r1; r += w * 0.62) {
        let a = a0 - R() * (len / r);
        while (a < a1) {
          const span = (len / r) * (0.5 + R());
          const color = pickStop(rs, (r - r0) / Math.max(1, r1 - r0) + (R() - 0.5) * 0.1, R);
          let list = buckets.get(color);
          if (!list) buckets.set(color, (list = []));
          list.push([r + (R() - 0.5) * w * 0.3, a, Math.min(a1, a + span)]);
          a += span + (R() < 0.2 ? (w / r) * 1.2 : -(w / r) * 0.3);
        }
      }
      for (const [color, arcs] of buckets) {
        ctx.strokeStyle = this.placePattern(this.pattern(color, o.p ?? 0.9), R);
        ctx.beginPath();
        for (const [r, s, e] of arcs) {
          ctx.moveTo(cx + Math.cos(s) * r, cy + Math.sin(s) * r);
          ctx.arc(cx, cy, r, s, e);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Flat translucent colour without crayon texture (glows, shadows, glazes). */
  glaze(shape: Pt[], color: string, alpha: number): void {
    if (!this.visible(bbox(shape), 0)) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fill(toPath(shape));
    ctx.restore();
  }

  /** Soft radial light (lamp light, sunbeams on a wall). */
  light(cx: number, cy: number, r: number, color: string, alpha: number): void {
    if (!this.visible({ x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r }, 0)) return;
    const { ctx } = this;
    const [rr, gg, bb] = hexToRgb(color);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rr},${gg},${bb},${alpha})`);
    g.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }

  /** Crayon dot. */
  spot(x: number, y: number, r: number, color: string, p = 0.95): void {
    if (!this.visible({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, 0)) return;
    const R = this.next();
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = this.placePattern(this.pattern(color, p), R);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.85 + R() * 0.3), R() * 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- ballpoint

  pen(pts: Pt[], o: PenOpts = {}): void {
    if (pts.length < 2) return;
    const w = o.w ?? 2.4;
    if (!this.visible(bbox(pts), w + 4)) return;
    const R = this.next(o.seed);
    const color = o.ink && o.ink in INK ? INK[o.ink as Ink] : o.ink ?? INK.blue;
    let line = o.smooth ? smooth(pts, o.closed, o.smooth) : pts;
    if (o.closed) line = line.concat([line[0]]);
    const wob = o.wobble ?? 1;
    line = wob > 0 ? wobblePath(resample(line, 7), wob, R) : line;
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.globalAlpha = o.p ?? 0.9;
    ctx.beginPath();
    tracePath(ctx, line);
    ctx.stroke();
    // faint second pass: ballpoint ink skips and doubles a little
    ctx.globalAlpha = (o.p ?? 0.9) * 0.28;
    ctx.lineWidth = w * 0.6;
    ctx.beginPath();
    tracePath(
      ctx,
      line.map(([x, y]) => [x + (R() - 0.5) * 0.4 + 0.5, y + 0.4] as Pt)
    );
    ctx.stroke();
    if (o.dots !== false && !o.closed) {
      ctx.globalAlpha = Math.min(1, (o.p ?? 0.9) + 0.1);
      ctx.fillStyle = color;
      for (const q of [line[0], line[line.length - 1]]) {
        ctx.beginPath();
        ctx.arc(q[0], q[1], w * 0.85, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Outline a closed shape in ballpoint. */
  outline(shape: Pt[], o: PenOpts = {}): void {
    this.pen(shape, { ...o, closed: true });
  }

  /** Ballpoint hatching clipped to a shape. */
  hatch(shape: Pt[], o: { angle?: number; gap?: number; ink?: Ink | string; w?: number; p?: number; len?: number } = {}): void {
    const b = bbox(shape);
    if (!this.visible(b, 2)) return;
    const R = this.next();
    const { ctx } = this;
    const ang = ((o.angle ?? 55) * Math.PI) / 180;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const nx = -dy;
    const ny = dx;
    const pn = project(b, nx, ny);
    const pd = project(b, dx, dy);
    const gap = o.gap ?? 6;
    const len = o.len ?? 0;
    ctx.save();
    ctx.clip(toPath(shape));
    ctx.strokeStyle = o.ink && o.ink in INK ? INK[o.ink as Ink] : o.ink ?? INK.blue;
    ctx.lineWidth = o.w ?? 1.6;
    ctx.globalAlpha = o.p ?? 0.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let t = pn.t0 + R() * gap; t < pn.t1; t += gap * (0.85 + R() * 0.3)) {
      if (len > 0) {
        let s = pd.t0 - R() * len;
        while (s < pd.t1) {
          const l = len * (0.5 + R());
          ctx.moveTo(nx * t + dx * s, ny * t + dy * s);
          ctx.lineTo(nx * t + dx * (s + l) + (R() - 0.5), ny * t + dy * (s + l) + (R() - 0.5));
          s += l + len * (0.3 + R() * 0.6);
        }
      } else {
        ctx.moveTo(nx * t + dx * pd.t0, ny * t + dy * pd.t0);
        ctx.lineTo(nx * t + dx * pd.t1, ny * t + dy * pd.t1);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  dot(x: number, y: number, r: number, ink: Ink | string = 'blue', alpha = 0.95): void {
    if (!this.visible({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, 0)) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink in INK ? INK[ink as Ink] : ink;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** Hand lettering. */
  text(
    str: string,
    x: number,
    y: number,
    o: { size?: number; ink?: Ink | string; rot?: number; align?: CanvasTextAlign; font?: string; alpha?: number; weight?: number } = {}
  ): void {
    const size = o.size ?? 28;
    const approxW = str.length * size * 0.6;
    if (!this.visible({ x0: x - approxW, y0: y - size, x1: x + approxW, y1: y + size }, 0)) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.font = `${o.weight ?? 600} ${size}px ${o.font ?? "Caveat, 'Patrick Hand', 'Comic Sans MS', cursive"}`;
    ctx.textAlign = o.align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = o.alpha ?? 0.92;
    ctx.fillStyle = o.ink && o.ink in INK ? INK[o.ink as Ink] : o.ink ?? INK.blue;
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  /** Runs drawing calls clipped to a shape. */
  clip(shape: Pt[], fn: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.clip(toPath(shape));
    fn();
    ctx.restore();
  }

  // ---------------------------------------------------------------- portal

  /** Cuts the portal: the hole through which the next drawing shows. */
  hole(shape: Pt[]): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.fill(toPath(shape));
    ctx.restore();
  }
}

// -------------------------------------------------------------------- helpers

export function toPath(shape: Pt[]): Path2D {
  const p = new Path2D();
  if (!shape.length) return p;
  p.moveTo(shape[0][0], shape[0][1]);
  for (let i = 1; i < shape.length; i++) p.lineTo(shape[i][0], shape[i][1]);
  p.closePath();
  return p;
}

function tracePath(ctx: Ctx2D, pts: Pt[]): void {
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) {
    ctx.lineTo(pts[1][0], pts[1][1]);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

function project(b: { x0: number; y0: number; x1: number; y1: number }, ux: number, uy: number) {
  const vals = [b.x0 * ux + b.y0 * uy, b.x1 * ux + b.y0 * uy, b.x0 * ux + b.y1 * uy, b.x1 * ux + b.y1 * uy];
  return { t0: Math.min(...vals), t1: Math.max(...vals) };
}

function pickStop(stops: Stop[], t: number, R: () => number): string {
  if (stops.length === 1) return stops[0].color;
  if (t <= stops[0].t) return stops[0].color;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t <= b.t) {
      const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
      return R() < k ? b.color : a.color;
    }
  }
  return stops[stops.length - 1].color;
}

/** Low-frequency hand tremor along a path. */
function wobblePath(pts: Pt[], amp: number, R: () => number): Pt[] {
  if (amp <= 0 || pts.length < 3) return pts;
  const f1 = 0.08 + R() * 0.08;
  const f2 = 0.21 + R() * 0.1;
  const p1 = R() * TAU;
  const p2 = R() * TAU;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const o = amp * (0.7 * Math.sin(i * f1 * 6 + p1) + 0.3 * Math.sin(i * f2 * 6 + p2));
    out.push([pts[i][0] - (dy / l) * o, pts[i][1] + (dx / l) * o]);
  }
  return out;
}
