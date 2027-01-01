import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { furnish, type Around, type Furniture } from './furnish.ts';
import { finish, toSegment, waysAround } from './kit.ts';
import { opening, walls } from './lots.ts';
import { STREET } from './street.ts';
import { type Cell, cellOrigin, type Road } from '../types.ts';
import { clearWashes, onWash } from './wash.ts';
import { open } from '../city.ts';
import { tashkent } from '../../tashkent/index.ts';

open(tashkent);

const file = (name: string) => new URL(`../../public/city/${name}.json`, import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'));

test('walls, things of the streets and of the yards keep clear of one another, of car washes and of parked cars', () => {
  const mains = new Map(Object.entries(read('overview') as Record<string, Cell>).map(([k, c]): [string, Road[]] => [k, c.roads.filter(r => r.c < 2)]));
  const around: Around = { washes: read('washes'), transport: read('transport'), parks: read('parks').parks };
  let lots = 0, moved = 0;
  // Private houses, blocks of flats, and private houses with a car wash among them.
  for (const key of ['-5_-4', '-8_3', '3_5']) {
    const [ox, oz] = cellOrigin(key), cell = clearWashes(key, read(key), around.washes);
    const job = furnish(key, cell, finish(waysAround(key, mains, k => (existsSync(file(k)) ? read(k) : null))), around);
    let steps = 0, done: Furniture | undefined;
    while (!done) {
      const step = job.next();
      steps++;
      if (step.done) done = step.value;
    }
    assert.ok(steps > 100, `${key}: only ${steps} steps to share between frames`);
    const lines = [...walls(done.lots), ...done.lots.map(lot => {
      const { ax, az, bx, bz } = lot, [from, to] = opening(lot), size = Math.hypot(bx - ax, bz - az);
      return [ax + ((bx - ax) * from) / size, az + ((bz - az) * from) / size, ax + ((bx - ax) * to) / size, az + ((bz - az) * to) / size];
    })];
    const wall = (x: number, z: number, room: number) => lines.some(([ax, az, bx, bz]) => toSegment(x - ox, z - oz, ax, az, bx, bz) < room);
    const wrong: string[] = [];
    for (const [ax, az, bx, bz] of lines) for (let t = 0; t <= 1; t += 0.1) if (onWash(around.washes, ox + ax + (bx - ax) * t, oz + az + (bz - az) * t, 0)) wrong.push('a wall on a wash');
    for (const { kind, x, z } of done.street) {
      if (kind !== 'grate' && wall(x, z, STREET[kind].reach * 0.7)) wrong.push(`${kind} in a wall at ${x} ${z}`);
      if (onWash(around.washes, x, z, 0)) wrong.push(`${kind} on a wash`);
    }
    for (const { kind, x, z } of done.yard) {
      if (wall(x, z, 0.5)) wrong.push(`${kind} in a wall at ${x} ${z}`);
      if (onWash(around.washes, x, z, 0)) wrong.push(`${kind} on a wash`);
      if (done.street.some(s => Math.hypot(s.x - x, s.z - z) < 1)) wrong.push(`${kind} in a thing of the street at ${x} ${z}`);
    }
    for (let i = 0; i < done.parked.length; i += 3) if (wall(ox + done.parked[i] / 10, oz + done.parked[i + 1] / 10, 0.9)) wrong.push(`a car in a wall at ${done.parked[i]} ${done.parked[i + 1]}`);
    assert.deepEqual(wrong, [], key);
    lots += done.lots.length;
    moved += (cell.parked.length - done.parked.length) / 3;
  }
  assert.ok(lots > 400 && moved < 60, `${lots} yards, ${moved} cars gone`);
});
