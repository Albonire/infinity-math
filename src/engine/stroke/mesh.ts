/**
 * The geometry the stroke engine sends to the GPU: one interleaved vertex buffer and
 * one index buffer per layer. Every mark becomes triangles whose vertices carry what
 * the fragment shader needs to draw it as crayon: the tool, colours, pressure, where
 * the point lies along and across the stroke, and when it is drawn in.
 */

/** What the fragment shader does with a triangle. */
export const TOOL = {
  /** A crayon or ballpoint stroke along a line: a0 = along (units), a1 = across (-1..1). */
  RIBBON: 0,
  /** A soft line without grain (the core under a crayon line). */
  RIBBON_SOFT: 1,
  /** A shape coloured in with hatching, drawn procedurally in the shader. */
  FILL: 2,
  /** A shape covered in one colour, with the paper grain or flat (p = 0). */
  SOLID: 3,
  /** A soft radial light: a0, a1 = centre, w = radius. */
  LIGHT: 4,
} as const;

/** Bytes per vertex: 8 floats, then 16 bytes. */
export const STRIDE = 48;
export const FLOATS = 8;
/** The stride in 4-byte words, for the Float32Array view. */
const FSTRIDE = STRIDE / 4;

/**
 * Float slots: x, y, a0, a1, born, w, L, k.
 * Byte slots (from byte 32): colour A rgba, colour B rgb, tool, pressure, seed,
 * wind, glow, flags, vary, under, bone.
 */
export class MeshBuilder {
  private buf: ArrayBuffer;
  private f: Float32Array;
  private u: Uint8Array;
  private idx: Uint32Array;
  /** Where along its sweep (0..1) each vertex is drawn in; born holds the mark number until finish(). */
  private sweep: Float32Array;
  nv = 0;
  ni = 0;

  constructor(cap = 4096) {
    this.buf = new ArrayBuffer(cap * STRIDE);
    this.f = new Float32Array(this.buf);
    this.u = new Uint8Array(this.buf);
    this.idx = new Uint32Array(cap * 3);
    this.sweep = new Float32Array(cap);
  }

  private grow(nv: number, ni: number): void {
    const capV = this.buf.byteLength / STRIDE;
    if (this.nv + nv > capV) {
      const n = Math.max(capV * 2, this.nv + nv + 1024);
      const nb = new ArrayBuffer(n * STRIDE);
      new Uint8Array(nb).set(this.u.subarray(0, this.nv * STRIDE));
      this.buf = nb;
      this.f = new Float32Array(nb);
      this.u = new Uint8Array(nb);
      const s = new Float32Array(n);
      s.set(this.sweep.subarray(0, this.nv));
      this.sweep = s;
    }
    if (this.ni + ni > this.idx.length) {
      const ix = new Uint32Array(Math.max(this.idx.length * 2, this.ni + ni + 3072));
      ix.set(this.idx.subarray(0, this.ni));
      this.idx = ix;
    }
  }

  reserve(nv: number, ni: number): number {
    this.grow(nv, ni);
    return this.nv;
  }

  /** Adds a vertex and returns its index. */
  vert(v: Vertex): number {
    this.grow(1, 0);
    const i = this.nv++;
    const o = i * FSTRIDE;
    const f = this.f;
    f[o] = v.x;
    f[o + 1] = v.y;
    f[o + 2] = v.a0;
    f[o + 3] = v.a1;
    f[o + 4] = v.mark;
    f[o + 5] = v.w;
    f[o + 6] = v.L;
    f[o + 7] = v.k;
    const b = i * STRIDE + 32;
    const u = this.u;
    const ca = v.style.colA;
    const cb = v.style.colB;
    u[b] = ca[0];
    u[b + 1] = ca[1];
    u[b + 2] = ca[2];
    u[b + 3] = ca[3];
    u[b + 4] = cb[0];
    u[b + 5] = cb[1];
    u[b + 6] = cb[2];
    u[b + 7] = v.style.tool;
    u[b + 8] = v.style.p;
    u[b + 9] = v.style.seed;
    u[b + 10] = v.style.wind;
    u[b + 11] = v.style.glow;
    u[b + 12] = v.style.flags;
    u[b + 13] = v.style.vary;
    u[b + 14] = v.style.under;
    u[b + 15] = v.style.bone;
    this.sweep[i] = v.sweep;
    return i;
  }

  tri(a: number, b: number, c: number): void {
    this.grow(0, 3);
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /**
   * Turns mark numbers into drawing-in times. A mark sweeps over a share of the
   * layer's time, as in the raster painter, so both draw in at the same pace.
   */
  finish(marks: number, sweepShare: number): LayerMesh {
    const n = Math.max(1, marks);
    const sw = sweepShare * n + 1;
    const f = this.f;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < this.nv; i++) {
      const o = i * FSTRIDE;
      f[o + 4] = (f[o + 4] + this.sweep[i] * sw) / (n + sw);
      const x = f[o];
      const y = f[o + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return {
      verts: this.buf.slice(0, this.nv * STRIDE),
      index: this.idx.slice(0, this.ni),
      nv: this.nv,
      ni: this.ni,
      box: this.nv ? { x0, y0, x1, y1 } : null,
    };
  }
}

export interface Style {
  tool: number;
  colA: [number, number, number, number];
  colB: [number, number, number];
  /** Pressure, 0..2 stored as 0..200. */
  p: number;
  seed: number;
  wind: number;
  glow: number;
  flags: number;
  vary: number;
  under: number;
  bone: number;
}

export interface Vertex {
  x: number;
  y: number;
  a0: number;
  a1: number;
  /** Mark number in its layer (made into a drawing-in time by finish()). */
  mark: number;
  /** 0..1 along the mark's own sweep. */
  sweep: number;
  w: number;
  L: number;
  k: number;
  style: Style;
}

export interface LayerMesh {
  verts: ArrayBuffer;
  index: Uint32Array;
  nv: number;
  ni: number;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
}
