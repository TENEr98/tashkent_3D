import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tashkent } from '../../tashkent/index.ts';
import { open } from '../city.ts';
import type { Transport } from '../types.ts';
import { type Door, entranceKind, ENTRANCES, gate, isShut, walkIn } from './stationEntrances.ts';

open(tashkent);

/** Walks in steps of a tenth of a metre along a line given in the axes of the entrance. */
function walk(door: Door, from: [ahead: number, aside: number], to: [ahead: number, aside: number]) {
  const [c, s] = [Math.cos((door.turn * Math.PI) / 180), Math.sin((door.turn * Math.PI) / 180)];
  const place = ([ahead, aside]: [number, number]) => ({ x: door.x + ahead * c - aside * s, z: door.z + ahead * s + aside * c });
  const [a, b] = [place(from), place(to)];
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 10);
  let at = { ...a, y: 0, inside: false };
  for (let i = 0; i < n && !at.inside; i++) {
    const next = { x: at.x + (b.x - a.x) / n, z: at.z + (b.z - a.z) / n };
    at = walkIn(door, at, next) ?? { ...next, y: 0, inside: false };
  }
  return at;
}

test('one walks into the metro from the open side only', () => {
  for (const kind of ENTRANCES) for (const turn of [0, 37, -120]) {
    const door: Door = { x: 1000, z: -500, turn, kind };
    const middle = kind === 'lift' ? -0.5 : 0;
    const down = walk(door, [-6, middle], [4, middle]);
    assert.ok(down.inside, `${kind}: straight ahead leads in`);
    assert.ok(kind === 'house' ? down.y === 0 : kind === 'lift' ? down.y > 4 : down.y < -2.8, `${kind}: ${down.y}`);
    for (const side of [-6, 6]) assert.ok(!walk(door, [0.5, side], [0.5, -side]).inside, `${kind}: not through the wall`);
    assert.ok(!walk(door, [8, middle], [-6, middle]).inside, `${kind}: not from behind`);
    // Half way down and back.
    if (kind !== 'house') {
      const half = walk(door, [-6, middle], [-1, middle]);
      assert.ok(Math.abs(half.y) > 0.8 && !half.inside);
      assert.equal(walk(door, [-1, middle], [-6, middle]).y, 0);
    }
  }
});

test('a station is shut in the small hours, and its gate closes the whole way in', () => {
  assert.deepEqual([0, 4.99, 5, 22.9, 23, 23.9].map(h => isShut([5, 23], h)), [true, true, false, false, true, true]);
  assert.deepEqual([0, 4.99, 5, 23.99].map(h => isShut([5, 24], h)), [true, true, false, false]);
  for (const kind of ENTRANCES) {
    const shape = gate(kind);
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    // Nobody slips past it: what is left open on a side is narrower than a person.
    for (let aside = -2.5; aside <= 2.5; aside += 0.1) {
      const door: Door = { x: 0, z: 0, turn: 0, kind };
      const at = walk(door, [-6, aside], [-3, aside]);
      if (walkIn(door, at, at)) assert.ok(aside > min.z - 0.3 && aside < max.z + 0.3, `${kind} at ${aside}`);
    }
    assert.ok(max.y > 2 && min.x > -3.5 && max.x < -3.2);
  }
});

test('every entrance of the city can be walked into', () => {
  const { entrances, metro } = JSON.parse(readFileSync(new URL('../../public/city/transport.json', import.meta.url), 'utf8')) as Transport;
  for (let i = 0; i < entrances.length; i += 3) {
    const [x, z, turn] = entrances.slice(i, i + 3);
    const kind = entranceKind(metro, x, z);
    assert.ok(walk({ x, z, turn, kind }, [-6, kind === 'lift' ? -0.5 : 0], [4, kind === 'lift' ? -0.5 : 0]).inside, `${x}, ${z}`);
  }
});
