import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { furnish, solids, ways, type Around, type Furniture } from './furnish.ts';
import { finish, toSegment, whole } from './kit.ts';
import { opening, passage, walls } from './lots.ts';
import { STREET } from './street.ts';
import { type Building, type Cell, cellOrigin } from '../types.ts';
import { blocked, obstacles } from './walk.ts';
import { clearWashes, onWash } from './wash.ts';
import { open } from '../city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

const file = (name: string) => new URL(`../../frontend/public/city/${name}.json`, import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'));

test('walls, things of the streets and of the yards keep clear of one another, of car washes and of parked cars', () => {
  const outline = new Map(Object.entries(read('overview') as Record<string, Cell>));
  const around: Around = { washes: read('washes'), transport: read('transport'), parks: read('parks').parks };
  let lots = 0, moved = 0;
  // Private houses, blocks of flats, and private houses with a car wash among them.
  for (const key of ['-5_-4', '-8_3', '3_5']) {
    const [ox, oz] = cellOrigin(key), cell = clearWashes(key, read(key), around.washes);
    const job = furnish(key, finish(whole(key, cell, outline, k => (existsSync(file(k)) ? read(k) : null))), around);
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

test('from every yard one walks out into the street through an open wicket, and no car gets in', () => {
  const outline = new Map(Object.entries(read('overview') as Record<string, Cell>));
  const around: Around = { washes: read('washes'), transport: read('transport'), parks: read('parks').parks };
  // A part of two mahallas by quarters of a metre: what the circle that stands for the visitor does not touch.
  const [STEP, SIDE] = [0.25, 360], n = SIDE / STEP;
  for (const [key, x0, z0] of [['-5_-4', 320, 320], ['-10_1', 320, 560]] as const) {
    const cell = finish(whole(key, read(key), outline, k => (existsSync(file(k)) ? read(k) : null)));
    const made = finish(furnish(key, cell, around)), [ox, oz] = cellOrigin(key);
    const taken = new Uint8Array(n * n), shut = new Uint8Array(n * n);
    const paint = (map: Uint8Array, list: Building[]) => {
      for (const b of list) {
        const one = [obstacles(0, 0, [b])], [west, north, east, south] = one[0].boxes;
        for (let i = Math.max(0, Math.ceil((west - x0) / STEP)); i < n && x0 + i * STEP <= east; i++) for (let j = Math.max(0, Math.ceil((north - z0) / STEP)); j < n && z0 + j * STEP <= south; j++) if (blocked(one, x0 + i * STEP, z0 + j * STEP)) map[j * n + i] = 1;
      }
    };
    paint(taken, cell.buildings);
    paint(taken, solids(made, ox, oz));
    paint(shut, ways(made));
    /** Everywhere one gets to from the streets. */
    const flood = (closed: (k: number) => number) => {
      const seen = new Uint8Array(n * n), next: number[] = [];
      for (const { p, c, y } of cell.roads) if (c < 2 && !y) for (let i = 2; i < p.length; i += 2) {
        const [ax, az, bx, bz] = p.slice(i - 2, i + 2).map((v, k) => v / 10 - (k % 2 ? z0 : x0)), size = Math.hypot(bx - ax, bz - az);
        for (let t = 0; t <= size; t += 0.2) {
          const [u, v] = [Math.round((ax + ((bx - ax) * t) / size) / STEP), Math.round((az + ((bz - az) * t) / size) / STEP)];
          if (u >= 0 && v >= 0 && u < n && v < n && !closed(v * n + u) && !seen[v * n + u]) { seen[v * n + u] = 1; next.push(v * n + u); }
        }
      }
      for (let k = next.pop(); k !== undefined; k = next.pop()) for (const d of [1, -1, n, -n]) {
        const to = k + d;
        if (to < 0 || to >= n * n || (Math.abs(d) === 1 && Math.floor(to / n) !== Math.floor(k / n)) || seen[to] || closed(to)) continue;
        seen[to] = 1;
        next.push(to);
      }
      return seen;
    };
    const [onFoot, byCar] = [flood(k => taken[k]), flood(k => taken[k] || shut[k])];
    const locked: string[] = [], open: string[] = [];
    let yards = 0;
    for (const lot of made.lots) {
      if (!lot.gate.width) continue;
      const size = Math.hypot(lot.bx - lot.ax, lot.bz - lot.az), dx = (lot.bx - lot.ax) / size, dz = (lot.bz - lot.az) / size;
      const [from, to] = passage(lot), at = (from + to) / 2;
      const [u, v] = [lot.ax + dx * at - dz * 0.8 - x0, lot.az + dz * at + dx * 0.8 - z0].map(w => Math.round(w / STEP));
      if (u < 20 || v < 20 || u >= n - 20 || v >= n - 20) continue;
      yards++;
      const [m, w] = [lot.ax + dx * at - x0, lot.az + dz * at - z0].map(q => Math.round(q / STEP));
      if (!shut[w * n + m] || taken[w * n + m]) open.push(`${(ox + x0 + m * STEP).toFixed(0)} ${(oz + z0 + w * STEP).toFixed(0)}`);
      if (!onFoot[v * n + u]) locked.push(`${(ox + x0 + u * STEP).toFixed(0)} ${(oz + z0 + v * STEP).toFixed(0)}`);
    }
    let [free, lost] = [0, 0];
    for (let k = 0; k < n * n; k++) if (!taken[k]) { free++; if (!onFoot[k]) lost++; }
    console.log(`${key}: ${yards} yards, ${locked.length} locked; ${((lost / free) * 100).toFixed(2)}% of the ground cannot be reached on foot, ${((1 - byCar.reduce((a, b) => a + b, 0) / free) * 100).toFixed(1)}% by car`);
    assert.deepEqual(locked, [], key);
    assert.deepEqual(open, [], `${key}: the wicket is not shut for cars, or not open for people`);
  }
});
