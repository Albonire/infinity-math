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
}

const TOOTH = 256;

/**
 * The paper tooth: periodic value noise in three octaves over a faint linen weave,
 * the same field the raster painter cuts its grain masks from (at one pixel per unit).
 */
export function toothField(): Uint8Array {
  const S = TOOTH;
  const octaves = [
    { cell: 2.8, amp: 0.42 },
    { cell: 1.05, amp: 0.36 },
    { cell: 0.42, amp: 0.22 },
  ].map((o, i) => {
    const period = clamp(Math.round(S / Math.max(1, o.cell)), 4, S);
    const R = seeded(hashKeys(['grain', i]));
    const lattice = new Float32Array(period * period);
    for (let k = 0; k < lattice.length; k++) lattice[k] = R();
    return { period, amp: o.amp, lattice };
  });
  const weaveFreq = clamp(Math.round(S / 2.5), 20, 96);
  const out = new Uint8Array(S * S);
  for (let j = 0; j < S; j++) {
    const wy = Math.sin((j / S) * weaveFreq * TAU);
    for (let i = 0; i < S; i++) {
      let v = 0;
      for (const o of octaves) {
        const P = o.period;
        const fx = (i / S) * P;
        const fy = (j / S) * P;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const a = o.lattice[(y0 % P) * P + (x0 % P)];
        const b = o.lattice[(y0 % P) * P + ((x0 + 1) % P)];
        const c = o.lattice[((y0 + 1) % P) * P + (x0 % P)];
        const d = o.lattice[((y0 + 1) % P) * P + ((x0 + 1) % P)];
        v += o.amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
      const wx = Math.sin((i / S) * weaveFreq * TAU);
      const weave = 0.5 + 0.5 * (wx * 0.52 + wy * 0.48 + 0.38 * wx * wy);
      out[j * S + i] = Math.round(clamp(v * 0.82 + weave * 0.18, 0, 1) * 255);
    }
  }
  return out;
}

export class StrokeRenderer {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null>;
  private tooth: WebGLTexture;
  time = 0;
  boilK = 0;
  boil = 1;
  /** Device pixels per texel of paper tooth. */
  grainPx = 1.25;
  lightDir: [number, number, number] = [-0.36, -0.42, 0.83];

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.prog = compile(gl, STROKE_VS, STROKE_FS);
    this.u = uniforms(gl, this.prog, ['uAff', 'uScreen', 'uAnim', 'uMove', 'uTime', 'uBoilK', 'uBoil', 'uUnitsPerPx', 'uWind', 'uTooth', 'uGrainPx', 'uReveal', 'uFade', 'uFlick', 'uLightDir', 'uExtend']);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, TOOTH, TOOTH, 0, gl.RED, gl.UNSIGNED_BYTE, toothField());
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
    gl.uniform4f(u.uAnim, d.pivot[0], d.pivot[1], d.angle, 0);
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
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tooth);
    gl.uniform1i(u.uTooth, 0);
    gl.bindVertexArray(d.mesh.vao);
    gl.drawElements(gl.TRIANGLES, d.mesh.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }
}
