/**
 * Development view of one drawing, flattened: ?i=N shows drawing N with every
 * layer at level 0; &layer=name shows one layer; &guides=0 hides the frames
 * (red: 16:9 landscape, blue: phone portrait, green: the portal).
 */
import '@fontsource/caveat/600.css';
import '@fontsource/patrick-hand/400.css';
import { renderLevel, sceneMeta } from '../render/draw';
import { DIAG } from '../render/camera';

const q = new URLSearchParams(location.search);
const index = Number(q.get('i') ?? 0);
const size = Number(q.get('size') ?? 1640);
const only = q.get('layer');
const crop = q.get('crop');

(async () => {
  await document.fonts.load('600 20px Caveat');
  await document.fonts.load('20px "Patrick Hand"');
  const make = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const t0 = performance.now();
  const meta = sceneMeta(index, { base: 2048, hi: 1600 }, make);
  const out = renderLevel(meta, 0, make);
  const ms = performance.now() - t0;
  const [x0, y0, x1, y1] = crop ? crop.split(',').map(Number) : [-820, -820, 820, 820];
  const view = document.getElementById('c') as HTMLCanvasElement;
  view.width = size;
  view.height = Math.round((size * (y1 - y0)) / (x1 - x0));
  const k = size / (x1 - x0);
  const ctx = view.getContext('2d')!;
  ctx.fillStyle = meta.paper;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  for (const l of out.layers) {
    const spec = meta.layers[l.layer];
    if (only && spec.name !== only) continue;
    if (!only && spec.veil && q.get('veil') === '0') continue;
    // eyelids only show while blinking (&blink=1 shows them)
    if (!only && spec.anim?.blink && q.get('blink') !== '1') continue;
    ctx.drawImage(l.canvas as HTMLCanvasElement, l.crop.x0, l.crop.y0, l.crop.x1 - l.crop.x0, l.crop.y1 - l.crop.y0);
  }
  if (q.get('guides') !== '0') {
    ctx.lineWidth = 3 / k;
    ctx.strokeStyle = 'rgba(255,0,0,0.6)';
    const lw = DIAG * Math.cos(Math.atan2(9, 16));
    const lh = DIAG * Math.sin(Math.atan2(9, 16));
    ctx.strokeRect(-lw, -lh, lw * 2, lh * 2);
    ctx.strokeStyle = 'rgba(0,120,255,0.6)';
    const pw = DIAG * Math.cos(Math.atan2(844, 390));
    ctx.strokeRect(-pw, -810, pw * 2, 1620);
    ctx.strokeStyle = 'rgba(0,200,0,0.9)';
    ctx.beginPath();
    meta.hole.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
  }
  const info = meta.layers.map((l, i) => `${l.name}${l.front ? '*' : ''} rho=${l.rho} n=${l.count} lods=${meta.plans[i].map((p) => `${p.lod}:${p.w}x${p.h}`).join(',')}`);
  document.title = `ms=${ms.toFixed(0)}`;
  (window as unknown as { __ms: number; __info: string[] }).__ms = ms;
  (window as unknown as { __info: string[] }).__info = info;
})();
