import '@fontsource/caveat/600.css';
import '@fontsource/patrick-hand/400.css';
import { renderDrawing } from '../render/draw';

const q = new URLSearchParams(location.search);
const index = Number(q.get('i') ?? 0);
const size = Number(q.get('size') ?? 1600);
const c = q.get('crop');
const crop = c ? (() => { const [x0, y0, x1, y1] = c.split(',').map(Number); return { x0, y0, x1, y1 }; })() : { x0: -820, y0: -820, x1: 820, y1: 820 };

(async () => {
  await document.fonts.load('600 20px Caveat');
  const t0 = performance.now();
  const out = renderDrawing(index, crop, size, (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }) as HTMLCanvasElement;
  const ms = performance.now() - t0;
  const view = document.getElementById('c') as HTMLCanvasElement;
  view.width = size; view.height = size;
  const ctx = view.getContext('2d')!;
  ctx.fillStyle = '#ff00ff'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(out, 0, 0);
  if (q.get('guides') !== '0' && !c) {
    const k = size / 1640;
    ctx.strokeStyle = 'rgba(255,0,0,0.6)'; ctx.lineWidth = 2;
    ctx.strokeRect((20) * k, (320 - 450 + 820 - 320) * k, 1600 * k, 900 * k);
    ctx.strokeStyle = 'rgba(0,120,255,0.6)';
    ctx.strokeRect((820 - 370) * k, 20 * k, 740 * k, 1600 * k);
  }
  document.title = `ms=${ms.toFixed(0)}`;
  (window as unknown as { __ms: number }).__ms = ms;
})();
