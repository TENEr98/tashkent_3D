import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Cell, cellOrigin, type Road } from '../engine/types.ts';
import type { Pt } from './geo.ts';
import { COVERED, liftWays, type Way } from './heights.ts';

const way = (id: number, line: Pt[], bridge = false): Way => ({ id, line, bridge, layer: bridge ? 1 : 0, rail: false });
/** The worst step where two of these ways meet, metres. */
function step(ways: Way[], lifted = liftWays(ways)) {
  const at = new Map<string, number[]>();
  for (const { id, line } of ways) (lifted.get(id)?.line ?? line).forEach((p, i) => at.set(String(p), [...(at.get(String(p)) ?? []), lifted.get(id)?.y[i] ?? 0]));
  return Math.max(...[...at.values()].map(h => Math.max(...h) - Math.min(...h)));
}

test('a flyover rises over the road it crosses and its approaches come down to the street', () => {
  const lifted = liftWays([way(1, [[-30, 0], [30, 0]], true), way(2, [[-300, 0], [-30, 0]]), way(3, [[0, -100], [0, 100]])]);
  assert.ok(lifted.get(1)!.y.every(y => y > 5));
  const ramp = lifted.get(2)!;
  assert.equal(ramp.y[0], 0);
  assert.ok(Math.abs(ramp.y.at(-1)! - lifted.get(1)!.y[0]) < 0.01, 'no step where the ramp meets the bridge');
  assert.ok(ramp.y.every((y, i) => !i || Math.abs(y - ramp.y[i - 1]) < 0.6), 'no jumps');
  assert.ok(!lifted.has(3), 'the road underneath stays down');
});

test('a bridge over nothing but water stays level', () => {
  assert.equal(liftWays([way(1, [[0, 0], [20, 0]], true), way(2, [[20, 0], [90, 0]])]).size, 0);
});

test('a slip road lies in the surface of the bridge until it is clear of it', () => {
  const lifted = liftWays([
    { ...way(1, [[-60, 0], [60, 0]], true), half: 7 },
    { ...way(2, [[60, 0], [400, 0]]), half: 7 },
    { ...way(3, [[60, 0], [120, 6], [300, 80]]), half: 3.5, link: true },
    way(4, [[0, -100], [0, 100]]),
  ]);
  const at = (id: number, x: number) => {
    const { line, y } = lifted.get(id)!;
    return y[line.reduce((best, p, i) => (Math.abs(p[0] - x) < Math.abs(line[best][0] - x) ? i : best), 0)];
  };
  for (const x of [70, 90, 110, 125]) assert.ok(Math.abs(at(2, x) - at(3, x)) < 0.4, `a step of ${at(2, x) - at(3, x)} m at ${x}`);
});

test('an underpass is deep enough under the crossing road and level where other roads join', () => {
  const lifted = liftWays([
    { ...way(1, [[-60, 0], [60, 0]]), layer: -1, tunnel: true, half: 7 },
    { ...way(2, [[-300, 0], [-60, 0]]), half: 7 },
    { ...way(3, [[60, 0], [300, 0]]), half: 7 },
    { ...way(4, [[0, -100], [0, 100]]), half: 7 },
  ]);
  const { line, y } = lifted.get(1)!;
  assert.ok(y[line.findIndex(p => p[0] >= 0)] < -COVERED);
  assert.equal(lifted.get(2)!.y[0], 0);
  assert.ok(lifted.get(2)!.y.at(-1)! < -4 && !lifted.has(4));
});

test('a street lifted by a slip road beside it comes down on the next piece of the map as well', () => {
  const ways: Way[] = [
    { ...way(1, [[0, -60], [0, 40]], true), half: 7 },
    { ...way(2, [[0, 40], [-10, 50], [-40, 54], [-120, 60]]), half: 3.5, link: true },
    { ...way(3, [[20, 60], [-120, 60], [-400, 60]]), half: 7 },
    { ...way(4, [[300, 60], [20, 60]]), half: 7 },
    way(5, [[-200, 0], [200, 0]]),
  ];
  const lifted = liftWays(ways);
  assert.ok(lifted.get(3)!.y[0] > 2, 'the slip road lies in its surface');
  assert.ok(step(ways, lifted) < 0.05 && lifted.get(4)!.y[0] === 0);
});

test('yard roads climb to a yard bridge over a street, but over a path it lies level', () => {
  const yard = { half: 1.8, minor: true, service: true };
  const bridge: Way[] = [{ ...way(1, [[-10, 0], [10, 0]], true), ...yard }, { ...way(2, [[10, 0], [120, 0]]), ...yard }, { ...way(3, [[-120, 0], [-10, 0]]), ...yard }];
  const street: Way[] = [...bridge, { ...way(4, [[0, -100], [0, 100]]), half: 3 }];
  const lifted = liftWays(street);
  assert.ok(step(street, lifted) < 0.05 && lifted.get(2)!.y[0] > 5 && lifted.get(2)!.y.at(-1) === 0 && lifted.get(3)!.y[0] === 0);
  assert.equal(liftWays([...bridge, { ...way(4, [[0, -100], [0, 100]]), minor: true }]).size, 0);
});

test('stairs reach the pavement at their foot', () => {
  const ways: Way[] = [
    { ...way(1, [[-10, 0], [10, 0]], true), minor: true },
    { ...way(2, [[10, 0], [22, 0]]), minor: true, steps: true },
    { ...way(3, [[22, 0], [0, -20]]), minor: true },
    { ...way(4, [[0, -100], [0, -20], [0, 100]]), half: 3 },
  ];
  const lifted = liftWays(ways);
  assert.ok(lifted.get(2)!.y[0] > 4 && lifted.get(2)!.y.at(-1)! < 2 && step(ways, lifted) < 0.05);
});

test('a side road does not bend the ramp it leaves', () => {
  const { y, line } = liftWays([
    { ...way(1, [[-30, 0], [30, 0]], true), half: 7 },
    { ...way(2, [[30, 0], [84, 0], [300, 0]]), half: 7 },
    { ...way(3, [[84, 0], [84, 80]]), half: 1.8, minor: true },
    way(4, [[0, -100], [0, 100]]),
  ]).get(2)!;
  for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i] - y[i - 1]) < 0.06 * (line[i][0] - line[i - 1][0]), `${y[i - 1]} to ${y[i]} at ${line[i]}`);
});

test('the ramps of a cutting are as deep as the cutting, and a road may go from a bridge straight into a tunnel', () => {
  const cutting: Way[] = [
    { ...way(1, [[-200, 0], [200, 0]]), layer: -1, tunnel: true, cutting: true, half: 7 },
    { ...way(2, [[-500, 0], [-200, 0]]), half: 7 },
    { ...way(3, [[200, 0], [500, 0]]), half: 7 },
  ];
  assert.equal(liftWays(cutting).size, 0, 'nothing crosses it');
  const both: Way[] = [
    { ...way(1, [[-30, 0], [30, 0]], true), half: 7 },
    { ...way(2, [[30, 0], [330, 0]]), half: 7 },
    { ...way(3, [[330, 0], [450, 0]]), layer: -1, tunnel: true, half: 7 },
    { ...way(4, [[450, 0], [750, 0]]), half: 7 },
    way(5, [[0, -100], [0, 100]]),
    { ...way(6, [[390, -100], [390, 100]]), half: 3 },
  ];
  const lifted = liftWays(both);
  assert.ok(step(both, lifted) < 0.05 && lifted.get(2)!.y[0] > 5 && lifted.get(2)!.y.at(-1)! < -COVERED);
});

// The ready city, as the browser gets it.
const city = new URL('../public/city/', import.meta.url);
/** Roads, railways and paths: the places of their points in decimetres, heights and lengths of their pieces in metres. */
const roads: { c: Road['c']; at: string[]; y: number[]; length: number[] }[] = [];
{
  const read = (file: string) => JSON.parse(readFileSync(new URL(file, city), 'utf8'));
  const add = (key: string, cell: Cell) => {
    const [ox, oz] = cellOrigin(key).map(v => v * 10);
    for (const { c, p, y } of cell.roads) if (c < 4) {
      const points = Array.from({ length: p.length / 2 }, (_, i) => [ox + p[i * 2], oz + p[i * 2 + 1]]);
      roads.push({ c, at: points.map(String), y: points.map((_, i) => (y?.[i] ?? 0) / 10), length: points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1]) / 10) });
    }
  };
  for (const [key, cell] of Object.entries(read('overview.json') as Record<string, Cell>)) add(key, cell);
  for (const file of readdirSync(city)) if (/^-?\d+_-?\d+\.json$/.test(file)) add(file.slice(0, -5), read(file));
}
/** The numbers of all roads that have a point at a place, and which one. */
const meeting = new Map<string, [road: number, i: number][]>();
roads.forEach(({ at }, n) => at.forEach((k, i) => meeting.get(k)?.push([n, i]) ?? meeting.set(k, [[n, i]])));
const metres = (at: string) => String(at.split(',').map(v => Math.round(Number(v) / 10)));
/** A path that crosses a raised road on its level lies this much lower, hidden by the asphalt. */
const HIDDEN = 0.3;

test('nowhere in the city do two roads meet with a step', () => {
  const steps = [...meeting].flatMap(([at, all]) => {
    const heights = (path: boolean) => all.filter(([n]) => (roads[n].c === 3) === path).map(([n, i]) => roads[n].y[i]);
    const streets = heights(false);
    const together = [...streets, ...heights(true).map(h => (streets.length && Math.abs(streets[0] - h - HIDDEN) < 0.02 ? streets[0] : h))];
    const size = Math.max(...together) - Math.min(...together);
    return size > 0.0501 ? [`${size.toFixed(2)} m at ${metres(at)}`] : [];
  });
  assert.deepEqual(steps, []);
});

test('nor does a road rise or fall like a wall between its joints', () => {
  const STEEPEST = [0.22, 0.22, 0.05]; // streets, avenues, railways
  const walls = roads.flatMap(({ c, at, y, length }) => length.flatMap((l, i) => (c < 3 && Math.abs(y[i + 1] - y[i]) > STEEPEST[c] * Math.max(l, 2) ? [`${(y[i + 1] - y[i]).toFixed(2)} m over ${l.toFixed(1)} m at ${metres(at[i])}`] : [])));
  assert.deepEqual(walls, []);
});

test('every bridge has a way down to the ground, and a road ends in the air only where the map breaks off', () => {
  const GROUND = 0.5;
  const COLUMNS = 2.5; // lower ends rest on an earth bank
  const seen = new Set<string>();
  const [hanging, ends]: string[][] = [[], []];
  roads.forEach((road, n) => road.y.forEach((height, i) => {
    const goesOn = (list: [number, number][]) => list.filter(([m, j]) => Math.abs((roads[m].y[j] ?? NaN) - roads[n].y[i]) < HIDDEN + 0.02);
    if (height > COLUMNS && (!i || i === road.y.length - 1) && goesOn(meeting.get(road.at[i])!).length < 2) ends.push(metres(road.at[i]));
    if (height < GROUND || seen.has(`${n} ${i}`)) return;
    // All that can be reached from here without a step while it is off the ground.
    let down = false;
    const piece: [number, number][] = [[n, i]];
    for (const [m, j] of piece) {
      const { at, y } = roads[m];
      for (const [o, k] of [[m, j - 1], [m, j + 1], ...meeting.get(at[j])!.filter(([o, k]) => Math.abs(roads[o].y[k] - y[j]) < HIDDEN + 0.02)] as [number, number][]) {
        if (roads[o].y[k] < GROUND) down = true;
        if (!(roads[o].y[k] >= GROUND) || seen.has(`${o} ${k}`)) continue;
        seen.add(`${o} ${k}`);
        piece.push([o, k]);
      }
    }
    if (!down) hanging.push(metres(road.at[i]));
  }));
  // A pavement of the bridge of Navoiy street, drawn a second time beside the first and joined to nothing.
  assert.deepEqual(hanging, ['1085,-629']);
  assert.deepEqual(ends.sort(), [
    // Bridges over something with no way on beyond them on the map: a yard road 16 m behind the siding it crosses, a footbridge.
    '-2662,14304', '-5548,-8197',
    // Pavements of road bridges whose line stops on the bridge.
    '-9369,8151', '-9382,8099', '1452,1959', '2674,4410', '2645,4422', '-3082,1629', '-3060,1623', '1101,1720', '1349,1534', '1085,-629', '1190,-695',
    // Dead ends beside a raised road: a siding, a parking lane and a path by the stations.
    '283,2546', '483,2542', '2783,-1142',
  ].sort());
});
