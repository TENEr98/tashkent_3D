import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Walkways } from '../../../../../engine/traffic/route.ts';
import { blocked, obstacles } from '../../../../../engine/ground/walk.ts';
import type { Building } from '../../../../../engine/types.ts';
import { riddles } from './riddle.ts';
import { cellsNear, rounds, roundsOutside, score } from './guess.ts';

const file = (name: string) => new URL(`../../../../public/city/${name}.json`, import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'));
const ways = new Walkways(read('walk'));
const places = riddles(read('search'), read('parks'), read('transport')).map(r => {
  const [x, z] = r.view.split(',').map(Number);
  return { name: r.name, x, z };
});
const loadCell = async (key: string): Promise<Building[]> => (existsSync(file(key)) ? read(key).buildings : []);

test('the same number gives the same spots, five of them, near a named place and apart', () => {
  const a = rounds(2027, ways, places);
  assert.deepEqual(rounds(2027, ways, places), a);
  assert.notDeepEqual(rounds(2028, ways, places), a);
  assert.equal(a.length, 5);
  for (const r of a) {
    const place = places.find(p => p.name === r.name)!;
    assert.ok(Math.hypot(r.x - place.x, r.z - place.z) <= 400, r.name);
    assert.ok(Math.hypot(r.x, r.z) <= 9000);
  }
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= 1000);
});

test('a guess on the spot scores the most, less for every metre, nothing from ten kilometres', () => {
  assert.equal(score(0), 5000);
  assert.ok(score(100) > score(1000) && score(1000) > score(5000) && score(5000) > score(9999));
  assert.equal(score(10000), 0);
  assert.equal(score(15000), 0);
});

test('no spot stands in a house, for twenty numbers', async () => {
  for (let seed = 1; seed <= 20; seed++) {
    const spots = await roundsOutside(seed * 7919, ways, places, loadCell);
    assert.equal(spots.length, 5, `seed ${seed}`);
    for (const s of spots) {
      const cells = cellsNear(s.x, s.z).map(k => obstacles(...(k.split('_').map(Number).map(n => n * 1000) as [number, number]), existsSync(file(k)) ? read(k).buildings : []));
      assert.ok(!blocked(cells, s.x, s.z), `seed ${seed} at ${s.x},${s.z}`);
    }
  }
});
