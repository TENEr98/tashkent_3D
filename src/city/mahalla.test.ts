import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { lots, lotsGeometry, opening, walls, type Lot } from './mahalla.ts';
import { cellOrigin, Kind, type Cell, type Road } from './types.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../public/city/${name}.json`, import.meta.url), 'utf8'));
const mains = Object.fromEntries(Object.entries(read('overview') as Record<string, Cell>).map(([k, c]) => [k, c.roads.filter(r => r.c < 2)]));

// As mainsAround in scene.ts.
const mainsAround = (ox: number, oz: number) => Object.entries(mains).flatMap(([k, list]) => {
  const [x, z] = cellOrigin(k);
  return Math.abs(x - ox) > 1000 || Math.abs(z - oz) > 1000 ? [] : list.map(r => ({ ...r, p: r.p.map((v, i) => v + (i % 2 ? z - oz : x - ox) * 10) }));
});

type Segment = number[];
function toSegment(x: number, z: number, [ax, az, bx, bz]: Segment) {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
}
function apart(a: Segment, b: Segment) {
  const side = (s: Segment, x: number, z: number) => Math.sign((s[2] - s[0]) * (z - s[1]) - (s[3] - s[1]) * (x - s[0]));
  if (side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0) return 0;
  return Math.min(toSegment(a[0], a[1], b), toSegment(a[2], a[3], b), toSegment(b[0], b[1], a), toSegment(b[2], b[3], a));
}
const edges = (p: number[], [ox, oz]: number[], closed = false) => {
  const n = p.length / 2;
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => {
    const j = (i + 1) % n;
    return [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10, ox + p[j * 2] / 10, oz + p[j * 2 + 1] / 10];
  });
};
const inside = (rings: Segment[][], x: number, z: number) => rings.some(r => r.filter(([ax, az, bx, bz]) => az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)).length % 2);
const close = (list: Segment[], [ax, az, bx, bz]: Segment, more: number) => list.filter(s =>
  Math.min(s[0], s[2]) < Math.max(ax, bx) + more && Math.max(s[0], s[2]) > Math.min(ax, bx) - more && Math.min(s[1], s[3]) < Math.max(az, bz) + more && Math.max(s[1], s[3]) > Math.min(az, bz) - more);

const PLACES = ['-5_-4', '-4_-2', '-4_2', '1_-7', '0_0'];

test('walls of real streets stand in nobody\'s way, every yard has one gate, neighbours differ', () => {
  const most: Record<string, number> = {};
  for (const key of PLACES) {
    const cell = read(key) as Cell;
    const [ox, oz] = cellOrigin(key);
    // What the neighbouring cells hold counts too, though lots() does not see it.
    const cells = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${ox / 1000 + i}_${oz / 1000 + j}`))
      .filter(k => existsSync(new URL(`../../public/city/${k}.json`, import.meta.url))).map(k => ({ at: cellOrigin(k).map((v, i) => v - [ox, oz][i]), cell: read(k) as Cell }));
    // A road lies in the file of one cell and may run far into the next: lots() is given those of the neighbours with the main ones.
    const around = [...mainsAround(ox, oz), ...cells.filter(c => c.at[0] || c.at[1]).flatMap(c => c.cell.roads.map(r => ({ ...r, p: r.p.map((v, i) => v + c.at[i % 2] * 10) })))];
    let list: Lot[] = [], best = Infinity;
    for (let i = 0; i < 25; i++) {
      const start = performance.now();
      list = lots(cell, key, around);
      best = Math.min(best, performance.now() - start);
    }
    assert.deepEqual(list, lots(cell, key, around), `${key}: not the same twice`);

    const ways: Segment[] = [
      ...cells.flatMap(c => c.cell.roads.flatMap(r => edges(r.p, c.at).map(s => [...s, r.w / 20]))),
      ...mainsAround(ox, oz).flatMap(r => edges(r.p, [0, 0]).map(s => [...s, r.w / 20])),
      ...cells.flatMap(c => c.cell.waterways.flatMap(w => edges(w.p, c.at).map(s => [...s, w.w / 20]))),
    ];
    const rings = cells.flatMap(c => [...c.cell.buildings.map(b => edges(b.p, c.at, true)), ...c.cell.areas.filter(a => a.k === 'water').map(a => edges(a.p, c.at, true))]);
    const solid = rings.flat();
    const tall = cells.flatMap(c => c.cell.buildings.filter(b => b.k !== Kind.house).flatMap(b => edges(b.p, c.at, true)));

    const broken: string[] = [];
    let metres = 0;
    for (const wall of walls(list)) {
      const [ax, az, bx, bz] = wall;
      metres += Math.hypot(bx - ax, bz - az);
      const bad = (what: string) => broken.push(`${what} at ${ax.toFixed(1)} ${az.toFixed(1)} - ${bx.toFixed(1)} ${bz.toFixed(1)}`);
      const way = close(ways, wall, 8).find(s => apart(wall, s) < s[4]);
      if (way) bad(`on way ${way.map(v => v.toFixed(1))}`);
      if (close(solid, wall, 1).some(s => apart(wall, s) < 0.01) || inside(rings, ax, az) || inside(rings, bx, bz)) bad('in a house');
    }
    const streets = cells.flatMap(c => c.cell.roads.filter(r => r.c === 0).flatMap(r => edges(r.p, c.at).map(s => [...s, r.w / 20])));
    let short = 0;
    for (const [n, lot] of list.entries()) {
      const { ax, az, bx, bz, gate } = lot;
      const size = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / size, dz = (bz - az) / size;
      const bad = (what: string) => broken.push(`${what} at ${ax.toFixed(1)} ${az.toFixed(1)}`);
      const [from, to] = opening(lot);
      if (size < 4.99 || size > 22.01) bad(`${size.toFixed(1)} m long`);
      if (size < 12) short++;
      if (gate.width < 2.6 || gate.width > 3.4 || from < 0.2 || to > size - 0.2) bad('no room for the gate');
      if (lot.h < 2 || lot.h > 2.7) bad('height');
      // From the gate straight to the road, nothing solid on the way.
      const x = ax + dx * gate.at, z = az + dz * gate.at;
      const path = [x, z, x + dz * 2, z - dx * 2];
      if (!close(streets, path, 8).some(s => apart(path, s) < s[4])) bad('no road at the gate');
      if (close(solid, path, 1).some(s => apart(path, s) < 0.01)) bad('gate shut by a house');
      // No tall houses behind the wall.
      const yard = [x, z, x - dz * 25, z + dx * 25];
      if (close(tall, yard, 1).some(s => apart(yard, s) < 0.01)) bad('tall house behind');
      const next = list[n + 1];
      if (next && Math.hypot(next.ax - bx, next.az - bz) < 0.01) {
        if (next.look === lot.look || next.gate.look === gate.look || Math.abs(next.h - lot.h) < 0.15) bad('like the neighbour');
      }
    }
    assert.deepEqual(broken.slice(0, 12), [], `${key}: ${broken.length} broken`);
    const triangles = (l: Lot[]) => lotsGeometry(l).getAttribute('position').count / 3;
    const total = triangles(list);
    let largest = 0;
    for (const lot of list) largest = Math.max(largest, triangles([lot]));
    assert.ok(largest <= 700 && total <= 250_000, `${key}: ${largest} in one yard, ${total} in all`);
    assert.ok(lotsGeometry(list).getAttribute('uv').array.includes(Math.fround(0.3)), 'lamps');
    most[key] = metres;
    console.log(`${key}: ${list.length} yards (${short} under 12 m), ${metres.toFixed(0)} m of wall, 0 broken, ${best.toFixed(1)} ms, ${total} triangles, ${largest} in the richest yard`);
    // The limit is 15 ms, met when run alone; the whole suite runs side by side and on slower machines.
    assert.ok(best < 50, `${key}: ${best.toFixed(1)} ms`);
  }
  assert.ok(most['-5_-4'] > 4000, 'private houses');
  assert.ok(most['0_0'] < most['-5_-4'] / 8, 'centre');
});
