/**
 * Hand-crafted character sprite sheet support: loads a grid sprite sheet,
 * removes its solid exterior white background via flood-fill (preserving
 * warm cream clothing and eyes enclosed by ink outlines), softens JPEG
 * edge halos, and aligns every pose by its measured sandal/foot anchor.
 */
import type { Box } from '../engine/painter';

export interface SpriteFrame {
  /** 0-based cell index (row * cols + col) in the sprite grid. */
  index: number;
  /** Mirror horizontally so the character faces the opposite direction. */
  flipX?: boolean;
  /** Hold duration in seconds (default 1.8). */
  dur?: number;
}

export interface SpriteSpec {
  /** Public URL of the sprite sheet image. */
  src: string;
  /** Grid columns. */
  cols: number;
  /** Grid rows. */
  rows: number;
  /** Floor anchor point [x, y] in scene units where the character's feet rest. */
  anchor: [number, number];
  /** Rendered standing height (head top to feet bottom) in scene units. */
  height: number;
  /** Idle / teaching pose sequence. */
  frames: SpriteFrame[];
  /** Expressive pose shown briefly when the character is tapped/poked. */
  pokeFrame?: SpriteFrame;
  /** Flood-fill remove solid white background on load (default true). */
  keyWhite?: boolean;
}

export interface MeasuredCell {
  /** Normalized UV bounds [u0, v0, u1, v1] of the trimmed sprite inside the sheet. */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Trimmed box width & height in source pixels. */
  w: number;
  h: number;
  /** Character height from top opaque pixel to bottom sandal pixel in source pixels. */
  charH: number;
  /** Foot horizontal center within the trimmed box (0..1). */
  footU: number;
  /** Foot bottom vertical coordinate within the trimmed box (0..1). */
  footV: number;
}

export interface SpritePlacement {
  box: Box;
  uv: [number, number, number, number];
}

/** Rough scene bounds before the sheet image finishes loading (used for dry runs & hitboxes). */
export function spriteRoughBox(spec: SpriteSpec): Box {
  const halfW = spec.height * 0.42;
  return {
    x0: spec.anchor[0] - halfW,
    y0: spec.anchor[1] - spec.height * 1.04,
    x1: spec.anchor[0] + halfW,
    y1: spec.anchor[1] + spec.height * 0.04,
  };
}

/** Selects the active frame for the given scene clock and optional poke age (seconds). */
export function pickSpriteFrame(spec: SpriteSpec, time: number, pokedAge?: number): SpriteFrame {
  if (pokedAge !== undefined && pokedAge >= 0 && pokedAge < 1.45 && spec.pokeFrame) {
    return spec.pokeFrame;
  }
  const frames = spec.frames;
  if (!frames.length) return { index: 0 };
  let total = 0;
  for (const f of frames) total += Math.max(0.05, f.dur ?? 1.8);
  const t = ((time % total) + total) % total;
  let acc = 0;
  for (const f of frames) {
    acc += Math.max(0.05, f.dur ?? 1.8);
    if (t < acc) return f;
  }
  return frames[frames.length - 1];
}

/** Computes the exact foot-anchored scene quad and UV rect (supporting flipX) for a measured cell. */
export function spritePlacement(spec: SpriteSpec, cell: MeasuredCell, flipX = false): SpritePlacement {
  const scale = spec.height / Math.max(1, cell.charH);
  const qw = cell.w * scale;
  const qh = cell.h * scale;
  const fu = flipX ? 1 - cell.footU : cell.footU;
  const x0 = spec.anchor[0] - fu * qw;
  const y0 = spec.anchor[1] - cell.footV * qh;
  return {
    box: { x0, y0, x1: x0 + qw, y1: y0 + qh },
    uv: flipX ? [cell.u1, cell.v0, cell.u0, cell.v1] : [cell.u0, cell.v0, cell.u1, cell.v1],
  };
}

function isNearWhite(r: number, g: number, b: number, minR: number, minG: number, minB: number, maxChroma: number): boolean {
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  return r >= minR && g >= minG && b >= minB && hi - lo <= maxChroma;
}

/**
 * Finds the cleanest background gutter near a nominal row/column divider so sprites
 * with wide outstretched limbs or props never get clipped by rigid uniform math.
 */
function findGutter(
  rgba: Uint8ClampedArray,
  w: number,
  axis: 'x' | 'y',
  nominal: number,
  searchRadius: number,
  orthStart: number,
  orthEnd: number,
  limit: number
): number {
  const lo = Math.max(1, Math.floor(nominal - searchRadius));
  const hi = Math.min(limit - 1, Math.ceil(nominal + searchRadius));
  let bestPos = Math.round(nominal);
  let bestScore = Infinity;
  for (let pos = lo; pos <= hi; pos++) {
    let inkCount = 0;
    for (let o = orthStart; o < orthEnd; o++) {
      const off = axis === 'x' ? (o * w + pos) * 4 : (pos * w + o) * 4;
      if (rgba[off + 3] > 20 && !isNearWhite(rgba[off], rgba[off + 1], rgba[off + 2], 232, 228, 222, 28)) {
        inkCount++;
      }
    }
    // Prefer zero-ink gutters closest to the nominal divider
    const score = inkCount * 1000 + Math.abs(pos - nominal);
    if (score < bestScore) {
      bestScore = score;
      bestPos = pos;
    }
  }
  return bestPos;
}

/**
 * Flood-fill removes solid white exterior background (and pure-white enclosed gaps below
 * the head, such as between arm and torso), de-fringes 1-2px JPEG edge halos without
 * eating into dark ink outlines, and measures each grid cell's tight box & foot anchor.
 * Mutates `rgba` in place.
 */
export function keyWhiteAndMeasure(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  cols: number,
  rows: number,
  keyWhite = true
): MeasuredCell[] {
  const cells: MeasuredCell[] = [];

  // Compute row bands using clean horizontal white gutters when keyWhite is enabled
  const rowBounds: number[] = [0];
  for (let r = 1; r < rows; r++) {
    const nom = (r * h) / rows;
    rowBounds.push(keyWhite ? findGutter(rgba, w, 'y', nom, (h / rows) * 0.14, 0, w, h) : Math.floor(nom));
  }
  rowBounds.push(h);

  for (let row = 0; row < rows; row++) {
    const cy0 = rowBounds[row];
    const cy1 = rowBounds[row + 1];
    const ch = cy1 - cy0;

    // Compute per-row column dividers along clean vertical white gutters
    const colBounds: number[] = [0];
    for (let c = 1; c < cols; c++) {
      const nom = (c * w) / cols;
      colBounds.push(keyWhite ? findGutter(rgba, w, 'x', nom, (w / cols) * 0.16, cy0, cy1, w) : Math.floor(nom));
    }
    colBounds.push(w);

    for (let col = 0; col < cols; col++) {
      const cx0 = colBounds[col];
      const cx1 = colBounds[col + 1];
      const cw = cx1 - cx0;

      if (keyWhite && cw > 2 && ch > 2) {
        const cleared = new Uint8Array(cw * ch);
        const queue = new Int32Array(cw * ch);
        let head = 0;
        let tail = 0;

        const trySeed = (lx: number, ly: number, minR: number, minG: number, minB: number, maxChroma: number) => {
          const li = ly * cw + lx;
          if (cleared[li]) return;
          const off = ((cy0 + ly) * w + (cx0 + lx)) * 4;
          if (rgba[off + 3] === 0 || isNearWhite(rgba[off], rgba[off + 1], rgba[off + 2], minR, minG, minB, maxChroma)) {
            cleared[li] = 1;
            queue[tail++] = li;
          }
        };

        // 1. Seed BFS from all four outer borders of this cell using neutral paper-white bounds
        //    so broken painterly dry-brush edges around warm cream clothing or silver hair never leak.
        for (let lx = 0; lx < cw; lx++) {
          trySeed(lx, 0, 238, 237, 234, 16);
          trySeed(lx, ch - 1, 238, 237, 234, 16);
        }
        for (let ly = 1; ly < ch - 1; ly++) {
          trySeed(0, ly, 238, 237, 234, 16);
          trySeed(cw - 1, ly, 238, 237, 234, 16);
        }

        while (head < tail) {
          const li = queue[head++];
          const lx = li % cw;
          const ly = (li - lx) / cw;
          const off = ((cy0 + ly) * w + (cx0 + lx)) * 4;
          rgba[off + 3] = 0;
          if (lx > 0) trySeed(lx - 1, ly, 238, 237, 234, 16);
          if (lx + 1 < cw) trySeed(lx + 1, ly, 238, 237, 234, 16);
          if (ly > 0) trySeed(lx, ly - 1, 238, 237, 234, 16);
          if (ly + 1 < ch) trySeed(lx, ly + 1, 238, 237, 234, 16);
        }

        // 2. Clear enclosed pure-white background cutouts below the head (e.g. between arm & torso)
        // Warm cream clothing has r - b >= 12 or darker texture; pure background cutouts are >= 247 neutral white.
        const bodyTop = Math.floor(ch * 0.28);
        const seenHole = new Uint8Array(cw * ch);
        const comp = new Int32Array(cw * ch);
        for (let ly = bodyTop; ly < ch - 1; ly++) {
          for (let lx = 1; lx < cw - 1; lx++) {
            const start = ly * cw + lx;
            if (cleared[start] || seenHole[start]) continue;
            const o0 = ((cy0 + ly) * w + (cx0 + lx)) * 4;
            if (!isNearWhite(rgba[o0], rgba[o0 + 1], rgba[o0 + 2], 247, 247, 246, 8)) continue;
            let chHead = 0;
            let chTail = 0;
            seenHole[start] = 1;
            comp[chTail++] = start;
            while (chHead < chTail) {
              const ci = comp[chHead++];
              const ux = ci % cw;
              const uy = (ci - ux) / cw;
              const nbrs = [
                ux > 0 ? ci - 1 : -1,
                ux + 1 < cw ? ci + 1 : -1,
                uy > bodyTop ? ci - cw : -1,
                uy + 1 < ch ? ci + cw : -1,
              ];
              for (const ni of nbrs) {
                if (ni < 0 || cleared[ni] || seenHole[ni]) continue;
                const nx = ni % cw;
                const ny = (ni - nx) / cw;
                const no = ((cy0 + ny) * w + (cx0 + nx)) * 4;
                if (isNearWhite(rgba[no], rgba[no + 1], rgba[no + 2], 238, 237, 234, 16)) {
                  seenHole[ni] = 1;
                  comp[chTail++] = ni;
                }
              }
            }
            if (chTail >= 24) {
              for (let k = 0; k < chTail; k++) {
                const ci = comp[k];
                cleared[ci] = 1;
                const ux = ci % cw;
                const uy = (ci - ux) / cw;
                rgba[((cy0 + uy) * w + (cx0 + ux)) * 4 + 3] = 0;
              }
            }
          }
        }

        // 3. Anti-alias & de-fringe 1px border touching cleared background so zero white halo remains
        const fringe = new Uint8Array(cw * ch);
        for (let ly = 0; ly < ch; ly++) {
          for (let lx = 0; lx < cw; lx++) {
            const li = ly * cw + lx;
            if (cleared[li]) continue;
            const touchesBg =
              (lx > 0 && cleared[li - 1]) ||
              (lx + 1 < cw && cleared[li + 1]) ||
              (ly > 0 && cleared[li - cw]) ||
              (ly + 1 < ch && cleared[li + cw]);
            if (!touchesBg) continue;
            fringe[li] = 1;
            const off = ((cy0 + ly) * w + (cx0 + lx)) * 4;
            const r = rgba[off];
            const g = rgba[off + 1];
            const b = rgba[off + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const chroma = Math.max(r, g, b) - Math.min(r, g, b);
            if (lum > 165 && chroma < 48) {
              const t = Math.min(1, Math.max(0, (lum - 155) / 88));
              const alpha = Math.max(0, Math.min(1, 1 - t * 0.92));
              rgba[off + 3] = Math.round(alpha * 255);
              if (alpha > 0.05) {
                // Unblend against pure white so semi-transparent ink edge stays warm sepia, never chalky white
                const bg = 1 - alpha;
                rgba[off] = Math.max(0, Math.min(255, Math.round((r - 255 * bg) / alpha)));
                rgba[off + 1] = Math.max(0, Math.min(255, Math.round((g - 255 * bg) / alpha)));
                rgba[off + 2] = Math.max(0, Math.min(255, Math.round((b - 255 * bg) / alpha)));
              }
            }
          }
        }
        // Subtle second ring for JPEG 2px ringing artifacts
        for (let ly = 1; ly < ch - 1; ly++) {
          for (let lx = 1; lx < cw - 1; lx++) {
            const li = ly * cw + lx;
            if (cleared[li] || fringe[li]) continue;
            if (!(fringe[li - 1] || fringe[li + 1] || fringe[li - cw] || fringe[li + cw])) continue;
            const off = ((cy0 + ly) * w + (cx0 + lx)) * 4;
            const r = rgba[off];
            const g = rgba[off + 1];
            const b = rgba[off + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const chroma = Math.max(r, g, b) - Math.min(r, g, b);
            if (lum > 218 && chroma < 24) {
              rgba[off + 3] = Math.round(Math.max(0, 1 - (lum - 210) / 40) * 200);
            }
          }
        }
      }

      // Measure tight bounding box of opaque sprite pixels
      let minX = cw;
      let minY = ch;
      let maxX = -1;
      let maxY = -1;
      for (let ly = 0; ly < ch; ly++) {
        for (let lx = 0; lx < cw; lx++) {
          const a = rgba[((cy0 + ly) * w + (cx0 + lx)) * 4 + 3];
          if (a >= 48) {
            if (lx < minX) minX = lx;
            if (lx > maxX) maxX = lx;
            if (ly < minY) minY = ly;
            if (ly > maxY) maxY = ly;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        cells.push({
          u0: cx0 / w,
          v0: cy0 / h,
          u1: cx1 / w,
          v1: cy1 / h,
          w: cw,
          h: ch,
          charH: ch,
          footU: 0.5,
          footV: 1,
        });
        continue;
      }

      // Measure foot horizontal center using only the bottom 16% of the character (sandals/hem)
      const charH = Math.max(1, maxY - minY + 1);
      const footTop = Math.max(minY, Math.floor(maxY - charH * 0.16));
      let fMinX = cw;
      let fMaxX = -1;
      for (let ly = footTop; ly <= maxY; ly++) {
        for (let lx = minX; lx <= maxX; lx++) {
          const a = rgba[((cy0 + ly) * w + (cx0 + lx)) * 4 + 3];
          if (a >= 64) {
            if (lx < fMinX) fMinX = lx;
            if (lx > fMaxX) fMaxX = lx;
          }
        }
      }
      const footCx = fMaxX >= fMinX ? (fMinX + fMaxX + 1) * 0.5 : (minX + maxX + 1) * 0.5;

      // 2px transparent bleed padding so linear texture filtering never clips outer ink strokes
      const pad = 2;
      const px0 = Math.max(0, minX - pad);
      const py0 = Math.max(0, minY - pad);
      const px1 = Math.min(cw, maxX + 1 + pad);
      const py1 = Math.min(ch, maxY + 1 + pad);
      const pw = Math.max(1, px1 - px0);
      const ph = Math.max(1, py1 - py0);

      cells.push({
        u0: (cx0 + px0) / w,
        v0: (cy0 + py0) / h,
        u1: (cx0 + px1) / w,
        v1: (cy0 + py1) / h,
        w: pw,
        h: ph,
        charH,
        footU: (footCx - px0) / pw,
        footV: (maxY + 1 - py0) / ph,
      });
    }
  }

  return cells;
}

export interface LoadedSpriteSheet<TTex = unknown> {
  ready: boolean;
  failed: boolean;
  tex: TTex | null;
  canvas: HTMLCanvasElement | null;
  cells: MeasuredCell[];
}

/**
 * Browser-side cache that decodes each sprite sheet once, keys out its white background
 * into an offscreen canvas, uploads it to the active compositor, and notifies when ready.
 */
export class SpriteSheetCache<TTex> {
  private readonly items = new Map<string, LoadedSpriteSheet<TTex>>();
  private readonly upload: (canvas: HTMLCanvasElement) => TTex;
  private readonly freeTex: (tex: TTex) => void;
  private readonly onReady: () => void;

  constructor(upload: (canvas: HTMLCanvasElement) => TTex, freeTex: (tex: TTex) => void, onReady: () => void) {
    this.upload = upload;
    this.freeTex = freeTex;
    this.onReady = onReady;
  }

  private key(spec: SpriteSpec): string {
    return `${spec.src}|${spec.cols}x${spec.rows}|${spec.keyWhite !== false ? 1 : 0}`;
  }

  /** Returns the sheet entry, kicking off loading automatically if not yet requested. */
  get(spec: SpriteSpec): LoadedSpriteSheet<TTex> {
    const k = this.key(spec);
    let entry = this.items.get(k);
    if (entry) return entry;

    entry = { ready: false, failed: false, tex: null, canvas: null, cells: [] };
    this.items.set(k, entry);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this.items.get(k) !== entry) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        entry!.failed = true;
        this.onReady();
        return;
      }
      ctx.drawImage(img, 0, 0);
      const id = ctx.getImageData(0, 0, w, h);
      const cells = keyWhiteAndMeasure(id.data, w, h, spec.cols, spec.rows, spec.keyWhite !== false);
      ctx.putImageData(id, 0, 0);
      entry!.canvas = cv;
      entry!.cells = cells;
      entry!.tex = this.upload(cv);
      entry!.ready = true;
      this.onReady();
    };
    img.onerror = () => {
      if (this.items.get(k) !== entry) return;
      entry!.failed = true;
      this.onReady();
    };
    img.src = spec.src;
    return entry;
  }

  /** Re-uploads all already-decoded canvases after a WebGL context restore. */
  reuploadAll(upload: (canvas: HTMLCanvasElement) => TTex): void {
    for (const entry of this.items.values()) {
      if (entry.ready && entry.canvas) {
        entry.tex = upload(entry.canvas);
      }
    }
  }

  dispose(): void {
    for (const entry of this.items.values()) {
      if (entry.tex) this.freeTex(entry.tex);
      entry.tex = null;
      entry.canvas = null;
    }
    this.items.clear();
  }
}
