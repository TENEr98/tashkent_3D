// Three minutes of people without a picture: who has no aim, who stands stuck, walks on the road, comes out of nowhere. Usage: node tools/checks/people.ts [minutes] [place or its metres x,z] [why] [hour]
import { readFileSync } from 'node:fs';
import { open } from '../../engine/city.ts';
import { dressed, furnish } from '../../engine/ground/furnish.ts';
import { finish, toSegment, whole } from '../../engine/ground/kit.ts';
import { floorOf, footprint, openCars } from '../../engine/ground/landmark.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';
import { LANDMARKS } from '../../frontend/tashkent/landmarks/index.ts';
import { along, makePath, Network } from '../../engine/traffic/net.ts';
import { entranceKind, PITS } from '../../engine/metro/stationEntrances.ts';
import { isLorry, sizeFor } from '../../engine/traffic/cars.ts';
import { Signals } from '../../engine/traffic/lights.ts';
import { crowded } from '../../engine/traffic/riders.ts';
import { type Body, Crowd, Neighbours } from '../../engine/traffic/traffic.ts';
import { type Cell, cellOrigin, type CityIndex, type SiteCard, type Transport } from '../../engine/types.ts';
import type { Hosting } from '../../engine/people/dining.ts';
import { busLines, kerbside, type Walker, Walkers } from '../../engine/people/walkers.ts';
import type { Ways } from '../../engine/people/ways.ts';

const STEP = 1 / 30;
const RADIUS = 160;
const HOURS = [8, 13, 19, 3];
const read = <T>(name: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url), 'utf8')) as T;
const seeded = (n: number) => () => ((n = (n * 48271) % 2147483647) / 2147483647);

// Famous places paint their textures on a canvas, which node does not have.
const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });

const transport = read<Transport>('transport');
const overview = read<Record<string, Cell>>('overview');
const cards = read<SiteCard[]>('sites');
const [parks, names] = [read<NonNullable<Walkers['atlas']['parks']>>('parks'), read<Walkers['atlas']['names']>('search')];
const lines = busLines(transport);
const signals = new Signals(transport.signals, transport.walks);
const washes = read<Parameters<typeof furnish>[2]['washes']>('washes');
const outline = new Map(Object.entries(overview));
const details = (key: string) => { try { return read<Cell>(key); } catch { return null; } };

/** The places of check-traffic.ts, and five more that nobody has chosen. */
const PLACES: [name: string, x: number, z: number][] = [['проспект', 104, -611], ['центр', 4, 25], ['старый город', -3613, -1646], ['спальный район', -7200, 3500], ['развязка', -1500, 4700]];
{
  const { cells } = read<CityIndex>('index');
  const random = seeded(2027);
  while (PLACES.length < 10) {
    const key = cells[Math.floor(random() * cells.length)];
    const [ox, oz] = cellOrigin(key);
    const [x, z] = [Math.round(ox + 200 + random() * 600), Math.round(oz + 200 + random() * 600)];
    // Fields around the city do not count.
    if (read<Cell>(key).buildings.length > 50) PLACES.push([`${x}, ${z}`, x, z]);
  }
}

const inside = (p: number[], x: number, z: number) => {
  let within = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) within = !within;
  return within;
};
function away(p: ArrayLike<number>, x: number, z: number, closed = false) {
  /** `end`: nothing of the line is nearer than its very end. */
  let best = { d: Infinity, angle: 0, end: false };
  for (let i = closed ? 0 : 2; i < p.length; i += 2) {
    const j = i ? i - 2 : p.length - 2;
    const [dx, dz] = [p[i] - p[j], p[i + 1] - p[j + 1]];
    const t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t);
    if (d < best.d) best = { d, angle: Math.atan2(dz, dx), end: !closed && ((i === 2 && t === 0) || (i === p.length - 2 && t === 1)) };
  }
  return best;
}
/** Plain shortest length between two nodes, to compare the ways with. */
function shortest({ xs, zs, links }: Ways, a: number, b: number) {
  const cost = new Map([[a, 0]]);
  const queue: [number, number][] = [[0, a]];
  while (queue.length) {
    queue.sort((p, q) => q[0] - p[0]);
    const [so, at] = queue.pop()!;
    if (at === b) return so;
    if (so > cost.get(at)!) continue;
    for (let i = 0; i < links[at].length; i += 2) {
      const next = links[at][i];
      const total = so + Math.hypot(xs[next] - xs[at], zs[next] - zs[at]);
      if (total < (cost.get(next) ?? Infinity)) {
        cost.set(next, total);
        queue.push([total, next]);
      }
    }
  }
  return Infinity;
}

const seconds = Number(process.argv[2] ?? 3) * 60;
const metres = process.argv[3]?.match(/^(-?\d+),(-?\d+)$/);
if (metres) PLACES.splice(0, PLACES.length, [process.argv[3], Number(metres[1]), Number(metres[2])]);
const total = { reached: 0, lost: 0, stuck: 0, road: 0, popped: 0, walls: 0, things: 0, hit: 0 };
for (const [name, x, z] of PLACES) {
  if (process.argv[3] && !name.startsWith(process.argv[3])) continue;
  const people = new Walkers(220, LANDMARKS);
  const pits = Array.from({ length: transport.entrances.length / 3 }, (_, i) => PITS.has(entranceKind(transport.metro, transport.entrances[i * 3], transport.entrances[i * 3 + 1])));
  const sites = transport.sites.filter(s => s.s === undefined || cards[s.s]?.status === 'building').map(s => s.p);
  people.learn({ transport, halts: lines.flatMap(l => l.halts), pits, sites, parks, names });
  /** Squares of a third of a metre that famous places take. */
  const taken = new Set<string>();
  const third = (px: number, pz: number) => `${Math.floor(px * 3)},${Math.floor(pz * 3)}`;
  for (const l of LANDMARKS) {
    const [lx, lz] = l.clear[0];
    if (Math.hypot(lx - x, lz - z) > 800) continue;
    const group = l.build(), points = footprint(group);
    people.block([lx, lz], () => points, { hosts: (group.userData.hosting as Hosting | undefined)?.posts.filter(p => p.feast), floor: (px, pz) => floorOf(group, px, pz) });
    for (let i = 0; i < points.length; i += 2) taken.add(third(points[i], points[i + 1]));
  }
  const roads = new Network();
  // What is true of the place, taken from the map anew and not from the plan the walkers have made of it.
  const near = (px: number, pz: number, more = 0) => Math.hypot(px - x, pz - z) < 260 + more;
  const [houses, streets, zebras, trees, parked]: [number[][], { p: Float64Array; half: number; quiet: boolean }[], number[][], number[][], number[][]] = [[], [], [], [], []];
  const [fencing, gates]: number[][][] = [[], []];
  for (const [key, cell] of Object.entries(overview)) {
    const [ox, oz] = cellOrigin(key);
    if (Math.abs(ox + 500 - x) > 1700 || Math.abs(oz + 500 - z) > 1700) continue;
    people.set(`o${key}`, { ox, oz, cell });
    for (const r of cell.roads) if (r.c < 2) roads.add(makePath(r.p, [ox, oz], r.w / 10, !!r.o, false, r.y));
    let detail: Cell | null = null;
    try {
      detail = read<Cell>(key);
      detail.parked = openCars(key, detail);
      people.set(key, { ox, oz, cell: detail });
      // Walls with gates and the things of the yards, as the city builds them around the viewer.
      if (Math.abs(ox + 500 - x) < 900 && Math.abs(oz + 500 - z) < 900) {
        const made = finish(furnish(key, finish(whole(key, detail, outline, details)), { washes, transport, parks: parks.parks }));
        detail.parked = made.parked;
        const what = dressed(made, ox, oz);
        people.dress(key, what);
        for (const w of what.walls) if (near(w[0], w[1], 100)) fencing.push(w);
        for (const g of what.gates) if (near(g[0], g[1], 100)) gates.push(g);
      }
    } catch {
      // The edge of the city has no details.
    }
    for (const c of [cell, ...(detail ? [detail] : [])]) {
      for (const b of c.buildings) if ((b.m ?? 0) < 22 && near(ox + b.p[0] / 10, oz + b.p[1] / 10, 100)) houses.push(b.p.map((v, i) => (i % 2 ? oz : ox) + v / 10));
      for (const r of c.roads) if (r.c < 2 && !r.y && r.p.some((v, i) => i % 2 === 0 && near(ox + v / 10, oz + r.p[i + 1] / 10, 200))) streets.push({ p: makePath(r.p, [ox, oz], 0).p, half: r.w / 20, quiet: r.c === 0 });
      for (let i = 0; i < c.crossings.length; i += 4) if (near(ox + c.crossings[i] / 10, oz + c.crossings[i + 1] / 10)) zebras.push([ox + c.crossings[i] / 10, oz + c.crossings[i + 1] / 10, (c.crossings[i + 2] * Math.PI) / 180, c.crossings[i + 3] / 20]);
      for (let i = 0; i < c.trees.length; i += 2) if (near(ox + c.trees[i] / 10, oz + c.trees[i + 1] / 10)) trees.push([ox + c.trees[i] / 10, oz + c.trees[i + 1] / 10]);
      for (let i = 0; i < c.parked.length; i += 3) if (near(ox + c.parked[i] / 10, oz + c.parked[i + 1] / 10)) parked.push([ox + c.parked[i] / 10, oz + c.parked[i + 1] / 10, (c.parked[i + 2] * Math.PI) / 180]);
    }
  }
  const fences = transport.sites.map(s => s.p.map(v => v / 10)).filter(p => near(p[0], p[1], 100));
  const stairs = Array.from({ length: transport.entrances.length / 3 }, (_, i) => transport.entrances.slice(i * 3, i * 3 + 3)).filter(e => near(e[0], e[1]));
  const boxed = ([bx, bz, a]: number[], px: number, pz: number, l: number, w: number) => Math.abs((px - bx) * Math.cos(a) + (pz - bz) * Math.sin(a)) < l && Math.abs((pz - bz) * Math.cos(a) - (px - bx) * Math.sin(a)) < w;

  for (const hour of process.argv[5] ? [Number(process.argv[5])] : HOURS) {
    const random = seeded(7);
    const cars = new Crowd(roads, 'car', 260, random);
    cars.keepFree(transport.walks, transport.signals);
    cars.agents.forEach((a, i) => Object.assign(a, sizeFor(i, cars.urgent(a))));
    cars.full = a => isLorry(a.rank) || crowded(a.rank);
    cars.active = hour === 3 ? 45 : 150;
    /** Who has raised a hand, and who has got into a car or out of one. */
    const [hailed, rode, got] = Array.from({ length: 3 }, () => new Set<number>());
    let before = new Map<number, { x: number; z: number; y: number; doing: string }>();
    const since = new Map<number, { x: number; z: number; t: number }>();
    /** How many looks in a row somebody has been on the road. */
    const inARow = new Map<number, number>();
    const [stuck, onRoad, walls, things, hit] = Array.from({ length: 5 }, () => new Set<number>());
    let [reached, lost, popped, spent, worst, crowd, samples, aimless, longest] = [0, 0, 0, 0, 0, 0, 0, 0, 1];
    const doing: Record<string, number> = {};
    /** Counts somebody once, and tells where it was when asked to. */
    const blame = (whom: Set<number>, what: string, w: Walker) => {
      if (process.argv[4] && !whom.has(w.id)) console.log(`   ${what}: ${w.who} ${w.doing} у ${w.x.toFixed(1)}, ${w.z.toFixed(1)}, ${(w.s - 0.8).toFixed(1)} из ${w.way.path.length.toFixed(0)} м, в сторону ${w.aside.toFixed(2)}, скорость ${w.speed.toFixed(2)}, ждёт ${w.waited.toFixed(1)}, переходы ${w.way.crossings.map(c => `${c.from}-${c.to}${c.main ? '!' : ''}`).join(' ')}, идёт ${w.end.place}`);
      whom.add(w.id);
    };
    const ways = new Set<object>();
    let clock = hour * 3600;
    for (let t = 0; t < seconds; t += STEP, clock += STEP) {
      const buses: Body[] = [];
      for (const { service } of lines) for (const s of hour >= 6 && hour < 23 ? service.positions(clock) : []) {
        const at = kerbside(along(service.path, s));
        if (near(at.x, at.z)) buses.push({ ...at, speed: 0 });
      }
      const around = new Neighbours();
      for (const a of cars.agents) if (a.path) around.add(a);
      for (const w of people.onRoad()) around.add(w);
      for (const b of buses) for (const l of [-3.5, 3]) around.add({ ...b, x: b.x + Math.cos(b.heading) * l, z: b.z + Math.sin(b.heading) * l });
      cars.update(STEP, x, z, 260, around, a => signals.ahead(a, clock));
      const began = process.cpuUsage(); // the clock would count whatever else the computer is busy with
      // The plan is worked on by milliseconds: at first there is time for all of it, or a slow computer would draw it all the way through.
      people.update(STEP, { x, z, clock, month: 10, rest: false }, RADIUS, { signals, cars: cars.agents.filter(a => a.path), buses, lifts: cars }, t < 3 ? 100 : 1);
      const { user, system } = process.cpuUsage(began);
      const took = (user + system) / 1000;
      if (t > 10) [spent, worst] = [spent + took, Math.max(worst, took)];

      const now = new Map(people.agents.map(w => [w.id, w]));
      const seen = (p: { x: number; z: number }) => Math.hypot(p.x - x, p.z - z) < RADIUS;
      const out = (p: { x: number; z: number; y: number }) => p.y < -2 || gates.some(g => Math.hypot(g[0] - g[2] * 0.7 - p.x, g[1] - g[3] * 0.7 - p.z) < 0.6) || houses.some(h => inside(h, p.x, p.z)) || fences.some(f => inside(f, p.x, p.z) || away(f, p.x, p.z, true).d < 3.2) || buses.some(b => boxed([b.x, b.z, b.heading], p.x, p.z, 5, 1.3)) || stairs.some(([ex, ez, d]) => boxed([ex, ez, (d * Math.PI) / 180], p.x, p.z, 4.2, 2.2));
      for (const w of now.values()) if (w.doing === 'hail') hailed.add(w.id);
      for (const a of cars.agents) if (a.fare && !now.has(a.fare.id) && before.has(a.fare.id)) rode.add(a.fare.id);
      // Whoever stands at the window or has just got out is beside a car that waits for them.
      const beside = (w: { x: number; z: number }) => cars.agents.some(a => a.halt && !a.speed && boxed([a.x, a.z, a.heading], w.x, w.z, 3, 2.6));
      if (t > 10) {
        for (const [id, w] of now) if (!before.has(id) && seen(w) && !out(w)) beside(w) ? got.add(id) : popped++;
        for (const [id, p] of before) {
          if (now.has(id)) continue;
          if (out(p)) reached++;
          else if (seen(p) && !rode.has(id)) lost++;
        }
        for (const [id, w] of now) if (before.get(id)?.doing === 'walk' && (w.doing === 'wait' || w.doing === 'stay')) reached++;
      }
      before = new Map([...now].map(([id, { x, z, y, doing }]) => [id, { x, z, y, doing }]));
      if (t < 10 || Math.round(t / STEP) % 6) continue;
      samples++;
      crowd += people.agents.filter(seen).length;
      for (const w of people.agents) {
        doing[w.doing] = (doing[w.doing] ?? 0) + 1;
        if (!w.errand || !w.end || !people.about(w).text || (w.doing === 'walk' && !(people.about(w).left > -1))) aimless++;
        if (w.way.path.length > 60 && !ways.has(w.way) && ways.size < 40 && people.area && w.end.spots.includes(w.spot) && t < 60) ways.add(w.way);
        if (!seen(w)) continue;
        const asphalt = streets.filter(s => {
          const { d, end } = away(s.p, w.x, w.z);
          return d < s.half - 0.25 && !end; // there is no road beyond its end
        });
        const last = since.get(w.id);
        // At a light one waits on the pavement, and for two of its turns at most.
        const lights = !asphalt.length && transport.signals.some((_, i, l) => i % 5 === 0 && Math.hypot(l[i] - w.x, l[i + 1] - w.z) < 40);
        if (!last || Math.hypot(w.x - last.x, w.z - last.z) > 0.5 || w.doing !== 'walk') since.set(w.id, { x: w.x, z: w.z, t });
        else if (t - last.t > (w.waited && lights ? 112 : 40)) blame(stuck, 'застрял', w);
        if (Math.abs(w.y) > 1 || out(w)) continue;
        const zebra = zebras.some(([cx, cz, a, half]) => Math.abs((w.x - cx) * Math.cos(a) + (w.z - cz) * Math.sin(a)) < 2.4 && Math.abs((w.z - cz) * Math.cos(a) - (w.x - cx) * Math.sin(a)) < half + 0.6);
        // A quiet street is crossed, not walked along: within 30 degrees of it for a second, as one turns at the kerb. On a main one nobody is for a moment. To and from a bus one steps over the gutter.
        const quiet = asphalt.every(s => s.quiet);
        const wrong = asphalt.length && !zebra && !(quiet && asphalt.some(s => Math.abs(Math.sin(w.heading - away(s.p, w.x, w.z).angle)) > 0.5)) && !buses.some(b => boxed([b.x, b.z, b.heading], w.x, w.z, 6, 9)) && !beside(w);
        inARow.set(w.id, wrong ? (inARow.get(w.id) ?? 0) + 1 : 0);
        if (inARow.get(w.id)! >= (quiet ? 5 : 1)) blame(onRoad, quiet ? 'вдоль тихой улицы' : 'на главной улице', w);
        if (w.doing !== 'walk') continue;
        if (trees.some(([a, b]) => Math.hypot(a - w.x, b - w.z) < 0.25) || parked.some(p => boxed(p, w.x, w.z, 2.2, 0.8))) blame(things, 'сквозь дерево или машину', w);
        if (cars.agents.some(a => a.path && Math.abs(a.y ?? 0) < 1 && boxed([a.x, a.z, a.heading], w.x, w.z, 2.2, 0.9))) blame(hit, 'под машиной', w);
      }
      for (const w of people.agents) if (seen(w) && (taken.has(third(w.x, w.z)) || houses.some(h => inside(h, w.x, w.z)) || fencing.some(([ax, az, bx, bz]) => toSegment(w.x, w.z, ax, az, bx, bz) < 0.15)) && w.doing === 'walk' && w.s > 3.5 && w.way.path.length - w.s > 2) blame(walls, 'сквозь стену', w);
    }
    // Are the ways as short as they should be?
    const area = people.area!;
    for (let i = 0; i < 25; i++) {
      const [a, b] = [area.places[(i * 7919) % area.places.length], area.places[(i * 104729 + 13) % area.places.length]].map(p => p.spots[0].node);
      const nodes = a !== b && area.ways.find(a, b);
      if (!nodes) continue;
      const length = nodes.reduce((sum, n, k) => (k ? sum + Math.hypot(area.ways.xs[n] - area.ways.xs[nodes[k - 1]], area.ways.zs[n] - area.ways.zs[nodes[k - 1]]) : 0), 0);
      longest = Math.max(longest, length / shortest(area.ways, a, b));
    }
    const frames = (seconds - 10) / STEP;
    const share = (k: string) => Math.round((100 * (doing[k] ?? 0)) / Math.max(1, Object.values(doing).reduce((a, b) => a + b, 0)));
    console.log(`${name.padEnd(15)} ${String(hour).padStart(2)}:00  людей ${String(Math.round(crowd / samples)).padStart(3)}, с целью ${aimless ? `все, кроме ${aimless}` : '100%'}, дошли ${reached}, не дошли ${lost}; застряли ${stuck.size}, на проезжей части ${onRoad.size}, возникли на виду ${popped}, сквозь стены ${walls.size}, сквозь деревья и машины ${things.size}, под машиной ${hit.size}; ждут ${share('wait')}%, отдыхают ${share('stay')}%, говорят ${share('talk')}%; ловили машину ${hailed.size}, уехали ${rode.size}, вышли ${got.size}; путь до ${longest.toFixed(2)} кратчайшего; ${(spent / frames).toFixed(2)} мс процессора на кадр, самый долгий ${worst.toFixed(0)}`);
    total.reached += reached;
    total.lost += lost;
    total.stuck += stuck.size;
    total.road += onRoad.size;
    total.popped += popped;
    total.walls += walls.size;
    total.things += things.size;
    total.hit += hit.size;
  }
}
console.log(`Всего: дошли ${total.reached}, не дошли ${total.lost}, застряли ${total.stuck}, на проезжей части ${total.road}, возникли ${total.popped}, сквозь стены ${total.walls}, сквозь деревья и машины ${total.things}, под машиной ${total.hit}`);
