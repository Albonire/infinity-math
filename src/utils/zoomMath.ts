/**
 * Endless cyclic logarithmic Infinite Zoom mathematics.
 * Supports seamless infinite forward and backward zooming across N illustrated scenes,
 * looping smoothly from 2026 back into 20.000 a. C. with zero seams.
 */

export const ZOOM_SCALE_FACTOR = 3.25;
export const LAYER_Z_SPACING = 0.36;

export interface ActiveLayerSlot {
  slotDepth: number; // relative depth d = virtualIndex - zoomProgress
  eraIndex: number; // wrapped [0, eraCount - 1]
  scale: number;
  z: number;
  opacity: number;
  renderOrder: number;
}

export function wrapIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes the 4 active nested scene slots around any unbounded continuous zoomProgress.
 * At zoomProgress = k:
 *   - slot d =  0 -> scale 1.0 (full-bleed hero scene)
 *   - slot d =  1 -> scale 1/K (nestled inside the diegetic central portal)
 *   - slot d =  2 -> scale 1/K^2 (deep nested tease inside the inner portal)
 *   - slot d = -1 -> scale K (expanding past screen edges when scrolling slightly past k)
 */
export function computeCyclicLayers(
  zoomProgress: number,
  eraCount: number
): ActiveLayerSlot[] {
  if (eraCount <= 0) return [];
  const base = Math.floor(zoomProgress);
  const slots: ActiveLayerSlot[] = [];

  // Render 4 consecutive virtual layers: [base - 1, base, base + 1, base + 2]
  // Ordered deepest first (d = +2 -> d = -1) with increasing renderOrder so closer frames blend over deeper ones
  for (let offset = 2; offset >= -1; offset--) {
    const virtualIdx = base + offset;
    const d = virtualIdx - zoomProgress;
    if (d < -1.18 || d > 2.45) continue;

    const scale = Math.pow(ZOOM_SCALE_FACTOR, -d);
    const z = -d * LAYER_Z_SPACING;

    let opacity = 1.0;
    if (d < -0.62) {
      opacity = 1.0 - smoothstep(-0.62, -1.18, d);
    } else if (d > 1.72) {
      opacity = 1.0 - smoothstep(1.72, 2.45, d);
    }

    if (opacity <= 0.005) continue;

    slots.push({
      slotDepth: d,
      eraIndex: wrapIndex(virtualIdx, eraCount),
      scale,
      z,
      opacity,
      // Smaller d (closer to viewer) gets higher renderOrder
      renderOrder: 10 - offset,
    });
  }

  return slots;
}

/**
 * Returns the wrapped active era index (0..eraCount-1) for the current continuous zoomProgress.
 */
export function getActiveEraIndex(zoomProgress: number, eraCount: number): number {
  if (eraCount <= 0) return 0;
  return wrapIndex(Math.round(zoomProgress), eraCount);
}

/**
 * Deterministic mulberry32 PRNG so every crayon & oil-pastel brushstroke
 * is handcrafted and consistent across reloads.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
