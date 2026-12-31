import assert from 'node:assert/strict';
import test from 'node:test';
import { STREET, type StreetKind } from './street.ts';

// Along the street, across it, height in metres, and the most triangles.
const SIZES: Record<StreetKind, [number, number, number, number]> = {
  bin: [0.42, 0.42, 0.9, 300], bollards: [3, 0.16, 0.8, 500], pillar: [1.35, 1.35, 3.1, 700], bikes: [2.4, 0.6, 0.8, 700],
  postbox: [0.45, 0.36, 1.25, 200], cabinet: [1.2, 0.42, 1.45, 300], pump: [0.3, 0.55, 1.15, 400], planter: [1.3, 0.6, 0.85, 900],
  grate: [1.3, 1.3, 0.04, 700], fridge: [0.7, 0.65, 1.95, 700], kiosk: [2.6, 2, 2.7, 1200], atm: [0.75, 0.6, 1.9, 250],
  board: [0.6, 0.6, 1.1, 100], gas: [0.6, 0.35, 0.9, 250],
};

test('street things keep their sizes, stand on the ground and stay cheap', () => {
  assert.deepEqual(Object.keys(STREET).sort(), Object.keys(SIZES).sort());
  for (const [kind, [along, across, height, most]] of Object.entries(SIZES)) {
    const g = STREET[kind as StreetKind].make();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    for (const [got, want] of [[max.z - min.z, along], [max.x - min.x, across], [max.y, height]]) assert.ok(Math.abs(got / want - 1) <= 0.05, `${kind}: ${got.toFixed(3)} instead of ${want}`);
    assert.ok(Math.abs(min.y) < 0.012, `${kind}: bottom at ${min.y}`);
    const triangles = g.getAttribute('position').count / 3;
    assert.ok(triangles <= most, `${kind}: ${triangles} triangles`);
  }
});
