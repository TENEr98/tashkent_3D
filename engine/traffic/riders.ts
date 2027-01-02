import * as THREE from 'three';
import { Many } from '../models/many.ts';
import type { Name, People } from '../people/people.ts';
import { type Cabin, helmAt, seatAt, simpleSeats, steeringWheel } from './cabin.ts';
import { isCourier, isLorry } from './cars.ts';
import { COACH, SEATS, WHEEL } from './coach.ts';
import { ASTRIDE, helmet } from '../models/scooter.ts';

// Who sits in the cars: in every one that drives there is somebody at the wheel, and they really steer: their hands go round with it as far as the front
// wheels are turned, and they look where a driver looks. Only close by, from further away nobody sees them.

const HELMETS = ['#f4f4f2', '#1d1f21', '#1d1f21', '#b3262a', '#f0c419'].map(css => new THREE.Color(css));
/** From how near one sees who is in a car, metres. */
const NEAR = 48;
/** Front wheels turned so far, radians, mean the steering wheel is turned as far as hands go without letting go. */
const LOCK = 0.5;
/** Ids of people on the streets end far below. Those in buses come after those in cars. */
const [FIRST, IN_BUSES] = [5_000_000, 7_000_000];
/** What part of the seats of a bus is taken: from o'clock on, and how many of them. */
const FULL: [hour: number, share: number][] = [[0, 0.1], [6, 0.35], [7, 0.85], [9.5, 0.5], [16, 0.65], [17, 0.95], [19.5, 0.5], [21.5, 0.25]];

/** Always the same for the same numbers, 0..1. */
const luck = (a: number, b: number) => {
  const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5453;
  return v - Math.floor(v);
};
/** Where a driver looks, radians to the right: into the turn; while slow or waiting to both sides; on the way now and then into a mirror. */
export function glance(now: number, id: number, speed: number, steer: number) {
  const slow = speed < 4, beat = slow ? 2.6 : 5.5, time = now / 1000 / beat + luck(id, 3) * 50, turn = Math.floor(time), part = time - turn;
  const place = luck(id, turn), where = slow ? (place < 0.3 ? -0.95 : place < 0.55 ? 0.9 : place < 0.7 ? 0.35 : 0) : place < 0.16 ? -0.5 : place < 0.3 ? 0.55 : 0;
  const ease = (from: number, to: number) => THREE.MathUtils.smoothstep(part, from, to);
  return THREE.MathUtils.clamp(steer * 0.9 + where * ease(0.05, 0.2) * (1 - ease(0.6, 0.78)), -1.15, 1.15);
}

/** Somebody has run into the car: how many seconds ago it came to rest, for how many it will stand, where it was hit, ahead of its middle and to the right, and half its length and width. */
export interface Blow { stood: number; stands: number; ahead: number; right: number; long: number; wide: number }
/** When the driver gets out after a blow, and how much sooner than the car drives on they are back, seconds; how fast they walk. */
const [OUT, BACK, WALKS] = [1.2, 0.7, 1.3];

/** Is somebody's seat behind on the right taken by one who belongs to this car? */
const crowded = (number: number) => luck(number, 5) < 0.22;
/** Who has no room for somebody at the kerb. */
export const noRoom = ({ rank }: { rank: number }) => isLorry(rank) || isCourier(rank) || crowded(rank);

/** Somebody who has got on, as they looked at the stop. */
export interface Passenger { id: number; names: readonly Name[] }
interface Rider { id: number; seat: THREE.Matrix4; steer: number | null; look: number; light: number; who: 'men' | 'women' | 'children'; /** Somebody in particular: what they may look like. */ names?: readonly Name[]; /** On a scooter, in a helmet; while it stands with one foot on the road. */ moto?: 'moto' | 'stop'; /** Not in the car: on foot beside it. */ out?: { heading: number; motion: 'stand' | 'talk' } }

export class Riders {
  readonly things: [Many, Many, Many] = [new Many(steeringWheel(), 80), new Many(simpleSeats(), 80), new Many(helmet(), 40)];
  private eye = { x: 0, y: 0, z: 0 };
  private now = 0;
  private reach = NEAR;
  private list: Rider[] = [];
  private names: Record<Rider['who'], readonly Name[]> = { men: [], women: [], children: [] };
  private known: readonly Name[] | null = null;
  /** `reach`: how much nearer things seem than they are, for a narrow view. */
  begin(eye: { x: number; z: number; y?: number }, now: number, reach = 1) {
    [this.now, this.reach, this.list] = [now, NEAR * reach, []];
    this.eye = { x: eye.x, y: eye.y ?? 0, z: eye.z };
    for (const things of this.things) things.count = 0;
  }
  /**
   * The inside of a car that stands as `place`. `turned`: how far its front wheels are, radians to the right.
   * `people`: nobody in a parked car, the driver alone in that of the visitor, and in all others whoever comes along.
   * `fare` is somebody who has got in on the way, `talks` that the driver has a word with one who stands at the window.
   */
  add(number: number, { helm, bare, behind, light }: Cabin, place: THREE.Matrix4, turned: number, speed: number, people: 'none' | 'driver' | 'all' = 'all', { blow, fare, talks }: { blow?: Blow | null; fare?: { id: number; names: readonly Name[] } | null; talks?: boolean } = {}) {
    const [x, y, z] = place.elements.slice(12), [wheels, seats] = this.things;
    if (Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z) > this.reach || wheels.count >= 80) return;
    const id = FIRST + number * 8;
    // On a straight road the hands are never quite still.
    const steer = THREE.MathUtils.clamp(turned / LOCK + (speed > 2 ? Math.sin(this.now / 700 + number) * 0.035 : 0), -1, 1);
    wheels.setMatrixAt(wheels.count++, helmAt(new THREE.Matrix4(), place, helm, steer));
    if (bare) seats.setMatrixAt(seats.count++, seatAt(new THREE.Matrix4(), place, helm, 0, 0).scale(new THREE.Vector3(1, 1, helm[2] * 2)));
    if (people === 'none') return;
    const sit = (place_: number, row: number, side: number, who: Rider['who'], drives = false) =>
      this.list.push({ id: id + place_, seat: seatAt(new THREE.Matrix4(), place, helm, row, side), steer: drives ? steer : null, look: drives && talks ? 1 : glance(this.now, id + place_, drives ? speed : speed + 3, drives ? steer : 0), light, who });
    const driver = luck(number, 1) < 0.82 ? 'men' : 'women', outside = blow && this.outside(place, helm, blow);
    if (outside) this.list.push({ id, ...outside, steer: null, look: 0, light: 1, who: driver });
    else sit(0, 0, -1, driver, true);
    if (people === 'driver') return;
    if (fare) {
      sit(2, behind ? 1 : 0, 1, 'men');
      Object.assign(this.list.at(-1)!, fare);
    }
    if (luck(number, 2) < 0.38 && (behind || !fare)) sit(1, 0, 1, luck(number, 4) < 0.5 ? 'men' : 'women');
    if (behind && !fare && crowded(number)) sit(2, 1, 1, luck(number, 6) < 0.55 ? 'children' : 'women');
    if (behind && luck(number, 7) < 0.14) sit(3, 1, -1, luck(number, 8) < 0.6 ? 'children' : 'men');
  }
  /**
   * A bus: its driver, who steers all the time, and as many passengers as there are at this hour. `lit`: how bright its lamps are. That of the visitor has wheels
   * that are `turned`, radians to the right, and those who have got on, seat by seat.
   */
  coach(run: number, place: THREE.Matrix4, speed: number, hour: number, lit: number, own?: { turned: number; seats: (Passenger | null)[] }) {
    const [x, y, z] = place.elements.slice(12), [wheels] = this.things;
    if (Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z) > this.reach + COACH.long / 2 || wheels.count >= 80) return;
    const id = IN_BUSES + (run % 40_000) * 40, share = FULL.findLast(([from]) => hour >= from)![1], light = 0.75 + lit * 7;
    const steer = own ? THREE.MathUtils.clamp(own.turned / LOCK, -1, 1) : speed ? Math.sin(this.now / 900 + run) * 0.05 : 0, at = (ax: number, ay: number, az: number) => new THREE.Matrix4().makeTranslation(ax, ay, az).premultiply(place);
    wheels.setMatrixAt(wheels.count++, helmAt(new THREE.Matrix4(), place, WHEEL, steer));
    this.list.push({ id, seat: seatAt(new THREE.Matrix4(), place, WHEEL), steer, look: glance(this.now, id, speed, 0), light, who: 'men' });
    SEATS.forEach((seat, i) => {
      const mine = own?.seats[i];
      if (mine) this.list.push({ ...mine, seat: at(...seat), steer: null, look: glance(this.now, mine.id, 9, 0), light, who: 'men' });
      else if (!own && luck(run, i + 20) < share) this.list.push({ id: id + 1 + i, seat: at(...seat), steer: null, look: glance(this.now, id + 1 + i, 9, 0), light, who: luck(run, i + 60) < 0.46 ? 'men' : luck(run, i + 60) < 0.92 ? 'women' : 'children' });
    });
  }
  /** A courier on a scooter that stands as `place`. */
  courier(rank: number, place: THREE.Matrix4, speed: number) {
    const [x, y, z] = place.elements.slice(12);
    if (Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z) > this.reach * 1.5) return;
    this.list.push({ id: FIRST + rank * 8, seat: new THREE.Matrix4().makeTranslation(...ASTRIDE).premultiply(place), steer: null, look: glance(this.now, rank, speed, 0) * 0.4, light: 1, who: 'men', moto: speed < 0.3 ? 'stop' : 'moto' });
  }
  /** The driver gets out, walks along the car to where it was hit, spreads the hands, and is back before it drives on. Null while they sit in it. */
  private outside(place: THREE.Matrix4, [helm]: Cabin['helm'], { stood, stands, ahead, right, long, wide }: Blow) {
    if (stood < OUT || stood > stands - BACK) return null;
    const door = [helm - 0.35, -wide - 0.4], goal = [Math.abs(ahead) > long * 0.5 ? Math.sign(ahead) * (long + 0.3) : ahead, -wide - 0.6];
    const long_ = Math.hypot(goal[0] - door[0], goal[1] - door[1]) / WALKS, gone = Math.min(1, (stood - OUT) / long_), left = Math.min(1, (stands - BACK - stood) / long_), share = Math.min(gone, left);
    const [x, z] = [0, 1].map(i => door[i] + (goal[i] - door[i]) * share), way = gone < 1 ? 1 : -1;
    const turn = share === 1 ? Math.atan2(right - z, ahead - x) : Math.atan2((goal[1] - door[1]) * way, (goal[0] - door[0]) * way), { elements: m } = place;
    return { seat: new THREE.Matrix4().makeTranslation(x, 0, z).premultiply(place), out: { heading: Math.atan2(m[2], m[0]) + turn, motion: share === 1 ? ('talk' as const) : ('stand' as const) } };
  }
  /** Seats them all, between the begin and the end of `folk`. */
  serve(folk: People) {
    if (this.known !== folk.names) {
      this.known = folk.names;
      const some = (kind: RegExp) => { const fit = folk.names.filter(n => kind.test(n)); return fit.length ? fit : folk.names; };
      this.names = { men: some(/^(m|b01)/), women: some(/^(f|bf)/), children: some(/^(g|k|b06)/) };
    }
    const helmets = this.things[2];
    for (const { id, seat, steer, look, light, who, out, moto, names = this.names[who] } of this.list) {
      if (out) folk.put(id, seat.elements[12], seat.elements[13], seat.elements[14], out.heading, out.motion, names);
      else folk.ride(id, seat, steer, look, light, names, moto);
      const head = moto && folk.helmet(id, seat);
      if (!head || helmets.count >= 40) continue;
      helmets.setColorAt(helmets.count, HELMETS[id % HELMETS.length]);
      helmets.setMatrixAt(helmets.count++, head);
    }
    for (const things of this.things) things.spread();
  }
}
