/**
 * Draws the stroke engine's layers: each layer is one vertex buffer and one index
 * buffer, drawn in a single call. It shares the WebGL2 context, the stencil and the
 * blending of the compositor, so portals cut stroke layers the same way.
 */
import type { Pt } from '../../engine/geom';
import { clamp, hashKeys, seeded, TAU } from '../../engine/rng';
import type { LayerMesh } from '../../engine/stroke/mesh';
import { STRIDE } from '../../engine/stroke/mesh';
import type { Affine } from '../camera';
import { compile, uniforms } from '../gl';
import { STROKE_FS, STROKE_VS } from './shaders';

export interface GLMesh {
  vao: WebGLVertexArrayObject;
  vbuf: WebGLBuffer;
  ibuf: WebGLBuffer;
  count: number;
  bytes: number;
}

export interface StrokeDraw {
  mesh: GLMesh;
  aff: Affine;
  pivot: Pt;
  angle: number;
  move: Pt;
  reveal: number;
  fade: number;
  wind: number;
  flick: number;
  /** Push shapes at the frame (at pad) out to the apron. */
  extend?: { pad: number; apron: number };
  /** Units from the pivot over which a bend grows to its whole angle (0: rigid turn). */
  bend?: number;
  /** The air in front of the layer: colour 0..1 and how much of it. */
  haze?: [number, number, number, number];
  /** How far out of focus the layer is, 0..1. */
  soft?: number;
  /** Dissolve the reveal from a centre outward (layer units) toward a colour. */
  veil?: { x: number; y: number; r: number; to: [number, number, number] };
}

export const TOOTH = 512;

function boxBlur(src: Float32Array, dst: Float32Array, N: number, rb: number): void {
  const tmp = new Float32Array(N * N);
  const k = 2 * rb + 1;
  const wrap = (i: number) => ((i % N) + N) % N;
  for (let y = 0; y < N; y++) {
    const o = y * N;
    let acc = 0;
    for (let x = -rb; x <= rb; x++) acc += src[o + wrap(x)];
    for (let x = 0; x < N; x++) {
      tmp[o + x] = acc / k;
      acc += src[o + wrap(x + rb + 1)] - src[o + wrap(x - rb)];
    }
  }
  for (let x = 0; x < N; x++) {
    let acc = 0;
    for (let y = -rb; y <= rb; y++) acc += tmp[wrap(y) * N + x];
    for (let y = 0; y < N; y++) {
      dst[y * N + x] = acc / k;
      acc += tmp[wrap(y + rb + 1) * N + x] - tmp[wrap(y - rb) * N + x];
    }
  }
}

function rankEqualize(a: Float32Array): void {
  const n = a.length;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = a[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const B = 4096;
  const scale = (B - 1) / (hi - lo || 1);
  const hist = new Uint32Array(B);
  for (let i = 0; i < n; i++) hist[((a[i] - lo) * scale) | 0]++;
  const cdf = new Float32Array(B + 1);
  let acc = 0;
  for (let b = 0; b < B; b++) {
    cdf[b] = acc / n;
    acc += hist[b];
  }
  cdf[B] = 1;
  for (let i = 0; i < n; i++) {
    const t = (a[i] - lo) * scale;
    const b = t | 0;
    a[i] = cdf[b] + (cdf[b + 1] - cdf[b]) * (t - b);
  }
}

/**
 * Pressed cellulose-fiber paper (512x512 RGBA):
 * R = high-pass rank-equalized fiber tooth (ridges vs pits)
 * G = inverted blurred pit valleys (where heavy wax breaks through)
 * B = low-frequency sheet formation (gentle cloudy paper density)
 */
export function toothField(): Uint8Array {
  const N = TOOTH;
  const area = N * N;
  const R = seeded(hashKeys(['cellulose-paper', 1]));
  const gauss = () => {
    const u = Math.max(1e-9, R());
    const v = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  const h = new Float32Array(area);
  const machine = -0.1;
  const put = (xi: number, yi: number, v: number) => {
    const i = (((yi % N) + N) % N) * N + (((xi % N) + N) % N);
    if (v > h[i]) h[i] = v;
  };
  const lay = (x: number, y: number, len: number, ang: number, amp: number, bend: number) => {
    const steps = Math.max(2, Math.ceil(len * 1.3));
    let a = ang;
    let px = x;
    let py = y;
    const step = len / steps;
    for (let k = 0; k <= steps; k++) {
      const e = amp * (0.55 + 0.45 * Math.sin((Math.PI * k) / steps));
      const xi = Math.floor(px);
      const yi = Math.floor(py);
      const fx = px - xi;
      const fy = py - yi;
      put(xi, yi, e * (1 - fx) * (1 - fy));
      put(xi + 1, yi, e * fx * (1 - fy));
      put(xi, yi + 1, e * (1 - fx) * fy);
      put(xi + 1, yi + 1, e * fx * fy);
      a += bend;
      px += Math.cos(a) * step;
      py += Math.sin(a) * step;
    }
  };
  // Three tiers of cellulose fibers (micro-tooth, medium cotton threads, long sheet strands)
  for (let n = 0, m = Math.round(area / 6); n < m; n++) {
    lay(R() * N, R() * N, 1 + R() * R() * 3.5, machine + (R() < 0.16 ? (R() - 0.5) * 3.2 : gauss() * 0.75), 0.45 + R() * 0.55, gauss() * 0.04);
  }
  for (let n = 0, m = Math.round(area / 58); n < m; n++) {
    lay(R() * N, R() * N, 5 + R() * R() * 14, machine + gauss() * 0.4, 0.55 + R() * 0.45, gauss() * 0.025);
  }
  for (let n = 0, m = Math.round(area / 2400); n < m; n++) {
    lay(R() * N, R() * N, 22 + R() * R() * 46, machine + gauss() * 0.22, 0.4 + R() * 0.3, gauss() * 0.012);
  }
  const wrap = (i: number) => ((i % N) + N) % N;
  const g = new Float32Array(area);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      g[i] =
        h[i] * 0.52 +
        (h[y * N + wrap(x - 1)] + h[y * N + wrap(x + 1)]) * 0.17 +
        (h[wrap(y - 1) * N + x] + h[wrap(y + 1) * N + x]) * 0.07;
    }
  }
  const mean = new Float32Array(area);
  boxBlur(g, mean, N, 3);
  const tooth = new Float32Array(area);
  for (let i = 0; i < area; i++) tooth[i] = g[i] - mean[i] * 0.85;
  rankEqualize(tooth);
  const tmp = new Float32Array(area);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      tmp[y * N + x] = tooth[y * N + wrap(x - 1)] * 0.25 + tooth[y * N + x] * 0.5 + tooth[y * N + wrap(x + 1)] * 0.25;
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      tooth[y * N + x] = tmp[wrap(y - 1) * N + x] * 0.25 + tmp[y * N + x] * 0.5 + tmp[wrap(y + 1) * N + x] * 0.25;
    }
  }
  rankEqualize(tooth);
  for (let i = 0; i < area; i++) tooth[i] = tooth[i] * 0.95 + R() * 0.05;
  rankEqualize(tooth);

  const low = new Float32Array(area);
  boxBlur(tooth, low, N, 2);
  for (let i = 0; i < area; i++) low[i] = -low[i];
  rankEqualize(low);

  const form = new Float32Array(area);
  const cells = (G: number, amp: number) => {
    const grid = new Float32Array(G * G);
    for (let i = 0; i < G * G; i++) grid[i] = R() * 2 - 1;
    const cs = N / G;
    for (let y = 0; y < N; y++) {
      const gy = y / cs;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const uy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < N; x++) {
        const gx = x / cs;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const ux = fx * fx * (3 - 2 * fx);
        const a = grid[(y0 % G) * G + (x0 % G)];
        const b = grid[(y0 % G) * G + ((x0 + 1) % G)];
        const c = grid[((y0 + 1) % G) * G + (x0 % G)];
        const d = grid[((y0 + 1) % G) * G + ((x0 + 1) % G)];
        form[y * N + x] += amp * ((a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy);
      }
    }
  };
  cells(Math.round(N / 22), 0.65);
  cells(Math.round(N / 7), 0.35);

  const out = new Uint8Array(area * 4);
  for (let i = 0; i < area; i++) {
    out[i * 4] = clamp(Math.floor(tooth[i] * 256), 0, 255);
    out[i * 4 + 1] = clamp(Math.floor(low[i] * 256), 0, 255);
    out[i * 4 + 2] = clamp(Math.floor(128 + form[i] * 127), 0, 255);
    out[i * 4 + 3] = 255;
  }
  return out;
}

export class StrokeRenderer {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null>;
  readonly tooth: WebGLTexture;
  time = 0;
  boilK = 0;
  boil = 1;
  /** Device pixels per texel of cellulose paper tooth. */
  grainPx = 1.05;
  lightDir: [number, number, number] = [-0.36, -0.42, 0.83];

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.prog = compile(gl, STROKE_VS, STROKE_FS);
    this.u = uniforms(gl, this.prog, ['uAff', 'uScreen', 'uAnim', 'uMove', 'uTime', 'uBoilK', 'uBoil', 'uUnitsPerPx', 'uWind', 'uTooth', 'uGrainPx', 'uReveal', 'uFade', 'uFlick', 'uLightDir', 'uExtend', 'uHaze', 'uSoft', 'uVeil', 'uVeilTo']);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TOOTH, TOOTH, 0, gl.RGBA, gl.UNSIGNED_BYTE, toothField());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.tooth = tex;
  }

  mesh(m: LayerMesh): GLMesh {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vbuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbuf);
    gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW);
    const f = (loc: number, n: number, off: number) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE, off);
    };
    f(0, 2, 0);
    f(1, 2, 8);
    f(2, 4, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 32);
    for (const [loc, off] of [[4, 36], [5, 40], [6, 44]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribIPointer(loc, 4, gl.UNSIGNED_BYTE, STRIDE, off);
    }
    const ibuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vbuf, ibuf, count: m.ni, bytes: m.verts.byteLength + m.index.byteLength };
  }

  free(m: GLMesh): void {
    const gl = this.gl;
    gl.deleteVertexArray(m.vao);
    gl.deleteBuffer(m.vbuf);
    gl.deleteBuffer(m.ibuf);
  }

  draw(d: StrokeDraw, W: number, H: number): void {
    if (!d.mesh.count) return;
    const gl = this.gl;
    const u = this.u;
    gl.useProgram(this.prog);
    gl.uniform3f(u.uAff, d.aff.s, d.aff.tx, d.aff.ty);
    gl.uniform2f(u.uScreen, W, H);
    gl.uniform4f(u.uAnim, d.pivot[0], d.pivot[1], d.angle, d.bend ?? 0);
    gl.uniform2f(u.uMove, d.move[0], d.move[1]);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uBoilK, this.boilK);
    gl.uniform1f(u.uBoil, this.boil);
    gl.uniform1f(u.uUnitsPerPx, 1 / d.aff.s);
    gl.uniform1f(u.uWind, d.wind);
    gl.uniform1f(u.uGrainPx, this.grainPx);
    gl.uniform1f(u.uReveal, d.reveal);
    gl.uniform1f(u.uFade, d.fade);
    gl.uniform1f(u.uFlick, d.flick);
    gl.uniform3f(u.uExtend, d.extend ? 1 : 0, d.extend?.pad ?? 0, d.extend?.apron ?? 0);
    gl.uniform3f(u.uLightDir, this.lightDir[0], this.lightDir[1], this.lightDir[2]);
    const hz = d.haze ?? [0, 0, 0, 0];
    gl.uniform4f(u.uHaze, hz[0], hz[1], hz[2], hz[3]);
    gl.uniform1f(u.uSoft, d.soft ?? 0);
    const v = d.veil;
    gl.uniform4f(u.uVeil, v?.x ?? 0, v?.y ?? 0, v?.r ?? 1, v ? 1 : 0);
    gl.uniform3f(u.uVeilTo, v?.to[0] ?? 0, v?.to[1] ?? 0, v?.to[2] ?? 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tooth);
    gl.uniform1i(u.uTooth, 0);
    gl.bindVertexArray(d.mesh.vao);
    gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }
}
