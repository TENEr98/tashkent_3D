import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fountains } from './fountains.ts';
import { unproject } from './geo.ts';

const at = (x: number, z: number) => { const [lon, lat] = unproject(x, z); return { lat, lon }; };
const square = (x: number, z: number, half: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => at(x + a * half, z + b * half));
let id = 0;
const node = (x: number, z: number, tags = {}) => ({ type: 'node', id: ++id, ...at(x, z), tags: { amenity: 'fountain', ...tags } });
const way = (x: number, z: number, half: number, tags: Record<string, string> = { amenity: 'fountain' }) => ({ type: 'way', id: ++id, geometry: square(x, z, half), tags });

test('points close together are one fountain, a lone one is another', () => {
  const list = fountains([node(0, 0), node(8, 0), node(16, 0, { name: 'Ряд' }), node(200, 0)], []);
  assert.deepEqual(list.map(f => f.j!.length / 2).sort(), [1, 3]);
  assert.equal(list.find(f => f.j!.length === 6)!.n, 'Ряд');
});

test('a point on a mapped basin only gives it a name', () => {
  const list = fountains([way(0, 0, 5), node(1, 1, { name: 'Дружба' })], []);
  assert.equal(list.length, 1);
  assert.equal(list[0].n, 'Дружба');
  assert.deepEqual(list[0].p!.slice().sort((a, b) => a - b), [-50, -50, -50, -50, 50, 50, 50, 50]);
});

test('no basin in a pond, none inside a bigger fountain, and a pond that is the fountain itself keeps its own', () => {
  const pond = way(0, 0, 40, { natural: 'water' });
  const both = way(300, 0, 20, { amenity: 'fountain', natural: 'water' });
  const list = fountains([node(0, 0), both, way(300, 0, 3)], [pond, both]);
  assert.deepEqual(list.map(f => f.w).sort(), [0, 3, undefined]);
});
