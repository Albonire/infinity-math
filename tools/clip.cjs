/**
 * A strip of frames of one drawing over time, for checking how the puppets act.
 *
 *   node tools/clip.cjs [--url http://127.0.0.1:3000] [--era 0] [--z 0] [--from 0] [--to 30]
 *                       [--step 0.5] [--crop x,y,w,h] [--out shots/clip] [--cols 10] [--zto 0.9]
 *
 * With --zto the camera also travels, in a straight line from --z to --zto over the
 * frames, so a strip can show what a character does as the lens goes past it.
 * Every frame is taken with ?freeze=1 at its own clock, so the strip shows what the
 * animation does whatever the speed of the browser. With ImageMagick installed the
 * frames are also put together into a contact sheet and a GIF.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : '1']);
    return acc;
  }, [])
);
const url = args.url || 'http://127.0.0.1:3000';
const era = Number(args.era || 0);
const z = args.z !== undefined ? Number(args.z) : era;
const from = Number(args.from || 0);
const to = Number(args.to || 30);
const step = Number(args.step || 0.5);
const cols = Number(args.cols || 10);
const out = path.resolve(args.out || `shots/clip-${era}`);
const zto = args.zto !== undefined ? Number(args.zto) : null;
const crop = args.crop ? args.crop.split(',').map(Number) : null;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  await page.goto(`${url}/?freeze=1&z=${z}&t=${from}&era=${era}`);
  await page.waitForFunction(() => window.__zoom && window.__zoom.ready(), null, { timeout: 90000 });
  await page.waitForTimeout(600);
  const files = [];
  let n = 0;
  for (let t = from; t <= to + 1e-6; t += step) {
    const zz = zto === null ? null : z + ((zto - z) * (t - from)) / Math.max(1e-6, to - from);
    await page.evaluate(([tt, zv]) => {
      if (zv !== null) window.__zoom.setDepth(zv);
      window.__zoom.setClock(tt);
    }, [t, zz]);
    if (zz !== null) await page.waitForFunction(() => window.__zoom.ready(), null, { timeout: 60000 });
    await page.waitForTimeout(260);
    const file = path.join(out, `f${String(n++).padStart(3, '0')}.png`);
    await page.screenshot({ path: file, clip: crop ? { x: crop[0], y: crop[1], width: crop[2], height: crop[3] } : undefined });
    files.push(file);
  }
  await browser.close();
  try {
    execFileSync('convert', ['-delay', String(Math.round(step * 100)), '-loop', '0', ...files, path.join(out, 'clip.gif')]);
    execFileSync('montage', [...files, '-tile', `${cols}x`, '-geometry', '+2+2', '-resize', crop ? '100%' : '25%', path.join(out, 'sheet.png')]);
    console.log('wrote', path.join(out, 'sheet.png'));
  } catch (e) {
    console.log('frames in', out, '(no ImageMagick:', e.message, ')');
  }
})();
