import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Building, Cell, Transport } from '../types.ts';
import { Kind } from '../types.ts';
import { makePath, Network } from '../traffic/net.ts';
import { Crowd, seeded } from '../traffic/traffic.ts';
import { type Eye, Walkers } from './walkers.ts';
import { LANE, PAVED, ROAD, WALL, Ways } from './ways.ts';

const block = (x: number, z: number, more: Partial<Building> = {}): Building => ({ p: [x, z, x + 300, z, x + 300, z + 120, x, z + 120], h: 150, k: Kind.block, ...more });
/**
 * An avenue from west to east with a pavement on both sides and one zebra at x = 200 m; a lane goes south from it at x = 100 m.
 * Homes stand south of the avenue, a school north of it.
 */
const cell = {
  roads: [{ p: [0, 2000, 4000, 2000], w: 140, c: 1, s: 1 }, { p: [1000, 2000, 1000, 3500], w: 36, c: 0 }],
  pavements: [[0, 2082, 970, 2082], [1030, 2082, 1985, 2082], [2015, 2082, 4000, 2082], [0, 1918, 1985, 1918], [2015, 1918, 4000, 1918]],
  crossings: [2000, 2000, 0, 140],
  buildings: [block(1200, 2250), block(1700, 2250), block(1200, 2600), block(2600, 1600, { n: 'Школа №1', k: Kind.public })],
  trees: [1500, 2130], parked: [1034, 2400, 90], lamps: [], fences: [], waterways: [], areas: [],
} as unknown as Cell;
const quarter = { ox: 0, oz: 0, cell };

const ways = new Ways(200, 200, 180);
for (const _ of ways.build([quarter], () => {}, []));
ways.settle();
const nearest = (x: number, z: number) => ways.around(x, z, 12)[0];
const line = (nodes: number[]) => nodes.flatMap(n => [ways.xs[n], ways.zs[n], ways.ys[n]]);

test('the plan knows what is street, pavement and wall', () => {
  assert.deepEqual([ways.ground.at(150, 200), ways.ground.at(100, 260), ways.ground.at(150, 208.2), ways.ground.at(130, 230)], [ROAD, LANE, PAVED, WALL]);
});

test('an avenue is crossed on the zebra, however far it is', () => {
  const way = ways.way(line(ways.find(nearest(130, 191.8), nearest(130, 208.2))!));
  assert.deepEqual(way.crossings.map(c => c.main), [true]);
  const { p } = way.path;
  for (let i = 2; i < p.length; i += 2) if ((p[i - 1] - 200) * (p[i + 1] - 200) <= 0) assert.ok(Math.abs(p[i] - 200) < 3 && Math.abs(p[i - 2] - 200) < 3);
});

test('a lane is crossed straight and people keep to its edge', () => {
  const nodes = ways.find(nearest(98, 330), nearest(102, 330))!;
  const way = ways.way(line(nodes));
  assert.ok(way.path.length < 40 && way.crossings.length === 1 && !way.crossings[0].main);
  assert.ok(way.crossings[0].to - way.crossings[0].from < 5.5);
});

test('no way is longer than the shortest one by more than a quarter', () => {
  // The same search with plain metres.
  const plain = (a: number, b: number) => {
    const far = new Float64Array(ways.xs.length).fill(Infinity);
    far[a] = 0;
    for (let changed = true; changed; ) {
      changed = false;
      ways.links.forEach((links, i) => {
        for (let k = 0; k < links.length; k += 2) {
          const d = far[i] + Math.hypot(ways.xs[links[k]] - ways.xs[i], ways.zs[links[k]] - ways.zs[i]);
          if (d < far[links[k]] - 1e-9) [far[links[k]], changed] = [d, true];
        }
      });
    }
    return far[b];
  };
  for (let i = 0; i < 12; i++) {
    const [a, b] = [(i * 7919) % ways.xs.length, (i * 104729 + 5) % ways.xs.length];
    const nodes = ways.find(a, b);
    if (!nodes) continue;
    const length = nodes.reduce((sum, n, k) => (k ? sum + Math.hypot(ways.xs[n] - ways.xs[nodes[k - 1]], ways.zs[n] - ways.zs[nodes[k - 1]]) : 0), 0);
    assert.ok(length <= plain(a, b) * 1.25 + 1e-6);
  }
});

test('pupils leave their homes, walk round a kiosk, pass a car that waits for them, and go in at the school', () => {
  const people = new Walkers(60);
  people.set('0_0', quarter);
  // A kiosk takes most of the pavement they walk along.
  const kiosk = { x: 170, z: 208.6, angle: -Math.PI / 2, edges: [-1, 1, -1.3, 1.3] as [number, number, number, number] };
  people.dress('0_0', { things: [kiosk], walls: [], gates: [] });
  // It has turned halfway over the zebra and stands.
  const car = { x: 202, z: 205, heading: (-3 * Math.PI) / 4, speed: 0 };
  const eye: Eye = { x: 200, z: 200, clock: 7.6 * 3600, month: 10, rest: false };
  let [pupils, came, crossed] = [0, 0, 0];
  let before = new Map<number, { x: number; z: number }>();
  for (let t = 0; t < 420; t += 0.1) {
    eye.clock += 0.1;
    people.update(0.1, eye, 160, { signals: null, cars: [car], buses: [] }, 20);
    const now = new Map(people.agents.map(w => [w.id, w]));
    if (!before.size) for (const w of now.values()) assert.ok(Math.abs(w.z - 200) > 6.7, 'met in the middle of the road');
    if (t > 5) {
      for (const [id, w] of now) if (!before.has(id)) assert.ok(people.area!.ways.ground.at(w.x, w.z) === WALL || Math.hypot(w.x - 200, w.z - 200) > 160, 'out of nowhere');
      for (const [id, p] of before) if (!now.has(id) && p.x > 258 && p.x < 292 && p.z < 175) came++;
    }
    for (const w of now.values()) {
      if (w.who === 'schoolchild' && w.errand.to === 'school') pupils++;
      if (before.get(w.id)?.z! > 200 && w.z <= 200) crossed++;
      const deep = Math.abs(w.z - 200) < 6.7;
      assert.ok(!deep || Math.abs(w.x - 200) < 3.2, `on the avenue at ${w.x}, ${w.z}`);
      assert.ok(Math.abs(w.x - kiosk.x) > 1.3 || Math.abs(w.z - kiosk.z) > 0.95, `through the kiosk at ${w.x}, ${w.z}`);
    }
    before = new Map([...now].map(([id, w]) => [id, { x: w.x, z: w.z }]));
  }
  assert.ok(pupils > 0 && came > 3 && crossed > 20, `${came} came, ${crossed} crossed`);
});

test('guests of an occasion come, stand around and are told of in its words', () => {
  const people = new Walkers(60);
  people.set('0_0', quarter);
  people.learn({ occasions: [{ x: 150, z: 245, from: 18, to: 22, guests: 12, who: ['clerk', 'pensioner'], stand: 'crowd', walk: 'party', words: ['на свадьбу', 'на свадьбе', 'со свадьбы'] }] });
  const eye: Eye = { x: 200, z: 200, clock: 17.45 * 3600, month: 10, rest: false };
  let coming = false;
  for (let t = 0; t < 2700; t += 0.1) {
    eye.clock += 0.1;
    people.update(0.1, eye, 160, { signals: null, cars: [], buses: [] }, 20);
    coming ||= people.agents.some(w => /на свадьбу/.test(people.about(w).text));
  }
  const guests = people.agents.filter(w => w.end.event && w.doing === 'stay');
  assert.ok(coming && guests.length >= 8, `${guests.length} came`);
  assert.equal(people.about(guests[0]).text, 'На свадьбе');
  guests.forEach((a, i) => guests.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.post.x - b.post.x, a.post.z - b.post.z) > 0.4)));
});

test('guests of a feast indoors go in at the door of its hall, and come out when it is over', () => {
  const people = new Walkers(60);
  // The hall stands north of the avenue and looks at it.
  const hall = { name: 'Зал', clear: [[275, 166, 8]] as [number, number, number][], face: [0, 1] as const };
  people.atlas.sights = [hall];
  people.set('0_0', { ...quarter, cell: { ...cell, buildings: [...cell.buildings.slice(0, 3), block(2600, 1600, { k: Kind.public })] } });
  people.learn({ occasions: [{ x: 275, z: 166, from: 18, to: 18.5, guests: 20, who: ['clerk', 'parent'], stand: 'crowd', walk: 'party', inside: true, words: ['на свадьбу', 'на свадьбе', 'со свадьбы'] }] });
  const eye: Eye = { x: 200, z: 200, clock: 17.45 * 3600, month: 10, rest: false };
  const seen = { to: new Set<number>(), from: new Set<number>(), early: 0, standing: 0 };
  for (let t = 0; t < 4500; t += 0.1) {
    eye.clock += 0.1;
    people.update(0.1, eye, 160, { signals: null, cars: [], buses: [] }, 20);
    for (const w of people.agents) {
      if (w.errand.to === 'event') seen.to.add(w.id);
      if (w.errand.from === 'event') { seen.from.add(w.id); if (eye.clock < 18.2 * 3600) seen.early++; }
      if (w.end.event && w.doing === 'stay') seen.standing++;
    }
  }
  assert.ok(seen.to.size >= 8 && seen.from.size >= 4, `${seen.to.size} came, ${seen.from.size} left`);
  assert.equal(seen.early + seen.standing, 0, 'nobody leaves before the end or waits outside');
});

test('guests climb the steps to the door where the hosts stand', () => {
  const people = new Walkers(60);
  people.atlas.sights = [{ name: 'Зал', clear: [[275, 166, 8]] as [number, number, number][], face: [0, 1] as const }];
  const hall = block(2600, 1600, { k: Kind.public }), wall = Math.max(...hall.p.filter((_, i) => i % 2)) / 10;
  people.set('0_0', { ...quarter, cell: { ...cell, buildings: [...cell.buildings.slice(0, 3), hall] } });
  // A landing three metres deep and five steps of 0.4 m, all along the front; the third one is as high as a knee.
  const floor = (_: number, z: number) => (z < wall ? 0 : Math.max(0, Math.min(0.9, Math.ceil((wall + 5 - z) / 0.4) * 0.18)));
  const knee = Array.from({ length: 60 }, (_, i) => [260 + i / 2, wall + 3.8]).flat();
  people.block([275, 166], () => knee, { hosts: [{ x: 266, z: wall + 6 }, { x: 270, z: wall + 6 }], floor });
  people.learn({ occasions: [{ x: 275, z: 166, from: 18, to: 22, guests: 20, who: ['clerk', 'parent'], stand: 'crowd', walk: 'party', inside: true, words: ['на свадьбу', 'на свадьбе', 'со свадьбы'] }] });
  // No bus comes to the stop beside it: those who live around come all the same.
  people.learn({ halts: [{ x: 300, z: 205 }], transport: { busStops: [300, 208.4, -90], posts: [], things: {}, sites: [], stadiums: [], entrances: [], metro: [] } as unknown as Transport });
  const eye: Eye = { x: 200, z: 200, clock: 17.45 * 3600, month: 10, rest: false };
  const up = new Set<number>();
  for (let t = 0; t < 2400; t += 0.1) {
    eye.clock += 0.1;
    people.update(0.1, eye, 160, { signals: null, cars: [], buses: [] }, 20);
    for (const w of people.agents) if (w.z < wall + 2.5 && w.z > wall && w.errand.to === 'event') {
      up.add(w.id);
      assert.ok(Math.abs(w.x - 268) < 1.5 && Math.abs(w.y - 0.9) < 0.1, `at ${w.x}, ${w.y} high`);
    }
  }
  assert.ok(people.area!.kinds.get('stop') && up.size >= 4, `${up.size} came up`);
});

test('friends have tea on the topchans of a garden on a warm evening, and nobody does in frost', () => {
  const seated = (temperature: number) => {
    const people = new Walkers(60);
    people.atlas.sights = [{ name: 'Сад', clear: [[275, 166, 8]] as [number, number, number][], face: [0, 1] as const }];
    people.block([275, 166], () => [], { topchans: [262, 268, 282, 288].map(x => ({ x, z: 184, angle: Math.PI / 2, name: 'Сад' })) });
    people.set('0_0', { ...quarter, cell: { ...cell, buildings: [...cell.buildings.slice(0, 3), block(2600, 1600, { k: Kind.public })] } });
    const eye: Eye = { x: 240, z: 200, clock: 19 * 3600, month: 6, rest: true, air: { temperature } };
    let most = 0;
    for (let t = 0; t < 1500; t += 0.1) {
      eye.clock += 0.1;
      people.update(0.1, eye, 160, { signals: null, cars: [], buses: [] }, 20);
      most = Math.max(most, people.agents.filter(w => w.doing === 'stay' && /^tea/.test(w.motion)).length);
    }
    return most;
  };
  assert.ok(seated(24) > 1);
  assert.equal(seated(-4), 0);
});

test('somebody raises a hand at the kerb, a car stops, they have a word and ride off in it; another car lets somebody out, who walks on', () => {
  const people = new Walkers(60), net = new Network(), cars = new Crowd(net, 'car', 14, seeded(5));
  net.add(makePath([-4000, 2000, 8000, 2000], [0, 0], 14, false, true));
  // Without the school: grown-ups on their way between their homes and a bus stop.
  people.set('0_0', { ...quarter, cell: { ...cell, buildings: cell.buildings.slice(0, 3) } });
  people.learn({ halts: [{ x: 300, z: 205 }], transport: { busStops: [300, 208.4, -90], posts: [], things: {}, sites: [], stadiums: [], entrances: [], metro: [] } as unknown as Transport });
  const eye: Eye = { x: 200, z: 200, clock: 18 * 3600, month: 10, rest: false };
  people.crowd(12);
  const did = new Map<number, string[]>(), rode = new Set<number>(), out = new Set<number>();
  let before = new Map<number, { x: number; z: number }>();
  for (let t = 0; t < 2000; t += 0.05) {
    eye.clock += 0.05;
    cars.update(0.05, 200, 200, 420);
    people.update(0.05, eye, 160, { signals: null, cars: cars.agents.filter(a => a.path), buses: [], lifts: cars }, 20);
    for (const a of cars.agents) if (a.fare && did.has(a.fare.id)) rode.add(a.fare.id);
    for (const w of people.agents) {
      w.rides ||= w.who !== 'schoolchild' && w.errand.party < 2 && w.trip % 5 === 0 && !did.has(w.id);
      if (w.doing === 'hail') {
        const list = did.get(w.id) ?? [];
        if (!list.length) did.set(w.id, list);
        if (list.at(-1) !== w.motion) list.push(w.motion);
        assert.ok(Math.abs(w.z - 200) > 6, `on the avenue at ${w.x}, ${w.z}`);
        for (const a of cars.agents) assert.ok(!a.path || Math.abs(w.x - a.x) > 2.2 || Math.abs(w.z - a.z) > 1.1, 'in a car');
      }
      const was = before.get(w.id);
      if (was) assert.ok(Math.hypot(w.x - was.x, w.z - was.z) < 0.15, `a leap of ${Math.hypot(w.x - was.x, w.z - was.z).toFixed(2)} m to ${w.x.toFixed(1)}, ${w.z.toFixed(1)}, ${w.doing} ${w.s.toFixed(1)} after ${t.toFixed(0)} s`);
      else if (t > 5 && Math.abs(w.z - 200) < 9.5 && Math.abs(w.z - 200) > 5 && Math.hypot(w.x - 200, w.z - 200) < 150) {
        out.add(w.id);
        assert.ok(cars.agents.some(a => a.path && !a.speed && Math.hypot(a.x - w.x, a.z - w.z) < 2.2), 'out of nowhere');
      }
    }
    before = new Map(people.agents.map(w => [w.id, { x: w.x, z: w.z }]));
  }
  const ways_ = [...did.values()].map(list => list.join(' '));
  assert.ok(rode.size > 4 && ways_.some(w => /^stand hail .*talk stand$/.test(w)) && ways_.some(w => /^stand phone /.test(w) && !/talk/.test(w)), `${rode.size} rode: ${ways_.join('; ')}`);
  assert.ok(out.size > 1, `${out.size} got out`);
  const { free, drops } = people as unknown as { free: number[]; drops: { open: number }[] };
  assert.equal(free.length + people.agents.length + drops.filter(d => !d.open).length, 60, 'nobody is lost');
});

test('whoever waits at a stop gets on the bus that opens its doors there, and it is told who; others get off', () => {
  const people = new Walkers(60);
  people.set('0_0', { ...quarter, cell: { ...cell, buildings: cell.buildings.slice(0, 3) } });
  people.learn({ halts: [{ x: 300, z: 205 }], transport: { busStops: [300, 208.4, -90], posts: [], things: {}, sites: [], stadiums: [], entrances: [], metro: [] } as unknown as Transport });
  people.crowd(12);
  // In the morning they leave, in the evening they come home.
  const eye: Eye = { x: 260, z: 200, clock: 8 * 3600, month: 10, rest: false }, on: number[] = [];
  let [off, here, waited] = [0, false, 0];
  const bus = { x: 297, z: 205.3, heading: 0, speed: 0, took: ({ id, look }: { id: number; look: readonly string[] }) => { assert.ok(look.length); on.push(id); }, gives: () => { off++; return true; } };
  for (let t = 0; t < 1800; t += 0.1) {
    eye.clock = (t < 900 ? 8 : 18) * 3600 + t;
    // It comes every two minutes and stands for a quarter of one.
    here = t % 120 > 100 && t % 120 < 115;
    const there = new Set(people.agents.map(w => w.id));
    waited = Math.max(waited, people.agents.filter(w => w.doing === 'wait').length);
    people.update(0.1, eye, 160, { signals: null, cars: [], buses: here ? [bus] : [] }, 20);
    for (const id of on.slice(-3)) assert.ok(there.has(id) || !people.agents.some(w => w.id === id), 'in the bus and on the street');
  }
  assert.ok(waited > 1 && on.length > 3 && new Set(on).size === on.length, `${waited} waited, ${on.length} got on`);
  assert.ok(off > 1, `${off} got off`);
});
