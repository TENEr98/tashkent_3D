import type { Agent, Body, Halt, Kerb } from '../traffic/traffic.ts';
import type { Motion } from './motions.ts';

// Getting into cars and out of them. In Tashkent one raises a hand at the kerb and whoever passes may stop: a few words through the window about where to
// and for how much, and off they go. Others have called a taxi and look at the phone until it comes.

/** What the cars have to offer to those on foot, see Crowd. */
export interface Cars { kerb(x: number, z: number): Kerb | null; call(kerb: Kerb, may?: (a: Agent) => boolean): Halt | null }

/** Of those who walk alone so many would rather ride, and of them so many have called a taxi. */
export const [RIDERS, CALLED] = [0.3, 0.4];
/** For how many seconds one stands with a raised hand before one walks on. */
export const HOPES = 80;
/** How likely somebody is let out near anybody who walks, in a second. */
export const DROPS = 0.0008;

/** Beside a car that stands: so far ahead of its middle and from its right side; who stands there looks at it, or away from it. */
export function beside({ x, z, heading, wide = 0.9 }: Agent, ahead: number, aside: number, away = false) {
  const [c, s] = [Math.cos(heading), Math.sin(heading)], right = wide + aside;
  return { x: x + c * ahead - s * right, z: z + s * ahead + c * right, turn: heading + (away ? Math.PI / 2 : -Math.PI / 2) };
}
/** Will this bus drive past the kerb before a car that has stopped there is gone again? */
export function passes(bus: Body, { x, z, heading }: Kerb) {
  const [c, s, dx, dz] = [Math.cos(heading), Math.sin(heading), x - bus.x, z - bus.z], ahead = dx * c + dz * s;
  return Math.cos(bus.heading - heading) > 0.7 && ahead > -12 && ahead < 230 && Math.abs(dz * c - dx * s) < 12;
}
/** Where the door behind is. */
export const DOOR = [-0.7, 0.45] as const;

/** Somebody who wants a car. */
export class Lift {
  halt: Halt | null = null;
  readonly kerb: Kerb;
  /** They look at the phone rather than wave. */
  readonly called: boolean;
  /** Seconds until they look for a car again, or those spent at the window and at the door. */
  private since: number;
  private talked: boolean;
  constructor(kerb: Kerb, called: boolean) {
    [this.kerb, this.called, this.talked, this.since] = [kerb, called, called, called ? 7 : 2];
  }
  /** Where to wait: by the edge of the road, looking at those who come. */
  get post() {
    return { x: this.kerb.x, z: this.kerb.z, turn: this.kerb.heading + Math.PI * 1.12 };
  }
  /** One step of somebody who is at `me`: where to be now and what to do there; null when they are in. */
  step(me: { x: number; z: number }, dt: number, cars: Cars): { post: ReturnType<typeof beside>; motion: Motion } | null {
    const at = (post: ReturnType<typeof beside>, motion: Motion) => ({ post, motion: there(post) ? motion : ('stand' as const) }), there = ({ x, z }: { x: number; z: number }) => Math.hypot(x - me.x, z - me.z) < 0.15;
    // It may have gone without them.
    if (this.halt?.over) [this.halt, this.since, this.talked] = [null, 1, this.called];
    if (!this.halt && there(this.post) && (this.since -= dt) <= 0) {
      this.halt = cars.call(this.kerb);
      this.since = this.halt ? 0 : 1;
    }
    const { halt } = this;
    if (!halt) return at(this.post, this.called ? 'phone' : 'hail');
    // The driver has to see who it is.
    if (halt.stood < 0.4) return at(this.post, 'hail');
    const [window, door] = [beside(halt.car, 0.45, 0.45), beside(halt.car, ...DOOR)];
    if (there(this.talked ? door : window)) this.since += dt;
    if (this.since > (this.talked ? 0.6 : 2.6)) {
      if (this.talked) {
        halt.over = true;
        return null;
      }
      [this.talked, this.since] = [true, 0];
    }
    return this.talked ? at(door, 'stand') : at(window, 'talk');
  }
}
