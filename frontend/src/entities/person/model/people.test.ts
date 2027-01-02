import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AREAS, PEOPLE } from './people.ts';
import { TOURS } from '../../tour/model/tours.ts';

test('everybody has a source, the years of a whole life and a point inside the city', () => {
  assert.ok(PEOPLE.length >= 20 && PEOPLE.length <= 26);
  assert.equal(new Set(PEOPLE.map(p => p.name)).size, PEOPLE.length);
  for (const { name, years: [born, died], x, z, sources } of PEOPLE) {
    assert.ok(sources.length && sources.every(s => s.startsWith('https://')), name);
    assert.ok(born > 1800 && died > born && died < 2026, name);
    assert.ok(x >= -14_000 && x <= 12_000 && z >= -13_000 && z <= 17_000, name);
  }
});
test('at least five areas, all of them known', () => {
  const used = new Set(PEOPLE.map(p => p.area));
  assert.ok(used.size >= 5);
  for (const area of used) assert.ok(AREAS.includes(area));
});
test('the stops of the tour stand on places of the list', () => {
  const { stops } = TOURS.find(t => t.id === 'people')!;
  assert.ok(stops.length >= 6 && stops.length <= 8);
  for (const s of stops) assert.ok(PEOPLE.some(p => p.x === s.x && p.z === s.z), s.title);
});
