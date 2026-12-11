/**
 * Illustrated characters drawn from baked sprite sheets (see tools/sprites.ts).
 *
 * A character acts pose to pose, the way a puppet show or a picture book does: it
 * holds a resting pose for a good while, now and then turns to a gesture and holds
 * it, and goes back. Every change of pose is redrawn in crayon strokes by the
 * compositor rather than cut. While it holds still it breathes and shifts its weight.
 * Everything here is a pure function of the clock, so a frozen view (?freeze=1) and
 * a test see exactly what a viewer would.
 */
import type { Box } from '../engine/painter';
import SHEETS_JSON from '../data/sprites.json';

type Pt = [number, number];

/** One pose of a baked sheet, in atlas pixels. */
export interface SheetPose {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where the floor point (between the feet, after registering) is inside the pose. */
  ox: number;
  oy: number;
}

/** A baked sheet: the atlas and its poses. */
export interface SheetInfo {
  src: string;
  w: number;
  h: number;
  /** Height of the character in the reference pose, in atlas pixels. */
  charH: number;
  /** Pose every other one was registered to. */
  ref: number;
  poses: SheetPose[];
}

export const SHEETS = SHEETS_JSON as unknown as Record<string, SheetInfo>;

export interface SpriteSpec {
  /** Name of the baked sheet (src/data/sprites.json). */
  sheet: string;
  /** Floor point [x, y] in scene units where the character's feet (or seat) rest. */
  anchor: Pt;
  /** Height of the character, in scene units. */
  height: number;
  /** The pose held most of the time (index in the 5 x 2 sheet, row by row). */
  rest: number;
  /** Gestures turned to now and then, in turn, each followed by the rest pose again. */
  beats?: number[];
  /** The pose struck when the character is tapped. */
  poke?: number;
  /** Mirror the character to face the other way. */
  flip?: boolean;
  /** Sitting: breathes and shifts its weight less. */
  seated?: boolean;
  /** Seconds the rest pose is held (range; default 6 to 10). */
  hold?: [number, number];
  /** Seconds a gesture is held (range; default 3.5 to 6). */
  gesture?: [number, number];
}

/** Seconds a change of pose takes to be redrawn. */
export const SWAP = 0.7;
/** Seconds a tap keeps the character in its poke pose, coming and going included. */
export const POKE_HOLD = 2.8;

/** The two poses on show and how far the change from a to b has been redrawn (0..1). */
export interface Acting {
  a: number;
  b: number;
  mix: number;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** A number in [0, 1) that belongs to this character. */
export function spriteSeed(spec: SpriteSpec): number {
  return hashStr(`${spec.sheet}|${spec.anchor[0]}|${spec.anchor[1]}`);
}

interface Segment {
  pose: number;
  hold: number;
}

/** One cycle of the character's acting: rest, gesture, rest, the next gesture... */
export function actingCycle(spec: SpriteSpec): Segment[] {
  const beats = spec.beats ?? [];
  const seed = spriteSeed(spec);
  const [r0, r1] = spec.hold ?? [6, 10];
  const [g0, g1] = spec.gesture ?? [3.5, 6];
  if (!beats.length) return [{ pose: spec.rest, hold: 1e9 }];
  const out: Segment[] = [];
  beats.forEach((b, k) => {
    out.push({ pose: spec.rest, hold: r0 + (r1 - r0) * hash01(seed * 97 + k * 2) });
    out.push({ pose: b, hold: g0 + (g1 - g0) * hash01(seed * 97 + k * 2 + 1) });
  });
  return out;
}

function dominant(a: Acting): number {
  return a.mix < 0.5 ? a.a : a.b;
}

/** What the character shows at time t of its own clock. */
export function actingAt(spec: SpriteSpec, t: number): Acting {
  const cycle = actingCycle(spec);
  if (cycle.length === 1) return { a: cycle[0].pose, b: cycle[0].pose, mix: 0 };
  let total = 0;
  for (const s of cycle) total += s.hold + SWAP;
  // characters of one drawing start at different points of their cycle
  let u = (((t + spriteSeed(spec) * total) % total) + total) % total;
  for (let i = 0; i < cycle.length; i++) {
    const s = cycle[i];
    if (u < s.hold) return { a: s.pose, b: s.pose, mix: 0 };
    u -= s.hold;
    if (u < SWAP) return { a: s.pose, b: cycle[(i + 1) % cycle.length].pose, mix: ease(u / SWAP) };
    u -= SWAP;
  }
  return { a: spec.rest, b: spec.rest, mix: 0 };
}

function ease(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/**
 * What the character shows at time t, with a tap pokedAge seconds ago (if any):
 * it turns to its poke pose, holds it, and goes back to whatever it was doing.
 */
export function actingPose(spec: SpriteSpec, t: number, pokedAge?: number): Acting {
  const now = actingAt(spec, t);
  if (spec.poke === undefined || pokedAge === undefined || pokedAge < 0 || pokedAge >= POKE_HOLD) return now;
  const IN = 0.35;
  const OUT = 0.55;
  if (pokedAge < IN) return { a: dominant(actingAt(spec, t - pokedAge)), b: spec.poke, mix: ease(pokedAge / IN) };
  if (pokedAge < POKE_HOLD - OUT) return { a: spec.poke, b: spec.poke, mix: 0 };
  return { a: spec.poke, b: dominant(now), mix: ease((pokedAge - (POKE_HOLD - OUT)) / OUT) };
}

/** Breathing and weight shift: period (s) and amount of each, and a phase. */
export interface Idle {
  breath: [number, number];
  lean: [number, number];
  phase: number;
}

export function idleOf(spec: SpriteSpec): Idle {
  const s = spriteSeed(spec);
  const k = spec.seated ? 0.55 : 1;
  return {
    breath: [4.2 + 1.1 * hash01(s * 31), 0.011 * k],
    lean: [7.5 + 2.5 * hash01(s * 53), 0.012 * k],
    phase: hash01(s * 71),
  };
}

export interface SpritePlacement {
  box: Box;
  uv: [number, number, number, number];
}

/** Rough scene bounds before the sheet image finishes loading (used for dry runs & hitboxes). */
export function spriteRoughBox(spec: SpriteSpec): Box {
  const halfW = spec.height * 0.5;
  return {
    x0: spec.anchor[0] - halfW,
    y0: spec.anchor[1] - spec.height * 1.08,
    x1: spec.anchor[0] + halfW,
    y1: spec.anchor[1] + spec.height * 0.04,
  };
}

/** Where pose k of the sheet lands in the scene, and which part of the atlas it shows. */
export function posePlacement(spec: SpriteSpec, sheet: SheetInfo, k: number): SpritePlacement {
  const p = sheet.poses[k] ?? sheet.poses[sheet.ref] ?? sheet.poses[0];
  const scale = spec.height / Math.max(1, sheet.charH);
  const ox = spec.flip ? p.w - p.ox : p.ox;
  const x0 = spec.anchor[0] - ox * scale;
  const y0 = spec.anchor[1] - p.oy * scale;
  const u0 = p.x / sheet.w;
  const u1 = (p.x + p.w) / sheet.w;
  const v0 = p.y / sheet.h;
  const v1 = (p.y + p.h) / sheet.h;
  return {
    box: { x0, y0, x1: x0 + p.w * scale, y1: y0 + p.h * scale },
    uv: spec.flip ? [u1, v0, u0, v1] : [u0, v0, u1, v1],
  };
}

export interface LoadedSpriteSheet<TTex = unknown> {
  ready: boolean;
  failed: boolean;
  tex: TTex | null;
  image: HTMLImageElement | null;
  info: SheetInfo | null;
}

/** Decodes each baked atlas once, uploads it to the compositor and says when it is ready. */
export class SpriteSheetCache<TTex> {
  private readonly items = new Map<string, LoadedSpriteSheet<TTex>>();
  private readonly upload: (img: HTMLImageElement) => TTex;
  private readonly freeTex: (tex: TTex) => void;
  private readonly onReady: () => void;

  constructor(upload: (img: HTMLImageElement) => TTex, freeTex: (tex: TTex) => void, onReady: () => void) {
    this.upload = upload;
    this.freeTex = freeTex;
    this.onReady = onReady;
  }

  /** Returns the sheet entry, starting to load it if it was not asked for yet. */
  get(spec: SpriteSpec): LoadedSpriteSheet<TTex> {
    const k = spec.sheet;
    let entry = this.items.get(k);
    if (entry) return entry;
    const info = SHEETS[k] ?? null;
    entry = { ready: false, failed: !info, tex: null, image: null, info };
    this.items.set(k, entry);
    if (!info) {
      console.warn('unknown sprite sheet', k);
      return entry;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this.items.get(k) !== entry) return;
      entry!.image = img;
      entry!.tex = this.upload(img);
      entry!.ready = true;
      this.onReady();
    };
    img.onerror = () => {
      if (this.items.get(k) !== entry) return;
      entry!.failed = true;
      this.onReady();
    };
    img.src = info.src;
    return entry;
  }

  /** Uploads every decoded atlas again after a WebGL context restore. */
  reuploadAll(upload: (img: HTMLImageElement) => TTex): void {
    for (const entry of this.items.values()) if (entry.ready && entry.image) entry.tex = upload(entry.image);
  }

  dispose(): void {
    for (const entry of this.items.values()) {
      if (entry.tex) this.freeTex(entry.tex);
      entry.tex = null;
      entry.image = null;
    }
    this.items.clear();
  }
}
