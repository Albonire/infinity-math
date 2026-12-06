/// <reference lib="webworker" />
import caveatUrl from '@fontsource/caveat/files/caveat-latin-600-normal.woff2?url';
import patrickUrl from '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?url';
import { renderLevel, sceneMeta, Sizes, strokeScene } from './draw';

export interface RenderJob {
  id: number;
  index: number;
  lod: number;
  sizes: Sizes;
  /** Build triangles for the stroke engine instead of rasterising. */
  stroke?: boolean;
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

const make = (w: number, h: number) => new OffscreenCanvas(w, h);

self.onmessage = async (e: MessageEvent<RenderJob>) => {
  const job = e.data;
  const t0 = performance.now();
  if (job.stroke) {
    try {
      const { meta, meshes } = strokeScene(job.index);
      const transfer: Transferable[] = meshes.flatMap((m) => [m.mesh.verts, m.mesh.index.buffer]);
      self.postMessage({ id: job.id, meta, layers: [], aux: [], meshes, ms: performance.now() - t0 }, transfer);
    } catch (err) {
      self.postMessage({ id: job.id, error: String((err as Error)?.stack ?? err) });
    }
    return;
  }
  await fontsReady;
  try {
    const meta = sceneMeta(job.index, job.sizes, make);
    const out = renderLevel(meta, job.lod, make);
    const layers = out.layers.map((l) => ({ layer: l.layer, crop: l.crop, bitmap: (l.canvas as OffscreenCanvas).transferToImageBitmap() }));
    const aux = out.aux.map((a) => ({ layer: a.layer, crop: a.crop, w: a.w, h: a.h, data: a.data }));
    const transfer: Transferable[] = [...layers.map((l) => l.bitmap), ...aux.map((a) => a.data.buffer)];
    self.postMessage({ id: job.id, meta, layers, aux, ms: performance.now() - t0 }, transfer);
  } catch (err) {
    self.postMessage({ id: job.id, error: String((err as Error)?.stack ?? err) });
  }
};
