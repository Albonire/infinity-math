import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyWhiteAndMeasure, pickSpriteFrame, spritePlacement, SpriteSpec } from './sprite';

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

test('spritePlacement keeps feet anchored identically when arm extends asymmetrically or when flipped', () => {
  const w = 60;
  const h = 40;
  const buf = makeSolidBuffer(w, h, 255, 255, 255, 255);

  // Narrow body/feet at x = 25..34, y = 6..35
  for (let y = 6; y <= 35; y++) {
    for (let x = 25; x <= 34; x++) {
      setPx(buf, w, x, y, 60, 45, 35, 255);
    }
  }
  // Long outstretched arm holding a compass on the left at x = 6..24, y = 14..17
  for (let y = 14; y <= 17; y++) {
    for (let x = 6; x <= 24; x++) {
      setPx(buf, w, x, y, 160, 120, 60, 255);
    }
  }

  const [cell] = keyWhiteAndMeasure(buf, w, h, 1, 1, true);
  const spec: SpriteSpec = {
    src: '/assets/sprites/test.jpg',
    cols: 1,
    rows: 1,
    anchor: [440, 480],
    height: 300,
    frames: [{ index: 0 }],
  };

  const normal = spritePlacement(spec, cell, false);
  const flipped = spritePlacement(spec, cell, true);

  // Both placements must keep the sandal bottom anchored at y = 480 (within small bleed margin)
  assert.ok(normal.box.y1 >= 480 && normal.box.y1 <= 505);
  assert.ok(flipped.box.y1 >= 480 && flipped.box.y1 <= 505);

  // Unflipped arm sticks out left (further left of anchor 440), flipped arm sticks out right (further right of 440)
  assert.ok(440 - normal.box.x0 > normal.box.x1 - 440);
  assert.ok(flipped.box.x1 - 440 > 440 - flipped.box.x0);
  // UV u0/u1 swap on flipX
  assert.ok(normal.uv[0] < normal.uv[2]);
  assert.ok(flipped.uv[0] > flipped.uv[2]);
});

test('pickSpriteFrame cycles smoothly by duration and switches to pokeFrame when poked', () => {
  const spec: SpriteSpec = {
    src: '/assets/sprites/euclid_sheet.jpg',
    cols: 4,
    rows: 2,
    anchor: [440, 480],
    height: 470,
    frames: [
      { index: 7, flipX: false, dur: 2.0 },
      { index: 1, flipX: true, dur: 1.5 },
      { index: 2, flipX: true, dur: 1.0 },
    ],
    pokeFrame: { index: 3, flipX: false },
  };

  assert.equal(pickSpriteFrame(spec, 0.4).index, 7);
  assert.equal(pickSpriteFrame(spec, 2.2).index, 1);
  assert.equal(pickSpriteFrame(spec, 3.8).index, 2);
  assert.equal(pickSpriteFrame(spec, 4.9).index, 7);
  // Poke overrides idle cycle while fresh, then returns to idle
  assert.equal(pickSpriteFrame(spec, 2.2, 0.3).index, 3);
  assert.equal(pickSpriteFrame(spec, 2.2, 2.0).index, 1);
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
