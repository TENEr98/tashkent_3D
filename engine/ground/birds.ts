// Birds on the ground. They keep in small flocks beside the road, on squares and under trees, peck about, and take wing before a car or somebody who
// comes too close: a few first, the others after them. A little further on they come down again.

/** Somebody birds are afraid of: a car, or one on foot. */
export interface Threat { x: number; z: number; heading: number; speed: number; car: boolean }
export interface Bird { flock: number; x: number; y: number; z: number; heading: number; /** Nose up, radians; below nought it pecks. */ pitch: number; flies: boolean; vx: number; vy: number; vz: number; /** Seconds until it does something else, or until it takes wing. */ wait: number; scared: boolean; walks: boolean; to: { x: number; z: number } }
interface Flock { x: number; z: number; wide: number }

/** So many keep together. */
const TOGETHER = 6;
/** They live between these distances from the viewer, metres: nobody sees them come nearer than the first. */
const [NEAREST, FURTHEST] = [26, 62];
/** Further behind than this they are needed elsewhere. */
const LOST = 84;
/** How high they fly to the next place, and how fast: metres, metres a second. */
const [HIGH, FAST] = [5.5, 7.5];

export class Birds {
  readonly all: Bird[] = [];
  private flocks: Flock[];
  private random: () => number;
  constructor(flocks: number, random: () => number = Math.random) {
    this.random = random;
    this.flocks = Array.from({ length: flocks }, () => ({ x: Infinity, z: Infinity, wide: 1.2 + random() * 1.6 }));
    for (let flock = 0; flock < flocks; flock++) for (let i = 0; i < TOGETHER; i++) this.all.push({ flock, x: Infinity, y: 0, z: Infinity, heading: random() * 6.3, pitch: 0, flies: false, vx: 0, vy: 0, vz: 0, wait: random() * 2, scared: false, walks: false, to: { x: 0, z: 0 } });
  }

  /**
   * One step. `view`: the middle of what is looked at, and which way it moves; `free`: whether birds may sit at a place. Says how many have taken wing just now.
   */
  update(dt: number, view: { x: number; z: number; vx?: number; vz?: number }, free: (x: number, z: number) => boolean, threats: Iterable<Threat>): number {
    for (const [n, flock] of this.flocks.entries()) {
      if (Math.hypot(flock.x - view.x, flock.z - view.z) < LOST) continue;
      // Ahead of one who moves on.
      const fast = Math.hypot(view.vx ?? 0, view.vz ?? 0), way = fast > 2 ? Math.atan2(view.vz!, view.vx!) + (this.random() - 0.5) * 1.7 : this.random() * Math.PI * 2;
      if (!this.settle(flock, view.x, view.z, way, NEAREST + 6 + this.random() * (FURTHEST - NEAREST - 6), free)) continue;
      for (const b of this.all) if (b.flock === n) Object.assign(b, this.beside(flock), { y: 0, vx: 0, vy: 0, vz: 0, flies: false, scared: false, pitch: 0, wait: this.random() * 2 });
    }
    const near = [...threats].filter(t => Math.hypot(t.x - view.x, t.z - view.z) < LOST + 20);
    let rose = 0;
    for (const b of this.all) {
      if (b.x === Infinity) continue;
      b.wait -= dt;
      if (b.flies) this.fly(b, dt);
      else if (b.scared) {
        if (b.wait <= 0) {
          this.rise(b, near, view, free);
          rose++;
        }
      } else if (near.some(t => afraid(b, t))) {
        // The neighbours follow a moment later.
        for (const o of this.all) if (o.flock === b.flock && !o.flies && !o.scared && Math.hypot(o.x - b.x, o.z - b.z) < 3) Object.assign(o, { scared: true, wait: o === b ? 0 : 0.05 + this.random() * 0.4 });
      } else this.peck(b, dt);
    }
    return rose;
  }

  private settle(flock: Flock, x: number, z: number, way: number, far: number, free: (x: number, z: number) => boolean) {
    for (let tries = 0; tries < 6; tries++) {
      const turn = way + (tries ? (this.random() - 0.5) * (1 + tries) : 0), at = { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far };
      if (!free(at.x, at.z)) continue;
      Object.assign(flock, at);
      return true;
    }
    return false;
  }
  private beside({ x, z, wide }: Flock) {
    const [turn, out] = [this.random() * Math.PI * 2, Math.sqrt(this.random()) * wide];
    return { x: x + Math.cos(turn) * out, z: z + Math.sin(turn) * out };
  }

  /** On the ground: some steps, then a few pecks. */
  private peck(b: Bird, dt: number) {
    if (b.wait <= 0) {
      b.walks = !b.walks;
      b.wait = b.walks ? 0.5 + this.random() * 1.6 : 1 + this.random() * 2.5;
      b.to = this.beside(this.flocks[b.flock]);
    }
    if (!b.walks) {
      b.pitch = -Math.max(0, Math.sin(b.wait * 9)) * 0.55;
      return;
    }
    const [dx, dz] = [b.to.x - b.x, b.to.z - b.z], far = Math.hypot(dx, dz), turn = Math.atan2(dz, dx) - b.heading;
    if (far < 0.08) b.wait = 0;
    b.pitch = 0;
    b.heading += Math.max(-5 * dt, Math.min(5 * dt, Math.atan2(Math.sin(turn), Math.cos(turn))));
    const step = Math.min(far, 0.34 * dt);
    b.x += Math.cos(b.heading) * step;
    b.z += Math.sin(b.heading) * step;
  }
  private rise(b: Bird, threats: Threat[], view: { x: number; z: number }, free: (x: number, z: number) => boolean) {
    const flock = this.flocks[b.flock], worst = threats.reduce<Threat | null>((best, t) => (!best || Math.hypot(t.x - b.x, t.z - b.z) < Math.hypot(best.x - b.x, best.z - b.z) ? t : best), null);
    const away = worst ? Math.atan2(b.z - worst.z, b.x - worst.x) + (this.random() - 0.5) * 0.9 : this.random() * 6.3;
    // The first to go chooses for all where they come down.
    if (Math.hypot(flock.x - b.x, flock.z - b.z) < 6) this.settle(flock, b.x, b.z, away, 16 + this.random() * 16, free);
    if (Math.hypot(flock.x - view.x, flock.z - view.z) > LOST) Object.assign(flock, { x: b.x, z: b.z });
    Object.assign(b, { flies: true, scared: false, heading: away, vx: Math.cos(away) * 3, vz: Math.sin(away) * 3, vy: 3.4 + this.random(), wait: 0.9 + this.random() * 0.5, to: this.beside(flock) });
  }
  private fly(b: Bird, dt: number) {
    const [dx, dz] = [b.to.x - b.x, b.to.z - b.z], far = Math.hypot(dx, dz), ease = Math.min(1, dt * 2.2);
    // Up and away first, then towards the place, lower and lower.
    const fast = Math.min(FAST, 1.2 + far * 0.9), high = Math.min(HIGH, Math.max(0, far - 0.6) * 0.5);
    if (b.wait <= 0) {
      b.vx += ((far ? dx / far : 0) * fast - b.vx) * ease;
      b.vz += ((far ? dz / far : 0) * fast - b.vz) * ease;
      b.vy += (Math.max(-2.6, Math.min(2.6, (high - b.y) * 1.6)) - b.vy) * ease;
    }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y = Math.max(0, b.y + b.vy * dt);
    const turn = Math.atan2(b.vz, b.vx) - b.heading;
    b.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
    b.pitch = Math.max(-0.4, Math.min(0.7, b.vy * 0.16));
    if (b.wait <= 0 && b.y < 0.12 && far < 1.6) Object.assign(b, { flies: false, y: 0, vx: 0, vy: 0, vz: 0, pitch: 0, wait: 0.4 + this.random(), walks: false });
  }
}

/** Is it time to go? Cars are feared for as far as they come in a second, in their way; people only close by, and more when they run. */
function afraid(b: Bird, { x, z, heading, speed, car }: Threat) {
  const [dx, dz] = [b.x - x, b.z - z], far = Math.hypot(dx, dz);
  if (!car) return far < (speed > 5 ? 4 : speed > 0.3 ? 1.5 : 0.7);
  if (Math.abs(speed) < 0.8) return far < 1.6;
  const ahead = (dx * Math.cos(heading) + dz * Math.sin(heading)) * Math.sign(speed), aside = Math.abs(dz * Math.cos(heading) - dx * Math.sin(heading));
  return ahead > -2.5 && ahead < 3.5 + Math.abs(speed) * 0.75 && aside < 2.4;
}
