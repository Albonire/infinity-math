/**
 * Camera maths for an endless zoom through nested drawings.
 *
 * Every drawing lives in the square [-800, 800]^2 (scene units, y down). Drawing i
 * has a portal centred at P_i; drawing i+1 sits inside it, scaled down by K_i.
 * Progress z = b + f means: drawing b is the base and we are f of the way (0..1)
 * toward drawing b+1. Within one step the camera zooms about the fixed point
 * Q = P K / (K - 1), so at f = 0 drawing b fills the frame exactly and at f = 1
 * drawing b+1 does, and the motion between them is a pure zoom (no slide).
 */

export const HALF = 800;

export interface Link {
  /** Portal centre in the drawing's own units. */
  px: number;
  py: number;
  /** How much smaller the next drawing is inside the portal. */
  k: number;
}

export interface ViewState {
  /** Centre of the view, in base-drawing units. */
  cx: number;
  cy: number;
  /** Base units per unit at f = 0 (1 at f = 0, 1/K at f = 1). */
  s: number;
}

export function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((i % n) + n) % n;
}

export function splitProgress(z: number): { base: number; f: number } {
  const base = Math.floor(z);
  return { base, f: z - base };
}

export function fixedPoint(link: Link): [number, number] {
  const m = link.k / (link.k - 1);
  return [link.px * m, link.py * m];
}

export function viewAt(f: number, link: Link): ViewState {
  const s = Math.pow(link.k, -f);
  const [qx, qy] = fixedPoint(link);
  return { cx: qx * (1 - s), cy: qy * (1 - s), s };
}

export interface LayerPlacement {
  /** Offset of this layer's origin in base units. */
  ox: number;
  oy: number;
  /** Base units per unit of this layer. */
  scale: number;
}

/** Where layers base, base+1, base+2, ... sit inside the base drawing. */
export function chain(links: Link[], base: number, depth: number): LayerPlacement[] {
  const out: LayerPlacement[] = [{ ox: 0, oy: 0, scale: 1 }];
  for (let j = 0; j < depth - 1; j++) {
    const prev = out[j];
    const link = links[wrapIndex(base + j, links.length)];
    out.push({ ox: prev.ox + link.px * prev.scale, oy: prev.oy + link.py * prev.scale, scale: prev.scale / link.k });
  }
  return out;
}

/** Pixels per base unit when s = 1, so the drawing always covers the screen. */
export function pixelsPerUnit(width: number, height: number): number {
  return Math.max(width, height) / (HALF * 2);
}

export interface Crop {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Crops for the levels of detail of one drawing. Level 0 is the whole drawing;
 * level i covers what the camera can see from f = i / (levels - 1) onward, so it can
 * be rendered sharper. Crops are square and clamped to the drawing.
 */
export function lodCrops(link: Link, levels: number): Crop[] {
  const crops: Crop[] = [];
  const pad = 20;
  const dist = Math.hypot(link.px, link.py) / (link.k - 1);
  for (let i = 0; i < levels; i++) {
    if (i === 0) {
      crops.push({ x0: -HALF - pad, y0: -HALF - pad, x1: HALF + pad, y1: HALF + pad });
      continue;
    }
    const f = i / (levels - 1);
    const hs = Math.min(HALF + pad, HALF * Math.pow(link.k, -f) + dist * (Math.pow(link.k, 1 - f) - 1) + pad);
    let x0 = link.px - hs;
    let y0 = link.py - hs;
    // keep inside the drawing
    x0 = Math.max(-HALF - pad, Math.min(HALF + pad - 2 * hs, x0));
    y0 = Math.max(-HALF - pad, Math.min(HALF + pad - 2 * hs, y0));
    crops.push({ x0, y0, x1: x0 + 2 * hs, y1: y0 + 2 * hs });
  }
  return crops;
}

/** Ease that slows the drift while a drawing is fully framed, so it can be looked at. */
export function driftSpeed(f: number, base: number): number {
  const s = Math.sin(Math.PI * f);
  return base * (0.32 + 0.68 * s * s);
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
