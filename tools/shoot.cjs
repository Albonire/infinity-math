/**
 * Pictures of every drawing from the running dev server, for checking changes by eye.
 *
 *   node tools/shoot.cjs [--url http://127.0.0.1:5173] [--out shots] [--only 3,5]
 *                        [--depths 0,0.3,0.6,0.9] [--sizes desk,phone] [--t 2] [--query engine=raster]
 *                        [--compare other-shots-dir]
 *
 * Each picture is taken with ?freeze=1, so the depth and the clock are fixed and two
 * runs can be compared. With --compare, a heat map of the differences is written next
 * to each picture and the mean difference is printed.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : '1']);
    return acc;
  }, [])
);
const url = args.url || 'http://127.0.0.1:5173';
const out = path.resolve(args.out || 'shots');
const depths = (args.depths || '0,0.3,0.6,0.9').split(',').map(Number);
const sizes = (args.sizes || 'desk,phone').split(',');
const t = Number(args.t || 2);
const extra = args.query ? `&${args.query}` : '';
const VIEWS = {
  desk: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 500, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

async function diff(page, a, b, heat) {
  const toUrl = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
  const res = await page.evaluate(async ([ua, ub]) => {
    const load = (u) => new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = no;
      im.src = u;
    });
    const [ia, ib] = await Promise.all([load(ua), load(ub)]);
    const w = Math.min(ia.width, ib.width);
    const h = Math.min(ia.height, ib.height);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.drawImage(ia, 0, 0);
    const da = x.getImageData(0, 0, w, h).data;
    x.drawImage(ib, 0, 0);
    const db = x.getImageData(0, 0, w, h).data;
    const out = x.createImageData(w, h);
    let sum = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3;
      sum += d;
      const v = Math.min(255, d * 4);
      out.data[i] = v;
      out.data[i + 1] = v * 0.3;
      out.data[i + 2] = 255 - v;
      out.data[i + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    return { mean: sum / (w * h), png: c.toDataURL('image/png') };
  }, [toUrl(a), toUrl(b)]);
  fs.writeFileSync(heat, Buffer.from(res.png.split(',')[1], 'base64'));
  return res.mean;
}

(async () => {
  const { ERAS } = await import(path.resolve(__dirname, '../src/data/eras.ts')).catch(() => ({ ERAS: null }));
  const count = ERAS ? ERAS.length : Number(args.count || 14);
  const only = args.only ? args.only.split(',').map(Number) : [...Array(count).keys()];
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const size of sizes) {
    const ctx = await browser.newContext(VIEWS[size]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror:', e.message));
    for (const i of only) {
      for (const d of depths) {
        const z = i + d;
        const name = `${String(i).padStart(2, '0')}-${d.toFixed(1)}-${size}.png`;
        await page.goto(`${url}/?freeze=1&z=${z}&t=${t}&era=${i}${extra}`);
        await page.waitForFunction(() => window.__zoom && window.__zoom.ready(), null, { timeout: 90000 });
        await page.waitForTimeout(900);
        const file = path.join(out, name);
        await page.screenshot({ path: file });
        let note = '';
        if (args.compare) {
          const other = path.join(path.resolve(args.compare), name);
          if (fs.existsSync(other)) note = ` diff ${(await diff(page, file, other, file.replace('.png', '-diff.png'))).toFixed(2)}`;
        }
        console.log(name + note);
      }
    }
    await ctx.close();
  }
  await browser.close();
})();
