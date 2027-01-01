import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector2 } from 'three';
import { doorway, type House, kindOf, type Slab } from './doorways.ts';
import { doorsOf, frontLights } from './geometry.ts';
import { Kind } from '../types.ts';

const houses: House[] = Array.from({ length: 300 }, (_, hash) => ({ hash: hash * 977, floors: 1 + (hash % 12), year: hash % 3 ? undefined : [1990, 2010, 2016][(hash / 3) % 3] }));

test('all ten kinds occur, and age and height choose between them', () => {
  assert.deepEqual([...new Set(houses.map(kindOf))].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(kindOf({ hash: 1, floors: 9, year: 2016 }), 10);
  assert.equal(kindOf({ hash: 1, floors: 2 }), 1);
});

test('every entrance keeps its size, its lamp and a way to the door', () => {
  for (const house of houses) {
    for (const number of [1, 2, 17, 88]) {
      const slabs = doorway(house, number);
      const name = `kind ${kindOf(house)}, number ${number}`;
      assert.ok(slabs.length <= 60, `${name}: ${slabs.length} boxes`);
      for (const s of slabs) assert.ok(Math.abs(s.at) + s.w / 2 <= 2.2 && s.y >= 0 && s.y + s.h <= 3.3 && (s.from ?? 0) + s.depth <= 1.95, `${name}: ${JSON.stringify(s)}`);
      // frontLights puts the light in front of the middle of the door.
      assert.ok(slabs.some(s => s.shines === 0.3 && s.at === 0 && s.y > 2 && s.y < 2.8), name);
      // At body height, in front of the door, there is only what is built onto the wall: nothing stands before it.
      let reach = 0;
      const middle = slabs.filter(s => Math.abs(s.at) - s.w / 2 < 0.6 && s.y < 2 && s.y + s.h > 0.6);
      for (const s of middle.sort((a, b) => (a.from ?? 0) - (b.from ?? 0))) {
        assert.ok((s.from ?? 0) <= reach + 0.15, `${name}: in the way ${JSON.stringify(s)}`);
        reach = Math.max(reach, (s.from ?? 0) + s.depth);
      }
      assert.ok(reach <= 1.75, name);
    }
  }
});

test('neighbouring staircases differ in at least three things', () => {
  const key = (s: Slab) => JSON.stringify(s);
  for (const house of houses) {
    const [a, b] = [doorway(house, 2).map(key), doorway(house, 3).map(key)];
    // The doors are the tall narrow things in the middle.
    const colours = (list: string[]) => new Set(list.map(s => JSON.parse(s) as Slab).filter(s => Math.abs(s.at) < 0.5 && s.h > 1.8 && s.w < 2.1 && s.w > 0.1).map(s => s.css));
    const changed = [...colours(a)].some(c => !colours(b).has(c));
    const board = (list: string[]) => list.some(s => s.includes('#7a5b3a'));
    const bench = (list: string[]) => list.some(s => s.includes('"depth":0.38'));
    assert.ok(changed && board(a) !== board(b) && (kindOf(house) === 1 || bench(a) !== bench(b)), `kind ${kindOf(house)}`);
  }
});

test('staircases are numbered from 1, left to right for whoever faces them', () => {
  const ring = [new Vector2(0, 0), new Vector2(60, 0), new Vector2(60, 12), new Vector2(0, 12)];
  const doors = doorsOf(ring);
  assert.equal(doors.length, 6);
  for (const wall of [doors.slice(0, 3), doors.slice(3)]) {
    // Facing a wall, the right hand points against its direction.
    for (let i = 1; i < wall.length; i++) assert.ok(wall[i].at < wall[i - 1].at && wall[i].d.equals(wall[0].d));
  }
  const lights = frontLights([{ p: [0, 0, 600, 0, 600, 120, 0, 120], h: 150, k: Kind.block }]);
  assert.equal(lights.filter((v, i) => i % 3 === 2 && v === 0).length, 6);
});
