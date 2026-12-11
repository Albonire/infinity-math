/**
 * Baking of character sprite sheets, run offline by tools/sprites.ts: the solid
 * white background of each sheet is keyed out, each pose is measured, and the poses
 * of a sheet are registered to one another so that switching from one to another
 * never makes the body jump.
 */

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

/** A pose reduced to a coarse opacity mask, with the point that sits on the floor. */
export interface PoseMask {
  w: number;
  h: number;
  data: Uint8Array;
  /** The floor point (feet) in mask pixels. */
  ox: number;
  oy: number;
  /** Top of the character in mask pixels. */
  top: number;
}

/** Samples a measured cell of a keyed sheet every `step` pixels into a mask. */
export function poseMask(rgba: Uint8ClampedArray, W: number, H: number, cell: MeasuredCell, step = 2): PoseMask {
  const x0 = Math.round(cell.u0 * W);
  const y0 = Math.round(cell.v0 * H);
  const w = Math.max(1, Math.floor(cell.w / step));
  const h = Math.max(1, Math.floor(cell.h / step));
  const data = new Uint8Array(w * h);
  let top = h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = rgba[((y0 + y * step) * W + (x0 + x * step)) * 4 + 3];
      if (a >= 128) {
        data[y * w + x] = 1;
        if (y < top) top = y;
      }
    }
  }
  return { w, h, data, ox: (cell.footU * cell.w) / step, oy: (cell.footV * cell.h) / step, top: Math.min(top, h - 1) };
}

/**
 * How well pose b, moved by (dx, dy) mask pixels after putting its floor point on
 * a's, covers pose a over the lower three quarters of a (body, legs and seat: arms
 * and heads are what poses change, the body is what must not jump). 0..1.
 */
export function overlap(a: PoseMask, b: PoseMask, dx = 0, dy = 0): number {
  const yLo = Math.floor(a.top + 0.25 * (a.oy - a.top));
  const sx = Math.round(b.ox - a.ox - dx);
  const sy = Math.round(b.oy - a.oy - dy);
  let inter = 0;
  let uni = 0;
  for (let y = yLo; y < a.h; y++) {
    const by = y + sy;
    for (let x = 0; x < a.w; x++) {
      const va = a.data[y * a.w + x];
      const bx = x + sx;
      const vb = by >= 0 && by < b.h && bx >= 0 && bx < b.w ? b.data[by * b.w + bx] : 0;
      if (va || vb) uni++;
      if (va && vb) inter++;
    }
  }
  return uni ? inter / uni : 0;
}

/**
 * Registers every pose to the medoid (the pose that best overlaps all the others),
 * searching coarse then fine. Returns the medoid and, for each pose, the shift in
 * mask pixels that puts it over the medoid.
 */
export function registerPoses(masks: PoseMask[]): { ref: number; shifts: Array<[number, number]> } {
  const n = masks.length;
  let ref = 0;
  let best = -1;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) if (i !== j) s += overlap(masks[i], masks[j]);
    if (s > best) {
      best = s;
      ref = i;
    }
  }
  const A = masks[ref];
  const R = Math.max(2, Math.round(A.w * 0.1));
  const shifts = masks.map((B, i): [number, number] => {
    if (i === ref) return [0, 0];
    let bx = 0;
    let by = 0;
    let bs = overlap(A, B, 0, 0);
    for (let dy = -Math.round(R / 2); dy <= Math.round(R / 2); dy += 2) {
      for (let dx = -R; dx <= R; dx += 2) {
        const s = overlap(A, B, dx, dy);
        // a small preference for staying put, so a flat score does not wander
        if (s > bs + 0.002) {
          bs = s;
          bx = dx;
          by = dy;
        }
      }
    }
    const cx = bx;
    const cy = by;
    for (let dy = cy - 1; dy <= cy + 1; dy++) {
      for (let dx = cx - 1; dx <= cx + 1; dx++) {
        const s = overlap(A, B, dx, dy);
        if (s > bs + 1e-4) {
          bs = s;
          bx = dx;
          by = dy;
        }
      }
    }
    return [bx, by];
  });
  return { ref, shifts };
}

/**
 * Gives back cloth the white key ate. The key floods in from the border through
 * any gap in an outline, and on pale clothing (a cream robe, a white hem) it
 * takes the near-white highlights with it, leaving notches in the figure. A
 * morphological closing of the silhouette finds the notches narrower than
 * 2r + 1 pixels; inside them, a pixel comes back unless it is pure paper white,
 * so true gaps (between fingers, the legs of a compass) stay open. Returns how
 * many pixels came back.
 */
export function healNotches(rgba: Uint8ClampedArray, W: number, H: number, cell: MeasuredCell, r = 5): number {
  const x0 = Math.max(0, Math.round(cell.u0 * W) - r);
  const y0 = Math.max(0, Math.round(cell.v0 * H) - r);
  const x1 = Math.min(W, Math.round(cell.u1 * W) + r);
  const y1 = Math.min(H, Math.round(cell.v1 * H) + r);
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 2 * r || h <= 2 * r) return 0;
  const solid = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) solid[y * w + x] = rgba[((y0 + y) * W + x0 + x) * 4 + 3] > 127 ? 1 : 0;
  // square structuring element, separable: max then min along each axis
  const pass = (src: Uint8Array, grow: boolean): Uint8Array => {
    const tmp = new Uint8Array(w * h);
    const out = new Uint8Array(w * h);
    const pick = grow ? 1 : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = 1 - pick;
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) if (src[y * w + k] === pick) { v = pick; break; }
        tmp[y * w + x] = v;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = 1 - pick;
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) if (tmp[k * w + x] === pick) { v = pick; break; }
        out[y * w + x] = v;
      }
    }
    return out;
  };
  const closed = pass(pass(solid, true), false);
  let back = 0;
  for (let i = 0; i < w * h; i++) {
    if (!closed[i] || solid[i]) continue;
    const x = i % w;
    const y = (i - x) / w;
    const off = ((y0 + y) * W + x0 + x) * 4;
    const R = rgba[off];
    const G = rgba[off + 1];
    const B = rgba[off + 2];
    const chroma = Math.max(R, G, B) - Math.min(R, G, B);
    if (Math.min(R, G, B) >= 247 && chroma <= 6) continue;
    rgba[off + 3] = 255;
    back++;
  }
  return back;
}
