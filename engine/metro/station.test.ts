import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CYCLE, groundAt, type Post, TRACKS, trainAt } from './station.ts';
import { DESIGNS, OWN_DESIGN } from '../../tashkent/stations.ts';
import { entrance, ENTRANCES, entranceKind, PITS } from './stationEntrances.ts';
import type { Transport } from '../types.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../tashkent/index.ts';

open(tashkent);

const { metro } = JSON.parse(readFileSync(new URL('../../public/city/transport.json', import.meta.url), 'utf8')) as Transport;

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
  const { entrances } = JSON.parse(readFileSync(new URL('../../public/city/transport.json', import.meta.url), 'utf8')) as Transport;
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
