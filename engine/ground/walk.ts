import type { Building, Points } from '../types.ts';

const RADIUS = 0.45;
/** Anything that starts higher than this can be walked under. */
const HEADROOM = 22; // decimetres

export interface Obstacles { x: number; z: number; list: Building[]; boxes: Float32Array }

/** Footprints of one cell, with bounding boxes in city metres for a quick first check. */
export function obstacles(x: number, z: number, buildings: Building[]): Obstacles {
  const list = buildings.filter(b => (b.m ?? 0) < HEADROOM);
  const boxes = new Float32Array(list.length * 4);
  list.forEach(({ p }, i) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let j = 0; j < p.length; j += 2) {
      x0 = Math.min(x0, p[j]);
      x1 = Math.max(x1, p[j]);
      z0 = Math.min(z0, p[j + 1]);
      z1 = Math.max(z1, p[j + 1]);
    }
    boxes.set([x + x0 / 10 - RADIUS, z + z0 / 10 - RADIUS, x + x1 / 10 + RADIUS, z + z1 / 10 + RADIUS], i * 4);
  });
  return { x, z, list, boxes };
}

function ring(p: Points, x: number, z: number) {
  let within = false;
  let touching = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [p[i] / 10, p[i + 1] / 10, p[j] / 10, p[j + 1] / 10];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) within = !within;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < RADIUS) touching = true;
  }
  return { within, touching };
}

/** Is a person standing at x, z inside a building or its wall? Courtyards are free. */
export function blocked(cells: Iterable<Obstacles>, x: number, z: number) {
  for (const { x: ox, z: oz, list, boxes } of cells) {
    for (let i = 0; i < list.length; i++) {
      if (x < boxes[i * 4] || z < boxes[i * 4 + 1] || x > boxes[i * 4 + 2] || z > boxes[i * 4 + 3]) continue;
      const outer = ring(list[i].p, x - ox, z - oz);
      if (outer.touching) return true;
      if (!outer.within) continue;
      const holes = (list[i].o ?? []).map(o => ring(o, x - ox, z - oz));
      if (holes.some(h => h.touching) || !holes.some(h => h.within)) return true;
    }
  }
  return false;
}

/** Nearest free spot with some air around it, searched in widening circles. */
export function freeSpot(cells: Obstacles[], x: number, z: number): [number, number] {
  for (const room of [5, 0]) {
    for (let r = 0; r < 120; r += 2) {
      for (let a = 0; a < Math.PI * 2; a += r ? 2 / r : 7) {
        const spot: [number, number] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        if (!blocked(cells, ...spot) && (!room || [0, 1, 2, 3, 4, 5].every(i => view(cells, ...spot, i, room) >= room))) return spot;
      }
    }
  }
  return [x, z];
}

/** Metres to the first wall in a direction, up to `limit`. */
export function view(cells: Obstacles[], x: number, z: number, heading: number, limit = 60) {
  let d = 0;
  while (d < limit && !blocked(cells, x + Math.cos(heading) * d, z + Math.sin(heading) * d)) d += 0.8;
  return d;
}

/** The wanted direction, or the nearest to it in which one does not stare at a wall. */
export function openHeading(cells: Obstacles[], x: number, z: number, wanted: number) {
  for (let turn = 0; turn <= Math.PI; turn += Math.PI / 12) {
    for (const side of [1, -1]) if (view(cells, x, z, wanted + turn * side) >= 45) return wanted + turn * side;
  }
  return wanted;
}
