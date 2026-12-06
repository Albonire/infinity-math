import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCENES } from '../../scenes';
import { StrokePainter, clipLine } from './emit';
import { FLOATS, STRIDE } from './mesh';

/** Most vertices one drawing may send to the GPU (about 10 MB with indices). */
const BUDGET = 200_000;

for (const [i, scene] of SCENES.entries()) {
  test(`stroke engine builds ${scene.id} within budget, every letter found`, () => {
    const p = new StrokePainter();
    scene.draw(p);
    const out = p.finish();
    assert.ok(out.layers.length > 0);
    let nv = 0;
    for (const l of out.layers) {
      const m = l.mesh;
      nv += m.nv;
      assert.equal(m.verts.byteLength, m.nv * STRIDE);
      assert.equal(m.ni % 3, 0);
      const f = new Float32Array(m.verts);
      for (let k = 0; k < m.ni; k++) assert.ok(m.index[k] < m.nv, `index out of range in ${l.spec.name}`);
      // positions are finite and drawing-in times lie in 0..1
      for (let v = 0; v < m.nv; v++) {
        const o = v * (STRIDE / 4);
        assert.ok(Number.isFinite(f[o]) && Number.isFinite(f[o + 1]), `bad position in ${l.spec.name}`);
        const born = f[o + 4];
        assert.ok(born >= 0 && born <= 1, `born ${born} in ${l.spec.name}`);
      }
    }
    assert.ok(nv <= BUDGET, `${scene.id}: ${nv} vertices`);
    assert.deepEqual([...p.missing], [], `${scene.id}: no glyph for ${[...p.missing].join(' ')}`);
    assert.equal(FLOATS, 8);
    void i;
  });
}

test('a line is cut where it leaves a clip, keeping caps only at its own ends', () => {
  const square: Array<Array<Array<[number, number]>>> = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]];
  const runs = clipLine([[-5, 5], [5, 5], [15, 5]], square);
  assert.equal(runs.length, 1);
  const r = runs[0];
  assert.deepEqual(r.pts[0], [0, 5]);
  assert.deepEqual(r.pts[r.pts.length - 1], [10, 5]);
  assert.equal(r.capA, false);
  assert.equal(r.capB, false);
  const inside = clipLine([[2, 2], [8, 8]], square);
  assert.equal(inside.length, 1);
  assert.equal(inside[0].capA, true);
  assert.equal(inside[0].capB, true);
  // in, out and in again: two runs
  const zig = clipLine([[5, 5], [15, 5], [15, 8], [5, 8]], square);
  assert.equal(zig.length, 2);
});
