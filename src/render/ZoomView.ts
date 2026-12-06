/**
 * Main-thread compositor. Drawings are rendered off the main thread (one or two
 * workers) into bitmaps at several levels of detail; every frame this class works
 * out where the base drawing and the drawings nested in its portals sit on screen
 * and paints the sharpest bitmaps it has for each.
 */
import { ERAS, LINKS } from '../data/eras';
import {
  Crop,
  chain,
  driftSpeed,
  lodCrops,
  pixelsPerUnit,
  smoothstep,
  splitProgress,
  viewAt,
  wrapIndex,
} from './camera';
import type { RenderJob } from './worker';

const LEVELS = 4;
const DEPTH = 4;
const PAPER = '#f5f0e3';
const COUNT = ERAS.length;
/** Drawings per second at the fastest point of the drift. */
const DRIFT = 0.12;
/** f at which the tag switches to the next drawing (it fills the screen by then). */
const SWITCH_AT = 0.8;

interface Texture {
  source: CanvasImageSource & { close?: () => void };
  crop: Crop;
  size: number;
}

interface Callbacks {
  onEra(index: number): void;
  onLoading(loading: boolean): void;
}

interface WorkerSlot {
  worker: Worker | null;
  busy: boolean;
}

export class ZoomView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: Callbacks;
  private textures = new Map<string, Texture>();
  private pending = new Map<number, string>();
  private crops = LINKS.map((l) => lodCrops(l, LEVELS));
  private slots: WorkerSlot[] = [];
  private jobId = 0;
  private z: number;
  private target: number;
  private paused: boolean;
  private reducedMotion: boolean;
  private lastT = 0;
  private raf = 0;
  private dirty = true;
  private lastEra = -1;
  private lastLoading: boolean | null = null;
  private disposed = false;
  private sizeL0: number;
  private sizeHi: number;
  private dpr = 1;
  private resizeObs: ResizeObserver | null = null;
  private fallbackBusy = false;

  constructor(canvas: HTMLCanvasElement, cb: Callbacks, opts: { era: number; paused: boolean; reducedMotion: boolean }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.cb = cb;
    this.z = opts.era;
    this.target = opts.era;
    this.paused = opts.paused;
    this.reducedMotion = opts.reducedMotion;
    const big = Math.max(window.screen?.width ?? 1280, window.screen?.height ?? 800) * Math.min(2, window.devicePixelRatio || 1);
    this.sizeL0 = big > 1600 ? 2048 : 1536;
    this.sizeHi = big > 1600 ? 1600 : 1152;

    const canWork = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferToImageBitmap' in OffscreenCanvas.prototype;
    const count = canWork ? Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)) : 0;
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
    this.dirty = true;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.dirty = true;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /** Jump straight to a drawing (used by the timeline). */
  goTo(index: number): void {
    const { base } = splitProgress(this.z);
    const cycle = Math.floor(base / COUNT) * COUNT;
    this.z = this.target = cycle + wrapIndex(index, COUNT);
    this.dirty = true;
    this.schedule();
  }

  /** Smoothly travel to the next or previous whole drawing. */
  step(dir: 1 | -1): void {
    this.target = dir > 0 ? Math.floor(this.target + 1e-3) + 1 : Math.ceil(this.target - 1e-3) - 1;
    this.dirty = true;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs?.disconnect();
    for (const s of this.slots) s.worker?.terminate();
    for (const t of this.textures.values()) t.source.close?.();
    this.textures.clear();
  }

  // ------------------------------------------------------------------ textures

  private key(index: number, lod: number): string {
    return `${index}:${lod}`;
  }

  /** What should be rendered, most urgent first, for the current position. */
  private wanted(): Array<[number, number]> {
    const { base, f } = splitProgress(this.target);
    const b = wrapIndex(base, COUNT);
    const at = (d: number) => wrapIndex(b + d, COUNT);
    const list: Array<[number, number]> = [
      [b, 0],
      [at(1), 0],
      [at(2), 0],
      [b, 1],
      [b, 2],
      [b, 3],
      [at(3), 0],
      [at(1), 1],
      [at(1), 2],
      [at(1), 3],
      [at(4), 0],
      [at(-1), 0],
    ];
    if (f > 0.6) list.splice(3, 0, [at(1), 1]);
    return list;
  }

  private schedule(): void {
    if (this.disposed) return;
    const wanted = this.wanted();
    const keep = new Set(wanted.map(([i, l]) => this.key(i, l)));
    // evict what is no longer near
    for (const [k, t] of this.textures) {
      if (!keep.has(k)) {
        t.source.close?.();
        this.textures.delete(k);
      }
    }
    const inFlight = new Set(this.pending.values());
    const todo = wanted.filter(([i, l]) => !this.textures.has(this.key(i, l)) && !inFlight.has(this.key(i, l)));
    const liveSlots = this.slots.filter((s) => s.worker);
    if (liveSlots.length) {
      for (const slot of liveSlots) {
        if (slot.busy) continue;
        const next = todo.shift();
        if (!next) break;
        this.dispatch(slot, next[0], next[1]);
      }
    } else if (!this.fallbackBusy && todo.length) {
      this.renderOnMainThread(todo[0][0], todo[0][1]);
    }
    this.updateLoading();
  }

  private dispatch(slot: WorkerSlot, index: number, lod: number): void {
    const id = ++this.jobId;
    const job: RenderJob = { id, index, lod, crop: this.crops[index][lod], size: lod === 0 ? this.sizeL0 : this.sizeHi };
    slot.busy = true;
    this.pending.set(id, this.key(index, lod));
    slot.worker!.postMessage(job);
  }

  private onDone(slot: WorkerSlot, data: { id: number; bitmap?: ImageBitmap; error?: string }): void {
    slot.busy = false;
    const key = this.pending.get(data.id);
    this.pending.delete(data.id);
    if (this.disposed) {
      data.bitmap?.close();
      return;
    }
    if (key && data.bitmap) {
      const [index, lod] = key.split(':').map(Number);
      this.textures.set(key, { source: data.bitmap, crop: this.crops[index][lod], size: data.bitmap.width });
      this.dirty = true;
    } else if (data.error) {
      console.warn('drawing failed', key, data.error);
    }
    this.schedule();
  }

  private async renderOnMainThread(index: number, lod: number): Promise<void> {
    this.fallbackBusy = true;
    const { renderDrawing } = await import('./draw');
    // yield so input and the current frame are not blocked longer than needed
    await new Promise((r) => setTimeout(r, 0));
    if (this.disposed) return;
    const size = lod === 0 ? Math.min(this.sizeL0, 1536) : Math.min(this.sizeHi, 1024);
    const crop = this.crops[index][lod];
    const canvas = renderDrawing(index, crop, size, (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }) as HTMLCanvasElement;
    this.textures.set(this.key(index, lod), { source: canvas, crop, size });
    this.fallbackBusy = false;
    this.dirty = true;
    this.schedule();
  }

  private updateLoading(): void {
    const { base } = splitProgress(this.z);
    const loading = !this.textures.has(this.key(wrapIndex(base, COUNT), 0));
    if (loading !== this.lastLoading) {
      this.lastLoading = loading;
      this.cb.onLoading(loading);
    }
  }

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
    this.dirty = true;
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;

    const { base, f } = splitProgress(this.target);
    const nextReady = this.textures.has(this.key(wrapIndex(base + 1, COUNT), 0)) && this.textures.has(this.key(wrapIndex(base, COUNT), 0));
    if (!this.paused && nextReady) {
      this.target += dt * driftSpeed(f, DRIFT);
    }

    const prevZ = this.z;
    if (this.reducedMotion) {
      this.z = this.target;
    } else {
      const k = 1 - Math.exp(-dt * 5.5);
      this.z += (this.target - this.z) * k;
      if (Math.abs(this.target - this.z) < 1e-5) this.z = this.target;
    }
    if (this.z !== prevZ) this.dirty = true;

    const prevBase = Math.floor(prevZ);
    if (Math.floor(this.z) !== prevBase || Math.floor(this.target) !== prevBase) this.schedule();

    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }

    const zs = splitProgress(this.z);
    const era = wrapIndex(zs.f > SWITCH_AT ? zs.base + 1 : zs.base, COUNT);
    if (era !== this.lastEra) {
      this.lastEra = era;
      this.cb.onEra(era);
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  private draw(): void {
    const { ctx, canvas } = this;
    const W = canvas.width;
    const H = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const { base, f } = splitProgress(this.z);
    const b = wrapIndex(base, COUNT);
    const view = viewAt(f, LINKS[b]);
    const ppu = pixelsPerUnit(W, H);
    const layers = chain(LINKS, b, DEPTH);

    // Deepest first. Near the end of a step the nested drawing is laid once more over
    // the base, fading in across its whole square, so the frame of the portal dissolves
    // instead of popping when the nested drawing becomes the base.
    // start when the nested drawing already covers ~87% of the view width
    const f0 = 1 - Math.log(1.15) / Math.log(LINKS[b].k);
    const fade = smoothstep(f0, 1, f);
    const order: number[] = [];
    for (let j = DEPTH - 1; j >= 0; j--) order.push(j);
    if (fade > 0.001) order.push(1);
    for (let n = 0; n < order.length; n++) {
      const j = order[n];
      ctx.globalAlpha = n === order.length - 1 && fade > 0.001 && j === 1 ? fade : 1;
      const idx = wrapIndex(b + j, COUNT);
      const L = layers[j];
      const a = (L.scale / view.s) * ppu; // screen px per unit of this drawing
      if (1640 * a < 3) continue;
      const ex = W / 2 + ((L.ox - view.cx) / view.s) * ppu;
      const ey = H / 2 + ((L.oy - view.cy) / view.s) * ppu;

      const t0 = this.textures.get(this.key(idx, 0));
      if (!t0) {
        // not drawn yet: blank paper with a hint of the frame so the hole is not empty
        if (ctx.globalAlpha === 1) {
          ctx.fillStyle = PAPER;
          ctx.fillRect(ex - 820 * a, ey - 820 * a, 1640 * a, 1640 * a);
        }
        continue;
      }
      let prevDensity = 0;
      for (let lod = 0; lod < LEVELS; lod++) {
        const t = lod === 0 ? t0 : this.textures.get(this.key(idx, lod));
        if (!t) continue;
        const cw = t.crop.x1 - t.crop.x0;
        const density = t.size / cw;
        if (lod > 0 && prevDensity >= a * 0.92) break;
        const x = ex + t.crop.x0 * a;
        const y = ey + t.crop.y0 * a;
        const w = cw * a;
        const h = (t.crop.y1 - t.crop.y0) * a;
        if (x > W || y > H || x + w < 0 || y + h < 0) {
          prevDensity = density;
          continue;
        }
        ctx.drawImage(t.source, x, y, w, h);
        prevDensity = density;
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Current position, for the URL and tests. */
  get progress(): number {
    return this.z;
  }

  get pixelRatio(): number {
    return this.dpr;
  }
}
