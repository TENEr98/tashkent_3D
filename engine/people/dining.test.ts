import assert from 'node:assert/strict';
import { test } from 'node:test';
import { busy, chairsOf, type Hours, type Laid, ROUND, taken, waiter } from './dining.ts';

const table = (i: number, more: Partial<Laid> = {}): Laid => ({ x: i * 3, y: 0, z: 0, heading: 0.3, seats: 4, top: 'square', colour: '#fff', chair: 'wood', paint: '#333', ...more });
const tables = Array.from({ length: 24 }, (_, i) => table(i, i % 3 ? {} : { parasol: '#fff' }));
const mild = { temperature: 22, rain: 0, sun: true };
const share = (hour: number, hours?: Hours, air = mild, seed = 5) => taken(tables, busy(hour, hours), air, seed).length / tables.length;

test('from seven till eleven at least half of the tables are taken, by day fewer, at night none', () => {
  for (const hours of [undefined, [11, 26], [12, 24], [8, 23]] as (Hours | undefined)[]) for (let seed = 0; seed < 20; seed++) {
    for (let h = 19; h <= 23; h += 0.25) assert.ok(share(h, hours, mild, seed) >= 0.5, `${h}: ${share(h, hours, mild, seed)}`);
    assert.ok(share(15.5, hours, mild, seed) < 0.5);
    for (const h of [3, 5, 7]) assert.equal(share(h, hours, mild, seed), 0);
  }
  assert.ok(share(1, [11, 26]) > 0 && share(1, [11, 23]) === 0, 'past midnight only where it is open');
  assert.ok(share(12.5, [9, 18]) > share(17, [9, 18]) && share(19, [9, 18]) === 0, 'a place for lunch is full at noon');
});

test('a terrace is empty in frost, and in the heat all sit in the shade', () => {
  assert.equal(share(20, undefined, { ...mild, temperature: -4 }), 0);
  const hot = taken(tables, busy(20), { ...mild, temperature: 38 }, 5), wet = taken(tables, busy(20), { ...mild, rain: 2 }, 5);
  assert.ok(hot.length && hot.every(i => tables[i].parasol) && wet.length && wet.every(i => tables[i].parasol));
});

test('everybody looks at the table they sit at', () => {
  for (const seats of [2, 4, 6] as const) for (const { x, z, heading } of chairsOf(table(2, { seats }))) {
    const [dx, dz] = [6 - x, 0 - z], gap = Math.hypot(dx, dz);
    assert.ok(gap > 0.5 && (dx * Math.cos(heading) + dz * Math.sin(heading)) / gap > 0.7, `${seats} ${x} ${z}`);
  }
});

test('a waiter goes from the door to the table and back without a jump', () => {
  const way = [0, 0.8, 7, 0.8, 7, 4];
  let last = waiter(way, 0)!;
  assert.ok(Math.hypot(last.x, last.z - 0.8) < 0.01);
  let reached = false;
  for (let t = 0.1; t < ROUND(way); t += 0.1) {
    const at = waiter(way, t);
    if (!at) break;
    assert.ok(Math.hypot(at.x - last.x, at.z - last.z) < 0.2);
    reached ||= Math.hypot(at.x - 7, at.z - 4) < 0.05;
    last = at;
  }
  assert.ok(reached && Math.hypot(last.x, last.z - 0.8) < 0.2);
});
