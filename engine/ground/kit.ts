import * as THREE from 'three';
import { CELL, type Cell, type Road } from '../types.ts';

// Small shapes and ground geometry shared by the things of the streets, the yards, the car washes and the feasts.

export const cyl = (r: number, from: number, to: number, x = 0, z = 0, sides = 8, top = r, open = false) =>
  new THREE.CylinderGeometry(top, r, to - from, sides, 1, open).translate(x, (from + to) / 2, z);
/** A turned shape from radius and height pairs. */
export const lathe = (profile: [r: number, y: number][], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** A flat patch on a face that looks at the road: paper, screens, slits. */
export const face = (x: number, y: number, z: number, w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z);
export const flat = (g: THREE.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
export const times = <T>(n: number, each: (i: number) => T) => Array.from({ length: n }, (_, i) => each(i));

/** What the material of the trims draws on a face by itself, see withYears() in scene.ts: it goes to v of the uv. */
export const BRICK = 1, PLASTER = 2;

/** Uneven on purpose, the same every time: 0..1. */
export const jitter = (i: number) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;

export function hash(a: number, b: number, salt: number) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Math.hypot is several times slower, and this runs for every candidate place. */
export const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** Distance from a point to a segment. */
export function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return length(x - ax - dx * t, z - az - dz * t);
}

/** Distance from a segment to the box |u| <= a, |v| <= b, in the axes of the box. */
export function toBox(u0: number, v0: number, u1: number, v1: number, a: number, b: number) {
  // Does it go through: clip it by the four sides.
  let from = 0, to = 1;
  for (const [p, d, half] of [[u0, u1 - u0, a], [v0, v1 - v0, b]]) {
    if (!d) {
      if (Math.abs(p) > half) from = 2;
      continue;
    }
    const [s, t] = [(-half - p) / d, (half - p) / d];
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  if (from <= to) return 0;
  const outside = (u: number, v: number) => length(Math.max(0, Math.abs(u) - a), Math.max(0, Math.abs(v) - b));
  return Math.min(outside(u0, v0), outside(u1, v1), toSegment(a, b, u0, v0, u1, v1), toSegment(-a, b, u0, v0, u1, v1), toSegment(a, -b, u0, v0, u1, v1), toSegment(-a, -b, u0, v0, u1, v1));
}

/** Even-odd over all rings, so a courtyard is outside. */
export function insideOf(rings: number[][], x: number, z: number) {
  let inside = false;
  for (const p of rings) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const az = p[i + 1] / 10, bz = p[j + 1] / 10;
      if (az > z !== bz > z && x < p[i] / 10 + ((z - az) / (bz - az)) * (p[j] / 10 - p[i] / 10)) inside = !inside;
    }
  }
  return inside;
}

/**
 * Roads, paths and pavements in and beside a square, in decimetres from its corner. A road is filed under the square it begins in
 * and may run far into the next one, so whatever stands by the roads has to ask the squares around too.
 * `mains`: the main roads of the overview by square, `cellAt`: the details of a square, if they are known.
 */
export function waysAround(key: string, mains: Map<string, Road[]>, cellAt: (key: string) => Cell | null | undefined = () => null): Road[] {
  const [i, j] = key.split('_').map(Number);
  const ways: Road[] = [];
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const near = `${i + a}_${j + b}`;
      const cell = a || b ? cellAt(near) : null;
      const pavements = cell?.pavements.map((p): Road => ({ p, w: 24, c: 3 })) ?? [];
      for (const road of [...(mains.get(near) ?? []), ...(cell?.roads ?? []), ...pavements]) ways.push({ ...road, p: road.p.map((v, n) => v + (n % 2 ? b : a) * CELL * 10) });
    }
  }
  return ways;
}

/** Work too long for one frame is a generator that stops for breath now and then; this runs it to the end at once. */
export function finish<T>(job: Generator<void, T>): T {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}
