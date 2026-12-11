/**
 * Camera maths for an endless zoom through nested drawings.
 *
 * Every drawing lives in the square [-800, 800]^2 (scene units, y down). Drawing i
 * has a portal centred at P_i; drawing i+1 sits inside it, scaled down by K_i.
 * Progress z = b + f means: drawing b is the base and we are f of the way (0..1)
 * toward drawing b+1. The camera magnifies by m = K^f about the fixed point
 * Q = P K / (K - 1), so at f = 0 drawing b fills the frame and at f = 1 drawing
 * b+1 does.
 *
 * A drawing is made of layers at different depths (rho). The plane of the portal
 * has rho = 1. A layer further away (rho < 1) grows more slowly than m, a nearer
 * one (rho > 1) faster, until it passes the camera; that parallax is what makes
 * the zoom feel like flying into the picture rather than enlarging it.
 */
import type { Pt } from '../engine/geom';
import type { Anim, Box } from '../engine/painter';

const TAU = Math.PI * 2;

/** The screen's half diagonal always spans this many scene units at m = 1. */
export const DIAG = 900;
/** ...but never more than this along the long side of a very thin screen. */
export const EDGE = 810;
/** Drawings are painted a little past their square so edges never show. */
export const PAD = 820;
/**
 * How far past its own square a drawing may have to reach when it is seen inside
 * a portal wider than it: its edge pixels are stretched out this far.
 */
export const APRON = 3000;
/** Levels of detail per layer. */
export const LEVELS = 4;

export interface Link {
  /** Portal centre in the drawing's own units. */
  px: number;
  py: number;
  /** How much smaller the next drawing is inside the portal. */
  k: number;
  /**
   * How far the camera's path bows to one side halfway through the step, as a
   * share of the screen's short side along x and y. Nothing at f = 0 or f = 1, so
   * one drawing still hands over to the next exactly.
   */
  bow?: [number, number];
  /**
   * Where narrow screens centre this drawing at rest and the next one, along x in
   * each drawing's own units (see Era.look). The view slides from the one to the
   * other along the step, so the hand-over stays exact.
   */
  look?: [number, number];
}

/** screen = s * x + (tx, ty), in device pixels. */
export interface Affine {
  s: number;
  tx: number;
  ty: number;
}

export function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((i % n) + n) % n;
}

export function splitProgress(z: number): { base: number; f: number } {
  const base = Math.floor(z);
  return { base, f: z - base };
}

export function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

export function ramp(x: number, a: number, b: number): number {
  return clamp01((x - a) / (b - a));
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = ramp(x, a, b);
  return t * t * (3 - 2 * t);
}

export function fixedPoint(link: Link): [number, number] {
  const m = link.k / (link.k - 1);
  return [link.px * m, link.py * m];
}

/** Device pixels per scene unit at m = 1. */
export function pixelsPerUnit(width: number, height: number): number {
  return Math.max(Math.hypot(width, height) / (2 * DIAG), Math.max(width, height) / (2 * EDGE));
}

/**
 * How much a layer at depth rho is magnified when the portal plane is magnified
 * by m. Infinity once the layer has passed the camera.
 */
export function depthScale(m: number, rho: number): number {
  if (m <= 1 || rho === 1) return m;
  const d = m + rho * (1 - m);
  if (d <= 0.02) return Infinity;
  return m / d;
}

/** Sideways offset of the camera's path at progress f, in pixels: a slow arc, still at both ends. */
export function bowOffset(width: number, height: number, f: number, link: Link): [number, number] {
  if (!link.bow || f <= 0 || f >= 1) return [0, 0];
  const s = Math.sin(Math.PI * f);
  const k = s * s * (3 - 2 * s) * Math.min(width, height);
  return [link.bow[0] * k, link.bow[1] * k];
}

/** Half the width of the view, in scene units at m = 1. */
export function halfWidthUnits(width: number, height: number): number {
  return width / 2 / pixelsPerUnit(width, height);
}

/** The half width a 16:9 screen sees, which every drawing is composed for. */
export const WIDE_HALF = halfWidthUnits(1600, 900);
/** The half width of the narrowest phone planned for (360 x 800, upright). */
export const NARROW_HALF = halfWidthUnits(360, 800);

/** How much of the narrow-screen framing applies: 0 on 16:9 and wider, 1 on an upright phone. */
export function narrowness(width: number, height: number): number {
  return smoothstep(0, 1, (WIDE_HALF - halfWidthUnits(width, height)) / (WIDE_HALF - NARROW_HALF));
}

/**
 * The sideways framing for narrow screens at progress f, in screen pixels: the
 * view is centred on the drawing's look at f = 0 and slides to the next one's by
 * f = 1, with no speed at either end.
 */
export function lookOffset(width: number, height: number, f: number, link: Link): number {
  if (!link.look) return 0;
  const p = narrowness(width, height);
  if (p <= 0) return 0;
  const e = smoothstep(0, 1, f);
  return -pixelsPerUnit(width, height) * p * (link.look[0] * (1 - e) + link.look[1] * e);
}

/** The portal plane of the base drawing at progress f. */
export function baseAffine(width: number, height: number, f: number, link: Link): Affine {
  const sc = pixelsPerUnit(width, height);
  const m = Math.pow(link.k, f);
  const [qx, qy] = fixedPoint(link);
  const [bx, by] = bowOffset(width, height, f, link);
  const lx = lookOffset(width, height, f, link);
  return { s: sc * m, tx: width / 2 + sc * qx * (1 - m) + bx + lx, ty: height / 2 + sc * qy * (1 - m) + by };
}

/** The drawing nested in the portal of the drawing placed by `a`. */
export function childAffine(a: Affine, link: Link): Affine {
  return { s: a.s / link.k, tx: a.tx + a.s * link.px, ty: a.ty + a.s * link.py };
}

/** The drawing that holds the drawing placed by `a` in its portal. */
export function parentAffine(a: Affine, parent: Link): Affine {
  const s = a.s * parent.k;
  return { s, tx: a.tx - s * parent.px, ty: a.ty - s * parent.py };
}

/** A layer at depth rho, given its drawing's portal plane at magnification m. */
export function layerAffine(plane: Affine, m: number, rho: number, link: Link): Affine {
  const sc = depthScale(m, rho);
  const k = sc / m;
  if (k === 1) return plane;
  const [qx, qy] = fixedPoint(link);
  return { s: plane.s * k, tx: plane.tx + plane.s * qx * (1 - k), ty: plane.ty + plane.s * qy * (1 - k) };
}

/** Start of each level of detail, as progress f within the step. */
export function lodStart(lod: number, levels: number): number {
  return lod / (levels - 1);
}

/**
 * The part of a layer the camera can see from progress f to the end of the step,
 * as a square in the layer's units (it only shrinks as f grows).
 */
export function visibleFrom(f: number, link: Link, rho: number, margin = 0.06): Box {
  const sc = depthScale(Math.pow(link.k, f), rho);
  const [qx, qy] = fixedPoint(link);
  const cx = qx * (1 - 1 / sc);
  const cy = qy * (1 - 1 / sc);
  const h = (DIAG / sc) * (1 + margin);
  return { x0: cx - h, y0: cy - h, x1: cx + h, y1: cy + h };
}

export interface LodPlan {
  lod: number;
  /** Region of the layer this texture covers, in scene units. */
  crop: Box;
  /** Texture size in pixels. */
  w: number;
  h: number;
}

function intersect(a: Box, b: Box): Box | null {
  const r = { x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) };
  return r.x1 > r.x0 && r.y1 > r.y0 ? r : null;
}

/**
 * Levels of detail for one layer. Level 0 is the whole layer; level i covers what
 * the camera sees of it from f = i / (levels - 1) on, at a resolution that keeps
 * up with the layer's own magnification. Levels that would not be sharper than
 * the one before, or that the layer never reaches (it has flown past), are skipped.
 */
export function planLayer(box: Box | null, rho: number, link: Link, levels: number, sizes: { base: number; hi: number }, grow = 0): LodPlan[] {
  if (!box) return [];
  const full = { x0: -PAD, y0: -PAD, x1: PAD, y1: PAD };
  const b0 = intersect({ x0: box.x0 - grow, y0: box.y0 - grow, x1: box.x1 + grow, y1: box.y1 + grow }, full);
  if (!b0) return [];
  const d0 = sizes.base / (2 * PAD);
  const fit = (crop: Box, density: number, cap: number) => {
    const cw = crop.x1 - crop.x0;
    const ch = crop.y1 - crop.y0;
    const d = Math.min(density, cap / Math.max(cw, ch));
    return { w: Math.max(2, Math.ceil(cw * d)), h: Math.max(2, Math.ceil(ch * d)) };
  };
  const out: LodPlan[] = [{ lod: 0, crop: b0, ...fit(b0, d0, sizes.base) }];
  let lastSc = 1;
  for (let i = 1; i < levels; i++) {
    const f = lodStart(i, levels);
    const sc = depthScale(Math.pow(link.k, f), rho);
    if (!(sc < 8)) break;
    if (sc < lastSc * 1.35) continue;
    const vis = visibleFrom(f, link, rho);
    const crop = intersect(vis, b0);
    if (!crop) break;
    const density = sizes.hi / (2 * (DIAG / sc));
    out.push({ lod: i, crop, ...fit(crop, density, sizes.hi) });
    lastSc = sc;
  }
  return out;
}

/** Shape of the drift through a step: a long rest while a drawing is framed whole, a gentle swell between. */
const PACE_LO = 0.36;
const PACE_HI = 1.1;

/**
 * Drift speed through a step, in steps per second. Divided by the step's log ratio,
 * so the picture grows at the same rate in every drawing whatever its ratio; slow
 * while a drawing is fully framed (f near 0 or 1), so each one is given time to be
 * looked at.
 */
export function driftSpeed(f: number, base: number, k = Math.E): number {
  const s = Math.sin(Math.PI * f);
  return (base * (PACE_LO + PACE_HI * s * s)) / Math.log(k);
}

/** Seconds the drift takes through one step of ratio k (the integral of 1 / driftSpeed). */
export function stepSeconds(base: number, k: number): number {
  return Math.log(k) / (base * Math.sqrt(PACE_LO * (PACE_LO + PACE_HI)));
}

/** The drift base that spends this many seconds in a step of ratio k. */
export function driftFor(seconds: number, k: number): number {
  return Math.log(k) / (seconds * Math.sqrt(PACE_LO * (PACE_LO + PACE_HI)));
}

/** Everything that rocks, sways or drifts moves this much slower than its nominal period. */
export const SLOW = 1.8;

export interface Pose {
  angle: number;
  move: [number, number];
  /** 0..1: how much of the layer shows (eyelids are only there while blinking). */
  show: number;
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Where an animated layer is at time t. Rocking and drifting are sums of a few
 * slow, unrelated harmonics, so a motion never quite repeats and never snaps.
 */
/** What a layer's puppet reacts to this frame. */
export interface PoseEnv {
  /** Where the eyes look, in the layer's units; undefined lets them wander on their own. */
  look?: Pt;
  /** Seconds since the layer's group was tapped (undefined: not lately). */
  poked?: number;
}

/** How long a puppet stays excited after a tap, in seconds. */
export const POKE_TIME = 1.3;

export function animPose(an: Anim | null, t: number, env: PoseEnv = {}): Pose {
  const out: Pose = { angle: 0, move: [0, 0], show: 1 };
  if (!an) return out;
  if (an.rot) {
    const [a, period, ph] = an.rot;
    const th = TAU * (t / (period * SLOW) + ph);
    out.angle += a * (0.64 * Math.sin(th) + 0.36 * Math.sin(1.618 * th + 1.7 + ph * 4));
  }
  if (an.spin) out.angle += an.spin * t;
  if (an.move) {
    const [ax, ay, period, ph] = an.move;
    const th = TAU * (t / period + ph);
    out.move = [ax * Math.sin(th), ay * Math.cos(th)];
  }
  if (an.wander) {
    const [ax, ay, period, ph] = an.wander;
    const th = TAU * (t / (period * SLOW) + ph);
    out.move[0] += ax * (0.58 * Math.sin(th) + 0.3 * Math.sin(1.73 * th + 1.1) + 0.12 * Math.sin(3.1 * th + 0.3));
    out.move[1] += ay * (0.58 * Math.cos(0.83 * th + 0.4) + 0.3 * Math.sin(1.37 * th + 2.3) + 0.12 * Math.sin(2.9 * th + 1.9));
  }
  if (an.blink) {
    const [period, ph] = an.blink;
    const k = t / period + ph;
    const cycle = Math.floor(k);
    const u = (k - cycle) * period;
    // an eyelid is down for about a seventh of a second; now and then twice in a row
    const lid = (c: number) => smoothstep(c - 0.03, c, u) * (1 - smoothstep(c + 0.12, c + 0.16, u));
    out.show = Math.max(lid(0.03), hash01(cycle) < 0.3 ? lid(0.36) : 0);
  }
  if (an.pulse) {
    const [period, ph, lo] = an.pulse;
    const th = TAU * (t / (period * SLOW) + ph);
    // a slow swell with an uneven second beat, so neighbours never sync up
    const s = 0.5 - 0.5 * Math.cos(th + 0.6 * Math.sin(0.43 * th + ph * 9));
    out.show *= lo + (1 - lo) * s * s * (3 - 2 * s);
  }
  if (an.look) lookAt(an.look, t, env.look, out);
  if (env.poked !== undefined && env.poked >= 0 && env.poked < POKE_TIME) react(an, env.poked / POKE_TIME, out);
  return out;
}

/**
 * Eyes: toward the pointer when there is one, otherwise holding still and then
 * darting somewhere else every few seconds, as eyes do.
 */
function lookAt(o: { at: Pt; r: number }, t: number, target: Pt | undefined, out: Pose): void {
  let dx: number;
  let dy: number;
  if (target) {
    dx = target[0] - o.at[0];
    dy = target[1] - o.at[1];
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return;
    const k = (o.r * smoothstep(0, o.r * 14, d)) / d;
    dx *= k;
    dy *= k;
  } else {
    const seed = o.at[0] * 0.013 + o.at[1] * 0.029;
    const hold = 2.2 + hash01(seed) * 1.8;
    const k = t / hold + hash01(seed + 3);
    const i = Math.floor(k);
    const pick = (n: number): Pt => {
      // now and then the eyes come back to the middle
      if (hash01(n * 1.7 + seed) < 0.3) return [0, 0];
      const a = hash01(n + seed) * TAU;
      const m = o.r * (0.5 + 0.5 * hash01(n * 2.3 + seed));
      return [Math.cos(a) * m, Math.sin(a) * m];
    };
    const a = pick(i - 1);
    const b = pick(i);
    // a quick dart, about a tenth of a second
    const u = smoothstep(0, Math.min(0.12 / hold, 0.5), k - i);
    dx = a[0] + (b[0] - a[0]) * u;
    dy = a[1] + (b[1] - a[1]) * u;
  }
  out.move[0] += dx;
  out.move[1] += dy * 0.45;
}

/**
 * A tapped puppet does a burst of what it already does: what turns takes half a
 * turn, what rocks rocks hard, what drifts jumps, eyelids shut for a moment.
 */
function react(an: Anim, u: number, out: Pose): void {
  if (an.shy !== undefined) {
    // in at once, out again slowly once the danger has passed
    if (an.shy) out.show *= 1 - smoothstep(0, 0.06, u) * (1 - smoothstep(0.6, 1, u));
    return;
  }
  const fade = (1 - u) * (1 - u);
  // eyelids shut for a moment, and still move with the head they sit on
  if (an.blink) out.show = Math.max(out.show, u < 0.3 ? 1 : 0);
  if (an.spin) {
    const e = 1 - Math.pow(1 - u, 3);
    out.angle += Math.sign(an.spin) * Math.PI * e;
  } else if (an.rot) {
    const amp = Math.max(0.16, Math.min(0.32, an.rot[0] * 4));
    out.angle += amp * Math.sin(u * TAU * 2.4) * fade;
  }
  const drift = an.move ?? an.wander;
  if (drift) {
    const amp = Math.max(8, Math.min(40, 0.4 * Math.max(Math.abs(drift[0]), Math.abs(drift[1]))));
    out.move[1] -= amp * Math.abs(Math.sin(Math.PI * Math.min(1, u * 2))) * (u < 0.5 ? 1 : 0);
  }
}
