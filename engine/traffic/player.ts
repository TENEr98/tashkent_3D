import type { Body } from './traffic.ts';
import { boxes, halfLength, halfWidth } from './driving.ts';
import { blocked, type Obstacles } from '../ground/walk.ts';

export type Mode = 'fly' | 'walk' | 'drive';
export type Command = 'up' | 'down' | 'left' | 'right' | 'fast' | 'brake';

const KEYS: Record<string, Command> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'fast', ShiftRight: 'fast', Space: 'brake',
};
export const commandFor = (code: string): Command | undefined => KEYS[code];

const between = (v: number) => Math.max(-1, Math.min(1, v));
/** What the hands of the visitor do: the keys they hold down, and where the left thumb leads on a touch screen. */
export class Hands extends Set<Command> {
  /** Forward and to the right, -1 to 1. */
  thumb = { ahead: 0, aside: 0 };
  hold(command: Command, on: boolean) {
    if (on) this.add(command);
    else this.delete(command);
  }
  lead(ahead: number, aside: number, fast: boolean) {
    this.thumb = { ahead, aside };
    this.hold('fast', fast);
  }
  /** Lets go of everything. */
  override clear() {
    super.clear();
    this.thumb = { ahead: 0, aside: 0 };
  }
  axis(plus: Command, minus: Command) {
    return Number(this.has(plus)) - Number(this.has(minus));
  }
  /** Keys and thumb together: how much they want to go forward, and to the right, -1 to 1. */
  get ahead() {
    return between(this.axis('up', 'down') + this.thumb.ahead);
  }
  get aside() {
    return between(this.axis('right', 'left') + this.thumb.aside);
  }
}

/** What a car can do: kilometres an hour at most, and seconds from standing to a hundred; its length, height and width, metres. */
export interface Drive { top?: number; brisk?: number; size?: [number, number, number] }
/** Metres a second each second: the brake pedal pressed right down on dry asphalt, a foot laid on it, and backwards. */
const [BRAKES, SLOWING, BACK] = [8, 3.2, 2.6];

/** The visitor on foot or at the wheel. */
export class Player {
  body: Body = { x: 0, z: 0, heading: 0, speed: 0 };
  pitch = 0;
  /** Hard knocks so far. */
  crashes = 0;
  held = new Hands();
  /** How hard the car brakes just now, and how its front wheels stand, radians to the right. */
  foot = 0;
  steer = 0;

  step(mode: 'walk' | 'drive', dt: number, cells: Obstacles[], cars: Body[], { top = 170, brisk = 12, size = [4.5, 1.5, 1.8] }: Drive = {}): void {
    // At two hundred an hour one frame is longer than a wall is thick.
    const parts = mode === 'drive' ? Math.ceil((Math.abs(this.body.speed) * dt) / 1.2) : 1;
    if (parts > 1) {
      for (let i = 0; i < parts; i++) this.step(mode, dt / parts, cells, cars, { top, brisk, size });
      return;
    }
    const { body, held } = this;
    if (mode === 'walk') {
      const { ahead, aside } = held;
      body.speed = Math.min(1, Math.hypot(ahead, aside)) * (held.has('fast') ? 9 : 3.2);
      const direction = body.heading + Math.atan2(aside, ahead);
      const x = body.x + Math.cos(direction) * body.speed * dt;
      const z = body.z + Math.sin(direction) * body.speed * dt;
      // One axis at a time, so walking into a wall at an angle slides along it.
      if (!blocked(cells, x, body.z)) body.x = x;
      if (!blocked(cells, body.x, z)) body.z = z;
      return;
    }
    // A thumb that steers wavers up and down: only when it is pushed well that way it is meant for a pedal. Steering is finer near the middle.
    const push = held.thumb.ahead, pedal = held.axis('up', 'down') || Math.sign(push) * Math.max(0, Math.abs(push) * 2 - 1), turn = held.aside * Math.abs(held.aside);
    const fast = Math.abs(body.speed), most = top / 3.6;
    const wanted = held.has('brake') ? BRAKES : pedal * body.speed < -0.1 ? SLOWING * Math.abs(pedal) : 0;
    // A foot takes a moment to press the pedal down.
    this.foot += (wanted - this.foot) * Math.min(1, dt * (wanted ? 5 : 15));
    if (wanted) body.speed -= Math.sign(body.speed) * Math.min(fast, this.foot * dt);
    // The push grows weaker towards the top speed, so that a hundred is there in the seconds the catalogue says.
    else if (pedal > 0) body.speed += pedal * (most / brisk) * Math.atanh(Math.min(0.97, 100 / top)) * (1 - (body.speed / most) ** 2) * dt;
    else if (pedal < 0) body.speed += pedal * BACK * dt;
    else body.speed -= Math.sign(body.speed) * Math.min(fast, (0.7 + fast * 0.03) * dt);
    body.speed = Math.max(-7, body.speed);
    this.steer += (turn * Math.max(0.12, 0.6 - fast * 0.02) - this.steer) * Math.min(1, dt * 8);
    const grip = Math.min(1, fast / 6) * Math.min(Math.max(0.5, 1.6 - fast * 0.035), 19 / Math.max(1, fast));
    const heading = body.heading + turn * grip * Math.sign(body.speed) * dt;
    const [dx, dz] = [Math.cos(heading), Math.sin(heading)];
    const x = body.x + dx * body.speed * dt;
    const z = body.z + dz * body.speed * dt;
    const wall = [-1.7, 0, 1.7].some(l => blocked(cells, x + dx * l, z + dz * l));
    // Bumper to bumper, side by side: as the bodies are. Out of one that has run into it a car may drive away, wherever it likes.
    const meets = (c: Body, x: number, z: number, heading: number) => boxes(x, z, Math.cos(heading), Math.sin(heading), size[0] / 2, size[2] / 2, c.x, c.z, Math.cos(c.heading), Math.sin(c.heading), halfLength(c), halfWidth(c));
    const crash = cars.some(c => Math.abs((c.y ?? 0) - (body.y ?? 0)) < 3 && meets(c, x, z, heading) && !meets(c, body.x, body.z, body.heading));
    if (wall || crash) {
      if (Math.abs(body.speed) > 3) this.crashes++;
      body.speed *= -0.25;
    }
    else Object.assign(body, { x, z, heading });
  }
}
