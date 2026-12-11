/**
 * The crayon and ballpoint painter. Scenes describe their drawing in scene units
 * (the square from -800 to 800 on both axes, y pointing down); the painter turns
 * that into wax crayon hatching with paper tooth and wobbly blue ballpoint lines.
 *
 * A scene is split into layers at different depths. The same scene is drawn
 * several times: once dry, to measure its layers, then once per level of detail.
 * Every mark is numbered in the order the scene makes it, so the random seeds,
 * and the drawing-in order kept in a small map beside each layer, are the same in
 * every pass. The paper grain is defined in scene units, so every level of detail
 * shows the same tooth and switching level while zooming does not pop.
 */
import { Pt, bbox, resample, smooth } from './geom';
import { INK, Ink, hexToRgb, shade } from './palette';
import { Rng, TAU, clamp, hashKeys, rng, seeded } from './rng';
import { SpriteSpec, spriteRoughBox } from '../render/sprite';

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
  /**
   * How much the shape is modelled by the drawing's light: lighter strokes on the
   * side facing the light, denser ones and a cross pass on the side away from it
   * (0 flat; default 0.6 for single-colour shapes wider than 50 units).
   */
  lit?: number;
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

/** Rigid motion of a whole layer, played by the compositor. */
export interface Anim {
  /** Pivot for rotation, in scene units. */
  pivot: Pt;
  /** Rocking: amplitude (radians), period (seconds), phase (0..1). */
  rot?: [number, number, number];
  /**
   * Bending instead of turning stiffly: the rocking grows from nothing at the pivot
   * to all of it this many units away, so an arm, a stem or a tail curves along its
   * length (stroke engine; the raster fallback turns the layer whole).
   */
  bend?: number;
  /** Continuous turning, radians per second. */
  spin?: number;
  /** Swaying: amplitude x, amplitude y (scene units), period (s), phase (0..1). */
  move?: [number, number, number, number];
  /**
   * Wandering: like move, but along an unrepeating path made of several slow
   * harmonics, for things that drift (insects, leaves, dust, smoke).
   */
  wander?: [number, number, number, number];
  /** Shown only for a moment every so often (eyelids): period (s), phase (0..1). */
  blink?: [number, number];
  /** Fading slowly in and out (fireflies, dust in a sunbeam): period (s), phase (0..1), lowest opacity. */
  pulse?: [number, number, number];
  /** Eyes: the layer leans up to r units toward the pointer from the point at. */
  look?: { at: Pt; r: number };
  /** Layers of one puppet share a group: a tap on it sets them all off together. */
  group?: string;
  /**
   * How a tap is taken: true hides the layer for a moment (a snail pulling in its
   * head), false leaves it still. Unset: the usual burst of what the layer does.
   */
  shy?: boolean;
}

/** Where a tap sets a puppet off, in the units of the layer it was drawn in. */
export interface Hot {
  group: string;
  shape: Pt[];
  rho: number;
}

export interface LayerOpts {
  /**
   * Depth. 1 is the plane of the portal; below 1 is further away and zooms more
   * slowly, above 1 is closer and flies past the camera.
   */
  rho?: number;
  /** Covers the portal and is rubbed out stroke by stroke as the camera arrives. */
  veil?: boolean;
  /** Range of the zoom (0..1) over which a veil is rubbed out. */
  undraw?: [number, number];
  /** Range of the parent's zoom over which this layer draws itself in. */
  draw?: [number, number];
  /**
   * Range of this drawing's own zoom (0..1) over which the layer draws itself in:
   * something that is not there when the drawing is first seen and comes into
   * view, stroke by stroke, as the camera moves in (and goes again on the way back).
   */
  enter?: [number, number];
  anim?: Anim;
  /** A near layer that stays to the end of the step instead of fading. */
  hold?: boolean;
  /** An animated character sprite sheet drawn directly by the compositor. */
  sprite?: SpriteSpec;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LayerSpec {
  name: string;
  rho: number;
  /** Drawn after the portal, over the nested drawing. */
  front: boolean;
  veil: boolean;
  undraw: [number, number];
  draw: [number, number] | null;
  enter: [number, number] | null;
  anim: Anim | null;
  hold: boolean;
  /** Optional sprite sheet drawn directly by the compositor instead of vector marks. */
  sprite: SpriteSpec | null;
  /** Bounds of everything drawn in the layer, or null if it is empty. */
  box: Box | null;
  /** Number of marks, for the drawing-in order. */
  count: number;
}

/** Where one layer is rasterised in a render pass. */
export interface Target {
  ctx: Ctx2D;
  view: View;
  px: number;
  /** Low-resolution maps: drawing order (birth) and wind / glow. */
  birth?: Ctx2D;
  fx?: Ctx2D;
  /** Aux pixels per scene unit, so thin lines still cover a texel. */
  auxPx?: number;
}

interface LayerState {
  spec: LayerSpec;
  target: Target | null;
  idx: number;
  /** When the layer got its first mark: layers composite in that order. */
  order: number;
}

/** Each mark sweeps over this share of its layer's drawing-in time. */
export const SWEEP = 0.06;

const maskCache = new Map<number, AnyCanvas[]>();

/**
 * What scenes and the kit may call: the raster painter and the stroke painter both
 * implement it, so every drawing works with either engine.
 */
export interface Painter {
  /** Direction the drawing's light comes from (unit vector, y down): shadows fall the other way. */
  readonly lightDir: Pt;
  readonly layerName: string;
  readonly layerRho: number;
  readonly layerAnim: Anim | null;
  layer(name: string, o?: LayerOpts): this;
  portal(): void;
  wind(amount: number): void;
  glow(amount: number): void;
  with(o: { wind?: number; glow?: number }, fn: () => void): void;
  wax(pts: Pt[], color: string, o?: { w?: number; p?: number; hand?: number; alpha?: number; seed?: string | number }): void;
  fill(shape: Pt[], color: string, o?: WaxOpts): void;
  bands(shape: Pt[], stops: Stop[], o?: WaxOpts & { axis?: number }): void;
  rings(
    cx: number,
    cy: number,
    stops: Array<{ r: number; color: string }>,
    o?: { w?: number; p?: number; a0?: number; a1?: number; len?: number; clip?: Pt[]; seed?: string | number }
  ): void;
  glaze(shape: Pt[], color: string, alpha: number): void;
  light(cx: number, cy: number, r: number, color: string, alpha: number): void;
  spot(x: number, y: number, r: number, color: string, p?: number): void;
  pen(pts: Pt[], o?: PenOpts): void;
  outline(shape: Pt[], o?: PenOpts): void;
  hatch(shape: Pt[], o?: { angle?: number; gap?: number; ink?: Ink | string; w?: number; p?: number; len?: number }): void;
  dot(x: number, y: number, r: number, ink?: Ink | string, alpha?: number): void;
  text(
    str: string,
    x: number,
    y: number,
    o?: { size?: number; ink?: Ink | string; rot?: number; align?: CanvasTextAlign; font?: string; alpha?: number; weight?: number }
  ): void;
  /** Marks a shape a tap sets the layers of a group off from (a person, an animal). */
  hot(group: string, shape: Pt[]): void;
  /** Filled grid cells, each in its own colour (used for pictures made of cells). */
  cells(cells: Array<{ x: number; y: number; w: number; h: number; color: string }>, box: Box, sweepAngle?: number): void;
  clip(shape: Pt[], fn: () => void): void;
}

export class RasterPainter implements Painter {
  /** The raster fallback keeps the default light, from the upper left. */
  readonly lightDir: Pt = [-0.6, -0.8];
  /** Context of the layer being drawn. Only valid while a mark is rasterised. */
  ctx!: Ctx2D;
  /** Device pixels per scene unit at this level of detail. */
  px = 1;
  view: View = { x0: -820, y0: -820, x1: 820, y1: 820 };
  private readonly makeCanvas: MakeCanvas;
  private masks: AnyCanvas[] = [];
  private patterns = new Map<string, CanvasPattern>();
  private salt = 0;
  private readonly dry: boolean;
  private readonly targetOf: ((spec: LayerSpec) => Target | null) | null;
  private readonly states = new Map<string, LayerState>();
  private cur!: LayerState;
  private afterPortal = false;
  private marked = 0;
  private windAmt = 0;
  private glowAmt = 0;
  private clipBoxes: Box[] = [];
  /** Shapes a tap reacts to. */
  readonly hots: Hot[] = [];
  /** Layer counts from a dry run, so the drawing-in order is the same in every pass. */
  private readonly counts: Map<string, number> | null;

  /**
   * dry: only measure (layers, bounds, mark counts). Otherwise targetOf says where
   * each layer goes, or null to skip it in this pass.
   */
  constructor(makeCanvas: MakeCanvas, mode: { dry: true } | { targetOf: (spec: LayerSpec) => Target | null; counts: Map<string, number> }) {
    this.makeCanvas = makeCanvas;
    this.dry = 'dry' in mode;
    this.targetOf = 'dry' in mode ? null : mode.targetOf;
    this.counts = 'dry' in mode ? null : mode.counts;
    this.layer('main');
  }

  /** Name of the layer being drawn. */
  get layerName(): string {
    return this.cur.spec.name;
  }

  /** Depth of the layer being drawn. */
  get layerRho(): number {
    return this.cur.spec.rho;
  }
  get layerAnim(): Anim | null {
    return this.cur.spec.anim;
  }

  /** Layers in compositing order. */
  get layers(): LayerSpec[] {
    return [...this.states.values()].sort((a, b) => a.order - b.order).map((s) => s.spec);
  }

  // ---------------------------------------------------------------- layers

  /** Switches to (or back to) a layer. Layers composite in the order they get their first mark. */
  layer(name: string, o: LayerOpts = {}): this {
    let st = this.states.get(name);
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
      st = { spec, target: null, idx: 0, order: o.sprite ? this.marked++ : Infinity };
      if (!this.dry && this.targetOf) st.target = this.targetOf(spec);
      this.states.set(name, st);
    }
    this.cur = st;
    if (st.target) {
      this.ctx = st.target.ctx;
      if (st.target.px !== this.px || !this.masks.length) {
        this.px = st.target.px;
        this.masks = this.masksFor(this.px);
        this.patterns = new Map();
      }
      this.view = st.target.view;
    }
    return this;
  }

  hot(group: string, shape: Pt[]): void {
    this.hots.push({ group, shape, rho: this.cur.spec.rho });
  }

  /** Layers opened after this call are drawn over the nested drawing. */
  portal(): void {
    this.afterPortal = true;
  }

  /** How much the following marks sway in the wind (0 = still, 1 = a lot). */
  wind(amount: number): void {
    this.windAmt = clamp(amount, 0, 1);
  }

  /** How much the following marks flicker like a flame (0..1). */
  glow(amount: number): void {
    this.glowAmt = clamp(amount, 0, 1);
  }

  /** Runs fn with wind (and optionally glow) set, then restores the previous values. */
  with(o: { wind?: number; glow?: number }, fn: () => void): void {
    const w = this.windAmt;
    const g = this.glowAmt;
    if (o.wind !== undefined) this.wind(o.wind);
    if (o.glow !== undefined) this.glow(o.glow);
    fn();
    this.windAmt = w;
    this.glowAmt = g;
  }

  /**
   * Every mark calls this first. It numbers the mark (so the drawing-in order is
   * the same at every level of detail), records bounds during a dry run, and
   * returns the mark's number if it should be rasterised now, or -1.
   */
  private begin(b: Box, margin: number): number {
    const st = this.cur;
    const idx = st.idx++;
    if (st.order === Infinity) st.order = this.marked++;
    if (this.dry) {
      let g: Box = { x0: b.x0 - margin, y0: b.y0 - margin, x1: b.x1 + margin, y1: b.y1 + margin };
      const c = this.clipBoxes[this.clipBoxes.length - 1];
      if (c) g = { x0: Math.max(g.x0, c.x0), y0: Math.max(g.y0, c.y0), x1: Math.min(g.x1, c.x1), y1: Math.min(g.y1, c.y1) };
      st.spec.count = st.idx;
      if (g.x1 <= g.x0 || g.y1 <= g.y0) return -1;
      const bx = st.spec.box;
      st.spec.box = bx ? { x0: Math.min(bx.x0, g.x0), y0: Math.min(bx.y0, g.y0), x1: Math.max(bx.x1, g.x1), y1: Math.max(bx.y1, g.y1) } : g;
      return -1;
    }
    if (!st.target || !this.visible(b, margin)) return -1;
    return idx;
  }

  /** Birth (drawing order, 0..1) of a mark and the end of its sweep. */
  private births(idx: number): [number, number] {
    const n = Math.max(1, this.counts?.get(this.cur.spec.name) ?? this.cur.idx);
    const sw = SWEEP * n + 1;
    return [idx / (n + sw), (idx + sw) / (n + sw)];
  }

  /**
   * Marks the side maps: `paint` draws the mark's shape with the current fill and
   * stroke styles, grown by `pad`; the drawing-in sweep runs from a to b.
   */
  private mark(idx: number, a: Pt | null, b: Pt | null, paint: (c: Ctx2D, pad: number) => void): void {
    const t = this.cur.target;
    if (!t || idx < 0) return;
    if (t.birth) {
      const [b0, b1] = this.births(idx);
      const bc = t.birth;
      bc.save();
      if (a && b && (a[0] !== b[0] || a[1] !== b[1])) {
        const g = bc.createLinearGradient(a[0], a[1], b[0], b[1]);
        g.addColorStop(0, grey(b0));
        g.addColorStop(1, grey(b1));
        bc.fillStyle = g;
        bc.strokeStyle = g;
      } else {
        bc.fillStyle = grey(b0);
        bc.strokeStyle = grey(b0);
      }
      paint(bc, 0.8 / (t.auxPx ?? 1));
      bc.restore();
    }
    if (t.fx && (this.windAmt > 0 || this.glowAmt > 0)) {
      const fc = t.fx;
      fc.save();
      const col = `rgb(${Math.round(this.windAmt * 255)},${Math.round(this.glowAmt * 255)},0)`;
      fc.fillStyle = col;
      fc.strokeStyle = col;
      paint(fc, 6 + this.windAmt * 16);
      fc.restore();
    }
  }

  private masksFor(px: number): AnyCanvas[] {
    const key = Math.round(px * 1000) / 1000;
    let m = maskCache.get(key);
    if (!m) {
      m = this.buildMasks(key);
      maskCache.set(key, m);
      if (maskCache.size > 16) maskCache.delete(maskCache.keys().next().value!);
    }
    return m;
  }

  // ---------------------------------------------------------------- paper & grain

  private buildMasks(px: number): AnyCanvas[] {
    const S = GRAIN_SIZE;
    const out: AnyCanvas[] = [];
    // Periodic value noise so the 256 px tile repeats without seams: a cold-press cotton tooth.
    const octaves = [
      { cell: 2.8, amp: 0.42 },
      { cell: 1.05, amp: 0.36 },
      { cell: 0.42, amp: 0.22 },
    ].map((o, i) => {
      const period = clamp(Math.round(S / Math.max(1, o.cell * px)), 4, S);
      const R = seeded(hashKeys(['grain', i]));
      const lattice = new Float32Array(period * period);
      for (let k = 0; k < lattice.length; k++) lattice[k] = R();
      return { period, amp: o.amp, lattice };
    });
    const field = new Float32Array(S * S);
    const weaveFreq = clamp(Math.round(S / Math.max(2.0, 2.5 * px)), 20, 96);
    for (let j = 0; j < S; j++) {
      const wy = Math.sin((j / S) * weaveFreq * TAU);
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
        // Cold-press cotton dimples blended with subtle linen tooth
        const wx = Math.sin((i / S) * weaveFreq * TAU);
        const weave = 0.5 + 0.5 * (wx * 0.52 + wy * 0.48 + 0.38 * wx * wy);
        field[j * S + i] = v * 0.82 + weave * 0.18;
      }
    }
    // Three wax pressures: light dry-scumble leaves generous paper pits, heavy packs rich pigment.
    for (const th of [0.51, 0.41, 0.31]) {
      const cv = this.makeCanvas(S, S);
      const cx = cv.getContext('2d') as Ctx2D;
      const img = cx.createImageData(S, S);
      for (let k = 0; k < S * S; k++) {
        const a = clamp((field[k] - (th - 0.075)) / 0.15, 0, 1);
        img.data[k * 4] = 255;
        img.data[k * 4 + 1] = 255;
        img.data[k * 4 + 2] = 255;
        img.data[k * 4 + 3] = Math.round(a * 255);
      }
      cx.putImageData(img, 0, 0);
      out.push(cv);
    }
    return out;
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

  private next(seed?: string | number): Rng {
    this.salt++;
    return rng('stroke', this.salt, seed ?? '');
  }

  private visible(b: Box, margin = 0): boolean {
    const v = this.view;
    return !(b.x1 + margin < v.x0 || b.x0 - margin > v.x1 || b.y1 + margin < v.y0 || b.y0 - margin > v.y1);
  }

  // ---------------------------------------------------------------- wax crayon

  /** A single crayon stroke along a polyline with waxy grain and dry side-drag. */
  wax(pts: Pt[], color: string, o: { w?: number; p?: number; hand?: number; alpha?: number; seed?: string | number } = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    const w = o.w ?? 10;
    const idx = this.begin(bbox(pts), w);
    if (idx < 0) return;
    const hand = o.hand ?? 1;
    const line = hand > 0 ? wobblePath(resample(pts, Math.max(4, w * 0.75)), hand * w * 0.13, R) : pts;
    const { ctx } = this;
    const baseAlpha = o.alpha ?? 1;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = w;
    ctx.globalAlpha = baseAlpha;
    const p = o.p ?? 0.9;
    ctx.strokeStyle = this.placePattern(this.pattern(color, p), R);
    ctx.beginPath();
    tracePath(ctx, line);
    ctx.stroke();
    // Blunt crayon side-drag: a dry granular whisper along one edge
    if (w >= 3.2 && line.length >= 2) {
      const side = (R() < 0.5 ? -1 : 1) * w * 0.24;
      const drag = offsetLine(line, side);
      ctx.strokeStyle = this.placePattern(this.pattern(shade(color, (R() - 0.5) * 0.12), Math.min(0.55, p * 0.6)), R);
      ctx.lineWidth = w * 0.68;
      ctx.globalAlpha = baseAlpha * 0.55;
      ctx.beginPath();
      tracePath(ctx, drag);
      ctx.stroke();
    }
    if (p > 0.92) {
      ctx.strokeStyle = this.placePattern(this.pattern(color, p), R);
      ctx.lineWidth = w * 0.66;
      ctx.globalAlpha = baseAlpha * 0.9;
      ctx.beginPath();
      tracePath(ctx, line);
      ctx.stroke();
    }
    ctx.restore();
    this.mark(idx, pts[0], pts[pts.length - 1], (c, pad) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = w + pad * 2;
      c.beginPath();
      tracePath(c, line);
      c.stroke();
    });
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
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    const b = bbox(shape);
    const w = o.w ?? 14;
    const idx = this.begin(b, w * 0.55);
    if (idx < 0) return;
    const { ctx } = this;
    const p = o.p ?? 0.9;
    const path = toPath(shape);
    ctx.save();
    ctx.clip(path);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const under = o.under ?? 0.44;
    if (under > 0) {
      if (stops.length === 1) {
        // Soft pigment wash + textured crayon tooth base so paper grain breathes through
        ctx.globalAlpha = under * 0.56;
        ctx.fillStyle = stops[0].color;
        ctx.fill(path);
        ctx.globalAlpha = Math.min(1, under * 0.72);
        ctx.fillStyle = this.placePattern(this.pattern(stops[0].color, 0.82), R);
        ctx.fill(path);
      } else {
        const ax = ((o.axis ?? 90) * Math.PI) / 180;
        const { t0, t1 } = project(b, Math.cos(ax), Math.sin(ax));
        const cxm = (b.x0 + b.x1) / 2;
        const cym = (b.y0 + b.y1) / 2;
        const mid = (t0 + t1) / 2;
        const ux = Math.cos(ax);
        const uy = Math.sin(ax);
        const g = ctx.createLinearGradient(cxm + ux * (t0 - mid), cym + uy * (t0 - mid), cxm + ux * (t1 - mid), cym + uy * (t1 - mid));
        for (const s of stops) g.addColorStop(clamp(s.t, 0, 1), s.color);
        ctx.globalAlpha = under * 0.82;
        ctx.fillStyle = g;
        ctx.fill(path);
      }
      ctx.globalAlpha = 1;
    }

    const passes = o.passes ?? 2;
    const vary = o.vary ?? 0.085;
    const baseAngle = o.angle ?? 18 + R() * 20;
    const axis = ((o.axis ?? 90) * Math.PI) / 180;
    const gax = Math.cos(axis);
    const gay = Math.sin(axis);
    const gproj = project(b, gax, gay);

    for (let pass = 0; pass < passes + (o.cross ? 1 : 0); pass++) {
      const isCross = o.cross && pass === passes;
      const ang = ((baseAngle + (isCross ? 62 + R() * 20 : (R() - 0.5) * 16)) * Math.PI) / 180;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const nx = -dy;
      const ny = dx;
      const pn = project(b, nx, ny);
      const pd = project(b, dx, dy);
      const gap = w * (o.gap ?? 0.68) * (isCross ? 1.42 : 1);
      const buckets = new Map<string, Pt[][]>();
      const len = o.len ?? 0;
      for (let t = pn.t0 - w * 0.5 + R() * gap; t < pn.t1 + w * 0.5; t += gap * (0.72 + R() * 0.54)) {
        const s0 = pd.t0 - w;
        const s1 = pd.t1 + w;
        // break long lines into dashes so big areas read as hand hatching
        const segs: Array<[number, number]> = [];
        if (len > 0) {
          let s = s0 - R() * len;
          while (s < s1) {
            const l = len * (0.55 + R() * 0.85);
            segs.push([s, s + l]);
            s += l + w * (R() < 0.34 ? 0.55 + R() : -0.18);
          }
        } else {
          segs.push([s0, s1]);
        }
        for (const [a, c] of segs) {
          const ax0 = nx * t + dx * a;
          const ay0 = ny * t + dy * a;
          const ax1 = nx * t + dx * c;
          const ay1 = ny * t + dy * c;
          const bend = (R() - 0.5) * w * 1.05;
          const mx = (ax0 + ax1) / 2 + nx * bend;
          const my = (ay0 + ay1) / 2 + ny * bend;
          let color = stops[0].color;
          if (stops.length > 1) {
            const gt = (mx * gax + my * gay - gproj.t0) / Math.max(1e-6, gproj.t1 - gproj.t0);
            color = pickStop(stops, gt + (R() - 0.5) * 0.1, R);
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
      ctx.lineWidth = w * (isCross ? 0.72 : pass === 0 ? 1.02 : 0.8);
      ctx.globalAlpha = isCross ? 0.52 : pass === 0 ? 0.9 : 0.78;
      for (const [key, lines] of buckets) {
        const [color, v] = key.split('|');
        const c = vary > 0 ? shade(color, (v === '0' ? 1 : -1) * vary * (pass % 2 === 0 ? 1.2 : 0.78)) : color;
        ctx.strokeStyle = this.placePattern(this.pattern(c, isCross ? p * 0.62 : p * (pass === 0 ? 0.9 : 0.72)), R);
        ctx.beginPath();
        for (const [s, m, e] of lines) {
          ctx.moveTo(s[0], s[1]);
          ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // Soft dry-wax edge kiss so filled shapes don't look razor-clipped like digital vectors
    const spanW = b.x1 - b.x0;
    const spanH = b.y1 - b.y0;
    if (o.edge === undefined && stops.length === 1 && spanW >= 14 && spanH >= 14 && spanW < 1100 && spanH < 1100) {
      const ew = clamp(w * 0.28, 1.8, 3.6);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = ew;
      ctx.globalAlpha = 0.58;
      ctx.strokeStyle = this.placePattern(this.pattern(stops[0].color, 0.55), R);
      ctx.stroke(path);
      ctx.restore();
    }

    // colouring in sweeps across the hatch lines, the way a hand lays them
    const ang = (baseAngle * Math.PI) / 180;
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const half = (Math.abs(nx) * (b.x1 - b.x0) + Math.abs(ny) * (b.y1 - b.y0)) / 2;
    this.mark(idx, [cx - nx * half, cy - ny * half], [cx + nx * half, cy + ny * half], (c, pad) => {
      c.fill(path);
      if (pad > 0) {
        c.lineWidth = pad * 2;
        c.lineJoin = 'round';
        c.stroke(path);
      }
    });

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
    const idx = this.begin({ x0: cx - r1, y0: cy - r1, x1: cx + r1, y1: cy + r1 }, w);
    if (idx < 0) return;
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
    // the halo is coloured in from the centre outwards
    this.mark(idx, null, null, (c, pad) => {
      const birth = c === this.cur.target?.birth;
      if (birth) {
        const [b0, b1] = this.births(idx);
        const rg = c.createRadialGradient(cx, cy, Math.max(0, r0 - w), cx, cy, r1 + w);
        rg.addColorStop(0, grey(b0));
        rg.addColorStop(1, grey(b1));
        c.fillStyle = rg;
      }
      c.beginPath();
      c.arc(cx, cy, r1 + w * 0.5 + pad, a0, a1);
      c.arc(cx, cy, Math.max(0.1, r0 - w * 0.5 - pad), a1, a0, true);
      c.closePath();
      c.fill();
    });
  }

  /** Translucent pigment wash softly absorbed into the paper tooth (glows, shadows, glazes). */
  glaze(shape: Pt[], color: string, alpha: number): void {
    const R = this.next();
    const idx = this.begin(bbox(shape), 0);
    if (idx < 0) return;
    const { ctx } = this;
    const path = toPath(shape);
    ctx.save();
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.globalAlpha = Math.min(1, alpha * 0.42);
    ctx.fillStyle = this.placePattern(this.pattern(color, 0.75), R);
    ctx.fill(path);
    ctx.restore();
    this.mark(idx, null, null, (c) => c.fill(path));
  }

  /** Soft radial light (lamp light, sunbeams on a wall). */
  light(cx: number, cy: number, r: number, color: string, alpha: number): void {
    this.next();
    const idx = this.begin({ x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r }, 0);
    if (idx < 0) return;
    const { ctx } = this;
    const [rr, gg, bb] = hexToRgb(color);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rr},${gg},${bb},${alpha})`);
    g.addColorStop(0.28, `rgba(${rr},${gg},${bb},${(alpha * 0.68).toFixed(4)})`);
    g.addColorStop(0.58, `rgba(${rr},${gg},${bb},${(alpha * 0.28).toFixed(4)})`);
    g.addColorStop(0.82, `rgba(${rr},${gg},${bb},${(alpha * 0.07).toFixed(4)})`);
    g.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    // lights only matter to the glow map; they come on with what is under them
    const t = this.cur.target;
    if (t?.fx && this.glowAmt > 0) {
      t.fx.save();
      t.fx.fillStyle = `rgb(0,${Math.round(this.glowAmt * 255)},0)`;
      t.fx.beginPath();
      t.fx.arc(cx, cy, r * 0.7, 0, TAU);
      t.fx.fill();
      t.fx.restore();
    }
  }

  /** Crayon dot. */
  spot(x: number, y: number, r: number, color: string, p = 0.95): void {
    const R = this.next();
    const idx = this.begin({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, 0);
    if (idx < 0) return;
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = this.placePattern(this.pattern(color, p), R);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.85 + R() * 0.3), R() * 3, 0, TAU);
    ctx.fill();
    ctx.restore();
    this.mark(idx, null, null, (c, pad) => {
      c.beginPath();
      c.arc(x, y, r + pad, 0, TAU);
      c.fill();
    });
  }

  // ---------------------------------------------------------------- ballpoint

  /**
   * A crayon line: pressure swells and fades along it, the ends taper, the wax
   * catches on the paper grain, and a second, lighter pass rides beside the first
   * the way a blunt crayon leaves a ragged double edge.
   */
  pen(pts: Pt[], o: PenOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    const w = (o.w ?? 2.4) * LINE_SCALE;
    const idx = this.begin(bbox(pts), w + 4);
    if (idx < 0) return;
    const color = inkOf(o.ink, INK.line);
    let line = o.smooth ? smooth(pts, o.closed, o.smooth) : pts;
    if (o.closed) line = line.concat([line[0]]);
    const wob = o.wobble ?? 1;
    line = resample(line, Math.max(2.5, w * 1.1));
    if (wob > 0) line = wobblePath(line, wob * (0.45 + w * 0.06), R);
    const n = line.length;
    const pr = o.p ?? 0.9;
    const ph = R() * TAU;
    const press = (i: number): number => {
      const t = i / Math.max(1, n - 1);
      const swell = 0.84 + 0.16 * Math.sin(ph + i * 0.23) + 0.08 * Math.sin(ph * 1.7 + i * 0.61);
      const taper = o.closed ? 1 : Math.min(1, 0.4 + t * 5, 0.4 + (1 - t) * 5);
      return swell * taper;
    };
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // a soft core keeps thin lines legible where the grain would break them up
    ctx.strokeStyle = color;
    ctx.globalAlpha = pr * 0.38;
    ctx.lineWidth = w * 0.42;
    ctx.beginPath();
    tracePath(ctx, line);
    ctx.stroke();
    // the waxy body, in short runs so the pressure can change along the line
    const step = Math.max(3, Math.round(5 + R() * 3));
    const heavy = this.placePattern(this.pattern(color, 1.1), R);
    ctx.strokeStyle = heavy;
    ctx.globalAlpha = Math.min(1, pr * 1.08);
    for (let i = 0; i < n - 1; i += step) {
      const j = Math.min(n - 1, i + step);
      ctx.lineWidth = w * press((i + j) / 2);
      ctx.beginPath();
      tracePath(ctx, line.slice(i, j + 1));
      ctx.stroke();
    }
    // the ragged second pass beside it
    const side = (R() < 0.5 ? -1 : 1) * w * 0.32;
    const off = offsetLine(line, side);
    ctx.strokeStyle = this.placePattern(this.pattern(color, 0.7), R);
    ctx.globalAlpha = pr * 0.7;
    ctx.lineWidth = w * 0.55;
    ctx.beginPath();
    tracePath(ctx, off.slice(Math.floor(n * R() * 0.15), n - Math.floor(n * R() * 0.15)));
    ctx.stroke();
    ctx.restore();
    // a closed outline is traced around; an open line from its first point
    const b = bbox(line);
    const a: Pt = o.closed ? [b.x0, (b.y0 + b.y1) / 2] : line[0];
    const e: Pt = o.closed ? [b.x1, (b.y0 + b.y1) / 2] : line[line.length - 1];
    this.mark(idx, a, e, (c, pad) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = w + pad * 2;
      c.beginPath();
      tracePath(c, line);
      c.stroke();
    });
  }

  outline(shape: Pt[], o: PenOpts = {}): void {
    this.pen(shape, { ...o, closed: true });
  }

  /** Ballpoint hatching clipped to a shape. */
  hatch(shape: Pt[], o: { angle?: number; gap?: number; ink?: Ink | string; w?: number; p?: number; len?: number } = {}): void {
    const R = this.next();
    const b = bbox(shape);
    const idx = this.begin(b, 2);
    if (idx < 0) return;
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
    const path = toPath(shape);
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = this.placePattern(this.pattern(inkOf(o.ink, INK.line), 1.1), R);
    ctx.lineWidth = (o.w ?? 1.6) * LINE_SCALE;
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
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const half = (Math.abs(nx) * (b.x1 - b.x0) + Math.abs(ny) * (b.y1 - b.y0)) / 2;
    this.mark(idx, [cx - nx * half, cy - ny * half], [cx + nx * half, cy + ny * half], (c) => c.fill(path));
  }

  dot(x: number, y: number, r: number, ink: Ink | string = 'line', alpha = 0.95): void {
    const R = this.next();
    const idx = this.begin({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, 0);
    if (idx < 0) return;
    const { ctx } = this;
    const color = inkOf(ink, INK.line);
    ctx.save();
    // a crayon dab: a soft round core, then the waxy grain over it, never a perfect disc
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.86, r * (0.8 + R() * 0.12), R() * 3, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.placePattern(this.pattern(color, 1.1), R);
    ctx.beginPath();
    ctx.ellipse(x + (R() - 0.5) * r * 0.1, y + (R() - 0.5) * r * 0.1, r * (1 + R() * 0.08), r * (0.92 + R() * 0.1), R() * 3, 0, TAU);
    ctx.fill();
    ctx.restore();
    this.mark(idx, null, null, (c, pad) => {
      c.beginPath();
      c.arc(x, y, r + pad, 0, TAU);
      c.fill();
    });
  }


  /** Hand lettering. It is written in from the first letter to the last. */
  /**
   * Hand-lettered text: each letter sits a little off the line, leans its own way
   * and is filled with crayon over a soft core, so nothing reads as typeset.
   */
  text(
    str: string,
    x: number,
    y: number,
    o: { size?: number; ink?: Ink | string; rot?: number; align?: CanvasTextAlign; font?: string; alpha?: number; weight?: number } = {}
  ): void {
    const R = this.next();
    const size = o.size ?? 28;
    const approxW = str.length * size * 0.6;
    const idx = this.begin({ x0: x - approxW, y0: y - size, x1: x + approxW, y1: y + size }, 0);
    if (idx < 0) return;
    const { ctx } = this;
    const family = o.font ?? (size < 26 ? "'Patrick Hand', Caveat, cursive" : "Caveat, 'Patrick Hand', cursive");
    const font = `${o.weight ?? 600} ${size}px ${family}`;
    const align = o.align ?? 'center';
    const color = inkOf(o.ink, INK.line);
    const alpha = o.alpha ?? 0.95;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chars = [...str];
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const track = size * 0.012;
    const tw = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, chars.length - 1);
    const left = align === 'center' ? -tw / 2 : align === 'right' || align === 'end' ? -tw : 0;
    // a gentle drift of the baseline along the word, as a hand writes
    const drift = (R() - 0.5) * 0.05;
    const wave = R() * TAU;
    const glyphs = chars.map((ch, i) => {
      const cx = left + widths.slice(0, i).reduce((a, b) => a + b, 0) + track * i + widths[i] / 2;
      return {
        ch,
        cx,
        cy: cx * drift + Math.sin(wave + i * 0.9) * size * 0.035 + (R() - 0.5) * size * 0.04,
        rot: (R() - 0.5) * 0.12,
        k: 0.95 + R() * 0.1,
      };
    });
    const paint = (style: string | CanvasPattern, a: number, dx: number, dy: number) => {
      ctx.fillStyle = style;
      ctx.globalAlpha = a;
      for (const g of glyphs) {
        if (g.ch === ' ') continue;
        ctx.save();
        ctx.translate(g.cx + dx, g.cy + dy);
        ctx.rotate(g.rot);
        ctx.scale(g.k, g.k);
        ctx.fillText(g.ch, 0, 0);
        ctx.restore();
      }
    };
    paint(color, alpha * 0.45, 0, 0);
    paint(this.placePattern(this.pattern(color, 1.1), R), alpha, 0, 0);
    paint(this.placePattern(this.pattern(color, 0.7), R), alpha * 0.55, size * 0.025, size * 0.018);
    ctx.restore();
    const rot = o.rot ?? 0;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const at = (u: number): Pt => [x + cs * u, y + sn * u];
    this.mark(idx, at(left), at(left + tw), (c, pad) => {
      c.save();
      c.translate(x, y);
      if (rot) c.rotate(rot);
      c.fillRect(left - pad, -size * 0.6 - pad, tw + pad * 2, size * 1.2 + pad * 2);
      c.restore();
    });
  }

  cells(cells: Array<{ x: number; y: number; w: number; h: number; color: string }>, box: Box, sweepAngle = 0): void {
    this.custom(
      box,
      (ctx) => {
        for (const c of cells) {
          ctx.fillStyle = c.color;
          ctx.fillRect(c.x, c.y, c.w, c.h);
        }
      },
      sweepAngle
    );
  }

  custom(box: Box, fn: (ctx: Ctx2D) => void, sweepAngle = 0): void {
    this.next();
    const idx = this.begin(box, 0);
    if (idx < 0) return;
    this.ctx.save();
    fn(this.ctx);
    this.ctx.restore();
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const ux = Math.cos(sweepAngle);
    const uy = Math.sin(sweepAngle);
    const half = (Math.abs(ux) * (box.x1 - box.x0) + Math.abs(uy) * (box.y1 - box.y0)) / 2;
    this.mark(idx, [cx - ux * half, cy - uy * half], [cx + ux * half, cy + uy * half], (c) => c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0));
  }

  /** Runs drawing calls clipped to a shape. */
  clip(shape: Pt[], fn: () => void): void {
    const b = bbox(shape);
    const top = this.clipBoxes[this.clipBoxes.length - 1];
    this.clipBoxes.push(top ? { x0: Math.max(b.x0, top.x0), y0: Math.max(b.y0, top.y0), x1: Math.min(b.x1, top.x1), y1: Math.min(b.y1, top.y1) } : b);
    const t = this.cur.target;
    const ctxs = t ? [t.ctx, t.birth, t.fx].filter((c): c is Ctx2D => !!c) : [];
    const path = toPath(shape);
    for (const c of ctxs) {
      c.save();
      c.clip(path);
    }
    const layerAtStart = this.cur;
    fn();
    // restore on the contexts of the layer we clipped, even if fn switched layer
    const tt = layerAtStart.target;
    const back = tt ? [tt.ctx, tt.birth, tt.fx].filter((c): c is Ctx2D => !!c) : [];
    for (const c of back) c.restore();
    this.clipBoxes.pop();
  }
}

/** A drawing-order value as a grey the side map can hold. */
function grey(v: number): string {
  const g = Math.round(clamp(v, 0, 1) * 255);
  return `rgb(${g},0,0)`;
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

export function project(b: { x0: number; y0: number; x1: number; y1: number }, ux: number, uy: number) {
  const vals = [b.x0 * ux + b.y0 * uy, b.x1 * ux + b.y0 * uy, b.x0 * ux + b.y1 * uy, b.x1 * ux + b.y1 * uy];
  return { t0: Math.min(...vals), t1: Math.max(...vals) };
}

export function pickStop(stops: Stop[], t: number, R: () => number): string {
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
/** Smooth 1D value noise in -1..1, the same for the same seed. */
function vnoise(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const u = f * f * (3 - 2 * f);
  return (h(i) + (h(i + 1) - h(i)) * u) * 2 - 1;
}

/**
 * A hand following a path: it drifts slowly off the line and back (noise along the
 * length, not per point, so the wander has the same scale however the path is
 * sampled), and on long lines it hesitates now and then, a small bump sideways
 * where the hand slowed and corrected. Short marks wander less.
 */
export function wobblePath(pts: Pt[], amp: number, R: () => number): Pt[] {
  if (amp <= 0 || pts.length < 3) return pts;
  const n = pts.length;
  const s = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const L = s[n - 1];
  if (!(L > 0)) return pts;
  const lam = 46 + 110 * R();
  const ph = 100 * R();
  const sa = R() * 997;
  const sb = R() * 991;
  const K = amp * Math.min(1, Math.max(0.3, L / 60));
  const hes: Array<{ pos: number; a: number; hw: number }> = [];
  if (L > 150) {
    let pos = 40 + 220 * R();
    while (pos < L - 25 && hes.length < 16) {
      hes.push({ pos, a: (0.55 + 0.7 * R()) * (R() < 0.5 ? -1 : 1), hw: 4 + 5 * R() });
      pos += 260 + 480 * R();
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const q = s[i] / lam + ph;
    let o = K * (0.82 * vnoise(q, sa) + 0.32 * vnoise(q * 2.3 + 17, sb));
    for (const h of hes) {
      const u = (s[i] - (h.pos - h.hw)) / (2 * h.hw);
      if (u > 0 && u < 1) o += Math.sin(Math.PI * u) * h.a * K;
    }
    out.push([pts[i][0] - (dy / l) * o, pts[i][1] + (dx / l) * o]);
  }
  return out;
}

/** Crayon lines are drawn a little fuller than the widths scenes ask for. */
export const LINE_SCALE = 1.3;

export function inkOf(ink: Ink | string | undefined, fallback: string): string {
  if (!ink) return fallback;
  return ink in INK ? INK[ink as Ink] : ink;
}

/** The same polyline moved sideways by d. */
export function offsetLine(pts: Pt[], d: number): Pt[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] - (dy / l) * d, p[1] + (dx / l) * d] as Pt;
  });
}
