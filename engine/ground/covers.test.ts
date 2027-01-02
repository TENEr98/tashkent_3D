import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laneLines } from '../traffic/lanes.ts';
import type { Road } from '../types.ts';
import { COVERS, covers, spotsOf } from './covers.ts';

const avenue: Road = { p: [1000, 2000, 6000, 2000, 9500, 4000], w: 210, c: 1 };

test('along a main road there is a well at least every fifty metres, in a lane and not on its line', () => {
  const all = covers({ roads: [avenue], crossings: [] }, [0, 0]).filter(c => c.kind !== 'valve');
  assert.ok(all.length >= 29 && all.length <= 33, `${all.length} in nine hundred metres, with those of the cables`);
  const along = (c: { x: number; z: number }) => (c.x < 600 ? c.x - 100 : 500 + Math.hypot(c.x - 600, c.z - 200));
  // Those of the sewer, which come first in the list of every stretch.
  const places = all.map(along).sort((a, b) => a - b);
  places.slice(1).forEach((at, i) => assert.ok(at - places[i] < 53, `${at - places[i]} m apart`));
  // On the straight part: as far from every painted line as the lid is wide.
  for (const c of all.filter(c => c.x < 590)) for (const { at } of laneLines(21)) assert.ok(Math.abs(c.z - 200 - at) > 0.3, `${c.z - 200} m from the middle, a line at ${at}`);
  assert.deepEqual(covers({ roads: [avenue], crossings: [] }, [0, 0]), covers({ roads: [avenue], crossings: [] }, [0, 0]), 'always the same');
});

test('none on a bridge, on a footpath or beyond the square; some have sunk and some rattle', () => {
  assert.equal(covers({ roads: [{ ...avenue, y: [0, 50, 50] }, { ...avenue, c: 3 }, { ...avenue, w: 40 }], crossings: [] }, [0, 0]).length, 0);
  const many = covers({ roads: Array.from({ length: 19 }, (_, i): Road => ({ p: [100, 300 + i * 500, 9900, 300 + i * 500], w: 210, c: 1 })), crossings: [] }, [3000, -2000]);
  assert.ok(many.every(c => c.x >= 3000 && c.x < 4000 && c.z >= -2000 && c.z < -1000));
  const share = (fits: (c: (typeof many)[number]) => boolean) => many.filter(fits).length / many.length;
  assert.ok(share(c => c.kind === 'sunk') > 0.2 && share(c => c.kind === 'sunk') < 0.4 && share(c => c.loose) > 0.08 && share(c => c.loose) < 0.25);
  assert.ok(many.every(c => c.deep < 0.08 && (c.kind !== 'sunk' || c.deep >= 0.03)));
});

test('a wheel feels the covers and the worn places, and the models lie flat on the road', () => {
  const lids = covers({ roads: [avenue], crossings: [] }, [0, 0]), spots = spotsOf(lids, [500, 600, 0, 12, 700, 800, 0, -8], [10, 20]);
  assert.equal(spots.length, lids.length + 1, 'the old covers of the data are left out');
  assert.deepEqual([spots.at(-1)!.x, spots.at(-1)!.z, spots.at(-1)!.reach], [60, 80, 0.5]);
  for (const { make } of Object.values(COVERS)) {
    const shape = make();
    shape.computeBoundingBox();
    assert.ok(shape.boundingBox!.min.y >= 0 && shape.boundingBox!.max.y < 0.03 && shape.getAttribute('position').count / 3 < 700, `${shape.boundingBox!.max.y} m, ${shape.getAttribute('position').count / 3} triangles`);
  }
});
