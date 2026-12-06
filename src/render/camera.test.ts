import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ERAS, LINKS } from '../data/eras';
import { HALF, chain, driftSpeed, lodCrops, smoothstep, splitProgress, viewAt, wrapIndex } from './camera';

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('wrapIndex wraps negatives and overflow', () => {
  assert.equal(wrapIndex(0, 14), 0);
  assert.equal(wrapIndex(14, 14), 0);
  assert.equal(wrapIndex(-1, 14), 13);
  assert.equal(wrapIndex(-29, 14), 13);
  assert.equal(wrapIndex(3, 0), 0);
});

test('splitProgress keeps f in [0, 1)', () => {
  assert.deepEqual(splitProgress(2.25), { base: 2, f: 0.25 });
  const s = splitProgress(-0.25);
  assert.equal(s.base, -1);
  close(s.f, 0.75);
});

test('viewAt starts on the whole drawing and ends exactly on the portal square', () => {
  for (const link of LINKS) {
    const v0 = viewAt(0, link);
    close(v0.cx, 0);
    close(v0.cy, 0);
    close(v0.s, 1);
    const v1 = viewAt(1, link);
    close(v1.cx, link.px, 1e-6);
    close(v1.cy, link.py, 1e-6);
    close(v1.s, 1 / link.k);
  }
});

test('the nested drawing at f = 1 is placed where the view is, so the step is seamless', () => {
  for (let b = 0; b < LINKS.length; b++) {
    const layers = chain(LINKS, b, 3);
    const v1 = viewAt(1, LINKS[b]);
    // layer 1 seen from the base at f = 1 must coincide with layer 0 at f = 0
    close(layers[1].ox, v1.cx, 1e-6);
    close(layers[1].oy, v1.cy, 1e-6);
    close(layers[1].scale, v1.s);
  }
});

test('chain accumulates offsets and scales', () => {
  const links = [
    { px: 100, py: -50, k: 4 },
    { px: -40, py: 20, k: 5 },
  ];
  const c = chain(links, 0, 3);
  assert.deepEqual(c[0], { ox: 0, oy: 0, scale: 1 });
  assert.deepEqual(c[1], { ox: 100, oy: -50, scale: 0.25 });
  close(c[2].ox, 100 - 40 * 0.25);
  close(c[2].oy, -50 + 20 * 0.25);
  close(c[2].scale, 0.05);
});

test('each level of detail covers every view from its start to the end of the step', () => {
  for (const link of LINKS) {
    const crops = lodCrops(link, 4);
    assert.equal(crops.length, 4);
    crops.forEach((c, i) => {
      close(c.x1 - c.x0, c.y1 - c.y0, 1e-6);
      if (i === 0) return;
      for (let f = i / 3; f <= 1 + 1e-9; f += 0.05) {
        const v = viewAt(f, link);
        const hs = HALF * v.s;
        assert.ok(v.cx - hs >= c.x0 - 1e-6 && v.cx + hs <= c.x1 + 1e-6, `x out at lod ${i} f ${f}`);
        assert.ok(v.cy - hs >= c.y0 - 1e-6 && v.cy + hs <= c.y1 + 1e-6, `y out at lod ${i} f ${f}`);
      }
    });
  }
});

test('smoothstep and driftSpeed behave', () => {
  assert.equal(smoothstep(0, 1, -1), 0);
  assert.equal(smoothstep(0, 1, 2), 1);
  close(smoothstep(0, 1, 0.5), 0.5);
  close(driftSpeed(0, 1), 0.32);
  close(driftSpeed(0.5, 1), 1);
});

test('eras are complete and consistent', () => {
  assert.equal(ERAS.length, 14);
  const ids = new Set(ERAS.map((e) => e.id));
  assert.equal(ids.size, ERAS.length);
  for (const e of ERAS) {
    // the portal must fit inside the square that becomes the next drawing
    assert.ok(HALF / e.ratio > e.portal.r, `${e.id}: portal larger than the next drawing`);
    // and sit inside the drawing
    assert.ok(Math.abs(e.portal.x) + e.portal.r < HALF && Math.abs(e.portal.y) + e.portal.r < HALF, `${e.id}: portal off the drawing`);
    for (const field of [e.when, e.title, e.story, e.people, e.alt]) {
      assert.ok(field.trim().length > 0, `${e.id}: empty field`);
      assert.ok(!field.includes('\u2014'), `${e.id}: contains an em dash`);
    }
  }
});
