/**
 * The stroke painter: the same drawing calls as the raster painter, but instead of
 * colouring pixels it builds triangles that the GPU draws as crayon at any depth.
 *
 * Lines become ribbons (two rows of vertices along the line, with round caps drawn
 * in the shader). Filled shapes become their own triangles, and the hatching inside
 * them is drawn procedurally by the fragment shader, so it stays sharp however close
 * the camera comes and costs no geometry. Clipping is done here, on the CPU.
 */
import earcut from 'earcut';
import polygonClipping, { MultiPolygon } from 'polygon-clipping';
import { Pt, bbox, resample, smooth } from '../geom';
import { Atmos, INK, Ink, atmosFor, gradeRgb, hexToRgb, shade } from '../palette';
import { Rng, TAU, clamp, rng } from '../rng';
import type { Anim, Box, Hot, LayerOpts, LayerSpec, Painter, PenOpts, Stop, WaxOpts } from '../painter';
import { LINE_SCALE, SWEEP, inkOf, offsetLine, wobblePath } from '../painter';
import { spriteRoughBox } from '../../render/sprite';
import { LayerMesh, MeshBuilder, Style, TOOL } from './mesh';
import glyphData from './glyphs.json';

interface StrokeLayer {
  spec: LayerSpec;
  mesh: MeshBuilder;
  marks: number;
  order: number;
}

export interface StrokeOut {
  layers: Array<{ spec: LayerSpec; mesh: LayerMesh }>;
  hots: Hot[];
}

type RGBA = [number, number, number, number];

function rgba(hex: string, a = 1): RGBA {
  const [r, g, b] = hexToRgb(hex);
  return [r, g, b, Math.round(clamp(a, 0, 1) * 255)];
}

const FLAG_CROSS = 4;
const FLAG_RADIAL = 8;
const FLAG_LANES = 16;
const FLAG_CORE = 32;
/** A shape wide (or tall) enough to be a background: carried on past the frame in a portal. */
const FLAG_EXT_X = 64;
const FLAG_EXT_Y = 128;
/** How much of the frame (1640 units) a shape must span to count as a background. */
const BACKDROP = 1000;
/** Half the side of a drawing's frame (the renderer's PAD): what reaches it can be pushed out to the apron. */
const FRAME = 820;

/** Pressure 0..2 stored in a byte. */
const pByte = (p: number) => Math.round(clamp(p, 0, 2) * 100);

interface Glyph {
  adv: number;
  verts: number[];
  tris: number[];
}
interface FontData {
  ascender: number;
  descender: number;
  glyphs: Record<string, Glyph>;
}
const GLYPHS = glyphData as unknown as { unit: number; fonts: Record<string, FontData> };

export class StrokePainter implements Painter {
  private readonly layersMap = new Map<string, StrokeLayer>();
  private cur!: StrokeLayer;
  private afterPortal = false;
  private marked = 0;
  private windAmt = 0;
  private glowAmt = 0;
  private salt = 0;
  /** The clip in force: the intersection of every clip() around the current call. */
  private clips: MultiPolygon[] = [];
  /** Characters asked for that no font has (they are skipped): for tests. */
  readonly missing = new Set<string>();
  private readonly hots: Hot[] = [];

  /** The drawing's light and colour grade. */
  private readonly atmos: Atmos;

  constructor(o: { atmos?: Atmos } = {}) {
    this.atmos = o.atmos ?? atmosFor('#f5f0e3');
    this.layer('main');
  }

  /** Direction the light comes from in this drawing (unit vector, y down). */
  get lightDir(): Pt {
    return this.atmos.light;
  }

  get layerName(): string {
    return this.cur.spec.name;
  }
  get layerRho(): number {
    return this.cur.spec.rho;
  }
  get layerAnim(): Anim | null {
    return this.cur.spec.anim;
  }

  /** Every layer with marks or a sprite sheet, in compositing order, with its triangles. */
  finish(): StrokeOut {
    const ls = [...this.layersMap.values()].filter((l) => l.marks > 0 || !!l.spec.sprite).sort((a, b) => a.order - b.order);
    return {
      layers: ls.map((l) => {
        const mesh = l.mesh.finish(l.marks, SWEEP);
        l.spec.box = mesh.box ?? (l.spec.sprite ? spriteRoughBox(l.spec.sprite) : null);
        l.spec.count = l.marks;
        return { spec: l.spec, mesh };
      }),
      hots: this.hots,
    };
  }

  layer(name: string, o: LayerOpts = {}): this {
    let st = this.layersMap.get(name);
    if (!st) {
      const spec: LayerSpec = {
        name,
        rho: o.rho ?? 1,
        front: this.afterPortal,
        veil: !!o.veil,
        undraw: o.undraw ?? [0.16, 0.6],
        draw: o.draw ?? null,
        enter: o.enter ?? null,
        anim: o.anim ?? null,
        hold: !!o.hold,
        sprite: o.sprite ?? null,
        box: o.sprite ? spriteRoughBox(o.sprite) : null,
        count: 0,
      };
      st = { spec, mesh: new MeshBuilder(), marks: 0, order: o.sprite ? this.marked++ : Infinity };
      this.layersMap.set(name, st);
    }
    this.cur = st;
    return this;
  }

  portal(): void {
    this.afterPortal = true;
  }

  hot(group: string, shape: Pt[]): void {
    this.hots.push({ group, shape, rho: this.cur.spec.rho });
  }

  wind(amount: number): void {
    this.windAmt = clamp(amount, 0, 1);
  }

  glow(amount: number): void {
    this.glowAmt = clamp(amount, 0, 1);
  }

  with(o: { wind?: number; glow?: number }, fn: () => void): void {
    const w = this.windAmt;
    const g = this.glowAmt;
    if (o.wind !== undefined) this.wind(o.wind);
    if (o.glow !== undefined) this.glow(o.glow);
    fn();
    this.windAmt = w;
    this.glowAmt = g;
  }

  // ---------------------------------------------------------------- bookkeeping

  private next(seed?: string | number): Rng {
    this.salt++;
    return rng('stroke', this.salt, seed ?? '');
  }

  /** Numbers the next mark of the current layer. */
  private begin(): number {
    const st = this.cur;
    if (st.order === Infinity) st.order = this.marked++;
    return st.marks++;
  }

  private style(tool: number, colA: RGBA, o: Partial<Style> = {}, R?: Rng): Style {
    // every colour of the drawing through its grade, so the scene keeps to one key
    const g = this.atmos.grade;
    const a3 = gradeRgb([colA[0], colA[1], colA[2]], g);
    return {
      tool,
      colA: [a3[0], a3[1], a3[2], colA[3]],
      colB: gradeRgb(o.colB ?? [colA[0], colA[1], colA[2]], g),
      p: o.p ?? 100,
      seed: o.seed ?? (R ? Math.floor(R() * 256) : 0),
      wind: Math.round(this.windAmt * 255),
      glow: Math.round(this.glowAmt * 255),
      flags: o.flags ?? 0,
      vary: o.vary ?? 0,
      under: o.under ?? 0,
      bone: o.bone ?? 0,
    };
  }

  private get clipNow(): MultiPolygon | null {
    return this.clips.length ? this.clips[this.clips.length - 1] : null;
  }

  // ---------------------------------------------------------------- geometry

  /**
   * A ribbon along a polyline. hw is the half width (one value or one per point).
   * Round caps are drawn by the shader past each end unless the end was cut by a clip.
   */
  private ribbon(line: Pt[], hw: number | number[], st: Style, mark: number, sweep: [Pt, Pt] | null, o: { s0?: number; L?: number; capA?: boolean; capB?: boolean } = {}): void {
    const n = line.length;
    if (n < 2) return;
    const m = this.cur.mesh;
    const s: number[] = [o.s0 ?? 0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const L = o.L ?? s[n - 1];
    if (s[n - 1] - s[0] < 1e-4) return;
    const hwAt = (i: number) => (Array.isArray(hw) ? hw[Math.min(i, hw.length - 1)] : hw);
    const sw = sweepFn(sweep);
    const tan = (i: number): Pt => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    };
    const add = (x: number, y: number, along: number, q: number, w: number): number =>
      m.vert({ x, y, a0: along, a1: q, mark, sweep: sw(x, y), w, L, k: 0, style: st });
    let prevL = -1;
    let prevR = -1;
    const capA = o.capA ?? true;
    const capB = o.capB ?? true;
    for (let i = 0; i < n; i++) {
      const [tx, ty] = tan(i);
      const nx = -ty;
      const ny = tx;
      // miter at the joins, kept short at sharp turns
      let k = 1;
      if (i > 0 && i < n - 1) {
        const a = line[i - 1];
        const b = line[i];
        const d0x = b[0] - a[0];
        const d0y = b[1] - a[1];
        const l0 = Math.hypot(d0x, d0y) || 1;
        const cos = (-d0y / l0) * nx + (d0x / l0) * ny;
        k = 1 / Math.max(0.6, cos);
      }
      const w = hwAt(i);
      const [x, y] = line[i];
      if (i === 0 && capA) {
        const cl = add(x - tx * w - nx * w, y - ty * w - ny * w, s[0] - w, -1, w);
        const cr = add(x - tx * w + nx * w, y - ty * w + ny * w, s[0] - w, 1, w);
        prevL = cl;
        prevR = cr;
      }
      const l = add(x - nx * w * k, y - ny * w * k, s[i], -1, w);
      const r = add(x + nx * w * k, y + ny * w * k, s[i], 1, w);
      if (prevL >= 0) {
        m.tri(prevL, prevR, r);
        m.tri(prevL, r, l);
      }
      prevL = l;
      prevR = r;
      if (i === n - 1 && capB) {
        const cl = add(x + tx * w - nx * w, y + ty * w - ny * w, s[i] + w, -1, w);
        const cr = add(x + tx * w + nx * w, y + ty * w + ny * w, s[i] + w, 1, w);
        m.tri(prevL, prevR, cr);
        m.tri(prevL, cr, cl);
      }
    }
  }

  /** A ribbon cut by the clip in force: only the runs inside it are kept. */
  private line(line: Pt[], hw: number | number[], st: Style, mark: number, sweep: [Pt, Pt] | null): void {
    const clip = this.clipNow;
    if (!clip) {
      this.ribbon(line, hw, st, mark, sweep);
      return;
    }
    const s: number[] = [0];
    for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const L = s[s.length - 1];
    for (const run of clipLine(line, clip)) {
      const pts = run.pts;
      const hws = Array.isArray(hw) ? run.src.map((i) => hw[Math.min(hw.length - 1, Math.max(0, Math.round(i)))]) : hw;
      const s0 = lerpS(s, run.src[0]);
      this.ribbon(pts, hws, st, mark, sweep, { s0, L, capA: run.capA, capB: run.capB });
    }
  }

  /**
   * A filled polygon, cut by the clip in force. attr gives per-vertex values that
   * vary over the shape (the drawing-in sweep, the gradient position).
   */
  private polygon(shape: Pt[], st: Style, mark: number, attr: (x: number, y: number) => { sweep: number; k: number }, extra: { a0?: number; a1?: number; w?: number; L?: number } = {}): void {
    if (shape.length < 3) return;
    if (st.tool === TOOL.FILL || st.tool === TOOL.SOLID) {
      const bb = bbox(shape);
      // a backdrop spans the drawing one way; a band of sky or ground that spans it
      // across and touches the top or the bottom of the frame carries on past it too,
      // or a tall portal would show bare paper above and below the drawing inside
      const spansX = bb.x1 - bb.x0 >= BACKDROP;
      const spansY = bb.y1 - bb.y0 >= BACKDROP;
      const touchesX = bb.x0 <= -FRAME + 2 || bb.x1 >= FRAME - 2;
      const touchesY = bb.y0 <= -FRAME + 2 || bb.y1 >= FRAME - 2;
      const ext = (spansX || (spansY && touchesX) ? FLAG_EXT_X : 0) | (spansY || (spansX && touchesY) ? FLAG_EXT_Y : 0);
      if (ext) st = { ...st, flags: st.flags | ext };
    }
    const clip = this.clipNow;
    let parts: MultiPolygon;
    if (clip) {
      try {
        parts = polygonClipping.intersection([closeRing(shape)], clip);
      } catch {
        parts = [[closeRing(shape)]];
      }
    } else {
      parts = [[shape as Array<[number, number]>]];
    }
    const m = this.cur.mesh;
    for (const poly of parts) {
      const flat: number[] = [];
      const holes: number[] = [];
      poly.forEach((ring, ri) => {
        if (ri > 0) holes.push(flat.length / 2);
        const r = ri === 0 && !clip ? ring : openRing(ring);
        for (const [x, y] of r) flat.push(x, y);
      });
      const tris = earcut(flat, holes.length ? holes : undefined);
      if (!tris.length) continue;
      const base = m.nv;
      for (let i = 0; i < flat.length; i += 2) {
        const x = flat[i];
        const y = flat[i + 1];
        const a = attr(x, y);
        m.vert({ x, y, a0: extra.a0 ?? 0, a1: extra.a1 ?? 0, mark, sweep: a.sweep, w: extra.w ?? 0, L: extra.L ?? 0, k: a.k, style: st });
      }
      for (let i = 0; i < tris.length; i += 3) m.tri(base + tris[i], base + tris[i + 1], base + tris[i + 2]);
    }
  }

  // ---------------------------------------------------------------- crayon

  wax(pts: Pt[], color: string, o: { w?: number; p?: number; hand?: number; alpha?: number; seed?: string | number } = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    const w = o.w ?? 10;
    const mark = this.begin();
    const hand = o.hand ?? 1;
    let line = hand > 0 ? wobblePath(resample(pts, Math.max(4, w * 0.75)), hand * w * 0.13, R) : resample(pts, Math.max(4, w * 0.75));
    line = simplifyLine(line, Math.max(0.12, w * 0.02));
    const a = o.alpha ?? 1;
    const p = o.p ?? 0.9;
    const sweep: [Pt, Pt] = [pts[0], pts[pts.length - 1]];
    const lanes = w >= 6 ? FLAG_LANES : 0;
    this.line(line, w / 2, this.style(TOOL.RIBBON, rgba(color, a), { p: pByte(p), flags: lanes }, R), mark, sweep);
    if (w >= 3.2) {
      const side = (R() < 0.5 ? -1 : 1) * w * 0.24;
      const drag = offsetLine(line, side);
      this.line(drag, w * 0.34, this.style(TOOL.RIBBON, rgba(shade(color, (R() - 0.5) * 0.12), a * 0.55), { p: pByte(Math.min(0.55, p * 0.6)) }, R), mark, sweep);
    }
    if (p > 0.92) this.line(line, w * 0.33, this.style(TOOL.RIBBON, rgba(color, a * 0.9), { p: pByte(p) }, R), mark, sweep);
  }

  fill(shape: Pt[], color: string, o: WaxOpts = {}): void {
    this.bands(shape, [{ t: 0, color }], o);
  }

  bands(shape: Pt[], stops: Stop[], o: WaxOpts & { axis?: number } = {}): void {
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    const mark = this.begin();
    const b = bbox(shape);
    const w = o.w ?? 14;
    const p = o.p ?? 0.9;
    const passes = clamp(o.passes ?? 2, 1, 3);
    const baseAngle = ((o.angle ?? 18 + R() * 20) * Math.PI) / 180;
    const ax = ((o.axis ?? 90) * Math.PI) / 180;
    const gx = Math.cos(ax);
    const gy = Math.sin(ax);
    const g = project(b, gx, gy);
    const span = Math.max(1e-6, g.t1 - g.t0);
    // the drawing-in sweep runs across the hatch lines, as a hand lays them
    const nx = -Math.sin(baseAngle);
    const ny = Math.cos(baseAngle);
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const half = (Math.abs(nx) * (b.x1 - b.x0) + Math.abs(ny) * (b.y1 - b.y0)) / 2;
    const sw = sweepFn([[cx - nx * half, cy - ny * half], [cx + nx * half, cy + ny * half]]);
    const under = o.under ?? 0.44;
    const seed = Math.floor(R() * 256);
    const flags = (passes & 3) | (o.cross ? FLAG_CROSS : 0);
    const extra = { a0: baseAngle, a1: w, w: w * (o.gap ?? 0.68), L: o.len ?? 0 };
    const vary = Math.round(clamp(o.vary ?? 0.085, 0, 0.25) * 1000);
    const sorted = [...stops].sort((s0, s1) => s0.t - s1.t);
    // one slab of the shape per pair of stops, mixing from one colour to the next
    const slabs: Array<{ t0: number; t1: number; a: string; b: string }> = [];
    if (sorted.length === 1) slabs.push({ t0: -1e9, t1: 1e9, a: sorted[0].color, b: sorted[0].color });
    else {
      slabs.push({ t0: -1e9, t1: sorted[0].t, a: sorted[0].color, b: sorted[0].color });
      for (let i = 0; i < sorted.length - 1; i++) slabs.push({ t0: sorted[i].t, t1: sorted[i + 1].t, a: sorted[i].color, b: sorted[i + 1].color });
      slabs.push({ t0: sorted[sorted.length - 1].t, t1: 1e9, a: sorted[sorted.length - 1].color, b: sorted[sorted.length - 1].color });
    }
    // modelled by the light: k runs from 0 on the side facing the light to 1 on the far side
    const size = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    const lit = sorted.length === 1 ? clamp(o.lit ?? (size >= 50 ? 0.6 : 0), 0, 1) : 0;
    const [lx, ly] = this.atmos.light;
    const lr = Math.max(1, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2);
    for (const sl of slabs) {
      if (sl.t1 <= sl.t0) continue;
      const st = this.style(TOOL.FILL, rgba(sl.a, 1), { colB: hexToRgb(sl.b) as [number, number, number], p: pByte(p), seed, flags, vary, under: Math.round(clamp(under, 0, 1) * 255), bone: Math.round(lit * 255) });
      const attr = (x: number, y: number) => {
        if (lit > 0) return { sweep: sw(x, y), k: clamp(0.5 - (0.5 * ((x - cx) * lx + (y - cy) * ly)) / lr, 0, 1) };
        const t = (x * gx + y * gy - g.t0) / span;
        return { sweep: sw(x, y), k: sl.t1 - sl.t0 > 1e8 ? 0 : clamp((t - sl.t0) / (sl.t1 - sl.t0), 0, 1) };
      };
      if (slabs.length === 1) {
        this.polygon(shape, st, mark, attr, extra);
      } else {
        const lo = g.t0 + Math.max(-2, sl.t0) * span;
        const hi = g.t0 + Math.min(3, sl.t1) * span;
        const band = strip(gx, gy, lo, hi, b);
        let piece: MultiPolygon;
        try {
          piece = polygonClipping.intersection([closeRing(shape)], [closeRing(band)]);
        } catch {
          piece = [];
        }
        for (const poly of piece) for (const ring of poly.slice(0, 1)) this.polygon(openRing(ring), st, mark, attr, extra);
      }
    }
    // a soft dry-wax edge, so shapes are never clipped razor-sharp
    const spanW = b.x1 - b.x0;
    const spanH = b.y1 - b.y0;
    if (o.edge === undefined && sorted.length === 1 && spanW >= 14 && spanH >= 14 && spanW < 1100 && spanH < 1100) {
      const ew = clamp(w * 0.28, 1.8, 3.6);
      // the outline as it is: the raster painter strokes the path itself, unresampled
      const ring = simplifyLine(shape.concat([shape[0]]), 0.3);
      this.line(ring, ew / 2, this.style(TOOL.RIBBON, rgba(sorted[0].color, 0.58), { p: pByte(0.55) }, R), mark, null);
    }
    if (o.edge && o.edge > 0) this.wax(shape.concat([shape[0]]), sorted[sorted.length - 1].color, { w: o.edge, p: p * 0.9, hand: 0.6 });
  }

  rings(
    cx: number,
    cy: number,
    stops: Array<{ r: number; color: string }>,
    o: { w?: number; p?: number; a0?: number; a1?: number; len?: number; clip?: Pt[]; seed?: string | number } = {}
  ): void {
    const R = this.next(o.seed);
    const mark = this.begin();
    const w = o.w ?? 22;
    const r0 = stops[0].r;
    const r1 = stops[stops.length - 1].r;
    const a0 = o.a0 ?? 0;
    const a1 = o.a1 ?? TAU;
    const seed = Math.floor(R() * 256);
    const draw = () => {
      for (let i = 0; i < stops.length; i++) {
        const inner = i === 0 ? Math.max(0, r0 - w * 0.4) : stops[i - 1].r;
        const outer = i === 0 ? r0 : stops[i].r;
        const ca = i === 0 ? stops[0].color : stops[i - 1].color;
        const cb = stops[i].color;
        if (outer <= inner) continue;
        const st = this.style(TOOL.FILL, rgba(ca, 1), { colB: hexToRgb(cb) as [number, number, number], p: pByte(o.p ?? 0.9), seed, flags: 2 | FLAG_RADIAL, vary: 40, under: 153 });
        const shape = annulus(cx, cy, inner, outer + (i === stops.length - 1 ? w * 0.4 : 0), a0, a1);
        this.polygon(shape, st, mark, (x, y) => {
          const d = Math.hypot(x - cx, y - cy);
          return { sweep: clamp((d - r0 + w) / Math.max(1, r1 - r0 + 2 * w), 0, 1), k: clamp((d - inner) / Math.max(1e-6, outer - inner), 0, 1) };
        }, { a0: cx, a1: cy, w: w * 0.62, L: o.len ?? 140 });
      }
    };
    if (o.clip) this.clip(o.clip, draw);
    else draw();
  }

  glaze(shape: Pt[], color: string, alpha: number): void {
    const R = this.next();
    const mark = this.begin();
    const attr = () => ({ sweep: 0, k: 0 });
    this.polygon(shape, this.style(TOOL.SOLID, rgba(color, alpha * 0.72), { p: 0 }, R), mark, attr);
    this.polygon(shape, this.style(TOOL.SOLID, rgba(color, Math.min(1, alpha * 0.42)), { p: pByte(0.75) }, R), mark, attr);
  }

  light(cx: number, cy: number, r: number, color: string, alpha: number): void {
    this.next();
    const mark = this.begin();
    const sq: Pt[] = [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]];
    this.polygon(sq, this.style(TOOL.LIGHT, rgba(color, alpha)), mark, () => ({ sweep: 0, k: 0 }), { a0: cx, a1: cy, w: r });
  }

  spot(x: number, y: number, r: number, color: string, p = 0.95): void {
    const R = this.next();
    const mark = this.begin();
    const ry = r * (0.85 + R() * 0.3);
    const rot = R() * 3;
    this.polygon(ellipsePts(x, y, r, ry, rot, Math.max(10, Math.min(40, Math.round(r * 1.2)))), this.style(TOOL.SOLID, rgba(color, 1), { p: pByte(p) }, R), mark, () => ({ sweep: 0, k: 0 }));
  }

  dot(x: number, y: number, r: number, ink: Ink | string = 'line', alpha = 0.95): void {
    const R = this.next();
    const mark = this.begin();
    const color = inkOf(ink, INK.line);
    const n = Math.max(10, Math.min(36, Math.round(r * 1.4)));
    const attr = () => ({ sweep: 0, k: 0 });
    this.polygon(ellipsePts(x, y, r * 0.86, r * (0.8 + R() * 0.12), R() * 3, n), this.style(TOOL.SOLID, rgba(color, alpha * 0.55), { p: 0 }, R), mark, attr);
    this.polygon(
      ellipsePts(x + (R() - 0.5) * r * 0.1, y + (R() - 0.5) * r * 0.1, r * (1 + R() * 0.08), r * (0.92 + R() * 0.1), R() * 3, n),
      this.style(TOOL.SOLID, rgba(color, alpha), { p: pByte(1.1) }, R),
      mark,
      attr
    );
  }

  // ---------------------------------------------------------------- crayon lines

  pen(pts: Pt[], o: PenOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    const w = (o.w ?? 2.4) * LINE_SCALE;
    const mark = this.begin();
    const color = inkOf(o.ink, INK.line);
    let line = o.smooth ? smooth(pts, o.closed, o.smooth) : pts;
    const wob = o.wobble ?? 1;
    if (o.closed) {
      // Hand-drawn closed loop: start slightly past a seeded vertex with a tiny organic overlap
      if (line.length >= 6 && wob > 0) {
        const start = Math.floor(R() * line.length);
        const rot = line.slice(start).concat(line.slice(0, start));
        const over = rot[1];
        const dx = over[0] - rot[0][0];
        const dy = over[1] - rot[0][1];
        const dl = Math.hypot(dx, dy) || 1;
        const tail = Math.min(dl * 0.6, w * (0.75 + R() * 0.9));
        line = rot.concat([rot[0], [rot[0][0] + (dx / dl) * tail, rot[0][1] + (dy / dl) * tail]]);
      } else {
        line = line.concat([line[0]]);
      }
    }
    line = resample(line, Math.max(2.5, w * 1.1));
    if (wob > 0) line = wobblePath(line, wob * (0.48 + w * 0.065), R);
    const n = line.length;
    const pr = o.p ?? 0.9;
    const ph = R() * TAU;
    const press = (i: number): number => {
      const t = i / Math.max(1, n - 1);
      const swell = 0.84 + 0.16 * Math.sin(ph + i * 0.23) + 0.08 * Math.sin(ph * 1.7 + i * 0.61);
      const taper = o.closed
        ? Math.min(1, 0.72 + t * 8, 0.58 + (1 - t) * 7)
        : Math.min(1, 0.42 + t * 5, 0.36 + (1 - t) * 5);
      return swell * taper;
    };
    const b = bbox(line);
    const sweep: [Pt, Pt] = o.closed ? [[b.x0, (b.y0 + b.y1) / 2], [b.x1, (b.y0 + b.y1) / 2]] : [line[0], line[n - 1]];
    // Expressive pen ink body (FLAG_CORE routes to penRibbon in shader)
    const keep = simplifyIdx(line, 0.28);
    const body = keep.map((i) => line[i]);
    const hws = keep.map((i) => (w * press(i)) / 2);
    this.line(body, hws, this.style(TOOL.RIBBON, rgba(color, Math.min(1, pr * 1.08)), { p: pByte(1.1), flags: FLAG_CORE, under: Math.round(clamp((pr * 0.42) / Math.min(1, pr * 1.08), 0, 1) * 255) }, R), mark, sweep);
    // Subtle ragged wax/graphite companion pass beside the ink line
    const side = (R() < 0.5 ? -1 : 1) * w * 0.3;
    const off = offsetLine(line, side);
    const cut0 = Math.floor(n * R() * 0.16);
    const cut1 = n - Math.floor(n * R() * 0.16);
    const part = simplifyLine(off.slice(cut0, cut1), 0.35);
    if (part.length >= 2) this.line(part, w * 0.26, this.style(TOOL.RIBBON, rgba(color, pr * 0.62), { p: pByte(0.68) }, R), mark, sweep);
  }

  outline(shape: Pt[], o: PenOpts = {}): void {
    this.pen(shape, { ...o, closed: true });
  }

  hatch(shape: Pt[], o: { angle?: number; gap?: number; ink?: Ink | string; w?: number; p?: number; len?: number } = {}): void {
    const R = this.next();
    const mark = this.begin();
    const b = bbox(shape);
    const ang = ((o.angle ?? 55) * Math.PI) / 180;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const nx = -dy;
    const ny = dx;
    const pn = project(b, nx, ny);
    const pd = project(b, dx, dy);
    const gap = o.gap ?? 6;
    const len = o.len ?? 0;
    const st = this.style(TOOL.RIBBON, rgba(inkOf(o.ink, INK.line), o.p ?? 0.6), { p: pByte(1.05), flags: FLAG_CORE, under: 70 }, R);
    const hw = ((o.w ?? 1.6) * LINE_SCALE) / 2;
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const half = (Math.abs(nx) * (b.x1 - b.x0) + Math.abs(ny) * (b.y1 - b.y0)) / 2;
    const sweep: [Pt, Pt] = [[cx - nx * half, cy - ny * half], [cx + nx * half, cy + ny * half]];
    this.clip(shape, () => {
      for (let t = pn.t0 + R() * gap; t < pn.t1; t += gap * (0.85 + R() * 0.3)) {
        if (len > 0) {
          let s = pd.t0 - R() * len;
          while (s < pd.t1) {
            const l = len * (0.5 + R());
            const a: Pt = [nx * t + dx * s, ny * t + dy * s];
            const e: Pt = [nx * t + dx * (s + l) + (R() - 0.5), ny * t + dy * (s + l) + (R() - 0.5)];
            this.line([a, e], hw, st, mark, sweep);
            s += l + len * (0.3 + R() * 0.6);
          }
        } else {
          this.line([[nx * t + dx * pd.t0, ny * t + dy * pd.t0], [nx * t + dx * pd.t1, ny * t + dy * pd.t1]], hw, st, mark, sweep);
        }
      }
    });
  }

  // ---------------------------------------------------------------- lettering

  text(
    str: string,
    x: number,
    y: number,
    o: { size?: number; ink?: Ink | string; rot?: number; align?: CanvasTextAlign; font?: string; alpha?: number; weight?: number } = {}
  ): void {
    const R = this.next();
    const mark = this.begin();
    const size = o.size ?? 28;
    const fam = o.font?.includes('Patrick') || (!o.font && size < 26) ? 'patrick' : (o.weight ?? 600) >= 700 ? 'caveatBold' : 'caveat';
    const font = GLYPHS.fonts[fam];
    const greek = GLYPHS.fonts.gentium;
    const unit = GLYPHS.unit;
    const color = inkOf(o.ink, INK.line);
    const alpha = o.alpha ?? 0.95;
    const chars = [...str].map((ch) => sub(ch));
    const pick = (c: { ch: string }) => font.glyphs[c.ch] ? { g: font.glyphs[c.ch], k: 1 } : greek.glyphs[c.ch] ? { g: greek.glyphs[c.ch], k: 0.86 } : null;
    const widths = chars.map((c) => {
      if (c.arrow) return size * 0.9;
      if (STROKED[c.ch]) return size * STROKED[c.ch].w;
      const gk = pick(c);
      return gk ? (gk.g.adv / unit) * size * gk.k * c.scale : size * 0.4;
    });
    const track = size * 0.012;
    const tw = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, chars.length - 1);
    const align = o.align ?? 'center';
    const left = align === 'center' ? -tw / 2 : align === 'right' || align === 'end' ? -tw : 0;
    const drift = (R() - 0.5) * 0.05;
    const wave = R() * TAU;
    const rot = o.rot ?? 0;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const toScene = (u: number, v: number): Pt => [x + cs * u - sn * v, y + sn * u + cs * v];
    const sweep: [Pt, Pt] = [toScene(left, 0), toScene(left + tw, 0)];
    const sw = sweepFn(sweep);
    // glyphs are y-down from the baseline; shift them so the em box is centred on y,
    // as with textBaseline middle
    const mid = (font.ascender + font.descender) / 2;
    let pen = left;
    chars.forEach((c, i) => {
      const cxl = pen + widths[i] / 2;
      pen += widths[i] + track;
      const gcy = cxl * drift + Math.sin(wave + i * 0.9) * size * 0.035 + (R() - 0.5) * size * 0.04;
      const grot = (R() - 0.5) * 0.12;
      const gk = 0.95 + R() * 0.1;
      if (c.ch === ' ') return;
      if (c.arrow) {
        const a = toScene(cxl - size * 0.36, gcy);
        const e = toScene(cxl + size * 0.36, gcy);
        const h1 = toScene(cxl + size * 0.18, gcy - size * 0.16);
        const h2 = toScene(cxl + size * 0.18, gcy + size * 0.16);
        const hw = size * 0.045;
        const st = this.style(TOOL.RIBBON, rgba(color, alpha), { p: pByte(1.1) }, R);
        this.line([a, e], hw, st, mark, sweep);
        this.line([h1, e, h2], hw, st, mark, sweep);
        return;
      }
      const drawn = STROKED[c.ch];
      if (drawn) {
        // a math sign the lettering fonts lack, drawn by hand like the arrow
        const st = this.style(TOOL.RIBBON, rgba(color, alpha), { p: pByte(1.1) }, R);
        for (const ln of drawn.lines) {
          const pts = ln.map(([u, v]) => toScene(cxl + u * size, gcy + v * size));
          this.line(pts, size * 0.042, st, mark, sweep);
        }
        return;
      }
      const found = pick(c);
      if (!found) {
        this.missing.add(c.ch);
        return;
      }
      const { g, k } = found;
      const scale = size * k * c.scale * gk;
      const gw = (g.adv / unit) * size * k * c.scale;
      const gr = Math.cos(grot);
      const gs = Math.sin(grot);
      const place = (dx: number, dy: number): number[] => {
        const out: number[] = [];
        for (let j = 0; j < g.verts.length; j += 2) {
          // glyph space: ems, y down, origin at the left of the baseline
          const ex = (g.verts[j] / unit) * scale - gw / 2;
          const ey = (g.verts[j + 1] / unit + mid) * scale + c.shift * size;
          const ux = cxl + dx + gr * ex - gs * ey;
          const uy = gcy + dy + gs * ex + gr * ey;
          const [sx, sy] = toScene(ux, uy);
          out.push(sx, sy);
        }
        return out;
      };
      const emit = (pts: number[], st: Style) => {
        const m = this.cur.mesh;
        if (this.clipNow) {
          for (let j = 0; j < g.tris.length; j += 3) {
            const tri: Pt[] = [0, 1, 2].map((q) => [pts[g.tris[j + q] * 2], pts[g.tris[j + q] * 2 + 1]] as Pt);
            this.polygon(tri, st, mark, (vx, vy) => ({ sweep: sw(vx, vy), k: 0 }));
          }
          return;
        }
        const base = m.nv;
        for (let j = 0; j < pts.length; j += 2) m.vert({ x: pts[j], y: pts[j + 1], a0: 0, a1: 0, mark, sweep: sw(pts[j], pts[j + 1]), w: 0, L: 0, k: 0, style: st });
        for (let j = 0; j < g.tris.length; j += 3) m.tri(base + g.tris[j], base + g.tris[j + 1], base + g.tris[j + 2]);
      };
      const body = place(0, 0);
      emit(body, this.style(TOOL.SOLID, rgba(color, alpha * 0.45), { p: 0 }, R));
      emit(body, this.style(TOOL.SOLID, rgba(color, alpha), { p: pByte(1.1) }, R));
      emit(place(size * 0.025, size * 0.018), this.style(TOOL.SOLID, rgba(color, alpha * 0.55), { p: pByte(0.7) }, R));
    });
  }

  cells(cells: Array<{ x: number; y: number; w: number; h: number; color: string }>, box: Box, sweepAngle = 0): void {
    this.next();
    const mark = this.begin();
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const ux = Math.cos(sweepAngle);
    const uy = Math.sin(sweepAngle);
    const half = (Math.abs(ux) * (box.x1 - box.x0) + Math.abs(uy) * (box.y1 - box.y0)) / 2;
    const sw = sweepFn([[cx - ux * half, cy - uy * half], [cx + ux * half, cy + uy * half]]);
    const styles = new Map<string, Style>();
    for (const c of cells) {
      let st = styles.get(c.color);
      if (!st) styles.set(c.color, (st = this.style(TOOL.SOLID, rgba(c.color, 1), { p: 0 })));
      this.polygon(
        [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]],
        st,
        mark,
        (x, y) => ({ sweep: sw(x, y), k: 0 })
      );
    }
  }

  clip(shape: Pt[], fn: () => void): void {
    const ring = closeRing(shape);
    const top = this.clipNow;
    let next: MultiPolygon;
    try {
      next = top ? polygonClipping.intersection([ring], top) : polygonClipping.union([ring]);
    } catch {
      next = top ?? [[ring]];
    }
    this.clips.push(next);
    try {
      fn();
    } finally {
      this.clips.pop();
    }
  }
}

// -------------------------------------------------------------------- helpers

/** Strokes of the math signs drawn by hand: width and polylines in ems, y down, about the letter's centre. */
const tilde = (y: number): Pt[] => Array.from({ length: 9 }, (_, i) => [-0.27 + (i / 8) * 0.54, y - 0.06 * Math.sin((i / 8) * TAU)] as Pt);
const STROKED: Record<string, { w: number; lines: Pt[][] }> = {
  '⟷': { w: 1.05, lines: [[[-0.46, 0], [0.46, 0]], [[-0.28, -0.15], [-0.46, 0], [-0.28, 0.15]], [[0.28, -0.15], [0.46, 0], [0.28, 0.15]]] },
  '≈': { w: 0.72, lines: [tilde(-0.09), tilde(0.11)] },
  '≤': { w: 0.66, lines: [[[0.24, -0.26], [-0.22, -0.04], [0.24, 0.16]], [[-0.22, 0.3], [0.24, 0.3]]] },
  '∧': { w: 0.62, lines: [[[-0.24, 0.26], [0, -0.28], [0.24, 0.26]]] },
  '∃': { w: 0.6, lines: [[[-0.2, -0.3], [0.2, -0.3], [0.2, 0.3], [-0.2, 0.3]], [[-0.14, 0], [0.2, 0]]] },
  'ℕ': { w: 0.7, lines: [[[-0.24, 0.3], [-0.24, -0.3], [0.22, 0.3], [0.22, -0.3]], [[-0.13, -0.12], [-0.13, 0.3]]] },
};

/** A character to draw, with sub- and superscripts drawn small from plain digits. */
function sub(ch: string): { ch: string; scale: number; shift: number; arrow?: boolean } {
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  if (ch === '→') return { ch, scale: 1, shift: 0, arrow: true };
  const si = SUB.indexOf(ch);
  if (si >= 0) return { ch: String(si), scale: 0.62, shift: 0.22 };
  const pi = SUP.indexOf(ch);
  if (pi >= 0 && pi !== 2 && pi !== 3 && pi !== 1) return { ch: String(pi), scale: 0.62, shift: -0.3 };
  return { ch, scale: 1, shift: 0 };
}

function sweepFn(sweep: [Pt, Pt] | null): (x: number, y: number) => number {
  if (!sweep) return () => 0;
  const [a, b] = sweep;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) return () => 0;
  return (x, y) => clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1);
}

function project(b: { x0: number; y0: number; x1: number; y1: number }, ux: number, uy: number) {
  const vals = [b.x0 * ux + b.y0 * uy, b.x1 * ux + b.y0 * uy, b.x0 * ux + b.y1 * uy, b.x1 * ux + b.y1 * uy];
  return { t0: Math.min(...vals), t1: Math.max(...vals) };
}

function closeRing(shape: Pt[]): Array<[number, number]> {
  const r = shape.map((p) => [p[0], p[1]] as [number, number]);
  const a = r[0];
  const z = r[r.length - 1];
  if (a[0] !== z[0] || a[1] !== z[1]) r.push([a[0], a[1]]);
  return r;
}

function openRing(ring: Array<[number, number]>): Pt[] {
  const a = ring[0];
  const z = ring[ring.length - 1];
  return (a[0] === z[0] && a[1] === z[1] ? ring.slice(0, -1) : ring) as Pt[];
}

/** A band between two lines across the gradient axis, large enough to cover b. */
function strip(gx: number, gy: number, lo: number, hi: number, b: Box): Pt[] {
  const big = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 2 + 4000;
  const px = -gy;
  const py = gx;
  return [
    [gx * lo - px * big, gy * lo - py * big],
    [gx * lo + px * big, gy * lo + py * big],
    [gx * hi + px * big, gy * hi + py * big],
    [gx * hi - px * big, gy * hi - py * big],
  ];
}

function ellipsePts(x: number, y: number, rx: number, ry: number, rot: number, n: number): Pt[] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const ex = Math.cos(a) * rx;
    const ey = Math.sin(a) * ry;
    out.push([x + c * ex - s * ey, y + s * ex + c * ey]);
  }
  return out;
}

function annulus(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Pt[] {
  const n = Math.max(16, Math.min(96, Math.round(((a1 - a0) * r1) / 18)));
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]);
  }
  if (r0 > 0.5) {
    for (let i = n; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0]);
    }
  } else if (a1 - a0 < TAU - 1e-3) {
    out.push([cx, cy]);
  }
  return out;
}

/** Fewer points on a line where it is nearly straight (Ramer-Douglas-Peucker). */
function simplifyLine(pts: Pt[], eps: number): Pt[] {
  return simplifyIdx(pts, eps).map((i) => pts[i]);
}

/** The indices simplifyLine keeps. */
function simplifyIdx(pts: Pt[], eps: number): number[] {
  if (pts.length < 4) return pts.map((_, i) => i);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const dx = pts[b][0] - ax;
    const dy = pts[b][1] - ay;
    const L = Math.hypot(dx, dy) || 1e-9;
    let best = -1;
    let far = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
      if (d > far) {
        far = d;
        best = i;
      }
    }
    if (far > eps && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(i);
  return out;
}

function lerpS(s: number[], fi: number): number {
  const i = Math.floor(fi);
  if (i >= s.length - 1) return s[s.length - 1];
  return s[i] + (s[i + 1] - s[i]) * (fi - i);
}

function insideMP(mp: MultiPolygon, x: number, y: number): boolean {
  let inAny = false;
  for (const poly of mp) {
    let inside = false;
    for (const ring of poly) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) inAny = !inAny;
  }
  return inAny;
}

/**
 * The parts of a polyline inside a clip: each run gives its points, where along
 * the source line (as fractional point indices) they fall, and whether its ends are
 * the line's own ends (round caps) or cut by the clip (no caps).
 */
export function clipLine(line: Pt[], clip: MultiPolygon): Array<{ pts: Pt[]; src: number[]; capA: boolean; capB: boolean }> {
  const edges: Array<[number, number, number, number]> = [];
  let bx0 = Infinity;
  let by0 = Infinity;
  let bx1 = -Infinity;
  let by1 = -Infinity;
  for (const poly of clip)
    for (const ring of poly)
      for (let i = 0; i < ring.length - 1; i++) {
        edges.push([ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]]);
        bx0 = Math.min(bx0, ring[i][0]);
        by0 = Math.min(by0, ring[i][1]);
        bx1 = Math.max(bx1, ring[i][0]);
        by1 = Math.max(by1, ring[i][1]);
      }
  const runs: Array<{ pts: Pt[]; src: number[]; capA: boolean; capB: boolean }> = [];
  let cur: { pts: Pt[]; src: number[]; capA: boolean; capB: boolean } | null = null;
  const push = (p: Pt, fi: number) => {
    if (!cur) cur = { pts: [], src: [], capA: fi === 0, capB: false };
    const last = cur.pts[cur.pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) {
      cur.pts.push(p);
      cur.src.push(fi);
    }
  };
  const close = (end: boolean) => {
    if (cur && cur.pts.length >= 2) {
      cur.capB = end;
      runs.push(cur);
    }
    cur = null;
  };
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, y0] = line[i];
    const [x1, y1] = line[i + 1];
    const ts: number[] = [0, 1];
    const sx0 = Math.min(x0, x1);
    const sx1 = Math.max(x0, x1);
    const sy0 = Math.min(y0, y1);
    const sy1 = Math.max(y0, y1);
    if (!(sx1 < bx0 || sx0 > bx1 || sy1 < by0 || sy0 > by1)) {
      for (const [ex0, ey0, ex1, ey1] of edges) {
        if (Math.max(ex0, ex1) < sx0 || Math.min(ex0, ex1) > sx1 || Math.max(ey0, ey1) < sy0 || Math.min(ey0, ey1) > sy1) continue;
        const dx = x1 - x0;
        const dy = y1 - y0;
        const ex = ex1 - ex0;
        const ey = ey1 - ey0;
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((ex0 - x0) * ey - (ey0 - y0) * ex) / den;
        const u = ((ex0 - x0) * dy - (ey0 - y0) * dx) / den;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
      }
    }
    ts.sort((a, b) => a - b);
    for (let k = 0; k < ts.length - 1; k++) {
      const ta = ts[k];
      const tb = ts[k + 1];
      if (tb - ta < 1e-9) continue;
      const tm = (ta + tb) / 2;
      const inside = insideMP(clip, x0 + (x1 - x0) * tm, y0 + (y1 - y0) * tm);
      if (inside) {
        push([x0 + (x1 - x0) * ta, y0 + (y1 - y0) * ta], i + ta);
        push([x0 + (x1 - x0) * tb, y0 + (y1 - y0) * tb], i + tb);
      } else if (cur) {
        close(false);
      }
    }
  }
  close(true);
  return runs;
}
