/**
 * Bakes the character sprite sheets: keys out the white background, measures and
 * registers every pose, packs the trimmed poses into a WebP atlas with alpha and
 * writes src/data/sprites.json. Run it whenever a sheet is added or changed:
 *
 *   bun run sprites [--src art/sprites] [--onion <dir>] [--only name,name]
 *
 * Sources are the 5 x 2 grids named <sheet>_10.jpg. Chromium (Playwright) only
 * decodes the JPEG and encodes the WebP; the keying, measuring and registering are
 * the tested functions of src/render/spriteBake.ts. With --onion, a picture of all
 * the poses of each sheet laid over one another is written there, to check by eye
 * that the body stays put from one pose to the next.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { healNotches, keyWhiteAndMeasure, poseMask, registerPoses } from '../src/render/spriteBake';
import type { SheetInfo } from '../src/render/sprite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (k: string, d?: string) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : d;
};
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srcDir = path.resolve(root, arg('src', 'art/sprites')!);
const onion = arg('onion');
const only = arg('only')?.split(',');
const COLS = 5;
const ROWS = 2;
/** Mask resolution for registering, in source pixels per mask pixel. */
const STEP = 2;
/** Transparent gap around every pose in the atlas, so mipmaps never bleed. */
const GAP = 12;

const manifestFile = path.join(root, 'src/data/sprites.json');
const manifest: Record<string, SheetInfo> = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};

(async () => {
  const files = fs.readdirSync(srcDir).filter((f) => /_10\.jpg$/.test(f)).sort();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const file of files) {
    const name = file.replace(/_10\.jpg$/, '');
    if (only && !only.includes(name)) continue;
    const url = `data:image/jpeg;base64,${fs.readFileSync(path.join(srcDir, file)).toString('base64')}`;
    const { w, h, b64 } = await page.evaluate(async (u: string) => {
      const im = new Image();
      im.src = u;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const x = c.getContext('2d')!;
      x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let s = '';
      for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
      return { w: c.width, h: c.height, b64: btoa(s) };
    }, url);
    const rgba = new Uint8ClampedArray(Buffer.from(b64, 'base64'));
    const cells = keyWhiteAndMeasure(rgba, w, h, COLS, ROWS, true);
    const healed = cells.reduce((n, c) => n + healNotches(rgba, w, h, c, 8), 0);
    const masks = cells.map((c) => poseMask(rgba, w, h, c, STEP));
    const { ref, shifts } = registerPoses(masks);

    // pack the trimmed poses, row by row as in the sheet
    const rects = cells.map((c) => ({ sx: Math.round(c.u0 * w), sy: Math.round(c.v0 * h), w: c.w, h: c.h, x: 0, y: 0, fx: c.footU * c.w, fy: c.footV * c.h }));
    let aw = 0;
    let ah = GAP;
    for (let r = 0; r < ROWS; r++) {
      let x = GAP;
      let rowH = 0;
      for (let c = 0; c < COLS; c++) {
        const k = r * COLS + c;
        rects[k].x = x;
        rects[k].y = ah;
        x += rects[k].w + GAP;
        rowH = Math.max(rowH, rects[k].h);
      }
      aw = Math.max(aw, x);
      ah += rowH + GAP;
    }
    const poses = cells.map((c, k) => ({
      x: rects[k].x,
      y: rects[k].y,
      w: rects[k].w,
      h: rects[k].h,
      ox: +(c.footU * c.w - shifts[k][0] * STEP).toFixed(1),
      oy: +(c.footV * c.h - shifts[k][1] * STEP).toFixed(1),
    }));
    const info: SheetInfo = { src: `/assets/sprites/${name}.webp`, w: aw, h: ah, charH: cells[ref].charH, ref, poses };

    const out = await page.evaluate(
      async ([data, sw, sh, rs, ps, aw2, ah2, wantOnion]: [string, number, number, typeof rects, typeof poses, number, number, boolean]) => {
        const bin = atob(data);
        const px = new Uint8ClampedArray(bin.length);
        for (let i = 0; i < bin.length; i++) px[i] = bin.charCodeAt(i);
        const sheet = document.createElement('canvas');
        sheet.width = sw;
        sheet.height = sh;
        sheet.getContext('2d')!.putImageData(new ImageData(px, sw, sh), 0, 0);
        const atlas = document.createElement('canvas');
        atlas.width = aw2;
        atlas.height = ah2;
        const ax = atlas.getContext('2d')!;
        for (const r of rs) ax.drawImage(sheet, r.sx, r.sy, r.w, r.h, r.x, r.y, r.w, r.h);
        let onionUrl = '';
        if (wantOnion) {
          const W = 700;
          const H = 560;
          const o = document.createElement('canvas');
          o.width = W * 2;
          o.height = H;
          const ox = o.getContext('2d')!;
          ox.fillStyle = '#f5efe0';
          ox.fillRect(0, 0, W * 2, H);
          // left: as the sheet aligned them (by the feet); right: registered
          ps.forEach((p, k) => {
            const r = rs[k];
            ox.globalAlpha = 0.16;
            ox.drawImage(sheet, r.sx, r.sy, r.w, r.h, W / 2 - r.fx, H - 40 - r.fy, r.w, r.h);
            ox.drawImage(sheet, r.sx, r.sy, r.w, r.h, W + W / 2 - p.ox, H - 40 - p.oy, r.w, r.h);
          });
          onionUrl = o.toDataURL('image/png');
        }
        return { webp: atlas.toDataURL('image/webp', 0.9), onion: onionUrl };
      },
      [Buffer.from(rgba.buffer).toString('base64'), w, h, rects, poses, aw, ah, !!onion] as [string, number, number, typeof rects, typeof poses, number, number, boolean]
    );
    fs.writeFileSync(path.join(root, 'public', info.src), Buffer.from(out.webp.split(',')[1], 'base64'));
    if (onion) {
      fs.mkdirSync(onion, { recursive: true });
      fs.writeFileSync(path.join(onion, `${name}.png`), Buffer.from(out.onion.split(',')[1], 'base64'));
    }
    manifest[name] = info;
    const kb = fs.statSync(path.join(root, 'public', info.src)).size / 1024;
    console.log(`${name}: ${aw}x${ah}, ref pose ${ref}, ${kb.toFixed(0)} KB, healed ${healed} px, shifts ${shifts.map((s) => s.join(',')).join(' ')}`);
  }
  await browser.close();
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  fs.writeFileSync(manifestFile, JSON.stringify(sorted, null, 1) + '\n');
})();
