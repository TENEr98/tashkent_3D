import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minutesOf, nearby } from './nearby.ts';
import { Walkways } from './route.ts';

// A block of 100 m: the paths go round it on three sides, nothing crosses it.
const ways = new Walkways([
  { p: [0, 0, 0, 1000], f: 0 },
  { p: [0, 1000, 1000, 1000], f: 0 },
  { p: [1000, 1000, 1000, 0], f: 0 },
]);

test('the way round a block is longer than the straight line, and starts at the nearest path, not at a junction', () => {
  const { found, area } = nearby(ways, { x: 5, z: 50 }, ['school', 'park', 'shop'], [
    { kind: 'school', name: 'Школа', x: 95, z: 50 },
    { kind: 'park', name: 'Парк', x: 9000, z: 0 },
  ], 2);
  const [school, park, shop] = found;
  // 5 to the path, 50 down, 100 across, 50 up, 5 to the door.
  assert.equal(school.place!.metres, 210);
  assert.equal(school.place!.minutes, minutesOf(210));
  assert.deepEqual(school.place!.points.slice(0, 4), [5, 50, 0, 50]);
  assert.deepEqual(school.place!.points.slice(-4), [100, 50, 95, 50]);
  assert.deepEqual([park.place, park.known, shop.known], [undefined, false, false]);
  // In two minutes 150 m, 145 of them from the path on: 50 one way to its end, and the other way 50 up and 95 across.
  const walked = area.flatMap(l => l.length >= 4 ? [l] : []);
  assert.ok(walked.length >= 3);
  assert.ok(walked.every(l => l.every((v, i) => i % 2 === 0 ? v >= 0 && v <= 95.01 : v >= 0 && v <= 100)));
});

test('two points of one path are a straight walk along it', () => {
  const way = ways.reach({ x: 0, z: 10 }, 1000).to(0, 60)!;
  assert.equal(way.metres, 50);
});
