// Three minutes of the streets without a picture: jams, collisions, red lights run, people stuck. Usage: node scripts/check-traffic.ts [minutes]
import { readFileSync } from 'node:fs';
import { makePath, Network } from '../engine/traffic/net.ts';
import { type Agent, Crowd, Neighbours, Signals, signalState } from '../engine/traffic/traffic.ts';
import { type Cell, cellOrigin, type Transport } from '../engine/types.ts';

/** Kinds of places, not favourite views: a big junction, the centre, the old town, a sleeping district, an interchange. */
const PLACES: [name: string, x: number, z: number][] = [['проспект', 104, -611], ['центр', 4, 25], ['старый город', -3613, -1646], ['спальный район', -7200, 3500], ['развязка', -1500, 4700]];
const STEP = 1 / 30;
const read = <T>(name: string) => JSON.parse(readFileSync(new URL(`../public/city/${name}.json`, import.meta.url), 'utf8')) as T;
const seeded = (n: number) => () => ((n = (n * 48271) % 2147483647) / 2147483647);

const transport = read<Transport>('transport');
const overview = read<Record<string, Cell>>('overview');

/** Do two cars, seen from above, cover each other by more than a hand's breadth? */
function overlap(a: Agent, b: Agent) {
  if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2) return false;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const corners = (c: Agent) => { const [l, w] = [2.1 + (c.long ?? 0), 0.8]; const [f, s] = [Math.cos(c.heading), Math.sin(c.heading)]; return { l, w, f, s }; };
  const [p, q] = [corners(a), corners(b)];
  for (const [ux, uz] of [[p.f, p.s], [-p.s, p.f], [q.f, q.s], [-q.s, q.f]]) {
    const reach = [p, q].reduce((sum, c) => sum + c.l * Math.abs(c.f * ux + c.s * uz) + c.w * Math.abs(-c.s * ux + c.f * uz), 0);
    if (Math.abs(dx * ux + dz * uz) > reach - 0.1) return false;
  }
  return true;
}

const seconds = Number(process.argv[2] ?? 3) * 60;
for (const [name, x, z] of PLACES) {
  const roads = new Network();
  const walks = new Network();
  for (const [key, cell] of Object.entries(overview)) {
    const [ox, oz] = cellOrigin(key);
    if (Math.abs(ox + 500 - x) > 2000 || Math.abs(oz + 500 - z) > 2000) continue;
    for (const source of [cell, ...(Math.abs(ox + 500 - x) < 1200 && Math.abs(oz + 500 - z) < 1200 ? [read<Cell>(key)] : [])]) {
      for (const r of source.roads) if (r.c < 2) roads.add(makePath(r.p, [ox, oz], r.w / 10, !!r.o, false, r.y));
      for (const r of source.roads) if (r.c === 3) walks.add(makePath(r.p, [ox, oz], r.w / 10, false, false, r.y));
    }
  }
  const signals = new Signals(transport.signals);
  const random = seeded(7);
  const cars = new Crowd(roads, 'car', 1100, random);
  cars.agents.forEach((a, i) => i % 9 === 4 && (a.long = 1.3));
  const people = new Crowd(walks, 'foot', 220, random);
  cars.active = 330;
  const touching = new Map<string, number>();
  const still = new Map<Agent, number>();
  const stuck = new Set<Agent>();
  let [crashes, red, vanished, worst, moving, samples, jumps] = [0, 0, 0, 0, 0, 0, 0];
  const before = new Map<Agent, { x: number; z: number; waited: number }>();
  const began = performance.now();
  for (let t = 0; t < seconds; t += STEP) {
    const near = new Neighbours();
    for (const a of cars.agents) if (a.path) near.add(a);
    for (const a of people.agents) if (a.path) near.add(a);
    for (const a of cars.agents) if (a.path) before.set(a, { x: a.x, z: a.z, waited: a.waited });
    cars.update(STEP, x, z, 500, near, a => signals.ahead(a, t));
    people.update(STEP, x, z, 160, near, a => signals.kerb(a, t));
    const seen = cars.agents.filter(a => a.path);
    for (const [a, was] of before) {
      if (!a.path || Math.hypot(a.x - was.x, a.z - was.z) > 3) {
        if (was.waited > 40) vanished++;
        else if (a.path && Math.hypot(was.x - x, was.z - z) < 450) jumps++;
      }
    }
    before.clear();
    if (t < 10 || Math.round(t / STEP) % 6) continue; // let it settle, then look five times a second
    samples++;
    const grid = new Neighbours(12);
    for (const a of seen) grid.add(a);
    for (const a of seen) {
      if (a.speed > 0.3) moving++;
      const waits = a.speed < 0.3 ? (still.get(a) ?? 0) + STEP * 6 : 0;
      still.set(a, waits);
      worst = Math.max(worst, waits);
      if (waits > 40) stuck.add(a);
      // It was still short of the line a moment ago and now drives over it against the light.
      if (!cars.urgent(a) && a.speed > 2 && signalState(t, Math.abs(Math.cos(a.heading)) > Math.abs(Math.sin(a.heading))) === 0) {
        const ahead = signals.ahead(a, t);
        if (ahead < 5.6) red++;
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
  console.log(`${name.padEnd(15)} машин ${on}, едут ${Math.round((100 * moving) / samples / Math.max(1, on))}%, столкновений ${crashes}, на красный ${red}, стояли дольше 40 с ${stuck.size} (самое долгое ${Math.round(worst)} с), растворились в пробке ${vanished}, прыгнули ${jumps}; людей ${people.agents.filter(a => a.path).length}; ${((performance.now() - began) / (seconds / STEP)).toFixed(2)} мс на кадр`);
}
