import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { boxes, Driving, goesFirst } from './driving.ts';
import { planeAt } from './flights.ts';
import { along, makePath, Network, type Path } from './net.ts';
import { type Cell, cellOrigin } from '../types.ts';
import { sizeFor } from './cars.ts';
import { ARROW, LETS, type Mark } from './lanes.ts';
import { lightAt, Signals } from './lights.ts';
import { type Agent, Crowd, footing, nearestOn, Neighbours, Service } from './traffic.ts';

const seeded = () => {
  let n = 7;
  return () => ((n = (n * 48271) % 2147483647) / 2147483647);
};
const road = (p: number[], oneway = false, width = 14) => makePath(p.map(v => v * 10), [0, 0], width, oneway, true);
function grid(oneway = false) {
  const net = new Network();
  net.add(road([0, 0, 200, 0], oneway));
  net.add(road([200, 0, 200, 200], oneway));
  net.add(road([200, 200, 0, 200], oneway));
  net.add(road([0, 200, 0, 0], oneway));
  return net;
}

test('cars keep to the road, on the right, and never drive a one-way street backwards', () => {
  const cars = new Crowd(grid(true), 'car', 20, seeded());
  for (let i = 0; i < 2000; i++) {
    cars.update(0.05, 100, 100, 300);
    for (const a of cars.agents) assert.ok(!a.path || a.dir === 1);
  }
  const twoWay = new Network();
  twoWay.add(road([0, 0, 5000, 0]));
  const lane = new Crowd(twoWay, 'car', 30, seeded());
  for (let i = 0; i < 100; i++) lane.update(0.05, 2500, 0, 1000);
  // Driving east (+x), the right-hand side is south (+z).
  for (const a of lane.agents) assert.ok(a.dir * a.z > 0 && Math.abs(a.z) < 7);
});

test('a car stops behind another instead of driving through it', () => {
  const net = new Network();
  net.add(road([0, 0, 1000, 0], true, 3));
  const cars = new Crowd(net, 'car', 1, seeded());
  cars.update(0.05, 300, 0, 60);
  const parked = { x: 400, z: 0, heading: 0, speed: 0 };
  for (let i = 0; i < 300; i++) {
    const near = new Neighbours();
    near.add(parked);
    cars.update(0.05, 200, 0, 400, near);
  }
  assert.ok(cars.agents[0].x < 396 && cars.agents[0].x > 385, String(cars.agents[0].x));
});

test('nobody appears on top of the visitor, who would be stuck in them', () => {
  const net = new Network();
  net.add(road([0, 0, 400, 0], true, 10));
  const cars = new Crowd(net, 'car', 30, seeded()), visitor = { x: 200, z: 0, heading: 0, speed: 0 };
  let came = 0;
  for (let round = 0; round < 60; round++) {
    cars.clear(visitor, 1000);
    const near = new Neighbours();
    near.add(visitor);
    cars.update(0.05, 200, 0, 300, near);
    for (const a of cars.agents) if (a.path) {
      came++;
      assert.ok(Math.hypot(a.x - visitor.x, a.z - visitor.z) > 8.5, `${Math.hypot(a.x - visitor.x, a.z - visitor.z).toFixed(1)} m from the visitor`);
    }
  }
  assert.ok(came > 300, `${came}`);
});

test('pedestrians walk beside the road, not on it', () => {
  const people = new Crowd(grid(), 'foot', 20, seeded());
  for (let i = 0; i < 40; i++) people.update(0.1, 100, 100, 300);
  const out = people.agents.filter(a => a.path);
  assert.ok(out.length > 10);
  for (const a of out) assert.ok(Math.abs(a.offset) >= 7.4);
});

test('agents survive their road being unloaded', () => {
  const net = grid();
  const cars = new Crowd(net, 'car', 5, seeded());
  cars.update(0.1, 100, 100, 300);
  for (const p of [...net.paths]) net.remove(p);
  cars.refresh();
  cars.update(0.1, 100, 100, 300);
  assert.ok(cars.agents.every(a => a.path === null));
});

test('a service waits at stops and keeps its interval', () => {
  const s = new Service(road([0, 0, 1000, 0]), [500], 10, 20, 60);
  assert.deepEqual(s.positions(55), [500, 950]);
  assert.deepEqual(s.positions(0), [0, 500, 1000]);
  assert.equal(s.duration, 140);
  assert.equal(Math.round(nearestOn(s.path, 300, 40).s), 300);
  assert.equal(along(s.path, 250).x, 250);
});

test('planes land and take off into the wind and touch the runway', () => {
  const runway: [number, number, number, number] = [0, 0, 4000, 0];
  const fromEast = planeAt(runway, 0, 60, 90)!;
  assert.ok(Math.cos(fromEast.heading) > 0.99 && fromEast.y > 100 && fromEast.x < 0);
  assert.ok(Math.cos(planeAt(runway, 0, 60, 270)!.heading) < -0.99);
  assert.equal(planeAt(runway, 0, 135, 90)!.y, 0);
  assert.equal(planeAt(runway, 0, 160, 90)!.y, 0, 'take-off run');
  assert.ok(planeAt(runway, 0, 220, 90)!.y > 200, 'climbing');
});

test('at a busy crossroads cars never drive through each other, and traffic keeps moving', () => {
  const net = new Network();
  for (const [x, z] of [[-150, 0], [150, 0], [0, -150], [0, 150]]) net.add(road([0, 0, x, z]));
  const cars = new Crowd(net, 'car', 14, seeded());
  let closest = Infinity;
  let moved = 0;
  for (let i = 0; i < 4000; i++) {
    const near = new Neighbours();
    for (const a of cars.agents) if (a.path) near.add(a);
    cars.update(0.033, 0, 0, 170, near);
    const out = cars.agents.filter(a => a.path);
    moved += out.reduce((sum, a) => sum + a.speed, 0) / out.length;
    if (i > 100) for (const a of out) for (const b of out) if (a !== b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
  }
  assert.ok(closest > 1.7, `cars came within ${closest} m of each other`);
  assert.ok(moved / 4000 > 2, `average speed ${moved / 4000} m/s`);
});

test('people keep out of each other', () => {
  const net = new Network();
  net.add(road([0, 0, 60, 0]));
  const people = new Crowd(net, 'foot', 400, seeded());
  for (let i = 0; i < 300; i++) {
    const near = new Neighbours(2);
    for (const a of people.agents) if (a.path) near.add(a);
    people.update(0.033, 30, 0, 60, near);
  }
  let touching = 0;
  const out = people.agents.filter(a => a.path);
  assert.ok(out.length > 0 && out.length < 10, 'a short street stays uncrowded');
  for (const a of out) for (const b of out) if (a.rank < b.rank && Math.hypot(a.x - b.x, a.z - b.z) < 0.4) touching++;
  assert.ok(touching <= 1, `${touching} pairs overlap`);
});

test('a car keeps a longer gap to a lorry than to another car', () => {
  const gap = (long?: number) => {
    const me = { x: 0, z: 0, heading: 0, speed: 5, rank: 1 } as Agent;
    const near = new Neighbours();
    near.add(me);
    near.add({ x: 9, z: 0, heading: 0, speed: 0, rank: 2, long });
    return near.gap(me);
  };
  assert.equal(gap(), 9);
  assert.equal(gap(1.3), 7.7);
});

test('a car drives round a corner in an arc: it moves the way it points and never jumps', () => {
  const net = new Network();
  net.add(road([0, 0, 100, 0], true, 7));
  net.add(road([100, 0, 100, 100], true, 7));
  const cars = new Crowd(net, 'car', 1, seeded());
  cars.update(0.03, 60, 0, 60);
  let last = { ...cars.agents[0] };
  let arrived = false;
  for (let i = 0; i < 1500 && cars.agents[0].path; i++) {
    cars.update(0.03, 60, 0, 300);
    const a = cars.agents[0];
    const moved = Math.hypot(a.x - last.x, a.z - last.z);
    if (a.path && moved > 0.01 && moved < 5) {
      const sideways = Math.abs((a.z - last.z) * Math.cos(a.heading) - (a.x - last.x) * Math.sin(a.heading));
      assert.ok(sideways < 0.02, `slid ${sideways} m`);
    }
    arrived ||= a.z > 60 && Math.abs(a.x - 100) < 3.6;
    last = { ...a };
  }
  assert.ok(arrived);
});

test('a car on a ramp is as high as the road under it, also behind the top', () => {
  const ramp = makePath([0, 0, 2000, 0, 2200, 0, 2400, 0, 6000, 0], [0, 0], 14, true, false, [0, 0, 28, 0, 0]);
  const net = new Network();
  net.add(ramp);
  const cars = new Crowd(net, 'car', 10, seeded());
  let highest = 0;
  for (let i = 0; i < 600; i++) {
    cars.update(0.05, 300, 0, 400);
    for (const a of cars.agents) if (a.path) {
      highest = Math.max(highest, a.y!);
      assert.ok(Math.abs(a.y! - along(ramp, a.x).y) < 0.15, `${a.y} at ${a.x}`);
    }
  }
  assert.ok(highest > 2.5, 'some went over it');
});

test('a car on a ring of crossings with no way out does not claim road for ever', () => {
  const net = new Network();
  const at = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r];
  const corners = Array.from({ length: 9 }, (_, i) => ((i % 8) * Math.PI) / 4);
  net.add(road(corners.flatMap(a => at(a, 8)), true, 3.6));
  for (const a of corners.slice(0, 8)) net.add(road([...at(a, 8), ...at(a, 40)], false, 3.6)); // dead ends, which nobody turns into
  const cars = new Crowd(net, 'car', 3, seeded());
  for (let i = 0; i < 200; i++) cars.update(0.05, 0, 0, 100);
  assert.ok(cars.agents.every(a => a.track.length < 400));
});

test('one stays on the level one is on, and falls neither off a bridge nor into an underpass', () => {
  const deck = (y: number[], cover?: number[]) => ({ path: makePath([0, 0, 1000, 0], [0, 0], 8, false, false, y), cover });
  assert.equal(footing([deck([60, 60])], 50, 0, 6)!.y, 6);
  assert.equal(footing([deck([60, 60])], 50, 0, 0)!.y, 0, 'under the bridge');
  assert.equal(footing([deck([60, 60])], 50, 9, 6), null, 'over the parapet');
  assert.equal(footing([deck([-58, -58])], 50, 0, 0), null, 'into the cutting');
  assert.equal(footing([deck([-58, -58], [400, 600])], 50, 0, 0)!.y, 0, 'over the ceiling');
  assert.ok(footing([deck([0, -58])], 10, 0, 0)!.y < 0, 'down the ramp');
});

test('people wait at the kerb while cars may go, and never stop in the middle of the road', () => {
  const lights = new Signals([], [103, 0, 0, 140, 0]); // the road runs east, 14 m wide, and has green from the beginning of the cycle
  const walker = { x: 103, z: -8, heading: Math.PI / 2, speed: 1 };
  assert.ok(Math.abs(lights.kerb(walker, 10) - 1) < 1e-9);
  assert.equal(lights.kerb(walker, 40), Infinity, 'the cars stand');
  assert.equal(lights.kerb({ ...walker, z: -3 }, 10), Infinity, 'already on the road');
  assert.equal(lights.kerb({ ...walker, heading: 0 }, 10), Infinity, 'walking along it');
  const net = new Network();
  net.add(makePath([1030, -300, 1030, 300], [0, 0], 2));
  const people = new Crowd(net, 'foot', 1, seeded());
  for (let i = 0; i < 1500; i++) {
    people.update(0.05, 103, 0, 60, undefined, a => lights.kerb(a, 10));
    const [a] = people.agents;
    if (i > 1200) assert.ok(a.speed === 0 && Math.abs(a.z) > 7, `at ${a.z}`);
  }
});

test('cars drive round a fenced place on their lane', () => {
  const net = new Network();
  net.add(road([0, 0, 300, 0], true, 7));
  const cars = new Crowd(net, 'car', 1, seeded());
  cars.obstacles = [150, 1];
  cars.update(0.03, 40, 0, 60);
  let closest = Infinity;
  for (let i = 0; i < 1200 && cars.agents[0].path; i++) {
    cars.update(0.03, 150, 0, 400);
    const [a] = cars.agents;
    if (Math.abs(a.x - 150) < 4.5) closest = Math.min(closest, Math.abs(a.z - 1));
  }
  assert.ok(closest > 4 && closest < 7, `${closest}`);
});

const FRAME = 1 / 30;
/** Lets the cars drive and reports what went wrong on the way. */
function watch(net: Network, count: number, seconds: number, radius = 200, stop?: Parameters<Crowd['update']>[5], also?: (cars: Crowd, t: number) => void) {
  const cars = new Crowd(net, 'car', count, seeded());
  let [closest, driven] = [Infinity, 0];
  for (let t = 0; t < seconds; t += FRAME) {
    cars.update(FRAME, 0, 0, radius, undefined, stop);
    const out = cars.agents.filter(a => a.path);
    driven += out.reduce((sum, a) => sum + Math.abs(a.speed) * FRAME, 0);
    for (const a of out) for (const b of out) if (a.rank < b.rank && !boxesApart(a, b)) closest = 0;
    also?.(cars, t);
  }
  return { cars, closest, driven, worst: Math.max(...cars.agents.map(a => a.waited)) };
}
const boxesApart = (a: Agent, b: Agent) => !boxes(a.x, a.z, Math.cos(a.heading), Math.sin(a.heading), 2.2, 0.85, b.x, b.z, Math.cos(b.heading), Math.sin(b.heading), 2.2, 0.85);

test('a car that somebody ran into stands there for a while, the others go round it, and then it drives on', () => {
  const net = new Network();
  net.add(road([-400, 0, 400, 0], true, 10));
  const cars = new Crowd(net, 'car', 14, seeded());
  for (let i = 0; i < 300; i++) cars.update(FRAME, 0, 0, 300);
  const hit = cars.agents.filter(a => a.path && a.x < -40).sort((a, b) => b.x - a.x)[0];
  cars.knock(hit);
  let [stood, passed, touched, waited] = [0, 0, 0, 0];
  for (let t = 0; t < 40 && hit.loose; t += FRAME) {
    const around = new Neighbours(), { x, z, heading } = hit;
    around.add({ x, z, heading, speed: 0 });
    const before = cars.agents.map(a => a.x);
    cars.update(FRAME, 0, 0, 300, around);
    if (hit.loose && hit.speed === 0) stood += FRAME;
    for (const a of cars.agents) if (a !== hit && a.path && Math.abs(a.x - before[a.rank]) < 2) {
      if (!boxesApart(a, hit)) touched++;
      waited = Math.max(waited, a.waited);
      if (before[a.rank] < hit.x && a.x >= hit.x) passed++;
    }
  }
  assert.ok(stood > 9 && stood < 22, `it stood for ${stood} s`);
  assert.ok(passed > 0 && waited < 3, `${passed} got past it, somebody waited ${waited} s`);
  assert.equal(touched, 0);
  const from = hit.x;
  for (let t = 0; t < 12; t += FRAME) cars.update(FRAME, 0, 0, 300);
  assert.ok(hit.path && !hit.rejoins && hit.x > from + 25, `it is at ${hit.x}, was at ${from}`);
});

test('on a street too narrow for two lanes cars that meet pass each other, and nobody waits for ever', () => {
  const net = new Network();
  net.add(road([-150, 0, 150, 0], false, 3.6));
  for (const x of [-150, 150]) net.add(road([x, 0, x, 80, x + Math.sign(x) * 60, 80, x + Math.sign(x) * 60, 0, x, 0], false, 3.6));
  const { closest, worst, driven } = watch(net, 12, 120, 260);
  assert.ok(closest > 0, 'they touched');
  assert.ok(worst < 30, `somebody waited ${worst} s`);
  assert.ok(driven / 12 > 300, `${driven / 12} m each`);
});

test('at a crossing of narrow streets everybody waits far enough from it for those who turn in to get round', () => {
  // A corner of a quarter in the north-west of the city, where a fire engine and a car once stood nose to nose until the evening.
  const net = new Network(), [x, z] = [-7434, 3769], street = (...p: number[]) => net.add(road(p.map((v, i) => v - (i % 2 ? z : x)), false, 3.6));
  street(-7314, 3719, -7427, 3766, -7434, 3769, -7439, 3776, -7456, 3791, -7477, 3806, -7519, 3838);
  street(-7383, 3838, -7406, 3809, -7410, 3800, -7434, 3769);
  street(-7434, 3769, -7458, 3746, -7462, 3741, -7475, 3742, -7539, 3787);
  street(-7427, 3766, -7435, 3755, -7453, 3728, -7470, 3704, -7483, 3678);
  for (const p of [[-7314, 3719, -7300, 3640, -7483, 3640, -7483, 3678], [-7519, 3838, -7519, 3860, -7383, 3860, -7383, 3838], [-7539, 3787, -7570, 3838, -7519, 3838], [-7483, 3678, -7539, 3700, -7539, 3787], [-7383, 3838, -7300, 3838, -7314, 3719]]) net.add(road(p.map((v, i) => v - (i % 2 ? z : x)), false, 7));
  let [longest, round, bent] = [0, 0, 0];
  const cars = new Crowd(net, 'car', 30, seeded());
  cars.agents.forEach((a, i) => Object.assign(a, sizeFor(i, cars.urgent(a))));
  for (let t = 0; t < 400; t += FRAME) {
    cars.update(FRAME, 0, 0, 260);
    for (const a of cars.agents) if (a.path) {
      longest = Math.max(longest, a.waited);
      if (Math.hypot(a.x, a.z) < 9 && a.speed > 1) round++;
      // Where it means to stand the way is straight for its own length and four metres more, ahead and behind.
      const at = a.track[a.taken - a.track[0].n];
      if (at.free && a.past.length) for (const p of a.track) if (Math.abs(p.n - at.n) < 2.3 + (a.long ?? 0) + 4 && p.fx * at.fx + p.fz * at.fz < 0.9) bent++;
    }
  }
  assert.equal(bent, 0, 'the nose or the tail in a bend');
  assert.ok(round > 3000, `${round} frames of somebody going round`);
  assert.ok(longest < 50, `somebody stood for ${longest.toFixed(0)} s`);
});

test('nobody stops on a crossing, and a queue does not lock it', () => {
  const net = new Network();
  const at = [-60, 0, 60];
  for (const v of at) {
    net.add(road([-120, v, ...at.flatMap(x => [x, v]), 120, v], false, 7));
    net.add(road([v, -120, ...at.flatMap(z => [v, z]), v, 120], false, 7));
  }
  for (const s of [-120, 120]) net.add(road([s, -60, s, 0, s, 60], false, 7));
  let standing = 0;
  const { closest, worst } = watch(net, 30, 150, 200, undefined, (cars, t) => {
    if (t > 10) for (const a of cars.agents) if (a.path && a.waited > 3 && at.some(x => at.some(z => Math.hypot(a.x - x, a.z - z) < 3))) standing++;
  });
  assert.ok(closest > 0);
  assert.ok(standing < 60, `${standing} frames on a crossing`);
  assert.ok(worst < 40, `somebody waited ${worst} s`);
});

test('one who was to go first and got stuck before the crossing does not keep it empty', () => {
  const net = new Network();
  const [east, north] = [road([-200, 0, 0, 0, 200, 0], true, 3.4), road([0, 200, 0, 0, 0, -200], true, 3.4)];
  net.add(east);
  net.add(north);
  const driving = new Driving(net, seeded());
  const [first, second] = new Crowd(net, 'car', 2, seeded()).agents;
  assert.ok(driving.appear(first, east, 1, 150) && driving.appear(second, north, 1, 40));
  let [stuck, through, last] = [Infinity, Infinity, -Infinity];
  for (let t = 0, body = null; t < 60 && through === Infinity; t += 0.05) {
    // It has taken its way over the crossing when somebody stops right before it.
    if (!body && first.track.some(p => p.state === 'taken' && p.x > 0)) [body, stuck] = [{ x: first.x + 9, z: first.z, heading: 0, speed: 0 }, t];
    for (const a of [first, second]) driving.drive(a, 0.05, undefined, false, body ? [body] : []);
    if (second.z < -6) through = t;
    assert.ok(first.x >= last, `it leapt back from ${last} to ${first.x}`);
    last = first.x;
  }
  assert.ok(stuck < 20 && first.x < -8, `the first stands at ${first.x}`);
  assert.ok(through - stuck < 16, `the second got through ${through - stuck} s later`);
});

test('where a road divides into two one-way ones, those who meet pass each other', () => {
  // A fork of the real map: for fifteen metres its two halves lie almost on one line. Those in the lanes next to each other stopped nose to nose there.
  const overview = JSON.parse(readFileSync(new URL('../../frontend/public/city/overview.json', import.meta.url), 'utf8')) as Record<string, Cell>;
  const net = new Network(), [x, z] = [2455, -973];
  const paths = ['2_-1', '2_-2'].flatMap(key => overview[key].roads.filter(r => r.c < 2).map(r => makePath(r.p, cellOrigin(key), r.w / 10, !!r.o, !!r.s, r.y)));
  for (const path of paths) net.add(path);
  const starts = (path: Path) => Math.hypot(path.p[0] - x, path.p[1] - z) < 3, ends = (path: Path) => Math.hypot(path.p.at(-2)! - x, path.p.at(-1)! - z) < 3;
  const [both, back] = [paths.find(path => !path.oneway && ends(path))!, paths.find(path => path.oneway && ends(path))!];
  assert.ok(both && back && paths.some(path => path.oneway && starts(path)), 'the fork is not there any more: take another one');
  for (const before of [18, 20, 22]) for (const ahead of [14, 18, 22, 26]) {
    const driving = new Driving(net, seeded()), [a, b] = new Crowd(net, 'car', 2, seeded()).agents;
    a.taste = b.taste = 0.21; // the left lane
    assert.ok(driving.appear(a, back, 1, back.length - before) && driving.appear(b, both, 1, both.length - ahead));
    let waited = 0;
    for (let t = 0; t < 20; t += 0.05) {
      for (const c of [a, b]) if (c.path && !driving.drive(c, 0.05, undefined, false, [])) driving.vanish(c);
      waited = Math.max(waited, a.waited, b.waited);
    }
    assert.ok(waited < 5, `${before} and ${ahead} m before the fork: one of them stood for ${waited.toFixed(0)} s`);
  }
});

test('who goes first: the main road, the oncoming before a left turn, the one from the right', () => {
  const east = { fx: 1, fz: 0, rank: 3, turn: 0 as const };
  const west = { fx: -1, fz: 0, rank: 3, turn: 0 as const };
  const north = { fx: 0, fz: -1, rank: 3, turn: 0 as const }; // comes from the right of the one going east
  assert.ok(goesFirst(west, { ...east, turn: -1 }) && !goesFirst({ ...east, turn: -1 }, west));
  assert.ok(goesFirst(north, east) && !goesFirst(east, north));
  assert.ok(goesFirst({ ...east, rank: 8 }, north), 'an avenue');
});

test('a car takes the right lane and shows where it turns well before the crossing', () => {
  const net = new Network();
  net.add(road([-200, 0, 0, 0], true, 14));
  net.add(road([0, 0, 0, 200], true, 7)); // to the right
  let [signalled, side] = [Infinity, -Infinity];
  watch(net, 6, 60, 260, undefined, cars => {
    for (const a of cars.agents) {
      if (!a.path || Math.abs(Math.sin(a.heading)) > 0.1 || a.x > -8 || a.done < 60) continue;
      if (a.turning === 1) signalled = Math.min(signalled, a.x);
      if (a.x > -20) side = Math.max(side, a.z);
    }
  });
  assert.ok(signalled < -15, `indicator on at ${signalled}`);
  assert.ok(side > 3.4, `in the lane at ${side}`);
});

test('at red a queue stands before the line, and moves off one by one', () => {
  const net = new Network();
  net.add(road([-300, 0, 300, 0], true, 3.4));
  const lights = new Signals([100, 0, 0, 34, 0]);
  let clock = 0;
  const [starts, stops]: number[][] = [[], []];
  let before: number[] = [];
  watch(net, 8, 100, 320, a => lights.ahead(a, clock), (cars, t) => {
    clock = t;
    const speeds = cars.agents.map(a => a.speed);
    if (lightAt(t, 0).shows === 0 && t % 56 > 34) for (const a of cars.agents) {
      assert.ok(!a.path || a.x < 97 || a.x > 102 || a.speed < 0.5, 'ran the red light');
      if (a.path && a.speed < 0.05 && a.x > 90 && a.x < 100) stops.push(a.x + 2.2);
    }
    if (t > 56 && t < 70) speeds.forEach((v, i) => v > 0.3 && before[i] <= 0.3 && starts.push(t));
    before = speeds;
  });
  assert.ok(starts.length > 1 && new Set(starts).size === starts.length, 'they started together');
  assert.ok(stops.length && Math.max(...stops) < 100 && Math.max(...stops) > 98, `the first bumper stands at ${Math.max(...stops)} m, the line is at 100`);
});

test('now and then the first at a light does not see that it is green: whoever is behind flashes and sounds the horn, and off they go', () => {
  const net = new Network();
  net.add(road([0, 0, 400, 0], true, 3.4));
  const lights = new Signals([100, 0, 0, 34, 0]), cars = new Crowd(net, 'car', 9, seeded());
  let [clock, greens, latest, last] = [0, 0, 0, 0];
  const woken: number[] = [];
  for (; clock < 56 * 40; clock += FRAME) {
    cars.update(FRAME, 100, 0, 320, undefined, a => lights.ahead(a, clock));
    const { shows } = lightAt(clock, 0), first = cars.agents.filter(a => a.path && a.x < 99 && a.x > 88).sort((a, b) => b.x - a.x)[0];
    if (shows !== 2) last = clock;
    else if (first && first.speed < 0.1) latest = Math.max(latest, clock - last);
    if (shows === 2 && clock - last < FRAME * 1.5) greens++;
    for (const b of cars.honks.splice(0)) {
      woken.push(clock - last);
      assert.ok(shows === 2 && b.speed < 0.5 && b.flashes > 0 && first !== b && first.x - b.x < 14, `${shows}, ${b.speed} m/s`);
    }
  }
  assert.ok(woken.length >= 2 && woken.length < greens * 0.35, `${woken.length} times in ${greens}`);
  assert.ok(woken.every(t => t > 1 && t < 2), `after ${woken.map(t => t.toFixed(1))} s`);
  assert.ok(latest > 2 && latest < 6, `the longest sleep is ${latest.toFixed(1)} s`);
  cars.agents.forEach(a => a.path && assert.ok(a.flashes < 1));
});

test('on a small ring a car takes a piece of the way ahead, and not one round after another', () => {
  // A drive round a flower bed, twenty metres from the middle: nowhere on it is the road straight.
  const ring = Array.from({ length: 33 }, (_, i) => (i * Math.PI) / 16).flatMap(a => [20 * Math.cos(a), 20 * Math.sin(a)]);
  const net = new Network();
  net.add(road(ring, false, 6));
  const cars = new Crowd(net, 'car', 3, seeded());
  let [most, gone] = [0, 0];
  for (let i = 0; i < 1200; i++) {
    cars.update(0.05, 0, 0, 300);
    for (const a of cars.agents) if (a.path) [most, gone] = [Math.max(most, a.taken - a.done), Math.max(gone, a.done)];
  }
  assert.ok(most > 0 && most < 100 && gone > 100, `${most} m taken at once, ${gone} m driven`);
});

test('a road that only leads to a dead end is left alone', () => {
  const net = grid();
  net.add(road([200, 100, 260, 100], false, 5));
  net.remove([...net.paths][1]);
  net.add(road([200, 0, 200, 100, 200, 200]));
  watch(net, 8, 60, 400, undefined, cars => cars.agents.forEach(a => assert.ok(!a.path || a.x < 215 || Math.cos(a.heading) < 0, 'went into a dead end')));
});

/** Three lanes east and a road across them at x = 100: where each car went, and from which lane. */
function sorted(marks: Mark[]) {
  const net = new Network();
  net.add(road([-200, 0, 100, 0, 300, 0], true, 10.2));
  net.add(road([100, -200, 100, 0, 100, 200], false, 7));
  const cars = new Crowd(net, 'car', 24, seeded()), seen = new Map<Agent, number>();
  cars.paint('here', marks);
  let [right, wrong, buses] = [0, 0, 0];
  for (let t = 0; t < 240; t += FRAME) {
    cars.update(FRAME, 50, 0, 260);
    for (const a of cars.agents) {
      if (!a.path || Math.abs(Math.cos(a.heading)) < 0.9) { seen.delete(a); continue; }
      if (a.x > -60 && a.x < 40 && a.z > 2) buses++;
      if (a.x < 78 || a.x > 82 || Math.cos(a.heading) < 0.9 || seen.has(a)) continue;
      const turn = a.track[Math.floor(a.done) - a.track[0].n].pilot.route[1]?.turn ?? 0, lane = Math.round(a.z / 3.4) + 1;
      seen.set(a, lane);
      if (LETS[marks.length ? marks.find(m => Math.abs(m.z - (lane - 1) * 3.4) < 1)!.kind : [ARROW.left, ARROW.ahead, ARROW.right][lane]].includes(turn)) right++;
      else wrong++;
    }
  }
  return { right, wrong, buses };
}
const arrowsAt = (kinds: number[], places: number[]) => places.flatMap(x => kinds.map((kind, lane): Mark => ({ x, z: (lane - 1) * 3.4, fx: 1, fz: 0, kind })));

test('drivers take the lane whose arrow leads where they go', () => {
  const [blind, told] = [sorted([]), sorted(arrowsAt([ARROW.left, ARROW.ahead, ARROW.right], [60, 84]))];
  assert.ok(told.right > 20 && told.wrong / told.right < 0.08, `${told.wrong} against the arrows, ${told.right} as they say`);
  assert.ok(blind.wrong / blind.right > 0.2, 'without arrows they would not have known');
});

test('the lane of the buses is left to the buses', () => {
  const marks = Array.from({ length: 12 }, (_, i): Mark => ({ x: -190 + i * 24, z: 3.4, fx: 1, fz: 0, kind: ARROW.bus }));
  const [all, without] = [sorted([]), sorted([...marks, ...arrowsAt([ARROW.leftAhead, ARROW.aheadRight], [60, 84])])];
  assert.ok(all.buses > 2000 && without.buses < all.buses / 12, `${without.buses} frames in it, ${all.buses} when it is a lane like any other`);
});

test('when the road beyond is full they wait before the line, and nobody stands on a zebra with lights, however long it takes', () => {
  const net = new Network();
  net.add(road([-200, 0, 0, 0, 250, 0], true, 3.4));
  net.add(road([0, -100, 0, 0, 0, 100], true, 3.4));
  net.add(road([-200, 0, -200, -100, 0, -100, 250, -100, 250, 0, 250, 100, 0, 100, -200, 100, -200, 0]));
  const cars = new Crowd(net, 'car', 40, seeded()), around = new Neighbours();
  // The line at -16, zebras on both sides of the crossing, and something that blocks the road forty metres behind it.
  cars.keepFree([-12, 0, 0, 34, 0, 12, 0, 0, 34, 0], [-16, 0, 0, 34, 0]);
  around.add({ x: 44, z: 0, heading: 0, speed: 0 });
  const stood = new Map<Agent, number>();
  let [inTheWay, before] = [0, 0];
  for (let t = 0; t < 90; t += FRAME) {
    cars.update(FRAME, -60, 0, 220, around);
    for (const a of cars.agents) {
      const still = a.path && a.speed < 0.05 && Math.abs(a.z) < 1 && Math.cos(a.heading) > 0.9 ? (stood.get(a) ?? 0) + FRAME : 0;
      stood.set(a, still);
      if (still < 2) continue;
      // From the front bumper over the line to the tail off the zebra, and the zebra on the other side.
      if ((a.x > -17.4 && a.x < -7.8) || (a.x > 7.8 && a.x < 16)) inTheWay++;
      if (a.x > -23 && a.x < -17.4) before++;
    }
  }
  assert.ok(before > 200, `${before} frames before the line`);
  assert.equal(inTheWay, 0);
});

test('a car that somebody at the kerb waves down pulls over to them from whatever lane, waits until they are in, and nobody runs into it', () => {
  const net = new Network();
  net.add(road([-400, 0, 0, 0, 400, 0], false, 20));
  net.add(road([0, -100, 0, 0, 0, 100], false, 7));
  net.add(road([-400, 0, -400, -100, 0, -100, 400, -100, 400, 0, 400, 100, 0, 100, -400, 100, -400, 0], false, 7));
  const cars = new Crowd(net, 'car', 26, seeded());
  for (let t = 0; t < 20; t += FRAME) cars.update(FRAME, 0, 0, 330);
  const place = cars.kerb(-90, 14)!;
  assert.ok(Math.abs(place.x + 90) < 0.1 && Math.abs(place.z - 10.6) < 0.1 && Math.abs(place.heading) < 1e-9, 'a step from the edge, on the side of those who drive east');
  assert.equal(cars.kerb(-90, 24), null, 'too far from the road');
  assert.equal(cars.kerb(-90, 6), null, 'on the road');
  assert.equal(cars.kerb(-20, 14), null, 'right before the crossing');
  const lanes = new Set<number>();
  let [came, waited] = [0, 0];
  for (let t = 0; t < 400; t += FRAME) {
    let halt = cars.agents.find(a => a.halt)?.halt ?? null;
    if (!halt && (halt = cars.call(place))) {
      lanes.add(Math.round(halt.car.pilot.offset));
      assert.ok(Math.hypot(halt.car.x + 90, halt.car.z) > 45);
      assert.equal(cars.kerb(-85, 14), null, 'one at a time');
    }
    const stood = halt?.stood ?? 0;
    cars.update(FRAME, 0, 0, 330);
    if (halt && stood > 6) {
      if (!halt.over) {
        came++;
        // The front window is beside them, and they are beside the car, not under it.
        assert.ok(Math.abs(halt.car.x + 90 + 0.45) < 0.9 && 10.6 - halt.car.z > 1.2 && 10.6 - halt.car.z < 2.4 && Math.cos(halt.car.heading) > 0.999, `at ${halt.car.x}, ${halt.car.z}, looking ${halt.car.heading}`);
      }
      halt.over = true;
    }
    const on = cars.agents.filter(a => a.path);
    for (const a of on) {
      waited = Math.max(waited, a.waited);
      for (const b of on) assert.ok(b.rank <= a.rank || boxesApart(a, b), 'a collision');
    }
  }
  assert.ok(came >= 6 && lanes.size > 1, `${came} came, from lanes ${[...lanes]}`);
  assert.ok(waited < 40, `somebody stood for ${waited} s`);
});

test('cars come and go only far from the viewer', () => {
  const net = new Network();
  for (const [x, z] of [[-600, 0], [600, 0], [0, -600], [0, 600]]) net.add(road([0, 0, x, z]));
  const was = new Map<Agent, boolean>();
  watch(net, 20, 90, 300, undefined, (cars, t) => {
    for (const a of cars.agents) {
      if (t > 5 && was.get(a) !== !!a.path) assert.ok(Math.hypot(a.x, a.z) > 240, `at ${Math.hypot(a.x, a.z)} m`);
      was.set(a, !!a.path);
    }
  });
});
