import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type * as THREE from 'three';
import { open } from '../../../engine/city.ts';
import { clearThings, darken, footprint, openCars, openTrees, plain } from '../../../engine/ground/landmark.ts';
import { chairsOf, type Hosting } from '../../../engine/people/dining.ts';
import { BARE, type Building, type Cell, cellKey, cellOrigin, type Road, type Transport } from '../../../engine/types.ts';
import { tashkent } from '../index.ts';
import { LANDMARKS } from './index.ts';

open(tashkent);
// Textures are painted on a canvas, which node does not have.
const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });

type XZ = [x: number, z: number];
const file = <T>(name: string, none?: T): T => { try { return JSON.parse(readFileSync(new URL(`../../public/city/${name}.json`, import.meta.url), 'utf8')); } catch (error) { if (none) return none; throw error; } };
const overview = file<Record<string, Partial<Cell>>>('overview');
const line = (p: number[], ox: number, oz: number) => Array.from({ length: p.length / 2 }, (_, i): XZ => [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10]);
const inside = (p: XZ[], x: number, z: number) => p.reduce((within, [ax, az], i) => { const [bx, bz] = p.at(i - 1)!; return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !within : within; }, false);
const gap = (p: XZ[], x: number, z: number) => p.slice(1).reduce((least, [bx, bz], i) => {
  const [ax, az] = p[i], [dx, dz] = [bx - ax, bz - az], t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.min(least, Math.hypot(ax + dx * t - x, az + dz * t - z));
}, Infinity);

/** A road that climbs on a bridge is in the way as long as it lies on the ground. */
const low = (r: Road): Road[] => (r.y ? r.y.slice(1).flatMap((y, i) => (Math.max(Math.abs(y), Math.abs(r.y![i])) < 15 ? [{ ...r, p: r.p.slice(i * 2, i * 2 + 4) }] : [])) : [r]);

interface Shape { line: XZ[]; box: [x0: number, x1: number, z0: number, z1: number] }
const shape = (points: XZ[], more = 1): Shape => { const [xs, zs] = [0, 1].map(k => points.map(p => p[k])); return { line: points, box: [Math.min(...xs) - more, Math.max(...xs) + more, Math.min(...zs) - more, Math.max(...zs) + more] }; };
const within = ({ box: [x0, x1, z0, z1] }: Shape, x: number, z: number) => x > x0 && x < x1 && z > z0 && z < z1;

const cells = new Map<string, ReturnType<typeof read>>();
function read(key: string) {
  const [ox, oz] = cellOrigin(key), cell = { ...BARE, ...file<Partial<Cell>>(key, {}) };
  const houses = [...(overview[key]?.buildings ?? []), ...cell.buildings];
  const kept = new Set<Building>(houses), stays = plain(key, { ...cell, buildings: houses });
  // A house whose place is taken has gone, or carries the name of who takes it.
  for (const b of houses) if (!stays.includes(b)) kept.delete(b);
  return {
    houses: houses.map(b => ({ b, ring: shape(line([...b.p, b.p[0], b.p[1]], ox, oz)), stays: kept.has(b) })),
    streets: [...(overview[key]?.roads ?? []), ...cell.roads].filter(r => r.c < 3).flatMap(low).map(r => ({ path: shape(line(r.p, ox, oz), r.w / 20), half: r.w / 20 })),
    cars: openCars(key, cell).flatMap((v, i, all) => (i % 3 ? [] : [{ x: ox + v / 10, z: oz + all[i + 1] / 10, angle: (all[i + 2] * Math.PI) / 180 }])),
  };
}
/** A long street is kept in the square where it begins. */
const around = ([x, z]: readonly number[]) => [-1000, 0, 1000].flatMap(a => [-1000, 0, 1000].map(b => cellKey(x + a, z + b))).map(k => cells.get(k) ?? cells.set(k, read(k)).get(k)!);
/** Everything of a place that is in the way of somebody on foot: walls and columns, tables with their chairs, cars, those who stand at the door. */
function taken(group: THREE.Group) {
  const flat = footprint(group), points: XZ[] = Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);
  const { tables, topchans, bays, posts } = (group.userData.hosting ?? { tables: [], topchans: [], bays: [], posts: [] }) as Hosting;
  // A table on the ground stands on a pavement, which ends a step behind the chairs.
  for (const t of tables) if (t.y < 2) for (const c of chairsOf(t)) points.push(t.y < 0.1 ? [2 * c.x - t.x, 2 * c.z - t.z] : [c.x, c.z]);
  for (const { x, z } of topchans) for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) points.push([x + a, z + b]);
  for (const p of posts) points.push([p.x, p.z]);
  for (let i = 0; i < bays.length; i += 3) {
    const [x, z, a] = [bays[i], bays[i + 1], (bays[i + 2] * Math.PI) / 180], [c, s] = [Math.cos(a), Math.sin(a)];
    for (const u of [-2.3, 0, 2.3]) for (const v of [-0.9, 0.9]) points.push([x + c * u - s * v, z + s * u + c * v]);
  }
  // Those half a metre apart say the same.
  return [...new Map(points.map(p => [p.map(v => Math.round(v * 2)).join(), p])).values()];
}

const venues = LANDMARKS.filter(l => l.kind === 'restaurant' || l.kind === 'hall');

test('no front, terrace or place for cars of a restaurant or a hall stands in another house, on a carriageway or in a car of the yard', () => {
  assert.ok(venues.length > 100, `${venues.length} places`);
  for (const l of venues) {
    const points = taken(l.build()), near = around(l.clear[0]);
    const houses = near.flatMap(c => c.houses), mean = (p: XZ[], k: 0 | 1) => p.slice(1).reduce((s, q) => s + q[k], 0) / (p.length - 1);
    const own = houses.filter(h => !h.stays && l.clear.some(([x, z, r]) => Math.hypot(mean(h.ring.line, 0) - x, mean(h.ring.line, 1) - z) < r));
    // A front on the ground floor of a house that stays leans on it.
    const [front, lean] = [!l.clear[0][2], l.clear[0][2] ? 0.5 : 0.9];
    assert.ok(front || own.length, `${l.name}: its own house is still there`);
    for (const { ring, b } of houses.filter(h => h.stays)) for (const [x, z] of points) if (within(ring, x, z)) assert.ok(!inside(ring.line, x, z) || gap(ring.line, x, z) <= lean, `${l.name}: in ${b.n ?? b.a ?? 'a house'} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    // Where the map itself has a corner of this house in the street, it stays as it is.
    for (const { path, half } of near.flatMap(c => c.streets)) for (const [x, z] of points) if (within(path, x, z)) assert.ok(gap(path.line, x, z) > half - 0.05 || own.some(h => inside(h.ring.line, x, z) || gap(h.ring.line, x, z) < 0.7), `${l.name}: on a street at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    for (const { x, z, angle } of near.flatMap(c => c.cars)) for (const [px, pz] of points) if (Math.hypot(px - x, pz - z) < 2.5) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      assert.ok(Math.abs((px - x) * c + (pz - z) * s) > 2.2 || Math.abs((pz - z) * c - (px - x) * s) > 0.87, `${l.name}: a car stands in it at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
});

test('only the house of the place itself gives way, and from afar it stands there in its colours', () => {
  const small = venues.filter(l => l.close && l.clear[0][2]);
  assert.ok(small.length > 90);
  const names = new Map<string, number>();
  for (const l of small) for (const [x, z] of l.clear) {
    const key = cellKey(x, z), [ox, oz] = cellOrigin(key), cell = { ...BARE, ...file<Partial<Cell>>(key, {}) };
    for (const b of plain(key, { ...cell, buildings: [...(overview[key]?.buildings ?? []), ...cell.buildings] })) if (b.by === l.name) {
      assert.equal(b.c, l.close!.c);
      assert.equal(b.n, l.name);
      assert.ok(b.h > 20, `${l.name}: ${b.h} high`);
      assert.ok(inside(line(b.p, ox, oz), ...l.clear[0].slice(0, 2) as XZ) || gap(line(b.p, ox, oz), l.clear[0][0], l.clear[0][1]) < 25, `${l.name}: takes a house of somebody else`);
      names.set(l.name, (names.get(l.name) ?? 0) + 1);
    }
  }
  for (const l of small) assert.ok(names.get(l.name) ?? 0, `${l.name}: no house stands for it`);
  // Trees do not grow through a terrace, and no bench of the map stands on it.
  const { open: [[x, z]] } = { open: small[0].open! }, key = cellKey(x, z), [ox, oz] = cellOrigin(key);
  assert.deepEqual(openTrees(key, { ...BARE, trees: [(x - ox) * 10, (z - oz) * 10] }), []);
  const things = { bench: [x, z, 90, 0, x + 400, z + 4000, 90, 0] };
  clearThings({ things } as unknown as Transport);
  assert.deepEqual(things.bench, [x + 400, z + 4000, 90, 0]);
});

test('a place that has shut is dark, and has its own lights again when it opens', () => {
  const group = LANDMARKS.find(l => l.name === 'Музей плова')!.build(), looks = () => group.children.map(part => (part as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material);
  const open = looks();
  assert.ok(open.filter(m => m.name === 'lit').length > 1, 'windows and a name');
  assert.deepEqual([darken(group, true), darken(group, true)], [true, false]);
  assert.ok(looks().every((m, i) => (open[i].name === 'lit' ? m.name !== 'lit' && !m.emissiveIntensity && m.map === open[i].map : m === open[i])));
  assert.ok(darken(group, false) && looks().every((m, i) => m === open[i]));
});

test('halls next to each other do not look alike, and there are at least five looks', () => {
  for (const kind of ['hall', 'restaurant']) {
    const typical = LANDMARKS.filter(l => l.kind === kind && l.page === false && l.close?.c);
    assert.ok(new Set(typical.map(l => l.close!.c)).size >= 5);
    for (const l of typical) for (const o of typical) if (l !== o && Math.hypot(l.clear[0][0] - o.clear[0][0], l.clear[0][1] - o.clear[0][1]) < 260) assert.notEqual(l.close!.c, o.close!.c, `${l.name} and ${o.name}`);
  }
});

test('every place of docs/venues.md stands where the table says', () => {
  const table = readFileSync(new URL('../../../docs/venues.md', import.meta.url), 'utf8');
  const rows = [...table.matchAll(/^\| ([^|]+?) \| \[(?:node|way|relation)\/\d+\]\([^)]+\) \| (−?[\d]+), (−?[\d]+) \|/gm)].map(([, name, x, z]) => ({ name, x: Number(x.replace('−', '-')), z: Number(z.replace('−', '-')) }));
  assert.ok(rows.length >= 50, `${rows.length} rows`);
  for (const { name, x, z } of rows) {
    const gaps = [...venues, ...LANDMARKS.filter(l => l.kind === 'hotel')].map(l => Math.min(...l.clear.map(c => Math.hypot(c[0] - x, c[1] - z))));
    assert.ok(Math.min(...gaps) < 60, `${name}: nothing within ${Math.min(...gaps).toFixed(0)} m`);
  }
});
