import type { Body } from './traffic.ts';
import { blocked, type Obstacles } from '../ground/walk.ts';

export type Mode = 'fly' | 'walk' | 'drive';
export type Command = 'up' | 'down' | 'left' | 'right' | 'fast';

const KEYS: Record<string, Command> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'fast', ShiftRight: 'fast',
};
export const commandFor = (code: string): Command | undefined => KEYS[code];

/** The visitor on foot or at the wheel. */
export class Player {
  body: Body = { x: 0, z: 0, heading: 0, speed: 0 };
  pitch = 0;
  /** Hard knocks so far. */
  crashes = 0;
  held = new Set<Command>();

  step(mode: 'walk' | 'drive', dt: number, cells: Obstacles[], cars: Body[]) {
    const axis = (plus: Command, minus: Command) => Number(this.held.has(plus)) - Number(this.held.has(minus));
    const { body } = this;
    if (mode === 'walk') {
      const [ahead, aside] = [axis('up', 'down'), axis('right', 'left')];
      body.speed = ahead || aside ? (this.held.has('fast') ? 9 : 3.2) : 0;
      const direction = body.heading + Math.atan2(aside, ahead);
      const x = body.x + Math.cos(direction) * body.speed * dt;
      const z = body.z + Math.sin(direction) * body.speed * dt;
      // One axis at a time, so walking into a wall at an angle slides along it.
      if (!blocked(cells, x, body.z)) body.x = x;
      if (!blocked(cells, body.x, z)) body.z = z;
      return;
    }
    const pedal = axis('up', 'down');
    if (pedal > 0) body.speed += (body.speed < 0 ? 14 : 6.5) * dt;
    else if (pedal < 0) body.speed -= (body.speed > 0 ? 14 : 4) * dt;
    else body.speed -= Math.sign(body.speed) * Math.min(Math.abs(body.speed), 2.5 * dt);
    body.speed = Math.max(-7, Math.min(38, body.speed));
    const grip = Math.min(1, Math.abs(body.speed) / 6) * Math.max(0.5, 1.6 - Math.abs(body.speed) * 0.035);
    const heading = body.heading + axis('right', 'left') * grip * Math.sign(body.speed) * dt;
    const [dx, dz] = [Math.cos(heading), Math.sin(heading)];
    const x = body.x + dx * body.speed * dt;
    const z = body.z + dz * body.speed * dt;
    const wall = [-1.7, 0, 1.7].some(l => blocked(cells, x + dx * l, z + dz * l));
    const crash = cars.some(c => Math.abs((c.y ?? 0) - (body.y ?? 0)) < 3 && Math.hypot(c.x - x, c.z - z) < 3 && Math.hypot(c.x - x, c.z - z) < Math.hypot(c.x - body.x, c.z - body.z));
    if (wall || crash) {
      if (Math.abs(body.speed) > 3) this.crashes++;
      body.speed *= -0.25;
    }
    else Object.assign(body, { x, z, heading });
  }
}
