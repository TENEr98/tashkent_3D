import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { type Grove, KINDS, plant, type TreeKind, TREES } from './planting.ts';
import { type Cell, cellOrigin, type Road } from '../types.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../public/city/${name}.json`, import.meta.url), 'utf8'));
const overview = read('overview') as Record<string, Cell>;
/** The same as CityScene.mainsAround. */
const mainsAround = (key: string): Road[] => {
  const [ox, oz] = cellOrigin(key);
  return Object.entries(overview).flatMap(([k, { roads }]) => {
    const [x, z] = cellOrigin(k);
    return Math.abs(x - ox) > 1000 || Math.abs(z - oz) > 1000 ? [] : roads.filter(r => r.c < 2).map(r => ({ ...r, p: r.p.map((v, i) => v + (i % 2 ? z - oz : x - ox) * 10) }));
  });
};
const kindOf = ({ looks }: Grove, i: number) => KINDS[Math.floor(looks[i * 4 + 1] / 3)];
const toLine = (x: number, z: number, p: number[], closed: boolean) => {
  let best = Infinity;
  for (let i = closed ? 0 : 2, j = closed ? p.length - 2 : 0; i < p.length; j = i, i += 2) {
    const [ax, az, dx, dz] = [p[j], p[j + 1], p[i] - p[j], p[i + 1] - p[j + 1]];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best / 10;
};

const PLACES = ['0_0', '0_-1', '-8_3', '-4_-2'];
const planted = PLACES.map(key => {
  const cell = read(key) as Cell;
  const mains = mainsAround(key);
  return { key, cell, mains, grove: plant(key, cell, cell.trees, mains) };
});

test('trees stay exactly where the map has them, and are the same on every start', () => {
  for (const { key, cell, mains, grove } of planted) {
    const before = [...cell.trees];
    assert.deepEqual(plant(key, cell, cell.trees, mains), grove, key);
    assert.deepEqual(cell.trees, before, `${key}: the points themselves were changed`);
    assert.equal(grove.spots.length, cell.trees.length * 2);
    for (let i = 0; i < cell.trees.length / 2; i++) {
      assert.equal(grove.spots[i * 4], Math.fround(cell.trees[i * 2] / 10));
      assert.equal(grove.spots[i * 4 + 1], Math.fround(cell.trees[i * 2 + 1] / 10));
    }
  }
});

test('streets, yards and parks have trees of their own', () => {
  const found = { street: {} as Partial<Record<TreeKind, number>>, yard: {} as Partial<Record<TreeKind, number>> };
  const rows = new Map<Road, Partial<Record<TreeKind, number>>>();
  for (const { cell, mains, grove } of planted) {
    const roads = [...cell.roads.filter(r => r.c < 2), ...mains];
    for (let i = 0; i < cell.trees.length / 2; i += 4) {
      const [x, z, kind] = [cell.trees[i * 2], cell.trees[i * 2 + 1], kindOf(grove, i)];
      let [near, road] = [Infinity, roads[0]];
      for (const r of roads) {
        const d = toLine(x, z, r.p, false) - r.w / 20;
        if (d < near) [near, road] = [d, r];
      }
      const green = cell.areas.some(a => a.k === 'green' && toLine(x, z, a.p, true) < 40);
      if (near < 6) {
        found.street[kind] = (found.street[kind] ?? 0) + 1;
        const row = rows.get(road) ?? {};
        rows.set(road, { ...row, [kind]: (row[kind] ?? 0) + 1 });
      } else if (near > 7 && !green) found.yard[kind] = (found.yard[kind] ?? 0) + 1;
    }
  }
  const share = (of: Partial<Record<TreeKind, number>>, ...kinds: TreeKind[]) => kinds.reduce((s, k) => s + (of[k] ?? 0), 0) / Object.values(of).reduce((a, b) => a + b, 0);
  assert.ok(share(found.street, 'plane', 'poplar', 'maple') > 0.7, JSON.stringify(found.street));
  assert.ok(share(found.yard, 'elm', 'apricot') > 0.55, JSON.stringify(found.yard));
  // One street is lined with one kind, here and there with another.
  const long = [...rows.values()].map(r => Object.values(r)).filter(r => r.reduce((a, b) => a + b, 0) >= 6);
  assert.ok(long.length > 5);
  const even = long.map(r => Math.max(...r) / r.reduce((a, b) => a + b, 0));
  assert.ok(even.reduce((a, b) => a + b, 0) / even.length > 0.65, even.map(v => v.toFixed(2)).join(' '));

  // A park made for the test: 200 x 200 m of lawn with nothing around.
  const trees = Array.from({ length: 1200 }, (_, i) => 4000 + ((i * 7919) % 2000));
  const cell = { ...planted[0].cell, buildings: [], roads: [], waterways: [], areas: [{ k: 'green' as const, p: [3900, 3900, 6100, 3900, 6100, 6100, 3900, 6100] }], trees };
  const park = plant('0_0', cell, trees, []);
  const kinds = Array.from({ length: trees.length / 2 }, (_, i) => kindOf(park, i));
  for (const kind of KINDS) assert.ok(kinds.filter(k => k === kind).length > 10, `no ${kind} in the park`);
  assert.ok(kinds.filter(k => k === 'spruce').length / kinds.length > 0.1);
});

test('sizes are those of real trees, neighbours differ, and no crown goes through a wall', () => {
  const real: Record<TreeKind, [number, number]> = { plane: [15, 25], poplar: [18, 30], elm: [8, 14], apricot: [2.5, 8], spruce: [8, 17], maple: [10, 16] };
  for (const { key, cell, grove } of planted) {
    let same = 0;
    for (let i = 0; i < cell.trees.length / 2; i++) {
      const [model, kind] = [grove.looks[i * 4 + 1], kindOf(grove, i)];
      const [wide, tall] = [grove.spots[i * 4 + 2], grove.spots[i * 4 + 3]];
      const height = TREES[kind].height[model % 3] * tall;
      assert.ok(height >= real[kind][0] && height <= real[kind][1], `${key}: ${kind} of ${height.toFixed(1)} m`);
      if (i && grove.looks[i * 4 + 1] === grove.looks[i * 4 - 3] && Math.abs(tall - grove.spots[i * 4 - 1]) < 0.01 && Math.abs(grove.looks[i * 4] - grove.looks[i * 4 - 4]) < 8) same++;
      if (i % 9) continue;
      const room = cell.buildings.reduce((d, b) => Math.min(d, toLine(cell.trees[i * 2], cell.trees[i * 2 + 1], b.p, true)), Infinity);
      assert.ok(TREES[kind].radius[model % 3] * wide < Math.max(room, 1.2) + 1.6, `${key}: ${kind} ${room.toFixed(1)} m from a wall`);
    }
    assert.ok(same < cell.trees.length / 2 / 100, `${key}: ${same} twins`);
  }
});
