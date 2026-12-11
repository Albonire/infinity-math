/**
 * Fallback compositor for browsers without WebGL2: the same layers, depths and
 * portals, drawn with the 2D canvas. Drawing in is a fade instead of stroke by
 * stroke, and there is no line boil, wind or flicker.
 */
import type { Pt } from '../engine/geom';
import type { Box } from '../engine/painter';
import type { Affine } from './camera';
import type { GLTex, LayerDraw, Shape, SpriteDraw } from './gl';

interface Tex2D {
  img: CanvasImageSource & { close?: () => void };
  crop: Box;
  bytes: number;
}

interface Shape2D {
  poly: Pt[];
}

export class Canvas2DCompositor {
  private ctx: CanvasRenderingContext2D;
  private holes: Path2D[] = [];
  private clipped = false;
  time = 0;
  boilK = 0;
  boil = 0;
  bytes = 0;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('no 2d canvas');
    this.ctx = ctx;
  }

  texture(src: CanvasImageSource, crop: Box): GLTex {
    const w = (src as { width: number }).width;
    const h = (src as { height: number }).height;
    const t: Tex2D = { img: src as Tex2D['img'], crop, bytes: w * h * 4 };
    this.bytes += t.bytes;
    return t as unknown as GLTex;
  }

  auxTexture(_data: Uint8ClampedArray, _w: number, _h: number, crop: Box): GLTex {
    return { img: null, crop, bytes: 0 } as unknown as GLTex;
  }

  free(t: GLTex): void {
    const x = t as unknown as Tex2D;
    x.img?.close?.();
    this.bytes -= x.bytes;
  }

  shape(poly: Pt[]): Shape {
    return { poly } as unknown as Shape;
  }

  freeShape(): void {}

  /** No film without WebGL: the frame is already on screen. */
  end(): void {}

  begin(w: number, h: number, paper: [number, number, number]): void {
    const { ctx } = this;
    if (this.clipped) ctx.restore();
    this.clipped = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgb(${paper.map((v) => Math.round(v * 255)).join(',')})`;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    this.holes = [];
  }

  private path(s: Shape, aff: Affine): Path2D {
    const p = new Path2D();
    const poly = (s as unknown as Shape2D).poly;
    poly.forEach(([x, y], i) => (i ? p.lineTo(aff.s * x + aff.tx, aff.s * y + aff.ty) : p.moveTo(aff.s * x + aff.tx, aff.s * y + aff.ty)));
    p.closePath();
    return p;
  }

  private unclip(): void {
    if (this.clipped) this.ctx.restore();
    this.clipped = false;
  }

  cut(s: Shape, aff: Affine, n: number): void {
    this.holes[n] = this.path(s, aff);
    this.level(n + 1);
  }

  level(n: number): void {
    this.unclip();
    if (n > 0 && this.holes[n - 1]) {
      this.ctx.save();
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clip(this.holes[n - 1]);
      this.clipped = true;
    }
  }

  only(n: number): void {
    this.unclip();
    const hole = this.holes[n];
    if (!hole) return this.level(n);
    const { ctx } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const p = new Path2D();
    p.rect(-1e5, -1e5, 2e5, 2e5);
    p.addPath(hole);
    ctx.clip(p, 'evenodd');
    this.clipped = true;
  }

  fill(s: Shape, aff: Affine, rgb: [number, number, number]): void {
    const { ctx } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgb(${rgb.map((v) => Math.round(v * 255)).join(',')})`;
    ctx.fill(this.path(s, aff));
    ctx.restore();
  }

  layer(d: LayerDraw): void {
    const t = d.tex as unknown as Tex2D;
    if (!t.img) return;
    const { ctx } = this;
    const a = d.fade * Math.min(1, d.reveal);
    if (a <= 0.003) return;
    ctx.save();
    ctx.setTransform(d.aff.s, 0, 0, d.aff.s, d.aff.tx, d.aff.ty);
    ctx.translate(d.move[0], d.move[1]);
    if (d.angle) {
      ctx.translate(d.pivot[0], d.pivot[1]);
      ctx.rotate(d.angle);
      ctx.translate(-d.pivot[0], -d.pivot[1]);
    }
    ctx.globalAlpha = a;
    const c = t.crop;
    const e = d.extend;
    if (!e) {
      ctx.drawImage(t.img, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
    } else {
      // nine cells: the texture in the middle, its edge pixels stretched around it
      const iw = (t.img as { width: number }).width;
      const ih = (t.img as { height: number }).height;
      const xs: Array<[number, number, number, number]> = [[e.x0, c.x0, 0, 1], [c.x0, c.x1, 0, iw], [c.x1, e.x1, iw - 1, 1]];
      const ys: Array<[number, number, number, number]> = [[e.y0, c.y0, 0, 1], [c.y0, c.y1, 0, ih], [c.y1, e.y1, ih - 1, 1]];
      for (const [dx0, dx1, sx, sw] of xs) {
        if (dx1 - dx0 <= 0) continue;
        for (const [dy0, dy1, sy, sh] of ys) {
          if (dy1 - dy0 <= 0) continue;
          ctx.drawImage(t.img, sx, sy, sw, sh, dx0, dy0, dx1 - dx0, dy1 - dy0);
        }
      }
    }
    ctx.restore();
  }

  sprite(d: SpriteDraw): void {
    const t = d.tex as unknown as Tex2D;
    if (!t.img || d.fade <= 0.003) return;
    const { ctx } = this;
    const iw = (t.img as { width: number }).width;
    const ih = (t.img as { height: number }).height;
    const one = (quad: SpriteDraw['quadA'], uv: SpriteDraw['uvA'], alpha: number) => {
      if (alpha <= 0.003) return;
      const flipX = uv[0] > uv[2];
      const u0 = Math.min(uv[0], uv[2]);
      const u1 = Math.max(uv[0], uv[2]);
      const v0 = Math.min(uv[1], uv[3]);
      const v1 = Math.max(uv[1], uv[3]);
      const qw = quad.x1 - quad.x0;
      const qh = quad.y1 - quad.y0;
      ctx.save();
      ctx.setTransform(d.aff.s, 0, 0, d.aff.s, d.aff.tx, d.aff.ty);
      ctx.translate(d.move[0], d.move[1]);
      if (d.angle) {
        ctx.translate(d.pivot[0], d.pivot[1]);
        ctx.rotate(d.angle);
        ctx.translate(-d.pivot[0], -d.pivot[1]);
      }
      ctx.globalAlpha = alpha;
      if (flipX) {
        ctx.translate(quad.x0 + qw, quad.y0);
        ctx.scale(-1, 1);
        ctx.drawImage(t.img, u0 * iw, v0 * ih, (u1 - u0) * iw, (v1 - v0) * ih, 0, 0, qw, qh);
      } else {
        ctx.drawImage(t.img, u0 * iw, v0 * ih, (u1 - u0) * iw, (v1 - v0) * ih, quad.x0, quad.y0, qw, qh);
      }
      ctx.restore();
    };
    // without shaders a change of pose is a plain cross-fade
    const f = d.fade * d.reveal;
    one(d.quadA, d.uvA, f * (1 - d.mix));
    if (d.mix > 0.001) one(d.quadB, d.uvB, f * d.mix);
  }

}
