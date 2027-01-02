import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groundAt, type Post } from './station.ts';
import { CYCLE, doorsAt, lasts, runAt, stays, TOP, TRACKS, trainAt } from './timetable.ts';
import { DESIGNS, OWN_DESIGN } from '../../frontend/tashkent/stations.ts';
import { entrance, ENTRANCES, entranceKind, PITS } from './stationEntrances.ts';
import type { Transport } from '../types.ts';
import { open } from '../city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;

test('every station of the map has a design, and no design is left without a station', () => {
  const names = new Set(metro.flatMap(line => line.stops.map(([name]) => name)));
  assert.deepEqual([...names].filter(name => !DESIGNS[name]), []);
  assert.deepEqual(Object.keys(DESIGNS).filter(name => !names.has(name)), []);
});

test('no two stations of a line share a name', () => {
  for (const { name, stops } of metro) assert.equal(new Set(stops.map(([stop]) => stop)).size, stops.length, name);
  assert.deepEqual(metro[1].stops.slice(0, 6).map(([stop]) => stop), ['Чинара', 'Янгихаёт', 'Сергели', 'Узгариш', 'Чаштепа', 'Алмазар']);
});

test('a design made after photographs says where they are', () => {
  for (const name of OWN_DESIGN) assert.match(DESIGNS[name].source, /^https:\/\//, name);
});

test('a train comes, stands for 25 seconds at the same place, and leaves', () => {
  let stood = 0;
  let before = -Infinity;
  for (let t = 0; t < CYCLE; t += 0.5) {
    const { x, wait } = trainAt(t);
    if (x === null) continue;
    assert.ok(x >= before, 'never rolls back');
    before = x;
    if (!wait) {
      stood += 0.5;
      assert.ok(Math.abs(x) < 0.01);
    }
  }
  assert.equal(stood, 25);
  assert.ok(trainAt(CYCLE - 0.5).wait > 0 && trainAt(CYCLE - 0.5).wait < 25);
  assert.notEqual(trainAt(TRACKS[0].late).wait, trainAt(TRACKS[1].late).wait);
});

test('the doors are open only while the train stands, and shut before it goes', () => {
  for (let t = 0; t < CYCLE; t += 0.1) {
    const [open, left] = [doorsAt(t), stays(t)];
    assert.equal(left === null, trainAt(t).wait > 0);
    if (left === null || left < 1 || left > 24.5) assert.equal(open, 0, `${t}`);
    if (left !== null && left > 3 && left < 22) assert.equal(open, 1, `${t}`);
  }
});

test('from inside a train goes just as it is seen to come and go from the platform', () => {
  for (const length of [718, 1205, 3539]) {
    const all = lasts(length);
    let before = 0;
    for (let t = 0; t <= all + 1; t += 0.25) {
      const { s, speed } = runAt(length, t);
      assert.ok(s >= before && s <= length && speed <= TOP, `${length} m, ${t} s`);
      assert.ok(s - before <= TOP * 0.25 + 0.01);
      before = s;
      // It leaves one platform as others do, and comes to the next one as others do.
      const [gone, comes] = [trainAt(44 + t).x, trainAt(19 - (all - t)).x];
      if (t < 19) assert.ok(Math.abs(gone! - s) < 0.01);
      if (all - t < 19 && t < all) assert.ok(Math.abs(comes! - (s - length)) < 0.01);
    }
    assert.equal(before, length);
  }
  // So short a run that it never gathers its full speed.
  assert.ok(Math.abs(runAt(200, lasts(200) / 2).s - 100) < 0.01 && runAt(200, lasts(200) / 2).speed < TOP);
});

test('one walks on the platform and up the stairs, not onto the rails or through a column', () => {
  const posts: Post[] = [[0, 3.4, 0.5]];
  const island = { ceiling: { kind: 'beams', css: '' } } as const;
  assert.equal(groundAt(island, posts, 0, 0), 0);
  assert.equal(groundAt(island, posts, 0, 3.4), null);
  assert.equal(groundAt(island, posts, 10, 7), null);
  assert.equal(groundAt(island, posts, 49.9, 4), null, 'end wall');
  assert.equal(groundAt(island, posts, 53, 0), 1.5);
  assert.equal(groundAt(island, posts, 60, 0), null);
  const sides = { side: true, ceiling: island.ceiling } as const;
  assert.equal(groundAt(sides, [], 0, 0), null, 'tracks lie in the middle');
  assert.equal(groundAt(sides, [], 0, -6), 0);
  assert.equal(groundAt({ ceiling: { kind: 'canopy', closed: false } }, [], 51, 0), null, 'the porch is shut');
});

test('entrances fit the ground they were given, and only those on the viaduct lead up', () => {
  const { entrances } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
  const count = Object.fromEntries(ENTRANCES.map(kind => [kind, 0]));
  for (let i = 0; i < entrances.length; i += 3) count[entranceKind(metro, entrances[i], entrances[i + 1])]++;
  assert.ok(ENTRANCES.every(kind => count[kind] > 0), JSON.stringify(count));
  for (const kind of ENTRANCES) {
    const g = entrance[kind]();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    assert.ok(min.x > -5 && max.x < 5 && min.z > -2.6 && max.z < 3.1, kind);
    assert.equal(min.y < -3, PITS.has(kind), kind);
  }
  assert.equal(entranceKind(metro, ...(metro[3].stops[11].slice(1) as [number, number])), 'house');
});
