import assert from 'node:assert/strict';
import test from 'node:test';
import { YARD, type YardKind } from './yard.ts';

// Across (x), along (z), height in metres, and the most triangles: the table of the task.
const SIZES: Record<YardKind, [number, number, number, number]> = {
  linen: [1.4, 5, 1.9, 700], rack: [0.4, 2.6, 1.7, 300], swing: [1.6, 3, 2.3, 400], slide: [0.9, 3.6, 2.2, 450],
  sandbox: [2.6, 2.6, 2.3, 350], ladder: [1, 3.2, 2.2, 400], domino: [2, 1.8, 0.78, 350], seat: [0.6, 1.8, 0.9, 200],
  swan: [3, 1.6, 0.8, 700], garage: [6, 3.2, 2.4, 250], bins: [2, 5, 1.8, 450], booth: [4, 5, 3.4, 300],
  pipe: [0.3, 7, 4.6, 200], garden: [2.4, 5, 1.2, 900],
};

test('yard things keep their sizes, stand on the ground and stay cheap', () => {
  assert.deepEqual(Object.keys(YARD).sort(), Object.keys(SIZES).sort());
  for (const [kind, [across, along, height, most]] of Object.entries(SIZES)) {
    const g = YARD[kind as YardKind].make();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    for (const [got, want] of [[max.x - min.x, across], [max.z - min.z, along], [max.y, height]]) assert.ok(Math.abs(got / want - 1) <= 0.05, `${kind}: ${got.toFixed(3)} instead of ${want}`);
    assert.ok(Math.abs(min.y) < 0.012, `${kind}: bottom at ${min.y}`);
    const triangles = g.getAttribute('position').count / 3;
    assert.ok(triangles <= most, `${kind}: ${triangles} triangles`);
  }
});
