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

/** The portal plane of the base drawing at progress f. */
export function baseAffine(width: number, height: number, f: number, link: Link): Affine {
  const sc = pixelsPerUnit(width, height);
  const m = Math.pow(link.k, f);
  const [qx, qy] = fixedPoint(link);
  return { s: sc * m, tx: width / 2 + sc * qx * (1 - m), ty: height / 2 + sc * qy * (1 - m) };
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

/** Drift speed through a step: slower while a drawing is fully framed (f near 0 or 1). */
export function driftSpeed(f: number, base: number): number {
  const s = Math.sin(Math.PI * f);
  return base * (0.32 + 0.68 * s * s);
}

/** Everything that rocks, sways or drifts moves this much slower than its nominal period. */
export const SLOW = 1.45;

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
export function animPose(an: Anim | null, t: number): Pose {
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
  return out;
}
