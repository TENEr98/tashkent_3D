import assert from 'node:assert/strict';
import test from 'node:test';
import { FEAST, type FeastKind } from './feast.ts';

// Across (x), along (z), height in metres, and the most triangles. Zero: the table of the task gives no size.
const SIZES: Record<FeastKind, [number, number, number, number]> = {
  karnay: [2.6, 0.28, 0.28, 500], surnay: [0.48, 0, 0, 250], doira: [0.06, 0.5, 0.5, 500], qozon: [1.2, 1.2, 0.95, 1100],
  kapgir: [0.9, 0, 0, 200], lagan: [0.42, 0.42, 0, 500], table: [0.8, 4, 0.75, 2200], bench: [0.35, 4, 0.45, 150],
  arch: [0.6, 3.4, 3, 1800], carpet: [6, 1.5, 0.02, 60], bow: [0.9, 1.3, 0.12, 350], tobut: [2.3, 0.65, 0.6, 350],
};

test('wedding things keep their sizes, their origins and stay cheap', () => {
  assert.deepEqual(Object.keys(FEAST).sort(), Object.keys(SIZES).sort());
  for (const [kind, [across, along, height, most]] of Object.entries(SIZES)) {
    const g = FEAST[kind as FeastKind].make();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    // Things stand on the table, so its height is read at the corner of the cloth.
    const p = g.getAttribute('position');
    let high = max.y - min.y;
    if (kind === 'table') high = Math.max(...Array.from({ length: p.count }, (_, i) => (Math.abs(p.getX(i)) > 0.39 && Math.abs(p.getZ(i)) > 1.99 ? p.getY(i) : 0)));
    for (const [got, want] of [[max.x - min.x, across], [max.z - min.z, along], [high, height]]) assert.ok(!want || Math.abs(got / want - 1) <= 0.05, `${kind}: ${got.toFixed(3)} instead of ${want}`);
    if (kind === 'karnay' || kind === 'surnay') {
      assert.ok(Math.abs(min.x) < 0.005 && Math.abs(min.y + max.y) < 0.01 && Math.abs(min.z + max.z) < 0.01, `${kind}: the mouthpiece is not the origin`);
    } else assert.ok(Math.abs(min.y) < 0.012, `${kind}: bottom at ${min.y}`);
    const triangles = g.getAttribute('position').count / 3;
    assert.ok(triangles <= most, `${kind}: ${triangles} triangles`);
  }
});
