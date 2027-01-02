import { type Building, Kind, type Points } from '../types.ts';

const RADIUS = 0.45;
/** Anything that starts higher than this can be walked under. */
const HEADROOM = 22; // decimetres

export interface Obstacles { x: number; z: number; list: Building[]; boxes: Float32Array; /** All the boxes together: most questions are about places far from a cell. */ all: [x0: number, z0: number, x1: number, z1: number] }

/** Footprints of one cell, with bounding boxes in city metres for a quick first check. */
export function obstacles(x: number, z: number, buildings: Building[]): Obstacles {
  const list = buildings.filter(b => (b.m ?? 0) < HEADROOM);
  const boxes = new Float32Array(list.length * 4), all: Obstacles['all'] = [Infinity, Infinity, -Infinity, -Infinity];
  list.forEach(({ p }, i) => {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let j = 0; j < p.length; j += 2) {
      x0 = Math.min(x0, p[j]);
      x1 = Math.max(x1, p[j]);
      z0 = Math.min(z0, p[j + 1]);
      z1 = Math.max(z1, p[j + 1]);
    }
    boxes.set([x + x0 / 10 - RADIUS, z + z0 / 10 - RADIUS, x + x1 / 10 + RADIUS, z + z1 / 10 + RADIUS], i * 4);
    for (const k of [0, 1]) all[k] = Math.min(all[k], boxes[i * 4 + k]);
    for (const k of [2, 3]) all[k] = Math.max(all[k], boxes[i * 4 + k]);
  });
  return { x, z, list, boxes, all };
}

/**
 * A rectangle of ground in the shape of a building, as obstacles() and those who place things take them.
 * From x0 to x1 ahead of the point and from z0 to z1 aside of it, turned by `angle` degrees; metres.
 */
export function rect(x: number, z: number, angle: number, [x0, x1, z0, z1]: number[]): Building {
  const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  return { p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([u, v]) => [(x + u * c - v * s) * 10, (z + u * s + v * c) * 10]), h: 25, k: Kind.public };
}
/** A wall between two points. */
export const wall = ([ax, az, bx, bz]: number[]) => rect(ax, az, (Math.atan2(bz - az, bx - ax) * 180) / Math.PI, [0, Math.hypot(bx - ax, bz - az), -0.11, 0.11]);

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
  for (const { x: ox, z: oz, list, boxes, all } of cells) {
    if (x < all[0] || z < all[1] || x > all[2] || z > all[3]) continue;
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
