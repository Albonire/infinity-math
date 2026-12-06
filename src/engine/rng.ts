/**
 * Deterministic random numbers. Every scene is drawn from seeded generators so the
 * same drawing comes out at every level of detail and on every reload.
 */

export interface Rng {
  (): number;
  range(a: number, b: number): number;
  int(a: number, b: number): number;
  pick<T>(list: readonly T[]): T;
  chance(p: number): boolean;
  sign(): number;
  gauss(): number;
}

export const TAU = Math.PI * 2;

export function hashKeys(keys: ReadonlyArray<string | number>): number {
  let h = 2166136261 >>> 0;
  for (const key of keys) {
    const s = typeof key === 'number' ? key.toFixed(3) : key;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= 0x9e3779b9;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32 */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rng(...keys: Array<string | number>): Rng {
  const base = seeded(hashKeys(keys));
  const r = base as Rng;
  r.range = (a, b) => a + (b - a) * base();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * base());
  r.pick = <T>(list: readonly T[]) => list[Math.floor(base() * list.length) % list.length];
  r.chance = (p) => base() < p;
  r.sign = () => (base() < 0.5 ? -1 : 1);
  r.gauss = () => {
    const u = Math.max(1e-9, base());
    const v = base();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  return r;
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
