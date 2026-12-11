/**
 * Main-thread conductor. Drawings are rasterised off the main thread, layer by
 * layer and level by level; every frame this class places the base drawing, the
 * drawing growing inside its portal and the last of the previous drawing still
 * passing the camera, and hands them to the compositor (WebGL2, or the 2D canvas
 * where WebGL2 is missing).
 */
import { ERAS, LINKS } from '../data/eras';
import { hexToRgb } from '../engine/palette';
import {
  Affine,
  APRON,
  LEVELS,
  PAD,
  baseAffine,
  childAffine,
  clamp01,
  depthScale,
  driftFor,
  driftSpeed,
  layerAffine,
  lodStart,
  parentAffine,
  ramp,
  smoothstep,
  splitProgress,
  wrapIndex,
  animPose,
  POKE_TIME,
  Pose,
  PoseEnv,
} from './camera';
import type { LayerSpec } from '../engine/painter';
import { Canvas2DCompositor } from './canvas2d';
import type { RenderedAux, SceneMeta, Sizes } from './draw';
import { GLCompositor, GLTex, Shape } from './gl';
import type { LayerMesh } from '../engine/stroke/mesh';
import { GLMesh, StrokeRenderer } from './stroke/renderer';
import { POKE_HOLD, SpriteSheetCache, actingPose, idleOf, posePlacement, spriteSeed } from './sprite';
import type { RenderJob } from './worker';

const COUNT = ERAS.length;
/** The drift, set so that a step of the usual ratio takes about 22 seconds. */
const DRIFT = driftFor(28, 6.5);
/** f at which the tag switches to the next drawing (it fills the screen by then). */
const SWITCH_AT = 0.8;
/** Portals open once the camera is this far into a step. */
const OPEN_AT = 0.14;
/** How far, as a share of the short side, the pointer leans the nearest layers. */
const LOOK = 0.045;
const DEFAULT_PAPER = '#f5f0e3';

type Backend = GLCompositor | Canvas2DCompositor;

interface SceneState {
  meta: SceneMeta | null;
  shape: Shape | null;
  paper: [number, number, number];
  /** The air of the drawing, 0..1. */
  haze: [number, number, number];
  /** How far from the portal's centre its veil reaches, in drawing units. */
  veilR: number;
  /** lod -> layer -> texture. A lod present with no layers means "done, nothing to draw". */
  lods: Map<number, Map<number, GLTex>>;
  aux: Map<number, GLTex>;
  /** Default drawing-in window for each layer. */
  windows: Array<[number, number]>;
  /** Stroke engine: layer -> triangles on the GPU. */
  meshes: Map<number, GLMesh>;
}

interface Callbacks {
  onEra(index: number): void;
  onLoading(loading: boolean): void;
}

interface WorkerSlot {
  worker: Worker | null;
  busy: boolean;
}

interface Arrival {
  index: number;
  lod: number;
  meta: SceneMeta;
  layers: Array<{ layer: number; crop: SceneMeta['plans'][0][0]['crop']; bitmap: ImageBitmap | HTMLCanvasElement }>;
  aux: RenderedAux[];
  meshes?: Array<{ layer: number; mesh: LayerMesh }>;
}

function rgb(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

export class ZoomView {
  private canvas: HTMLCanvasElement;
  private be: Backend;
  private sprites: SpriteSheetCache<GLTex>;
  private isGL: boolean;
  private cb: Callbacks;
  private scenes: SceneState[];
  private pending = new Map<number, string>();
  private inFlight = new Set<string>();
  private arrivals: Arrival[] = [];
  private slots: WorkerSlot[] = [];
  private jobId = 0;
  private z: number;
  private target: number;
  /** How far into its step the drawing in view is, this frame. */
  private viewF = 0;
  /** A step asked for by hand is under way. */
  private stepping = false;
  private paused: boolean;
  private reducedMotion: boolean;
  private intro = 0.2;
  private time = 0;
  private lastT = 0;
  private raf = 0;
  private lastEra = -1;
  private lastLoading: boolean | null = null;
  private disposed = false;
  private sizes: Sizes;
  private dpr = 1;
  private resizeObs: ResizeObserver | null = null;
  private fallbackBusy = false;
  private pointer: [number, number] = [0, 0];
  private look: [number, number] = [0, 0];
  private lost = false;
  private isSoftGL = false;
  private softTimer = 0;
  private softDrawn = '';
  /** Counts uploads, so an idle view redraws when a drawing arrives. */
  private uploads = 0;
  /** When each puppet (scene|group) was last tapped, in seconds of this.time. */
  private pokes = new Map<string, number>();
  /** A tap makes the eyes look at it for a moment (device pixels). */
  private tapLook: { at: [number, number]; until: number } | null = null;
  /** Where the eyes look now, eased toward the pointer (device pixels), or null. */
  private eyeAt: [number, number] | null = null;
  private pointerIn = false;
  /** Bumped on every tap, so an idle view redraws. */
  private pokeGen = 0;

  /** Frame statistics, read by the ?stats=1 overlay and by browser checks. */
  readonly stats = { fps: 0, ms: 0, p95: 0, frames: 0, builds: [] as Array<{ era: number; ms: number }> };
  private frameTimes: number[] = [];
  private frozen: { z: number; t: number } | null;
  /** The stroke engine (the default; ?engine=raster turns it off): drawings as triangles drawn by the GPU. */
  private sr: StrokeRenderer | null = null;
  private wantStroke: boolean;
  /** Grain, vignette and halation on the way to the screen (?film=0 turns them off). */
  private film: boolean;

  constructor(canvas: HTMLCanvasElement, cb: Callbacks, opts: { era: number; paused: boolean; reducedMotion: boolean; freeze?: { z: number; t: number } | null; engine?: 'raster' | 'stroke'; film?: boolean }) {
    this.canvas = canvas;
    this.cb = cb;
    this.frozen = opts.freeze ?? null;
    this.z = this.frozen ? this.frozen.z : opts.era;
    this.target = this.z;
    if (this.frozen) {
      this.time = this.frozen.t;
      this.intro = 1;
    }
    this.paused = opts.paused;
    this.reducedMotion = opts.reducedMotion;
    if (this.reducedMotion) this.intro = 1;
    this.scenes = ERAS.map(() => ({ meta: null, shape: null, paper: rgb(DEFAULT_PAPER), haze: rgb(DEFAULT_PAPER), veilR: 1, lods: new Map(), aux: new Map(), windows: [], meshes: new Map() }));
    this.wantStroke = opts.engine !== 'raster';
    this.film = opts.film !== false;

    let be: Backend;
    try {
      be = new GLCompositor(canvas, { antialias: this.wantStroke });
      this.isGL = true;
      if (this.wantStroke) {
        try {
          this.sr = new StrokeRenderer((be as GLCompositor).gl);
        } catch (err) {
          console.warn('stroke engine unavailable', err);
        }
      }
    } catch {
      be = new Canvas2DCompositor(canvas);
      this.isGL = false;
    }
    this.be = be;
    this.sprites = new SpriteSheetCache<GLTex>(
      (cv) => this.be.texture(cv, { x0: 0, y0: 0, x1: 1, y1: 1 }),
      (tex) => this.be.free(tex),
      () => {
        this.uploads++;
      }
    );
    if (this.isGL) {
      canvas.addEventListener('webglcontextlost', this.onLost);
      canvas.addEventListener('webglcontextrestored', this.onRestored);
      try {
        const gl = (be as GLCompositor).gl;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        this.isSoftGL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name);
      } catch {
        this.isSoftGL = false;
      }
    }

    const big = Math.max(window.screen?.width ?? 1280, window.screen?.height ?? 800) * Math.min(2, window.devicePixelRatio || 1);
    const small = big <= 1600 || (navigator as { deviceMemory?: number }).deviceMemory! <= 4;
    this.sizes = this.isSoftGL ? { base: 1024, hi: 768 } : small ? { base: 1536, hi: 1152 } : { base: 2048, hi: 1600 };

    const canWork = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferToImageBitmap' in OffscreenCanvas.prototype;
    const count = canWork ? (this.isSoftGL ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1))) : 0;
    for (let i = 0; i < count; i++) {
      try {
        const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
        const slot: WorkerSlot = { worker, busy: false };
        worker.onmessage = (e) => this.onDone(slot, e.data);
        worker.onerror = () => {
          slot.worker = null;
          slot.busy = false;
          this.schedule();
        };
        this.slots.push(slot);
      } catch {
        // fall back to main-thread rendering
      }
    }

    this.resize();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas);
    this.schedule();
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  // ------------------------------------------------------------------ public API

  nudge(dz: number): void {
    this.target += dz;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    // stop where the picture is now, not where the drift was heading
    if (paused) this.target = this.z;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) this.intro = 1;
  }

  /** True once the drawing in view and the one inside its portal are both ready to show. */
  ready(): boolean {
    const base = Math.floor(this.z);
    const i0 = wrapIndex(base, COUNT);
    const i1 = wrapIndex(base + 1, COUNT);
    if (!this.has(i0, 0) || !this.has(i1, 0) || this.arrivals.length !== 0) return false;
    for (const idx of [i0, i1]) {
      const meta = this.scenes[idx].meta;
      if (!meta) continue;
      for (const l of meta.layers) {
        if (!l.sprite) continue;
        const entry = this.sprites.get(l.sprite);
        if (!entry.ready && !entry.failed) return false;
      }
    }
    return true;
  }

  /** Where the pointer is over the canvas, from -1 to 1 on each axis (0 when it leaves). */
  setPointer(x: number, y: number, inside = true): void {
    this.pointer = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
    this.pointerIn = inside;
  }

  /** Jump straight to a drawing (used by the timeline). It draws itself in again. */
  goTo(index: number): void {
    const { base } = splitProgress(this.z);
    const cycle = Math.floor(base / COUNT) * COUNT;
    this.z = this.target = cycle + wrapIndex(index, COUNT);
    if (!this.reducedMotion) this.intro = 0.2;
    this.schedule();
  }

  /** Smoothly travel to the next or previous whole drawing. */
  step(dir: 1 | -1): void {
    // from where the picture is, not from where it was heading, so a step answers at once
    const from = this.z;
    this.target = dir > 0 ? Math.floor(from + 1e-3) + 1 : Math.ceil(from - 1e-3) - 1;
    this.stepping = true;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.softTimer);
    this.resizeObs?.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    for (const s of this.slots) s.worker?.terminate();
    for (let i = 0; i < COUNT; i++) this.release(i, null);
    this.sprites.dispose();
    for (const a of this.arrivals) for (const l of a.layers) if ('close' in l.bitmap) l.bitmap.close();
    this.arrivals = [];
  }

  /** Sets the clock of a frozen view (for strips of frames over time); redraws at once. */
  setClock(t: number): void {
    this.time = t;
    if (this.frozen) this.frozen.t = t;
    this.pokeGen++;
  }

  /** Moves a frozen view straight to a depth (for strips of frames through a zoom); redraws at once. */
  setDepth(z: number): void {
    if (!this.frozen) return;
    this.frozen.z = z;
    this.z = this.target = z;
    this.pokeGen++;
  }

  /** Current position, for the URL and tests. */
  get progress(): number {
    return this.z;
  }

  get pixelRatio(): number {
    return this.dpr;
  }

  get renderer(): string {
    return this.sr ? 'webgl2-stroke' : this.isGL ? 'webgl2' : 'canvas2d';
  }

  /** Texture memory in use, in megabytes (for checks). */
  get textureMB(): number {
    return this.be.bytes / 1048576;
  }

  // ------------------------------------------------------------------ textures

  private key(index: number, lod: number): string {
    return `${index}:${lod}`;
  }

  private has(index: number, lod: number): boolean {
    return this.scenes[index].lods.has(lod);
  }

  private lodsOf(index: number): number[] {
    const meta = this.scenes[index].meta;
    if (!meta) return [0];
    const set = new Set<number>([0]);
    for (const plan of meta.plans) for (const p of plan) set.add(p.lod);
    return [...set].sort((a, b) => a - b);
  }

  /** What should be rendered, most urgent first, for the current position. */
  private wanted(): Array<[number, number]> {
    const { base, f } = splitProgress(this.target);
    const b = wrapIndex(base, COUNT);
    const at = (d: number) => wrapIndex(b + d, COUNT);
    const hi = (i: number) => this.lodsOf(i).filter((l) => l > 0).map((l) => [i, l] as [number, number]);
    // while the camera is still on its way to the target, what it shows now stays
    const zb = wrapIndex(Math.floor(this.z), COUNT);
    const now: Array<[number, number]> = zb === b ? [] : [[zb, 0], [wrapIndex(zb + 1, COUNT), 0]];
    if (this.isSoftGL) {
      const list: Array<[number, number]> = [[b, 0], [at(1), 0]];
      if (f > 0.15) list.push(...hi(b));
      return [...now, ...list];
    }
    const list: Array<[number, number]> = [[b, 0], [at(1), 0], ...hi(b), [at(2), 0]];
    if (f > 0.5) list.push(...hi(at(1)));
    list.push([at(-1), 0]);
    const prevTop = this.lodsOf(at(-1)).filter((l) => l > 0).pop();
    if (prevTop !== undefined && f < 0.2) list.push([at(-1), prevTop]);
    if (f <= 0.5) list.push(...hi(at(1)));
    list.push([at(3), 0]);
    return [...now, ...list];
  }

  private schedule(): void {
    if (this.disposed || this.lost) return;
    const wanted = this.wanted();
    const keep = new Set(wanted.map(([i, l]) => this.key(i, l)));
    for (let i = 0; i < COUNT; i++) this.release(i, keep);
    const todo = wanted.filter(([i, l]) => !this.has(i, l) && !this.inFlight.has(this.key(i, l)));
    const liveSlots = this.slots.filter((s) => s.worker);
    if (liveSlots.length) {
      for (const slot of liveSlots) {
        if (slot.busy) continue;
        const next = todo.shift();
        if (!next) break;
        this.dispatch(slot, next[0], next[1]);
      }
    } else if (!this.fallbackBusy && todo.length) {
      void this.renderOnMainThread(todo[0][0], todo[0][1]);
    }
    this.updateLoading();
  }

  /** Frees the levels of a drawing not in `keep` (all of them when keep is null). */
  private release(index: number, keep: Set<string> | null): void {
    const s = this.scenes[index];
    for (const [lod, layers] of s.lods) {
      if (keep && keep.has(this.key(index, lod))) continue;
      for (const t of layers.values()) this.be.free(t);
      s.lods.delete(lod);
      if (lod === 0) {
        for (const t of s.aux.values()) this.be.free(t);
        s.aux.clear();
        for (const m of s.meshes.values()) {
          this.sr?.free(m);
          this.be.bytes -= m.bytes;
        }
        s.meshes.clear();
      }
    }
  }

  private dispatch(slot: WorkerSlot, index: number, lod: number): void {
    const id = ++this.jobId;
    const job: RenderJob = { id, index, lod, sizes: this.sizes, stroke: !!this.sr };
    slot.busy = true;
    this.pending.set(id, this.key(index, lod));
    this.inFlight.add(this.key(index, lod));
    slot.worker!.postMessage(job);
  }

  private onDone(slot: WorkerSlot, data: { id: number; meta?: SceneMeta; layers?: Arrival['layers']; aux?: RenderedAux[]; meshes?: Arrival['meshes']; ms?: number; error?: string }): void {
    slot.busy = false;
    const key = this.pending.get(data.id);
    this.pending.delete(data.id);
    if (key) this.inFlight.delete(key);
    if (this.disposed) {
      data.layers?.forEach((l) => 'close' in l.bitmap && l.bitmap.close());
      return;
    }
    if (key && data.meta && data.layers) {
      const [index, lod] = key.split(':').map(Number);
      this.arrivals.push({ index, lod, meta: data.meta, layers: data.layers, aux: data.aux ?? [], meshes: data.meshes });
      if (data.ms !== undefined && lod === 0) this.stats.builds.push({ era: index, ms: Math.round(data.ms) });
    } else if (data.error) {
      console.warn('drawing failed', key, data.error);
    }
    this.schedule();
  }

  private async renderOnMainThread(index: number, lod: number): Promise<void> {
    this.fallbackBusy = true;
    const key = this.key(index, lod);
    this.inFlight.add(key);
    try {
      const { renderLevel, sceneMeta, strokeScene } = await import('./draw');
      await new Promise((r) => setTimeout(r, 0));
      if (this.disposed) return;
      if (this.sr) {
        const out = strokeScene(index);
        this.arrivals.push({ index, lod, meta: out.meta, layers: [], aux: [], meshes: out.meshes });
        return;
      }
      const make = (w: number, h: number) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      };
      const sizes = { base: Math.min(this.sizes.base, 1536), hi: Math.min(this.sizes.hi, 1024) };
      const meta = sceneMeta(index, sizes, make);
      const out = renderLevel(meta, lod, make);
      this.arrivals.push({ index, lod, meta, layers: out.layers.map((l) => ({ layer: l.layer, crop: l.crop, bitmap: l.canvas as HTMLCanvasElement })), aux: out.aux });
    } catch (err) {
      console.warn('drawing failed', key, err);
    } finally {
      this.inFlight.delete(key);
      this.fallbackBusy = false;
    }
    this.schedule();
  }

  /** Uploads arrived drawings, a little per frame so the zoom never stutters. */
  private upload(budgetMs: number): void {
    const t0 = performance.now();
    while (this.arrivals.length && performance.now() - t0 < budgetMs) {
      const a = this.arrivals.shift()!;
      const s = this.scenes[a.index];
      if (!s.meta) {
        s.meta = a.meta;
        s.paper = rgb(a.meta.paper);
        s.haze = rgb(a.meta.atmos.haze);
        if (a.meta.hole.length >= 3) s.shape = this.be.shape(a.meta.hole);
        const { px, py } = LINKS[a.index];
        s.veilR = 1.25 * a.meta.hole.reduce((r, [x, y]) => Math.max(r, Math.hypot(x - px, y - py)), 60);
        const order = a.meta.layers.filter((l) => !l.veil);
        const n = Math.max(1, order.length);
        s.windows = a.meta.layers.map((l) => {
          const k = order.indexOf(l);
          const r0 = 0.26 + (0.38 * Math.max(0, k)) / n;
          return l.draw ?? [r0, r0 + 0.2];
        });
        for (const l of a.meta.layers) if (l.sprite) this.sprites.get(l.sprite);
      }
      const wanted = new Set(this.wanted().map(([i, l]) => this.key(i, l)));
      if (!wanted.has(this.key(a.index, a.lod)) || s.lods.has(a.lod)) {
        for (const l of a.layers) if ('close' in l.bitmap) l.bitmap.close();
        continue;
      }
      if (a.meshes && this.sr) {
        for (const m of a.meshes) {
          if (m.mesh.nv <= 0) continue;
          const gm = this.sr.mesh(m.mesh);
          this.be.bytes += gm.bytes;
          s.meshes.set(m.layer, gm);
        }
        s.lods.set(a.lod, new Map());
        this.uploads++;
        continue;
      }
      const map = new Map<number, GLTex>();
      for (const l of a.layers) {
        map.set(l.layer, this.be.texture(l.bitmap, l.crop));
        if (this.isGL && 'close' in l.bitmap) l.bitmap.close();
      }
      s.lods.set(a.lod, map);
      this.uploads++;
      if (a.lod === 0 && this.isGL) {
        for (const x of a.aux) s.aux.set(x.layer, this.be.auxTexture(x.data, x.w, x.h, x.crop));
      }
    }
    this.updateLoading();
  }

  private updateLoading(): void {
    const { base } = splitProgress(this.z);
    const loading = !this.has(wrapIndex(base, COUNT), 0);
    if (loading !== this.lastLoading) {
      this.lastLoading = loading;
      this.cb.onLoading(loading);
    }
  }

  private onLost = (e: Event): void => {
    e.preventDefault();
    this.lost = true;
    // the textures went with the context; forget them without deleting
    for (const s of this.scenes) {
      s.lods.clear();
      s.aux.clear();
      s.meshes.clear();
      s.shape = null;
    }
    (this.be as { bytes: number }).bytes = 0;
  };

  private onRestored = (): void => {
    try {
      this.be = new GLCompositor(this.canvas, { antialias: this.wantStroke });
      if (this.wantStroke) this.sr = new StrokeRenderer((this.be as GLCompositor).gl);
    } catch {
      return;
    }
    this.lost = false;
    for (const s of this.scenes) if (s.meta && s.meta.hole.length >= 3) s.shape = this.be.shape(s.meta.hole);
    this.sprites.reuploadAll((cv) => this.be.texture(cv, { x0: 0, y0: 0, x1: 1, y1: 1 }));
    this.schedule();
  };

  // ------------------------------------------------------------------ frame loop

  private resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (w !== this.canvas.width || h !== this.canvas.height) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    const raw = Math.max(0, now - this.lastT);
    const dt = Math.min(0.1, raw / 1000);
    this.lastT = now;
    this.measure(raw);
    if (!this.reducedMotion && !this.frozen) this.time += dt;

    this.upload(this.isGL ? 7 : 3);

    const { base, f } = splitProgress(this.target);
    const b = wrapIndex(base, COUNT);
    const ready = this.has(b, 0) && this.has(wrapIndex(base + 1, COUNT), 0);
    if (!this.paused && ready && this.intro >= 1) this.target += dt * driftSpeed(f, DRIFT, LINKS[b].k);
    if (this.has(wrapIndex(Math.floor(this.z), COUNT), 0) && this.intro < 1) this.intro = Math.min(1, this.intro + dt * (this.isSoftGL ? 0.9 : 0.18));

    const prevZ = this.z;
    if (this.reducedMotion) {
      this.z = this.target;
    } else {
      // a step asked for by hand travels quicker than the drift catches up
      const k = 1 - Math.exp(-dt * (this.stepping ? 5.2 : 3.6));
      this.z += (this.target - this.z) * k;
      if (Math.abs(this.target - this.z) < 1e-5) this.z = this.target;
      if (Math.abs(this.target - this.z) < 0.01) this.stepping = false;
    }
    // the nearest layers lean with the pointer, and drift a little on their own,
    // as if the picture were held in a hand that is never quite still
    const tt = this.time;
    const sway = this.reducedMotion ? [0, 0] : [0.34 * Math.sin(tt * 0.107) + 0.14 * Math.sin(tt * 0.261 + 1.3), 0.26 * Math.sin(tt * 0.083 + 2.1) + 0.1 * Math.sin(tt * 0.197 + 0.4)];
    const kl = 1 - Math.exp(-dt * 1.8);
    this.look[0] += (this.pointer[0] * 0.8 + sway[0] - this.look[0]) * kl;
    this.look[1] += (this.pointer[1] * 0.8 + sway[1] - this.look[1]) * kl;
    // eyes: on the pointer while it is over the picture, on a tap for a moment after it
    if (this.tapLook && this.time > this.tapLook.until) this.tapLook = null;
    const want: [number, number] | null = this.tapLook
      ? this.tapLook.at
      : this.pointerIn
        ? [((this.pointer[0] + 1) / 2) * this.canvas.width, ((this.pointer[1] + 1) / 2) * this.canvas.height]
        : null;
    if (!want || this.reducedMotion) this.eyeAt = null;
    else if (!this.eyeAt) this.eyeAt = [want[0], want[1]];
    else {
      const ke = 1 - Math.exp(-dt * 10);
      this.eyeAt[0] += (want[0] - this.eyeAt[0]) * ke;
      this.eyeAt[1] += (want[1] - this.eyeAt[1]) * ke;
    }
    for (const [k, at] of this.pokes) if (this.time - at > Math.max(POKE_TIME, POKE_HOLD) + 0.5) this.pokes.delete(k);

    const prevBase = Math.floor(prevZ);
    if (Math.floor(this.z) !== prevBase || Math.floor(this.target) !== prevBase) this.schedule();

    const idle = this.paused && this.intro >= 1 && Math.abs(this.target - this.z) < 1e-4 && this.arrivals.length === 0 && (this.pokes.size === 0 || !!this.frozen);
    if (!this.lost) {
      if ((this.isSoftGL || !this.isGL || this.reducedMotion) && idle) {
        const sig = `${this.z.toFixed(4)}:${this.canvas.width}x${this.canvas.height}:${this.uploads}:${this.pokeGen}:${this.pokes.size}`;
        if (sig !== this.softDrawn) {
          this.draw();
          this.softDrawn = sig;
        }
      } else {
        this.draw();
        this.softDrawn = '';
      }
    }

    const zs = splitProgress(this.z);
    const era = wrapIndex(zs.f > SWITCH_AT ? zs.base + 1 : zs.base, COUNT);
    if (era !== this.lastEra) {
      this.lastEra = era;
      this.cb.onEra(era);
    }
    if (this.isSoftGL || (!this.isGL && idle)) {
      this.softTimer = window.setTimeout(() => {
        if (!this.disposed) this.raf = requestAnimationFrame(this.tick);
      }, idle ? 250 : 120);
    } else {
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  /** Moving average and 95th percentile of frame time over the last two seconds or so. */
  private measure(ms: number): void {
    if (ms <= 0 || ms > 1000) return;
    const st = this.stats;
    st.frames++;
    st.ms = st.ms ? st.ms + (ms - st.ms) * 0.05 : ms;
    st.fps = 1000 / st.ms;
    this.frameTimes.push(ms);
    if (this.frameTimes.length > 120) this.frameTimes.shift();
    if (st.frames % 30 === 0) {
      const sorted = [...this.frameTimes].sort((a, b) => a - b);
      st.p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
    }
  }

  private draw(): void {
    this.drawFrame();
    this.be.end({ frame: Math.floor(this.time * 8), grain: 0.028, px: this.dpr });
  }

  private drawFrame(): void {
    const be = this.be;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const { base, f } = splitProgress(this.z);
    const b = wrapIndex(base, COUNT);
    const S = this.scenes[b];
    be.time = this.time;
    be.boilK = this.time * 0.12;
    be.boil = this.reducedMotion ? 0 : 0.85 * this.dpr;
    const [alx, aly] = S.meta?.atmos.light ?? [-0.55, -0.75];
    const lightDir: [number, number, number] = [
      alx * 0.56 + this.look[0] * 0.2,
      aly * 0.56 + this.look[1] * 0.16,
      0.82,
    ];
    if (this.sr) {
      this.sr.time = this.time;
      // the lines boil on threes: three held poses in turn, eight a second
      this.sr.boilK = Math.floor(this.time * 8) % 3;
      this.sr.boil = this.reducedMotion ? 0 : 0.7 * this.dpr;
      this.sr.grainPx = 1.25 * this.dpr;
      this.sr.lightDir = lightDir;
    }
    if (this.isGL) {
      const gb = be as GLCompositor;
      gb.lightDir = lightDir;
      gb.spriteBoilK = Math.floor(this.time * 8) % 3;
      gb.grainPx = 1.25 * this.dpr;
      if (this.sr) gb.tooth = this.sr.tooth;
    }
    be.begin(W, H, S.paper, this.film);
    if (!S.meta || !S.lods.has(0)) return;
    const X = baseAffine(W, H, f, LINKS[b]);
    const m = Math.pow(LINKS[b].k, f);
    this.viewF = f;
    this.drawScene(b, X, m, this.intro, f, 0, 0);

    // the near frame of the previous drawing is still passing the camera
    if (f < 0.16) {
      const p = wrapIndex(b - 1, COUNT);
      const P = this.scenes[p];
      if (P.meta && P.lods.has(0)) {
        be.level(0);
        const Xp = parentAffine(X, LINKS[p]);
        const mp = m * LINKS[p].k;
        const fp = 1 + (f * Math.log(LINKS[b].k)) / Math.log(LINKS[p].k);
        P.meta.layers.forEach((l, li) => {
          if (l.front && !l.veil && l.rho === 1) this.drawLayer(p, li, Xp, mp, 1, fp, 0);
        });
      }
    }
  }

  private drawScene(i: number, X: Affine, m: number, a: number, f: number, level: number, depth: number): void {
    const be = this.be;
    const S = this.scenes[i];
    if (!S.meta) return;
    const next = wrapIndex(i + 1, COUNT);
    const open = f > OPEN_AT && depth === 0 && !!S.shape;
    if (open) {
      be.cut(S.shape!, X, level);
      be.only(level);
    } else {
      be.level(level);
    }
    S.meta.layers.forEach((l, li) => {
      if (!l.front) this.drawLayer(i, li, X, m, a, f, depth);
    });
    if (open) {
      be.level(level + 1);
      const N = this.scenes[next];
      be.fill(S.shape!, X, N.paper);
      if (N.meta && N.lods.has(0)) {
        const cX = childAffine(X, LINKS[i]);
        const cm = m / LINKS[i].k;
        const cf = Math.log(cm) / Math.log(LINKS[next].k);
        this.drawScene(next, cX, cm, clamp01(f), cf, level + 1, depth + 1);
      }
      be.level(level);
    }
    S.meta.layers.forEach((l, li) => {
      if (l.front) this.drawLayer(i, li, X, m, a, f, depth);
    });
  }

  private drawLayer(i: number, li: number, X: Affine, m: number, a: number, f: number, depth: number): void {
    const S = this.scenes[i];
    const spec = S.meta!.layers[li];
    const sc = depthScale(m, spec.rho);
    if (!(sc < 14)) return;
    let reveal = 1;
    if (spec.veil) reveal = (1 - ramp(f, spec.undraw[0], spec.undraw[1])) * (a < 1 ? ramp(a, 0.5, 0.86) : 1);
    else if (a < 1) reveal = ramp(a, S.windows[li][0], S.windows[li][1]);
    // some layers wait for the camera: they draw themselves in as it comes near
    if (spec.enter) reveal = Math.min(reveal, ramp(f, spec.enter[0], spec.enter[1]));
    if (reveal <= 0) return;
    let fade = 1;
    if (sc > 6) fade *= 1 - smoothstep(6, 12, sc);
    if (spec.rho > 1 && !spec.hold) fade *= 1 - smoothstep(0.86, 0.99, f);
    if (fade <= 0.01) return;

    if (spec.sprite) {
      const sp = spec.sprite;
      const sheet = this.sprites.get(sp);
      if (!sheet.ready || !sheet.tex || !sheet.info) return;
      const aff = this.affOf(i, spec.rho, X, m, depth);
      const pose = this.poseOf(i, spec, aff, depth);
      if (pose.show <= 0.01) return;
      // a character rushing past the lens goes out of focus and away before its picture breaks up
      const grow = sc / m;
      const pass = 1 - smoothstep(2.4, 4.0, grow);
      if (pass <= 0.01) return;
      const pokeAt = this.pokes.get(`${i}|${spec.anim?.group ?? spec.name}`);
      const act = actingPose(sp, this.time, pokeAt !== undefined ? this.time - pokeAt : undefined);
      const A = posePlacement(sp, sheet.info, act.a);
      const B = posePlacement(sp, sheet.info, act.b);
      const idle = idleOf(sp);
      const still = this.reducedMotion;
      const tt = this.time;
      const breath = still ? 0 : idle.breath[1] * (0.5 + 0.5 * Math.sin((Math.PI * 2 * tt) / idle.breath[0] + idle.phase * 6.283));
      const lean = still ? 0 : idle.lean[1] * Math.sin((Math.PI * 2 * tt) / idle.lean[0] + idle.phase * 3.1);
      const g = S.meta!.atmos.grade;
      const soft = Math.max(this.softOf(spec.rho, grow, depth), still ? 0 : 0.85 * smoothstep(1.35, 2.8, grow));
      this.be.sprite({
        tex: sheet.tex,
        quadA: A.box,
        uvA: A.uv,
        quadB: B.box,
        uvB: B.uv,
        mix: act.a === act.b ? 0 : act.mix,
        reveal,
        aff,
        pivot: spec.anim?.pivot ?? sp.anchor,
        angle: pose.angle,
        move: pose.move,
        foot: sp.anchor,
        height: sp.height,
        breath,
        lean,
        fade: fade * pose.show * pass,
        enlarge: (aff.s * sp.height) / Math.max(1, sheet.info.charH),
        haze: this.hazeOf(i, spec.rho, f, depth),
        soft,
        grade: g ? { tint: rgb(g.tint), amount: g.amount, sat: g.sat } : null,
        paper: S.paper,
        seed: spriteSeed(sp),
      });
      return;
    }

    if (this.sr) {
      const mesh = S.meshes.get(li);
      if (!mesh) return;
      const aff = this.affOf(i, spec.rho, X, m, depth);
      const pose = this.poseOf(i, spec, aff, depth);
      if (pose.show <= 0.01) return;
      const t = this.time;
      const flick = this.reducedMotion ? 0 : 0.085 * (Math.sin(t * 8.3) + 0.6 * Math.sin(t * 4.7 + 1) + 0.4 * Math.sin(t * 13.9 + 2));
      const be = this.be as GLCompositor;
      const veil = spec.veil && reveal < 0.999 ? this.veilOf(i) : undefined;
      this.sr.draw(
        {
          mesh,
          aff,
          pivot: spec.anim?.pivot ?? [0, 0],
          angle: pose.angle,
          bend: spec.anim?.bend,
          move: pose.move,
          reveal,
          fade: fade * pose.show,
          wind: this.reducedMotion ? 0 : 1,
          flick,
          extend: depth > 0 && !spec.anim ? { pad: PAD, apron: APRON } : undefined,
          haze: this.hazeOf(i, spec.rho, f, depth),
          soft: this.softOf(spec.rho, sc / m, depth),
          veil,
        },
        be.W,
        be.H
      );
      return;
    }
    // sharpest level already uploaded that covers this point of the step
    let tex: GLTex | undefined;
    if (depth === 0) {
      for (let lod = LEVELS - 1; lod >= 0 && !tex; lod--) {
        if (lod > 0 && lodStart(lod, LEVELS) > f + 1e-6) continue;
        tex = S.lods.get(lod)?.get(li);
      }
    } else {
      tex = S.lods.get(0)?.get(li);
    }
    if (!tex) return;

    const aff = this.affOf(i, spec.rho, X, m, depth);
    const an = spec.anim;
    const t = this.time;
    const pose = this.poseOf(i, spec, aff, depth);
    const angle = pose.angle;
    const move = pose.move;
    if (pose.show <= 0.01) return;
    fade *= pose.show;
    // a drawing seen through its parent's portal: the portal can be wider than the
    // drawing, so layers that reach the drawing's edge are stretched out to cover it
    let extend: GLTex['crop'] | undefined;
    if (depth > 0 && !an) {
      const c = tex.crop;
      const at = (v: number, edge: number) => Math.abs(v - edge) < 1;
      if (at(c.x0, -PAD) || at(c.x1, PAD) || at(c.y0, -PAD) || at(c.y1, PAD)) {
        extend = {
          x0: at(c.x0, -PAD) ? -APRON : c.x0,
          x1: at(c.x1, PAD) ? APRON : c.x1,
          y0: at(c.y0, -PAD) ? -APRON : c.y0,
          y1: at(c.y1, PAD) ? APRON : c.y1,
        };
      }
    }
    const flick = this.reducedMotion ? 0 : 0.085 * (Math.sin(t * 8.3) + 0.6 * Math.sin(t * 4.7 + 1) + 0.4 * Math.sin(t * 13.9 + 2));
    this.be.layer({
      tex,
      aux: S.aux.get(li) ?? null,
      aff,
      pivot: an?.pivot ?? [0, 0],
      angle,
      move,
      reveal,
      fade,
      wind: this.reducedMotion ? 0 : 1,
      flick,
      extend,
    });
  }

  // ------------------------------------------------------------------ air and focus

  /**
   * The air between the camera and a layer. Far layers sink into the drawing's own
   * air; a drawing first seen through a portal wears the air of the one around it,
   * and loses it as it grows; and a drawing about to be left takes on a little of
   * the air of the next, so the two meet halfway.
   */
  private hazeOf(i: number, rho: number, f: number, depth: number): [number, number, number, number] | undefined {
    const parts: Array<[[number, number, number], number]> = [];
    const far = clamp01((1 - rho) / 0.6);
    if (far > 0) parts.push([this.scenes[i].haze, 0.34 * Math.pow(far, 1.2)]);
    if (depth > 0) parts.push([this.scenes[wrapIndex(i - 1, COUNT)].haze, 0.45 * (1 - smoothstep(OPEN_AT, 0.8, this.viewF))]);
    else if (f > 0.55) parts.push([this.scenes[wrapIndex(i + 1, COUNT)].haze, 0.18 * smoothstep(0.55, 1, f)]);
    let keep = 1;
    let w = 0;
    const c: [number, number, number] = [0, 0, 0];
    for (const [col, amt] of parts) {
      if (amt <= 0.002) continue;
      keep *= 1 - amt;
      w += amt;
      for (let j = 0; j < 3; j++) c[j] += col[j] * amt;
    }
    if (w <= 0) return undefined;
    return [c[0] / w, c[1] / w, c[2] / w, 1 - keep];
  }

  /**
   * How far out of focus a layer is. The far distance is a little soft; what is
   * near stays sharp while it faces the camera and softens as it rushes past the
   * lens; and a drawing seen deep in a portal is soft until the camera nears it.
   */
  private softOf(rho: number, grow: number, depth: number): number {
    if (this.reducedMotion) return 0;
    let soft = clamp01((1 - rho - 0.15) * 1.6) * 0.5;
    if (rho > 1) soft = Math.max(soft, 0.7 * smoothstep(1.8, 4, grow));
    if (depth > 0) soft = Math.max(soft, 0.4 * (1 - smoothstep(OPEN_AT, 0.7, this.viewF)));
    return soft;
  }

  /** A portal's veil dissolves from its middle toward the air of the drawing behind it. */
  private veilOf(i: number): { x: number; y: number; r: number; to: [number, number, number] } {
    const S = this.scenes[i];
    const N = this.scenes[wrapIndex(i + 1, COUNT)];
    const to: [number, number, number] = [0, 1, 2].map((j) => N.paper[j] * 0.7 + N.haze[j] * 0.3) as [number, number, number];
    return { x: LINKS[i].px, y: LINKS[i].py, r: S.veilR, to };
  }

  // ------------------------------------------------------------------ puppets

  /** Where a layer at depth rho lands on screen, leaning with the pointer when near. */
  private affOf(i: number, rho: number, X: Affine, m: number, depth: number): Affine {
    const aff = { ...layerAffine(X, m, rho, LINKS[i]) };
    if (depth === 0 && rho !== 1 && !this.reducedMotion) {
      const lean = (rho - 1) * LOOK * Math.min(this.canvas.width, this.canvas.height);
      aff.tx -= this.look[0] * lean;
      aff.ty -= this.look[1] * lean * 0.6;
    }
    return aff;
  }

  /** A layer's pose this frame, with its eyes on the pointer and any tap still playing. */
  private poseOf(i: number, spec: LayerSpec, aff: Affine, depth: number): Pose {
    const an = spec.anim;
    if (!an) return animPose(null, this.time);
    const env: PoseEnv = {};
    if (an.look && depth === 0 && this.eye) env.look = [(this.eye[0] - aff.tx) / aff.s, (this.eye[1] - aff.ty) / aff.s];
    const at = this.pokes.get(`${i}|${an.group ?? spec.name}`);
    if (at !== undefined) env.poked = this.time - at;
    return animPose(an, this.time, env);
  }

  /** Where the eyes should look on screen, in device pixels, or null to let them wander. */
  private get eye(): [number, number] | null {
    return this.eyeAt;
  }

  /**
   * A tap at a point of the canvas (-1..1 on each axis). Whatever puppet is there
   * reacts; the eyes in the picture turn to look at the spot for a moment.
   * Returns true if something was hit.
   */
  poke(nx: number, ny: number): boolean {
    const sx = ((nx + 1) / 2) * this.canvas.width;
    const sy = ((ny + 1) / 2) * this.canvas.height;
    this.tapLook = { at: [sx, sy], until: this.time + 2.6 };
    const hit = this.hitAt(sx, sy);
    this.pokeGen++;
    if (!hit) return false;
    const key = `${hit.i}|${hit.group}`;
    const last = this.pokes.get(key);
    // a second tap while it is still reacting does not restart it from the top
    if (last === undefined || this.time - last > POKE_TIME * 0.6) this.pokes.set(key, this.time);
    return true;
  }

  /** For pictures of a reaction: tap, then wind that tap back by age seconds. */
  pokeAged(nx: number, ny: number, age: number): boolean {
    const hit = this.poke(nx, ny);
    for (const [k, at] of this.pokes) if (at === this.time) this.pokes.set(k, at - age);
    this.pokeGen++;
    return hit;
  }

  /** True if a tap at this point (-1..1) would set something off: for the cursor. */
  hover(nx: number, ny: number): boolean {
    return !!this.hitAt(((nx + 1) / 2) * this.canvas.width, ((ny + 1) / 2) * this.canvas.height);
  }

  /** The front-most puppet under a point of the canvas, in the drawing in view or the one in its portal. */
  private hitAt(sx: number, sy: number): { i: number; group: string } | null {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const { base, f } = splitProgress(this.z);
    const b = wrapIndex(base, COUNT);
    const X = baseAffine(W, H, f, LINKS[b]);
    const m = Math.pow(LINKS[b].k, f);
    const S = this.scenes[b];
    if (!S.meta) return null;
    // inside an open portal, the tap goes to the drawing growing there
    if (f > OPEN_AT && S.meta.hole.length >= 3 && pointIn(S.meta.hole, (sx - X.tx) / X.s, (sy - X.ty) / X.s)) {
      const next = wrapIndex(b + 1, COUNT);
      const N = this.scenes[next];
      if (!N.meta) return null;
      const cX = childAffine(X, LINKS[b]);
      return this.hitScene(next, cX, m / LINKS[b].k, sx, sy, 1);
    }
    return this.hitScene(b, X, m, sx, sy, 0);
  }

  private hitScene(i: number, X: Affine, m: number, sx: number, sy: number, depth: number): { i: number; group: string } | null {
    const meta = this.scenes[i].meta;
    if (!meta) return null;
    const cands: Array<{ group: string; rho: number; order: number; test: (u: number, v: number) => boolean }> = [];
    const grouped = new Map<string, number>();
    meta.layers.forEach((l, li) => {
      const g = l.anim?.group;
      if (g) grouped.set(g, Math.max(grouped.get(g) ?? -1, li + (l.front ? 1000 : 0)));
    });
    for (const h of meta.hots) {
      cands.push({ group: h.group, rho: h.rho, order: grouped.get(h.group) ?? 0, test: (u, v) => pointIn(h.shape, u, v) });
    }
    meta.layers.forEach((l, li) => {
      const an = l.anim;
      const bx = l.box;
      if (!an || an.group || l.veil || !bx) return;
      // only things small enough to point at: not the clouds or a whole sky
      if ((bx.x1 - bx.x0) * (bx.y1 - bx.y0) > 380 * 380) return;
      const pad = 10;
      cands.push({ group: l.name, rho: l.rho, order: li + (l.front ? 1000 : 0), test: (u, v) => u > bx.x0 - pad && u < bx.x1 + pad && v > bx.y0 - pad && v < bx.y1 + pad });
    });
    cands.sort((a, c) => c.rho - a.rho || c.order - a.order);
    for (const c of cands) {
      const aff = this.affOf(i, c.rho, X, m, depth);
      if (c.test((sx - aff.tx) / aff.s, (sy - aff.ty) / aff.s)) return { i, group: c.group };
    }
    return null;
  }
}

/** Even-odd point in polygon. */
function pointIn(poly: Array<[number, number]>, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
