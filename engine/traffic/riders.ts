import * as THREE from 'three';
import { Many } from '../models/many.ts';
import type { Name, People } from '../people/people.ts';
import { type Cabin, helmAt, seatAt, simpleSeats, steeringWheel } from './cabin.ts';

// Who sits in the cars: in every one that drives there is somebody at the wheel, and they really steer: their hands go round with it as far as the front
// wheels are turned, and they look where a driver looks. Only close by, from further away nobody sees them.

/** From how near one sees who is in a car, metres. */
const NEAR = 48;
/** Front wheels turned so far, radians, mean the steering wheel is turned as far as hands go without letting go. */
const LOCK = 0.5;
/** Ids of people on the streets end far below. */
const FIRST = 5_000_000;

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

interface Rider { id: number; seat: THREE.Matrix4; steer: number | null; look: number; light: number; who: 'men' | 'women' | 'children' }

export class Riders {
  readonly things: [Many, Many] = [new Many(steeringWheel(), 80), new Many(simpleSeats(), 80)];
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
   */
  add(number: number, { helm, bare, behind, light }: Cabin, place: THREE.Matrix4, turned: number, speed: number, people: 'none' | 'driver' | 'all' = 'all') {
    const [x, y, z] = place.elements.slice(12), [wheels, seats] = this.things;
    if (Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z) > this.reach || wheels.count >= 80) return;
    const id = FIRST + number * 8;
    // On a straight road the hands are never quite still.
    const steer = THREE.MathUtils.clamp(turned / LOCK + (speed > 2 ? Math.sin(this.now / 700 + number) * 0.035 : 0), -1, 1);
    wheels.setMatrixAt(wheels.count++, helmAt(new THREE.Matrix4(), place, helm, steer));
    if (bare) seats.setMatrixAt(seats.count++, seatAt(new THREE.Matrix4(), place, helm, 0, 0).scale(new THREE.Vector3(1, 1, helm[2] * 2)));
    if (people === 'none') return;
    const sit = (place_: number, row: number, side: number, who: Rider['who'], drives = false) =>
      this.list.push({ id: id + place_, seat: seatAt(new THREE.Matrix4(), place, helm, row, side), steer: drives ? steer : null, look: glance(this.now, id + place_, drives ? speed : speed + 3, drives ? steer : 0), light, who });
    sit(0, 0, -1, luck(number, 1) < 0.82 ? 'men' : 'women', true);
    if (people === 'driver') return;
    if (luck(number, 2) < 0.38) sit(1, 0, 1, luck(number, 4) < 0.5 ? 'men' : 'women');
    if (behind && luck(number, 5) < 0.22) sit(2, 1, 1, luck(number, 6) < 0.55 ? 'children' : 'women');
    if (behind && luck(number, 7) < 0.14) sit(3, 1, -1, luck(number, 8) < 0.6 ? 'children' : 'men');
  }
  /** Seats them all, between the begin and the end of `folk`. */
  serve(folk: People) {
    if (this.known !== folk.names) {
      this.known = folk.names;
      const some = (kind: RegExp) => { const fit = folk.names.filter(n => kind.test(n)); return fit.length ? fit : folk.names; };
      this.names = { men: some(/^(m|b01)/), women: some(/^(f|bf)/), children: some(/^(g|k|b06)/) };
    }
    for (const { id, seat, steer, look, light, who } of this.list) folk.ride(id, seat, steer, look, light, this.names[who]);
    for (const things of this.things) things.spread();
  }
}
