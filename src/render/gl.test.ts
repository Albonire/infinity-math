import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pt } from '../engine/geom';
import { offsetPoly, raggedShape } from './gl';

const square: Pt[] = [
  [0, 0],
  [200, 0],
  [200, 200],
  [0, 200],
];

test('ragged rim: offsets outward for either winding', () => {
  for (const poly of [square, [...square].reverse()]) {
    const out = offsetPoly(poly, 10);
    for (const [x, y] of out) assert.ok(Math.min(x, y) < 0 || Math.max(x, y) > 200);
    const inn = offsetPoly(poly, -10);
    for (const [x, y] of inn) assert.ok(x > 0 && x < 200 && y > 0 && y < 200);
  }
});

test('ragged rim: is a solid inside plus a band out past the outline', () => {
  const d = raggedShape(square);
  assert.equal(d.length % 9, 0);
  let solid = 0;
  let band = 0;
  for (let i = 0; i < d.length; i += 9) {
    const ts = [d[i + 2], d[i + 5], d[i + 8]];
    for (const t of ts) assert.ok(t >= 0 && t <= 1);
    const area = Math.abs((d[i + 3] - d[i]) * (d[i + 7] - d[i + 1]) - (d[i + 6] - d[i]) * (d[i + 4] - d[i + 1])) / 2;
    if (ts.every((t) => t === 0)) solid += area;
    else band += area;
  }
  // b = 7: the solid is pulled in by 2.45, the band reaches 7 past the outline
  assert.ok(Math.abs(solid - (200 - 4.9) ** 2) < 1);
  assert.ok(Math.abs(band - (214 ** 2 - (200 - 4.9) ** 2)) < 1);
});

test('ragged rim: keeps a whole interior for a concave outline', () => {
  const star: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 40 : 100;
    const a = (i / 10) * Math.PI * 2;
    star.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const d = raggedShape(star);
  let solid = 0;
  for (let i = 0; i < d.length; i += 9) {
    if (d[i + 2] || d[i + 5] || d[i + 8]) continue;
    solid += Math.abs((d[i + 3] - d[i]) * (d[i + 7] - d[i + 1]) - (d[i + 6] - d[i]) * (d[i + 4] - d[i + 1])) / 2;
  }
  // ten triangles of sides 100 and 40 meeting at 36 degrees
assert.ok(solid > 0.85 * 10 * 0.5 * 100 * 40 * Math.sin(Math.PI / 5));
});

