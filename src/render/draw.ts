import { Painter, MakeCanvas, Ctx2D, AnyCanvas } from '../engine/painter';
import { SCENES } from '../scenes';
import type { Crop } from './camera';

/**
 * Draws one level of detail of one drawing: the crop of scene units given, onto a
 * canvas of the given pixel size. Shared by the worker and the main-thread fallback.
 */
export function renderDrawing(index: number, crop: Crop, size: number, makeCanvas: MakeCanvas): AnyCanvas {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d', { alpha: true }) as Ctx2D;
  const px = size / (crop.x1 - crop.x0);
  ctx.setTransform(px, 0, 0, px, -crop.x0 * px, -crop.y0 * px);
  ctx.imageSmoothingEnabled = true;
  const painter = new Painter(ctx, makeCanvas, px, crop);
  const scene = SCENES[index];
  painter.paper(scene.paper);
  scene.draw(painter);
  return canvas;
}
