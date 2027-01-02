import type { Body } from './traffic.ts';
import { halfLength, halfWidth } from './driving.ts';
import { blocked, type Obstacles } from '../ground/walk.ts';

// What happens when cars run into each other or into a wall: nobody bounces off like a ball. Both take up the blow with their metal, the lighter one
// is pushed further, and what has hit them is to be seen afterwards. Seen from above, in metres, seconds and kilograms.

/** Something that can be pushed: how fast it moves over the ground, and how fast it turns, radians a second in the way headings grow. */
export interface Mover { x: number; z: number; heading: number; vx: number; vz: number; spin: number }
/** Half its length and half its width, and its weight; Infinity for what stays where it is. */
export interface Bulk { long: number; wide: number; mass: number }
export type Crashed = Mover & Bulk;
/** A car that was hit: once it has come to rest the seconds are counted for which it stands. */
export type Wreck = Crashed & { stood: number };
export const wreck = (b: Body, vx = 0, vz = 0): Wreck => ({ ...bulk(b), x: b.x, z: b.z, heading: b.heading, vx, vz, spin: 0, stood: 0 });

/** Of a common car by the room it takes: a Cobalt weighs 1100 kg. Lorries and buses are longer than any of them. */
export const weigh = (long: number, wide: number, high = 1.5) => (long > 3.1 ? 9000 : long * wide * 4 * high * 95);
export const bulk = (b: Body): Bulk => ({ long: halfLength(b), wide: halfWidth(b), mass: weigh(halfLength(b), halfWidth(b)) });

/** Two that came together so many seconds ago have just met: they touch with the sides that met, not with those that overlap least. */
const JUST = 0.06;
/** Where two boxes touch: the way from the first one into the second, how deep they are in each other, and the place. Null when they do not. */
export interface Contact { nx: number; nz: number; deep: number; x: number; z: number }
export function contact(a: Mover & Bulk, b: Mover & Bulk): Contact | null {
  const axes = [a, b].map(m => [Math.cos(m.heading), Math.sin(m.heading)]);
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  let best: (Contact & { since: number }) | null = null;
  for (const [fx, fz] of axes) for (const [ux, uz] of [[fx, fz], [-fz, fx]]) {
    const reach = [a, b].reduce((sum, m, i) => sum + m.long * Math.abs(axes[i][0] * ux + axes[i][1] * uz) + m.wide * Math.abs(axes[i][0] * uz - axes[i][1] * ux), 0);
    const along = dx * ux + dz * uz, deep = reach - Math.abs(along);
    if (deep <= 0) return null;
    const way = along < 0 ? -1 : 1, closing = ((a.vx - b.vx) * ux + (a.vz - b.vz) * uz) * way, since = closing > 0.5 ? deep / closing : Infinity;
    if (!best || (Math.min(since, best.since) < JUST ? since < best.since : deep < best.deep)) best = { nx: ux * way, nz: uz * way, deep, x: 0, z: 0, since };
  }
  // The corners of each that are inside of the other.
  let [x, z, n] = [0, 0, 0];
  for (const [i, j] of [[0, 1], [1, 0]]) {
    const [m, o, [fx, fz], [gx, gz]] = [[a, b][i], [a, b][j], axes[i], axes[j]];
    for (const l of [-1, 1]) for (const w of [-1, 1]) {
      const [cx, cz] = [m.x + fx * m.long * l - fz * m.wide * w, m.z + fz * m.long * l + fx * m.wide * w];
      if (Math.abs((cx - o.x) * gx + (cz - o.z) * gz) > o.long + 0.01 || Math.abs((cz - o.z) * gx - (cx - o.x) * gz) > o.wide + 0.01) continue;
      x += cx;
      z += cz;
      n++;
    }
  }
  const { nx, nz, deep } = best!;
  return { nx, nz, deep, x: n ? x / n : (a.x + b.x) / 2, z: n ? z / n : (a.z + b.z) / 2 };
}

/** How much of the speed of a blow comes back: metal that folds gives back next to nothing. */
const BOUNCE = 0.06;
/** How firmly two sides hold to each other while they scrape past. */
const SCRAPE = 0.3;
/** Both take up the blow. Returns how fast they met, metres a second, 0 when they were parting already. */
export function strike(a: Crashed, b: Crashed, { nx, nz, x, z }: Contact): number {
  const arms = [a, b].map(m => [x - m.x, z - m.z]);
  const speed = ([ax, az]: number[], m: Mover) => [m.vx - m.spin * az, m.vz + m.spin * ax];
  const [va, vb] = [speed(arms[0], a), speed(arms[1], b)];
  const [vx, vz] = [vb[0] - va[0], vb[1] - va[1]], into = vx * nx + vz * nz;
  if (into >= 0) return 0;
  const inertia = (m: Bulk) => (m.mass * (m.long ** 2 + m.wide ** 2)) / 3;
  /** How easily the two give way to a push at this place, along this line. */
  const ease = (ux: number, uz: number) => [a, b].reduce((sum, m, i) => (m.mass === Infinity ? sum : sum + 1 / m.mass + (arms[i][0] * uz - arms[i][1] * ux) ** 2 / inertia(m)), 0);
  const push = (-(1 + BOUNCE) * into) / ease(nx, nz);
  const [tx, tz] = [-nz, nx], past = vx * tx + vz * tz;
  const drag = Math.max(-SCRAPE * push, Math.min(SCRAPE * push, -past / ease(tx, tz)));
  const [px, pz] = [nx * push + tx * drag, nz * push + tz * drag];
  for (const [m, [ax, az], way] of [[a, arms[0], -1], [b, arms[1], 1]] as const) {
    if (m.mass === Infinity) continue;
    m.vx += (way * px) / m.mass;
    m.vz += (way * pz) / m.mass;
    m.spin += (way * (ax * pz - az * px)) / inertia(m);
  }
  return -into;
}

/** A blow: how fast they met, metres a second, where, and the way from `me` into `car`, null for a wall. */
export interface Hit extends Contact { blow: number; me: Crashed; car: Body | null; other: Crashed | null }
/** What is on the street: cars, and what each of them can be pushed with, null for one that cannot be moved, such as a bus on its line. */
export interface Street { cars: Body[]; push(car: Body): Crashed | null }

/** Whatever `me` touches just now takes its share of the blow, and both make room for each other. `self`: which of the cars on the street it is. */
export function collide(me: Crashed, street: Street, cells: Obstacles[], dt: number, y = 0, self?: Body): Hit[] {
  const hits: Hit[] = [];
  const meet = (other: Crashed, at: Contact, car: Body | null, loose: Crashed | null) => {
    const blow = strike(me, other, at), share = other.mass === Infinity ? 1 : other.mass / (me.mass + other.mass);
    // Those who have been inside of each other from the beginning part gently.
    const out = Math.min(at.deep, Math.max(blow, 2.5) * dt + 0.01);
    for (const [m, by] of [[me, -out * share], [other, out * (1 - share)]] as const) [m.x, m.z] = [m.x + at.nx * by, m.z + at.nz * by];
    if (blow > 0.7) hits.push({ ...at, blow, me: { ...me }, car, other: loose && { ...loose } });
  };
  for (const car of street.cars) {
    if (car === self || Math.abs((car.y ?? 0) - y) >= 3 || Math.hypot(car.x - me.x, car.z - me.z) > 12) continue;
    const box: Crashed = { ...bulk(car), x: car.x, z: car.z, heading: car.heading, vx: Math.cos(car.heading) * car.speed, vz: Math.sin(car.heading) * car.speed, spin: 0 };
    const at = contact(me, box);
    if (!at) continue;
    const loose = street.push(car);
    meet(loose ?? { ...box, mass: Infinity }, at, car, loose);
  }
  const at = against(cells, me);
  if (at) meet({ ...at, heading: 0, vx: 0, vz: 0, spin: 0, long: 1, wide: 1, mass: Infinity }, at, null, null);
  return hits;
}

/** Where a car stands in a wall, and the way into it: the middle of all the places along its outline that do. */
function against(cells: Obstacles[], m: Crashed): Contact | null {
  const [fx, fz] = [Math.cos(m.heading), Math.sin(m.heading)], all = { nx: 0, nz: 0, deep: 0, x: 0, z: 0 };
  let count = 0;
  // A point is as wide as a person, see blocked().
  const [l, w] = [m.long - 0.4, m.wide - 0.4];
  for (const [a, b] of [[l, -w], [l, w], [l, 0], [-l, -w], [-l, w], [-l, 0], [0, -w], [0, w]]) {
    const [x, z] = [m.x + fx * a - fz * b, m.z + fz * a + fx * b];
    if (!blocked(cells, x, z)) continue;
    // The nearest way out of the wall, between all those that are equally near.
    for (const deep of [0.15, 0.3, 0.6, 1]) {
      let [ox, oz] = [0, 0];
      for (let i = 0; i < 16; i++) {
        const [ux, uz] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)];
        if (!blocked(cells, x + ux * deep, z + uz * deep)) [ox, oz] = [ox + ux, oz + uz];
      }
      const far = Math.hypot(ox, oz);
      if (far < 0.1) continue;
      all.nx -= ox / far;
      all.nz -= oz / far;
      all.x += x + fx * Math.sign(a) * 0.35;
      all.z += z + fz * Math.sign(a) * 0.35;
      all.deep = Math.max(all.deep, deep);
      count++;
      break;
    }
  }
  const far = Math.hypot(all.nx, all.nz);
  return far < 0.1 ? null : { nx: all.nx / far, nz: all.nz / far, deep: all.deep, x: all.x / count, z: all.z / count };
}

/** Tyres hold to the side, brakes hold ahead: metres a second lost each second, and how fast a turning car comes to rest. */
const [SIDEWAYS, CALMS] = [7, 5];
/** How hard the wheels of a car that was hit are held: its driver is on the brake, or the handbrake is on, yet it can be shoved. */
export const HELD = 2.5;
/** Lets it slide on for a moment. `brakes`: how hard its wheels are held, metres a second each second. */
export function slide(m: Mover, dt: number, brakes: number) {
  const [fx, fz] = [Math.cos(m.heading), Math.sin(m.heading)];
  const less = (v: number, by: number) => Math.sign(v) * Math.max(0, Math.abs(v) - by * dt);
  const [ahead, aside] = [less(m.vx * fx + m.vz * fz, brakes), less(m.vz * fx - m.vx * fz, SIDEWAYS)];
  m.vx = fx * ahead - fz * aside;
  m.vz = fz * ahead + fx * aside;
  m.spin = less(m.spin, CALMS);
  m.x += m.vx * dt;
  m.z += m.vz * dt;
  m.heading += m.spin * dt;
}

/** How many dents a car remembers, and how many numbers each of them is: metres ahead of the middle of the car, up, to the right, how deep; the way it goes in, ahead and to the right; what makes its creases differ. */
export const [DENTS, SCAR] = [4, 8];
export const unhurt = () => new Float32Array(DENTS * SCAR);
/** Deepest dent, metres. */
const DEEPEST = 0.42;
/** How deep a blow goes: a touch only scratches, from walking pace up metal folds, the lighter of the two more. `share`: 0 to 1, what part of both their weights the other one has. */
export const depth = (blow: number, share: number) => Math.min(DEEPEST, Math.max(0.006, (blow - 1) * 0.026 * Math.sqrt(2 * share)));
/** Leaves a dent at a place of the city where the car was pushed along nx, nz. A second blow on the same spot goes deeper; a new one takes the place of the slightest. */
export function dent(hurt: Float32Array, m: Mover & Bulk, { x, z, nx, nz }: Pick<Contact, 'x' | 'z' | 'nx' | 'nz'>, deep: number) {
  const [fx, fz] = [Math.cos(m.heading), Math.sin(m.heading)], [dx, dz] = [x - m.x, z - m.z];
  const ahead = Math.max(-m.long, Math.min(m.long, dx * fx + dz * fz)), right = Math.max(-m.wide, Math.min(m.wide, dz * fx - dx * fz));
  let place = 0;
  for (let i = 0; i < hurt.length; i += SCAR) {
    if (hurt[i + 3] && Math.hypot(hurt[i] - ahead, hurt[i + 2] - right) < 0.55) {
      hurt[i + 3] = Math.min(DEEPEST, Math.max(hurt[i + 3], deep) + (deep > 0.02 ? Math.min(hurt[i + 3], deep) * 0.35 : 0));
      return;
    }
    if (hurt[i + 3] < hurt[place + 3]) place = i;
  }
  if (deep >= hurt[place + 3]) hurt.set([ahead, 0.58, right, deep, nx * fx + nz * fz, nz * fx - nx * fz, (ahead * 7.3 + right * 3.1) % 6.28, 0], place);
}
