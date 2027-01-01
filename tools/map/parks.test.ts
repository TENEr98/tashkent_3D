import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hill, parkAt } from '../../engine/ground/parks-layout.ts';
import { unproject } from './geo.ts';
import { type Element, parks, resample } from './parks.ts';

let id = 1;
const at = (x: number, z: number) => {
  const [lon, lat] = unproject(x, z);
  return { lon, lat };
};
const way = (tags: Record<string, string>, points: [number, number][], number = id++): Element => ({ type: 'way', id: number, tags, geometry: points.map(p => at(...p)) });
const square = (x: number, z: number, r: number): [number, number][] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], [x - r, z - r]];

test('a water park without mapped slides gets some that end in its pool', () => {
  const data = parks([way({ leisure: 'water_park', name: 'Волна' }, square(0, 0, 50)), way({ leisure: 'swimming_pool' }, square(0, 0, 12))]);
  assert.equal(data.parks[0].k, 'water');
  assert.ok(data.slides.length >= 2);
  for (const s of data.slides) {
    const [x, y, z] = s.p.slice(-3);
    assert.ok(Math.abs(x) < 120 && Math.abs(z) < 120 && y < 8, `${x} ${y} ${z}`);
    assert.ok(s.p[1] > 30);
  }
  const { lounger = [], swimmer = [] } = data.props;
  assert.ok(lounger.length && swimmer.length);
  for (let i = 0; i < lounger.length; i += 4) assert.ok(Math.max(Math.abs(lounger[i]), Math.abs(lounger[i + 1])) > 120);
  for (let i = 0; i < swimmer.length; i += 4) assert.ok(Math.max(Math.abs(swimmer[i]), Math.abs(swimmer[i + 1])) < 120);
});

test('mapped slides start at one platform', () => {
  const data = parks([way({ leisure: 'water_park', name: 'Волна' }, square(0, 0, 50)), way({ leisure: 'swimming_pool' }, square(0, 0, 12)), way({ attraction: 'water_slide' }, [[30, 0], [5, 0]]), way({ attraction: 'water_slide' }, [[32, 2], [4, 6]])]);
  assert.equal(data.towers.length, 3);
  assert.equal(data.slides.length, 2);
});

test('roofed pools are left alone and nothing is put into a building', () => {
  const data = parks([way({ building: 'yes' }, square(0, 0, 20)), way({ leisure: 'swimming_pool' }, square(0, 0, 8)), way({ leisure: 'swimming_pool', location: 'indoor' }, square(100, 0, 8)), way({ leisure: 'swimming_pool' }, square(200, 0, 8))]);
  assert.equal(data.pools.length, 1);
});

test('rides of a park do not stand on each other, on paths or in lakes', () => {
  // The outline of the Lokomotiv park has a list of rides of its own.
  const data = parks([way({ leisure: 'park', name: 'Парк' }, square(0, 0, 180), 33197774), way({ natural: 'water' }, square(60, 60, 30)), way({ highway: 'footway' }, [[-180, 0], [180, 0]])]);
  const rides = (['wheel', 'chairs', 'pirate', 'drop', 'hammers', 'disc', 'swans', 'carousel'] as const).map(k => data.props[k]!.map(v => v / 10));
  assert.equal(data.coasters.length, 1);
  for (const [i, a] of rides.entries()) {
    assert.ok(Math.max(Math.abs(a[0] - 60), Math.abs(a[1] - 60)) > 32);
    assert.ok(Math.abs(a[1]) > 4);
    for (const b of rides.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 8);
  }
});

test('a roller coaster starts low, climbs once to the top and comes back', () => {
  const h = Array.from({ length: 101 }, (_, i) => hill(i / 100, 16));
  assert.equal(h[0], 1.6);
  assert.ok(Math.abs(Math.max(...h) - 16) < 0.1 && h.every(v => v >= 1.59));
  assert.ok(Math.abs(h[100] - h[0]) < 0.1);
});

test('the smallest park around a point is the one that was clicked', () => {
  const box = (r: number) => [-r, -r, r, -r, r, r, -r, r];
  const list = [{ n: 'big', k: 'park' as const, p: [box(1000)] }, { n: 'pool', k: 'water' as const, p: [box(100)] }];
  assert.equal(parkAt(list, 5, 5)?.n, 'pool');
  assert.equal(parkAt(list, 50, 5)?.n, 'big');
  assert.equal(parkAt(list, 500, 5), null);
});

test('resample keeps the ends and equal steps', () => {
  assert.deepEqual(resample([[0, 0], [1, 0], [10, 0]], 6), [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0]]);
});
