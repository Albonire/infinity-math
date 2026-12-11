import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { POKE_HOLD, SHEETS, SWAP, SpriteSpec, actingAt, actingPose, posePlacement } from './sprite';
import { PoseMask, healNotches, keyWhiteAndMeasure, registerPoses } from './spriteBake';

function makeSolidBuffer(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = a;
  }
  return buf;
}

function setPx(buf: Uint8ClampedArray, w: number, x: number, y: number, r: number, g: number, b: number, a = 255) {
  const o = (y * w + x) * 4;
  buf[o] = r;
  buf[o + 1] = g;
  buf[o + 2] = b;
  buf[o + 3] = a;
}

test('keyWhiteAndMeasure clears exterior white while preserving enclosed ivory clothing and dark outlines', () => {
  const w = 40;
  const h = 40;
  const buf = makeSolidBuffer(w, h, 255, 255, 255, 255);

  // Draw a dark sepia closed box from (10,8)..(29,33) representing a character with an ivory toga inside
  for (let y = 8; y <= 33; y++) {
    for (let x = 10; x <= 29; x++) {
      const border = x === 10 || x === 29 || y === 8 || y === 33;
      if (border) {
        setPx(buf, w, x, y, 52, 38, 28, 255);
      } else {
        // Warm cream/ivory toga interior (bright, slightly warm)
        setPx(buf, w, x, y, 248, 240, 218, 255);
      }
    }
  }

  const cells = keyWhiteAndMeasure(buf, w, h, 1, 1, true);
  assert.equal(cells.length, 1);

  // Exterior corner must be completely transparent
  assert.equal(buf[(0 * w + 0) * 4 + 3], 0);
  assert.equal(buf[(4 * w + 4) * 4 + 3], 0);

  // Dark sepia outline must stay 100% opaque
  assert.equal(buf[(8 * w + 15) * 4 + 3], 255);

  // Enclosed ivory toga interior must stay 100% opaque
  assert.equal(buf[(20 * w + 20) * 4 + 3], 255);

  // Measured height should match 33 - 8 + 1 = 26 px
  assert.equal(cells[0].charH, 26);
  // Foot center should be centered at x = 20 (middle of 10..29)
  assert.ok(Math.abs(cells[0].footU - 0.5) < 0.05);
});

const SPEC: SpriteSpec = { sheet: 'euclid_pastel', anchor: [440, 480], height: 470, rest: 1, beats: [0, 3, 5], poke: 3 };

test('actingAt holds the rest pose for long and every gesture for a while, with short redrawn changes between', () => {
  // walk the clock and measure how long each pose is held
  const holds: Array<{ pose: number; len: number }> = [];
  let cur = -1;
  let since = 0;
  let changing = 0;
  let maxChange = 0;
  for (let t = 0; t < 200; t += 0.05) {
    const a = actingAt(SPEC, t);
    if (a.mix > 0 && a.mix < 1) {
      changing += 0.05;
      continue;
    }
    if (changing > 0) maxChange = Math.max(maxChange, changing);
    changing = 0;
    const p = a.mix >= 1 ? a.b : a.a;
    if (p !== cur) {
      if (cur >= 0) holds.push({ pose: cur, len: t - since });
      cur = p;
      since = t;
    }
  }
  const inner = holds.slice(1);
  assert.ok(inner.length >= 10);
  for (const h of inner) {
    if (h.pose === SPEC.rest) assert.ok(h.len >= 5.5 && h.len <= 10.6, `rest held ${h.len}`);
    else assert.ok(h.len >= 3.2 && h.len <= 6.6, `gesture held ${h.len}`);
  }
  // gestures always come back to the rest pose in between
  for (let k = 1; k < inner.length; k++) assert.ok(inner[k].pose === SPEC.rest || inner[k - 1].pose === SPEC.rest);
  assert.ok(maxChange <= SWAP + 0.06);
});

test('actingAt is a pure function of the clock and two characters do not start in step', () => {
  assert.deepEqual(actingAt(SPEC, 12.34), actingAt(SPEC, 12.34));
  const other = { ...SPEC, anchor: [-300, 470] as [number, number] };
  let differ = 0;
  for (let t = 0; t < 60; t += 0.5) if (actingAt(SPEC, t).a !== actingAt(other, t).a) differ++;
  assert.ok(differ > 0);
  // a character with no gestures simply holds still
  const still = { ...SPEC, beats: [] };
  for (let t = 0; t < 30; t += 1.3) assert.deepEqual(actingAt(still, t), { a: 1, b: 1, mix: 0 });
});

test('actingPose turns to the poke pose, holds it and goes back', () => {
  const t = 50;
  const start = actingPose(SPEC, t, 0);
  assert.equal(start.b, 3);
  assert.equal(start.mix, 0);
  assert.deepEqual(actingPose(SPEC, t, 1.2), { a: 3, b: 3, mix: 0 });
  const leaving = actingPose(SPEC, t, POKE_HOLD - 0.1);
  assert.equal(leaving.a, 3);
  assert.ok(leaving.mix > 0.5);
  assert.deepEqual(actingPose(SPEC, t, POKE_HOLD + 0.1), actingAt(SPEC, t));
});

test('posePlacement puts the floor point of every registered pose on the anchor, flipped or not', () => {
  const sheet = SHEETS[SPEC.sheet];
  assert.ok(sheet, 'euclid_pastel is baked');
  for (let k = 0; k < sheet.poses.length; k++) {
    for (const flip of [false, true]) {
      const pl = posePlacement({ ...SPEC, flip }, sheet, k);
      const p = sheet.poses[k];
      const sc = SPEC.height / sheet.charH;
      const fx = flip ? pl.box.x1 - p.ox * sc : pl.box.x0 + p.ox * sc;
      assert.ok(Math.abs(fx - 440) < 1e-6);
      assert.ok(Math.abs(pl.box.y0 + p.oy * sc - 480) < 1e-6);
      assert.equal(pl.uv[0] > pl.uv[2], flip);
    }
  }
});

test('every sprite a drawing asks for is baked, and its poses exist', () => {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scenes');
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/sprite: \{ sheet: '(\w+)'.*?rest: (\d+), beats: \[([^\]]*)\], poke: (\d+)/g)) {
      n++;
      const sheet = SHEETS[m[1]];
      assert.ok(sheet, `${f}: ${m[1]} is not baked`);
      const poses = [Number(m[2]), Number(m[4]), ...m[3].split(',').filter(Boolean).map(Number)];
      for (const k of poses) assert.ok(k >= 0 && k < sheet.poses.length, `${f}: pose ${k} of ${m[1]}`);
      assert.ok(fs.existsSync(path.resolve(dir, '../../public' + sheet.src)), `${sheet.src} exists`);
    }
  }
  assert.ok(n >= 30);
});

test('registerPoses lines a shifted copy of a pose back up with it', () => {
  const w = 40;
  const h = 60;
  const mk = (dx: number): PoseMask => {
    const data = new Uint8Array(w * h);
    for (let y = 10; y < 58; y++) for (let x = 12 + dx; x < 26 + dx; x++) data[y * w + x] = 1;
    return { w, h, data, ox: 20, oy: 58, top: 10 };
  };
  const { shifts, ref } = registerPoses([mk(0), mk(3), mk(0)]);
  assert.notEqual(ref, 1);
  assert.equal(shifts[1][0], -3);
});

test('keyWhiteAndMeasure shifts cell dividers into clean white gutters so outstretched props are not clipped', () => {
  const w = 100;
  const h = 40;
  const buf = makeSolidBuffer(w, h, 255, 255, 255, 255);

  // Left sprite occupies x = 10..35, right sprite reaches left across the nominal x=50 midline to x = 46..85
  // Clean white gutter sits at x = 36..45
  for (let y = 8; y <= 32; y++) {
    for (let x = 10; x <= 35; x++) setPx(buf, w, x, y, 70, 50, 40, 255);
    for (let x = 58; x <= 85; x++) setPx(buf, w, x, y, 70, 50, 40, 255);
  }
  for (let y = 14; y <= 18; y++) {
    for (let x = 46; x <= 58; x++) setPx(buf, w, x, y, 160, 120, 50, 255);
  }

  const cells = keyWhiteAndMeasure(buf, w, h, 2, 1, true);
  assert.equal(cells.length, 2);
  // Right cell UV must start at or before x = 46/100 = 0.46 (arm not clipped at 0.50!)
  assert.ok(cells[1].u0 <= 0.46, `expected right cell u0 <= 0.46, got ${cells[1].u0}`);
  // Left cell UV must end before the right sprite's arm at 0.46
  assert.ok(cells[0].u1 < 0.45, `expected left cell u1 < 0.45, got ${cells[0].u1}`);
});

test('healNotches gives back cream cloth in a notch but leaves paper-white gaps open', () => {
  const W = 60;
  const H = 60;
  const rgba = new Uint8ClampedArray(W * H * 4);
  const set = (x: number, y: number, c: [number, number, number], a: number) => rgba.set([c[0], c[1], c[2], a], (y * W + x) * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, [255, 255, 255], 0);
  // a solid block, with two notches cut up from its bottom edge, 6 px wide and 10 deep
  for (let y = 10; y < 50; y++) for (let x = 10; x < 50; x++) set(x, y, [200, 120, 80], 255);
  for (let y = 40; y < 50; y++) {
    for (let x = 18; x < 24; x++) set(x, y, [246, 238, 222], 0); // cream robe the key ate
    for (let x = 34; x < 40; x++) set(x, y, [253, 253, 252], 0); // a true gap of paper
  }
  const cell = { u0: 10 / W, v0: 10 / H, u1: 50 / W, v1: 50 / H, w: 40, h: 40, charH: 40, footU: 0.5, footV: 1 };
  const back = healNotches(rgba, W, H, cell, 8);
  const alpha = (x: number, y: number) => rgba[(y * W + x) * 4 + 3];
  assert.equal(back, 60);
  assert.equal(alpha(20, 45), 255);
  assert.equal(alpha(36, 45), 0);
  // nothing outside the block comes back
  assert.equal(alpha(5, 30), 0);
  assert.equal(alpha(30, 55), 0);
});
