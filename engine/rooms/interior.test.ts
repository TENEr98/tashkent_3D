import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { areaOf, inside, type Layout, layout, levelsOf } from './interior.ts';
import { bumps, furnish, solids, standIn } from './interiorFurniture.ts';
import { type Building, type Cell, Kind, type Points } from '../types.ts';

const box = (x: number, z: number, w: number, d: number): Points => [x, z, x + w, z, x + w, z + d, x, z + d];
const turned = (p: Points, a: number) => p.map((_, i) => Math.round(i % 2 ? p[i - 1] * Math.sin(a) + p[i] * Math.cos(a) : p[i] * Math.cos(a) - p[i + 1] * Math.sin(a)));
const samples: Record<string, Building> = {
  slab: { p: turned(box(1000, 500, 900, 120), 0.4), h: 150, l: 5, k: Kind.block },
  point: { p: box(0, 0, 220, 210), h: 280, l: 9, k: Kind.block },
  thin: { p: box(0, 0, 400, 72), h: 120, l: 4, k: Kind.block },
  corner: { p: turned([0, 0, 600, 0, 600, 130, 130, 130, 130, 500, 0, 500], 0.2), h: 150, l: 5, k: Kind.block },
  yard: { p: box(0, 0, 600, 500), o: [box(130, 130, 340, 240)], h: 150, l: 5, k: Kind.block },
  school: { p: box(0, 0, 500, 160), h: 100, l: 3, k: Kind.public, n: 'Школа № 5' },
  cottage: { p: turned(box(0, 0, 130, 95), 1), h: 35, l: 1, k: Kind.house },
  storeys: { p: box(0, 0, 120, 100), h: 65, l: 2, k: Kind.house },
  annexed: { p: [0, 0, 140, 0, 140, 60, 70, 60, 70, 150, 0, 150], h: 35, k: Kind.house },
  skewed: { p: [0, 0, 160, 25, 150, 120, -20, 90], h: 35, k: Kind.house },
  triangle: { p: [0, 0, 200, 0, 0, 150], h: 35, k: Kind.house },
  round: { p: Array.from({ length: 24 }, (_, i) => Math.round((i % 2 ? Math.sin : Math.cos)(((i >> 1) / 12) * Math.PI * 2) * 130)), h: 600, l: 20, k: Kind.tower },
  cupboard: { p: box(0, 0, 9, 8), h: 25, k: Kind.house },
  line: { p: [0, 0, 100, 0, 200, 0], h: 25, k: Kind.house },
  mosque: { p: box(0, 0, 200, 200), h: 90, k: Kind.public, w: 'mosque' },
};

function check(name: string, b: Building, l: Layout) {
  const outline = b.p.map(v => v / 10);
  const holes = (b.o ?? []).map(o => o.map(v => v / 10));
  const total = areaOf(outline) - holes.reduce((s, o) => s + areaOf(o), 0);
  const sum = l.rooms.reduce((s, r) => s + r.area, 0);
  assert.ok(l.rooms.length > 0, name);
  assert.ok(sum <= total * 1.001 + 0.01, `${name}: rooms cover ${sum} of ${total}`);
  assert.ok(sum >= total * 0.8, `${name}: only ${sum} of ${total} is used`);
  for (const [i, r] of l.rooms.entries()) {
    assert.ok(Math.abs(areaOf(r.p) - r.area) < 0.01, `${name}: area of ${r.kind}`);
    // Points a little inside every room, on a grid: all of them indoors, none in another room.
    const xs = r.p.filter((_, k) => k % 2 === 0);
    const zs = r.p.filter((_, k) => k % 2);
    for (let x = Math.min(...xs) + 0.13; x < Math.max(...xs); x += 0.7) {
      for (let z = Math.min(...zs) + 0.13; z < Math.max(...zs); z += 0.7) {
        if (!inside(r.p, x, z)) continue;
        assert.ok(inside(outline, x, z) && !holes.some(h => inside(h, x, z)), `${name}: ${r.kind} is outdoors`);
        assert.ok(!l.rooms.some((o, j) => j !== i && inside(o.p, x, z)), `${name}: ${r.kind} overlaps`);
      }
    }
  }
  const seen = new Set(l.starts);
  for (const i of seen) for (const d of l.doors) if (d.rooms.includes(i)) d.rooms.forEach(j => seen.add(j));
  assert.equal(seen.size, l.rooms.length, `${name}: some rooms have no way in`);
}

for (const [name, b] of Object.entries(samples)) {
  test(`plan: ${name}`, () => {
    for (const floor of [0, 1]) check(name, b, layout(b, floor));
    assert.deepEqual(layout(b, 1), layout(structuredClone(b), 1));
  });
}

test('real quarters: every building gets a sound plan', () => {
  for (const cell of ['0_0', '-3_-2']) {
    const { buildings } = JSON.parse(readFileSync(new URL(`../../frontend/public/city/${cell}.json`, import.meta.url), 'utf8')) as Cell;
    buildings.forEach((b, i) => check(`${cell} #${i}`, b, layout(b)));
  }
});

test('plans look like what the building is', () => {
  const kinds = (b: Building, floor = 0) => layout(b, floor).rooms.map(r => r.kind);
  assert.equal(kinds(samples.slab).filter(k => k === 'stair').length, 6);
  assert.equal(kinds(samples.slab).filter(k => k === 'kitchen').length, 12);
  for (const name of ['corner', 'yard', 'thin', 'point']) assert.ok(kinds(samples[name]).includes('kitchen'), name);
  assert.ok(kinds(samples.school).includes('class'));
  assert.ok(kinds(samples.cottage).includes('hall') && kinds(samples.annexed).length > 3);
  assert.ok(!kinds(samples.storeys, 1).includes('kitchen'));
  assert.deepEqual(kinds(samples.mosque), ['open']);
  assert.equal(levelsOf({ p: [], h: 93, k: Kind.block }), 3);
});

test('windows are only in outer walls, front doors only on the ground floor', () => {
  for (const b of Object.values(samples)) {
    assert.ok(layout(b).walls.every(w => w.openings.every(o => w.outer === (o.kind === 'window' || o.kind === 'entrance'))));
    assert.ok(layout(b, 1).walls.every(w => w.openings.every(o => o.kind !== 'entrance')));
  }
  assert.equal(layout(samples.cottage).walls.flatMap(w => w.openings).filter(o => o.kind === 'entrance').length, 1);
});

test('furniture stays in its room and one can walk from the stairs into every room', () => {
  for (const [name, b] of Object.entries(samples)) {
    if (name === 'line' || name === 'cupboard') continue;
    const l = layout(b);
    const items = furnish(l);
    const walls = solids(l, items);
    for (const i of items) assert.ok(l.rooms.some(r => inside(r.p, i.x + Math.sin(i.turn) * i.d / 2, i.z + Math.cos(i.turn) * i.d / 2)), `${name}: ${i.kind} is outdoors`);
    const STEP = 0.1;
    const found = new Set<number>();
    const visited = new Set<string>();
    const queue = l.starts.map(s => standIn(l.rooms[s], walls)).flatMap(({ x, z }) => [[x, z], [x + STEP, z], [x - STEP, z], [x, z + STEP], [x, z - STEP]]);
    const [ox, oz] = queue[0];
    for (const [x, z] of queue) {
      const [i, j] = [Math.round((x - ox) / STEP), Math.round((z - oz) / STEP)];
      if (visited.has(`${i},${j}`)) continue;
      visited.add(`${i},${j}`);
      const [px, pz] = [ox + i * STEP, oz + j * STEP];
      if (bumps(walls, px, pz)) continue;
      const room = l.rooms.findIndex(r => inside(r.p, px, pz));
      if (room >= 0) found.add(room);
      queue.push([px + STEP, pz], [px - STEP, pz], [px, pz + STEP], [px, pz - STEP]);
    }
    assert.deepEqual(l.rooms.flatMap((r, i) => (found.has(i) ? [] : [`${r.kind} ${r.area.toFixed(1)}`])), [], name);
  }
});
