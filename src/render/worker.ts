/// <reference lib="webworker" />
import caveatUrl from '@fontsource/caveat/files/caveat-latin-600-normal.woff2?url';
import patrickUrl from '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?url';
import { renderDrawing } from './draw';
import type { Crop } from './camera';

export interface RenderJob {
  id: number;
  index: number;
  lod: number;
  crop: Crop;
  size: number;
}

declare const self: DedicatedWorkerGlobalScope;

const fontsReady = (async () => {
  try {
    const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
    if (!fonts || typeof FontFace === 'undefined') return;
    const faces = [new FontFace('Caveat', `url(${caveatUrl})`, { weight: '600' }), new FontFace('Patrick Hand', `url(${patrickUrl})`)];
    await Promise.all(faces.map((f) => f.load().then((ff) => fonts.add(ff))));
  } catch {
    // lettering falls back to a system cursive font
  }
})();

self.onmessage = async (e: MessageEvent<RenderJob>) => {
  await fontsReady;
  const job = e.data;
  const t0 = performance.now();
  try {
    const canvas = renderDrawing(job.index, job.crop, job.size, (w, h) => new OffscreenCanvas(w, h)) as OffscreenCanvas;
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage({ id: job.id, bitmap, ms: performance.now() - t0 }, [bitmap]);
  } catch (err) {
    self.postMessage({ id: job.id, error: String(err) });
  }
};
