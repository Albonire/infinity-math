import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZOOM_SCALE_FACTOR,
  computeCyclicLayers,
  createSeededRandom,
  getActiveEraIndex,
  wrapIndex,
} from './zoomMath';
import { MATH_ERAS } from '../data/mathEras';

test('MATH_ERAS covers 10 richly described Spanish scenes from 20.000 a. C. to 2026', () => {
  assert.equal(MATH_ERAS.length, 10);
  assert.match(MATH_ERAS[0].period, /20\.000/);
  assert.match(MATH_ERAS[9].period, /2026/);
  const ids = new Set(MATH_ERAS.map((e) => e.id));
  assert.equal(ids.size, 10);
  for (const era of MATH_ERAS) {
    assert.ok(era.caption.length > 15);
    assert.ok(era.storyAlt.length > 30);
  }
});

test('wrapIndex handles positive and negative infinite scroll cleanly', () => {
  assert.equal(wrapIndex(0, 10), 0);
  assert.equal(wrapIndex(10, 10), 0);
  assert.equal(wrapIndex(-1, 10), 9);
  assert.equal(wrapIndex(-11, 10), 9);
  assert.equal(wrapIndex(23, 10), 3);
});

test('computeCyclicLayers maintains exact logarithmic scale nesting and cyclic wrap from 2026 to 20.000 a. C.', () => {
  const slotsAtFinal = computeCyclicLayers(9.0, 10);
  const hero = slotsAtFinal.find((s) => Math.abs(s.slotDepth) < 1e-6);
  const next = slotsAtFinal.find((s) => Math.abs(s.slotDepth - 1) < 1e-6);
  const deep = slotsAtFinal.find((s) => Math.abs(s.slotDepth - 2) < 1e-6);

  assert.ok(hero && next && deep);
  assert.equal(hero.eraIndex, 9);
  assert.equal(next.eraIndex, 0); // 2026 seamlessly opens into 20.000 a. C.!
  assert.equal(deep.eraIndex, 1);

  assert.ok(Math.abs(hero.scale - 1.0) < 1e-6);
  assert.ok(Math.abs(next.scale - 1 / ZOOM_SCALE_FACTOR) < 1e-6);
  assert.ok(Math.abs(deep.scale - 1 / (ZOOM_SCALE_FACTOR * ZOOM_SCALE_FACTOR)) < 1e-6);
  assert.ok(hero.renderOrder > next.renderOrder);
});

test('getActiveEraIndex wraps cleanly across negative and large scroll values', () => {
  assert.equal(getActiveEraIndex(0.1, 10), 0);
  assert.equal(getActiveEraIndex(-0.8, 10), 9);
  assert.equal(getActiveEraIndex(10.0, 10), 0);
  assert.equal(getActiveEraIndex(19.2, 10), 9);
});

test('createSeededRandom produces deterministic sequences', () => {
  const a = createSeededRandom(2026);
  const b = createSeededRandom(2026);
  for (let i = 0; i < 16; i++) {
    assert.equal(a(), b());
  }
});
