// Three minutes of the streets without a picture: jams, collisions, red lights run, people stuck, cars that fall off a step in the road. Usage: node tools/checks/traffic.ts [minutes] [part of the name of a place, its metres x,z, or ''] [seed]
import { readFileSync } from 'node:fs';
import { isLorry, sizeFor } from '../../engine/traffic/cars.ts';
import { LETS, type Mark, marksOf } from '../../engine/traffic/lanes.ts';
import { along, makePath, Network } from '../../engine/traffic/net.ts';
import { Signals } from '../../engine/traffic/lights.ts';
import { crowded } from '../../engine/traffic/riders.ts';
import { type Agent, type Body, Crowd, type Halt, Neighbours } from '../../engine/traffic/traffic.ts';
import { Places, placesOf, type Trip } from '../../engine/traffic/trips.ts';
import { type Cell, cellOrigin, type Transport } from '../../engine/types.ts';
import { blocked, type Obstacles, obstacles } from '../../engine/ground/walk.ts';
import { open } from '../../engine/city.ts';
import { furnish, solids, ways } from '../../engine/ground/furnish.ts';
import { finish, whole } from '../../engine/ground/kit.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

/** Kinds of places, not favourite views: a big junction, the centre, the old town, a sleeping district, an interchange. */
const PLACES: [name: string, x: number, z: number][] = [['проспект', 104, -611], ['центр', 4, 25], ['старый город', -3613, -1646], ['спальный район', -7200, 3500], ['развязка', -1500, 4700]];
const STEP = 1 / 30;
const read = <T>(name: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url), 'utf8')) as T;
const seeded = (n: number) => () => ((n = (n * 48271) % 2147483647) / 2147483647);

const transport = read<Transport>('transport');
const overview = read<Record<string, Cell>>('overview');
const [outline, washes, { parks }] = [new Map(Object.entries(overview)), read<Parameters<typeof furnish>[2]['washes']>('washes'), read<{ parks: { p: number[][] }[] }>('parks')];
const details = (key: string) => { try { return read<Cell>(key); } catch { return null; } };

// Five more by lot, always the same ones, so that nothing can be tuned to the first five: any street with enough streets around it for 330 cars.
const lot = seeded(20261231);
const streets = Object.entries(overview).flatMap(([key, cell]) => cell.roads.filter(r => r.c < 2).map(r => makePath(r.p, cellOrigin(key), r.w / 10)));
const middles = streets.map(p => ({ ...along(p, p.length / 2), length: p.length }));
while (PLACES.length < 10) {
  const { x, z } = middles[Math.floor(lot() * middles.length)];
  if (middles.reduce((sum, m) => sum + (Math.hypot(m.x - x, m.z - z) < 500 ? m.length : 0), 0) > 8000) PLACES.push([`жребий ${PLACES.length - 4}`, Math.round(x), Math.round(z)]);
}

/** Do two cars, seen from above, cover each other by more than a hand's breadth? They are as big as the models drawn. */
function overlap(a: Agent, b: Agent) {
  if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2) return false;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const corners = (c: Agent) => ({ l: 2.2 + (c.long ?? 0), w: c.wide ?? 0.8, f: Math.cos(c.heading), s: Math.sin(c.heading) });
  const [p, q] = [corners(a), corners(b)];
  for (const [ux, uz] of [[p.f, p.s], [-p.s, p.f], [q.f, q.s], [-q.s, q.f]]) {
    const reach = [p, q].reduce((sum, c) => sum + c.l * Math.abs(c.f * ux + c.s * uz) + c.w * Math.abs(-c.s * ux + c.f * uz), 0);
    if (Math.abs(dx * ux + dz * uz) > reach - 0.1) return false;
  }
  return true;
}

const args = process.argv.slice(2);
// The place alone will do: taken for minutes it would find no cars and no faults.
if (Number.isNaN(Number(args[0] ?? 3))) args.unshift('3');
const seconds = Number(args[0] ?? 3) * 60;
const only = args[1];
const metres = only?.match(/^(-?\d+),(-?\d+)$/);
if (metres) PLACES.splice(0, PLACES.length, [only, Number(metres[1]), Number(metres[2])]);
const HOUR = 8.5;
// Where people go is told by the buildings of the whole city.
const places = new Places();
for (const [key, cell] of Object.entries(overview)) places.set(`o${key}`, placesOf(cell, cellOrigin(key)));
for (const [name, x, z] of PLACES) {
  if (only && !name.includes(only)) continue;
  const roads = new Network();
  const walks = new Network();
  const walls: Obstacles[] = [], fences: Obstacles[] = [];
  const parked: number[] = [], arrows: Mark[] = [];
  for (const [key, cell] of Object.entries(overview)) {
    const [ox, oz] = cellOrigin(key);
    if (Math.abs(ox + 500 - x) > 2000 || Math.abs(oz + 500 - z) > 2000) continue;
    if (Math.abs(ox + 500 - x) < 1200 && Math.abs(oz + 500 - z) < 1200) {
      const near = read<Cell>(key);
      places.set(key, placesOf(near, [ox, oz]));
      arrows.push(...marksOf(near.arrows ?? [], [ox, oz]));
      walls.push(obstacles(ox, oz, near.buildings));
      // Walls with their gates and the things of the yards, as the city builds them around the viewer.
      const made = finish(furnish(key, finish(whole(key, near, outline, details)), { washes, transport, parks }));
      fences.push(obstacles(ox, oz, [...solids(made, ox, oz), ...ways(made)]));
      for (let i = 0; i < made.parked.length; i += 3) parked.push(ox + made.parked[i] / 10, oz + made.parked[i + 1] / 10);
    }
    for (const source of [cell, ...(Math.abs(ox + 500 - x) < 1200 && Math.abs(oz + 500 - z) < 1200 ? [read<Cell>(key)] : [])]) {
      for (const r of source.roads) if (r.c < 2) roads.add(makePath(r.p, [ox, oz], r.w / 10, !!r.o, !!r.s, r.y));
      for (const r of source.roads) if (r.c === 3) walks.add(makePath(r.p, [ox, oz], r.w / 10, false, false, r.y));
    }
  }
  const signals = new Signals(transport.signals, transport.walks);
  const random = seeded(Number(args[2] ?? 7));
  const cars = new Crowd(roads, 'car', 1100, random);
  cars.keepFree(transport.walks, transport.signals);
  cars.agents.forEach((a, i) => Object.assign(a, sizeFor(i, cars.urgent(a))));
  const people = new Crowd(walks, 'foot', 220, random);
  cars.active = 330;
  cars.paint(name, process.env.BLIND ? [] : arrows);
  const signs = new Map<string, Mark[]>(), sign = (px: number, pz: number) => `${Math.floor(px / 6)}_${Math.floor(pz / 6)}`;
  for (const mark of arrows) signs.set(sign(mark.x, mark.z), [...(signs.get(sign(mark.x, mark.z)) ?? []), mark]);
  /** How cars drove over the arrows: as they say, and another way; in the lane of the buses; and how far short of the line the first ones stand. */
  let [asTold, otherwise, inBusLane] = [0, 0, 0];
  const bumpers: number[] = [], over = new Map<Agent, Mark>();
  cars.aim = (a, at, starts) => places.trip(at, HOUR, random, { starts, lorry: isLorry(a.rank) });
  cars.solid = (px, pz) => blocked(walls, px, pz) || blocked(fences, px, pz) || parked.some((v, i) => i % 2 === 0 && Math.hypot(v - px, parked[i + 1] - pz) < 3);
  /** The trip a car is on, where it began, and the crossings it has passed on it. */
  const trips = new Map<Agent, { trip: Trip; from: Pick<Agent, 'path' | 'dir'> & { to: number; s: number }; done: number; passed: Map<string, number> }>();
  const ratios: number[] = [];
  let [aimed, arrived, waiting] = [0, 0, 0];
  const circling = new Set<Agent>();
  const touching = new Map<string, number>();
  const still = new Map<Agent, number>();
  const stuck = new Set<Agent>(), rammed = new Set<Agent>();
  let [crashes, red, vanished, worst, moving, samples, jumps, total, spent, busy, hurt, falls, deepest] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  /** Closer than this somebody may be looking. */
  const inView = (b: Body) => Math.hypot(b.x - x, b.z - z) < 400;
  const before = new Map<Agent, { x: number; y: number; z: number; waited: number }>();
  /** Those whom somebody at the kerb has stopped, about as often as it happens in the city, see lifts.ts; and how many of them have stood there for as long as one needs to get in. */
  const halts: Halt[] = [], luck = seeded(99);
  let served = 0;
  cars.full = a => isLorry(a.rank) || crowded(a.rank);
  for (let t = 0; t < seconds; t += STEP) {
    const near = new Neighbours();
    for (const a of people.agents) if (a.path) near.add(a);
    if (!process.env.NOHALTS && Math.floor(t) !== Math.floor(t - STEP)) for (let tries = luck() < 0.15 ? 25 : 0; tries > 0; tries--) {
      const [far, round] = [Math.sqrt(luck()) * 200, luck() * 2 * Math.PI], kerb = cars.kerb(x + Math.cos(round) * far, z + Math.sin(round) * far), halt = kerb && cars.call(kerb);
      if (!halt) continue;
      halts.push(halt);
      break;
    }
    for (const halt of halts) if (halt.stood > 6 && !halt.over) [halt.over, served] = [true, served + 1];
    for (const a of cars.agents) if (a.path) before.set(a, { x: a.x, y: a.y ?? 0, z: a.z, waited: a.waited });
    const [began, worked] = [performance.now(), process.cpuUsage()];
    cars.update(STEP, x, z, 500, near, a => signals.ahead(a, t));
    spent += performance.now() - began;
    const { user, system } = process.cpuUsage(worked);
    busy += (user + system) / 1000;
    people.update(STEP, x, z, 160, near, a => signals.kerb(a, t));
    const seen = cars.agents.filter(a => a.path);
    for (const [a, was] of before) {
      if (!a.path || Math.hypot(a.x - was.x, a.z - was.z) > 3) {
        if (was.waited > 40) vanished++;
        if (Math.hypot(was.x - x, was.z - z) < 400) jumps++;
      } else {
        // A step in the road: up or down by more than a hand's length between two frames.
        const drop = Math.abs((a.y ?? 0) - was.y);
        deepest = Math.max(deepest, drop);
        if (drop > 0.3) falls++;
      }
    }
    if (t > 5) for (const a of seen) if (!before.has(a) && inView(a)) jumps++;
    before.clear();
    for (const a of seen) {
      const on = trips.get(a);
      const { route, s } = a.pilot;
      if (a.trip && on?.trip !== a.trip) trips.set(a, { trip: a.trip, from: { path: route[0].path, dir: route[0].dir, to: route[0].to, s }, done: a.done, passed: new Map() });
      else if (on && a.parked > 0 && on.done >= 0) {
        arrived++;
        // The shortest way to where it stands now, against the way it has driven.
        const { path, dir, to, s: began } = on.from;
        const goal = { x: a.x, z: a.z, path: route[0].path, dir: route[0].dir, s };
        const direct = path === goal.path && dir === goal.dir && (s - began) * dir >= 0;
        const length = direct ? Math.abs(s - began) : Math.abs(path!.at[to] - began) + (roads.route(path!, to, dir, goal)?.length ?? Infinity);
        if (length > 50 && length < Infinity) ratios.push((a.done - on.done) / length);
        on.done = -1;
      }
      if (on && !a.parked) {
        const { path, to, dir } = route[0];
        const k = `${path.p.slice(to * 2 - 2, to * 2 + 4).join()}_${path.length}_${dir}`;
        const last = on.passed.get(k);
        if (last !== undefined && a.done - last > 150) circling.add(a);
        on.passed.set(k, a.done);
      }
    }
    if (t < 10 || Math.round(t / STEP) % 6) continue; // let it settle, then look five times a second
    samples++;
    total += seen.length;
    const grid = new Neighbours(12);
    // Nobody on foot inside a car that is moving.
    for (const a of seen) if (a.speed > 1) for (const p of people.agents) {
      if (!p.path || Math.abs(p.x - a.x) > 5 || Math.abs(p.z - a.z) > 5 || Math.abs((p.y ?? 0) - (a.y ?? 0)) > 2) continue;
      const [dx, dz, f, s] = [p.x - a.x, p.z - a.z, Math.cos(a.heading), Math.sin(a.heading)];
      if (Math.abs(dx * f + dz * s) < 2.2 + (a.long ?? 0) && Math.abs(dz * f - dx * s) < (a.wide ?? 0.8)) hurt++;
    }
    for (const a of seen) grid.add(a);
    for (const a of seen) {
      if (a.trip) aimed++;
      // Those who have arrived stand beside the road.
      if (a.parked > 0) waiting++;
      if (Math.abs(a.speed) > 0.3) moving++;
      // Its bonnet, its middle and its tail a hand's breadth inside a wall: the circle blocked() asks with is as wide as a person.
      const [f, s] = [Math.cos(a.heading), Math.sin(a.heading)];
      if (!(a.y ?? 0) && [-1.6, 0, 1.6].some(l => [-0.25, 0.25].some(w => blocked(fences, a.x + f * l - s * w, a.z + s * l + f * w)))) rammed.add(a);
      const waits = a.speed < 0.3 && a.parked <= 0 && a.back === undefined ? (still.get(a) ?? 0) + STEP * 6 : 0;
      still.set(a, waits);
      worst = Math.max(worst, waits);
      if (waits > 40) stuck.add(a);
      // It was still short of the line a moment ago and now drives over it, though green ended more than the three seconds of yellow ago.
      const light = signals.ahead(a, t);
      if (!cars.urgent(a) && a.speed > 2 && light < 1.2 && signals.ahead(a, t - 3) < 1.2) red++;
      if (a.speed < 0.05 && light < 9 && still.get(a) === STEP * 6 * 5) bumpers.push(light - 2.2 - (a.long ?? 0));
      const mark = signs.get(sign(a.x, a.z))?.find(m => Math.abs(m.x - a.x) + Math.abs(m.z - a.z) < 2.4 && m.fx * f + m.fz * s > 0.9);
      if (mark && over.get(a) !== mark) {
        over.set(a, mark);
        // As it is planned for where the car is, not for the way laid out before it.
        const { route, s: at } = a.track[Math.floor(a.done) - a.track[0].n].pilot;
        // Where it goes at the next crossing; the two halves of an avenue that is crossed are one. Those still far from it may change their lane.
        let turn = 0;
        for (let k = 1, on = 0; k < route.length && on < 35 && !turn; k++) {
          turn = route[k].turn;
          on += Math.abs(route[k].path.at[route[k].to] - route[k].path.at[route[k].from]);
        }
        const near = Math.abs(route[0].path.at[route[0].to] - at) < 50;
        if (mark.kind === 7) inBusLane++;
        else if (near && LETS[mark.kind].includes(turn)) asTold++;
        else if (near) otherwise++;
      }
      for (const b of grid.around(a.x, a.z) as Iterable<Agent>) {
        if (b.rank <= a.rank || !overlap(a, b)) continue;
        const k = `${a.rank}_${b.rank}`;
        if (t - (touching.get(k) ?? -9) > 1) crashes++;
        touching.set(k, t);
      }
    }
  }
  const on = cars.agents.filter(a => a.path).length;
  console.log(`${name.padEnd(15)} машин ${on}, едут ${Math.round((100 * moving) / total)}%, столкновений ${crashes}, в стенах и гаражах ${rammed.size}, кадров с наездом на человека ${hurt}, на красный ${red}, не по стрелке ${otherwise} из ${asTold + otherwise}, по полосе автобусов ${inBusLane}, у линии ${bumpers.length} раз в ${bumpers.length ? (bumpers.sort((p, q) => p - q)[bumpers.length >> 1]).toFixed(1) : '-'} м от неё (${(bumpers[0] ?? 0).toFixed(1)}..${(bumpers.at(-1) ?? 0).toFixed(1)}), стояли дольше 40 с ${stuck.size} (самое долгое ${Math.round(worst)} с), растворились в пробке ${vanished}, остановились у обочины ${served} из ${halts.length}, исчезли или возникли на виду ${jumps}, скачков по высоте больше 0,3 м за кадр ${falls} (самый большой ${deepest.toFixed(2)} м); с целью ${Math.round((100 * aimed) / total)}%, доехали ${arrived}, стоят у цели в среднем ${Math.round(waiting / samples)}, путь длиннее кратчайшего в ${(ratios.reduce((x, y) => x + y, 0) / ratios.length).toFixed(2)} раза, кружат ${circling.size}; людей ${people.agents.filter(a => a.path).length}; ${(spent / (seconds / STEP)).toFixed(2)} мс на кадр, из них процессор ${(busy / (seconds / STEP)).toFixed(2)}`);
}
