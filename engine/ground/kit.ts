import * as THREE from 'three';
import { CELL, type Cell, type Points } from '../types.ts';

// Small shapes and ground geometry shared by the things of the streets, the yards, the car washes and the feasts.

export const cyl = (r: number, from: number, to: number, x = 0, z = 0, sides = 8, top = r, open = false) =>
  new THREE.CylinderGeometry(top, r, to - from, sides, 1, open).translate(x, (from + to) / 2, z);
/** A turned shape from radius and height pairs. */
export const lathe = (profile: [r: number, y: number][], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** A flat patch on a face that looks at the road: paper, screens, slits. */
export const face = (x: number, y: number, z: number, w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z);
export const flat = (g: THREE.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
export const times = <T>(n: number, each: (i: number) => T) => Array.from({ length: n }, (_, i) => each(i));

/** What the material of the trims draws on a face by itself: it goes to v of the uv where u is 0. */
export const BRICK = 1, PLASTER = 2;
/**
 * Bricks and rough plaster are too small to be made of triangles: they are drawn by the place on the wall. For withYears() in scene.ts.
 * How far along its wall a point lies is found at the corners: ten kilometres from the middle of the city a pixel cannot tell which way the wall runs.
 */
export const GRAIN_VERTEX = `
  vec3 facing = normal; vec4 onWall = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    facing = mat3(instanceMatrix) * facing; onWall = instanceMatrix * onWall;
  #endif
  facing = mat3(modelMatrix) * facing; onWall = modelMatrix * onWall;
  vAlong = dot(onWall.xz, normalize(vec2(-facing.z, facing.x) + 0.00001));`;
export const GRAIN_FUNCTIONS = `
  float grainHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float grainNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grainHash(i), grainHash(i + vec2(1, 0)), f.x), mix(grainHash(i + vec2(0, 1)), grainHash(i + vec2(1, 1)), f.x), f.y);
  }`;
export const GRAIN_PIXEL = `
  vec2 p = vec2(vAlong, vCity.y), pixel = fwidth(p);
  if (vShop.x < 0.1 && vShop.y > 0.5) {
    if (vShop.y < 1.5) {
      vec2 size = vec2(3.85, 11.8), brick = p * size, blur = pixel * size;
      brick.x += 0.5 * mod(floor(brick.y), 2.0);
      float seen = 1.0 - smoothstep(0.3, 0.8, max(blur.x, blur.y));
      vec2 joint = smoothstep(vec2(0.47, 0.41) - blur, vec2(0.48, 0.43) + blur * 0.5, abs(fract(brick) - 0.5));
      diffuseColor.rgb *= 1.0 + (grainHash(floor(brick)) - 0.5) * 0.4 * seen;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.45, 0.36), mix(0.14, max(joint.x, joint.y), seen) * 0.75);
    }
    // Blotches, streaks of rain from the top, dust from the street.
    diffuseColor.rgb *= 0.82 + 0.2 * grainNoise(p * 1.7) + 0.12 * grainNoise(p * 11.0) * (1.0 - smoothstep(0.02, 0.12, pixel.y)) + 0.1 * grainNoise(p * vec2(5.0, 0.6));
    diffuseColor.rgb *= mix(vec3(0.8, 0.74, 0.66), vec3(1.0), smoothstep(0.0, 0.7, p.y + 0.35 * grainNoise(p * 2.6)));
  }`;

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

/** Further from a square than this nobody asks about what is there, decimetres. */
const BESIDE = 1000;
/**
 * A square with all that comes near it, by steps, in decimetres from its corner. What is big (avenues, railways, blocks of flats,
 * canals) is kept in the outline of the whole city and not in the details of a square, and both are filed under the square they
 * begin in and may run far into the next one. So whoever puts something between them has to ask for all of it.
 * `cellAt`: the details of a square, if they are known.
 */
export function* whole(key: string, cell: Cell, outline: Map<string, Cell>, cellAt: (key: string) => Cell | null | undefined = () => null): Generator<void, Cell> {
  const [i, j] = key.split('_').map(Number), size = CELL * 10;
  const all: Cell = { ...cell, buildings: [...cell.buildings], roads: [...cell.roads], areas: [...cell.areas], waterways: [...cell.waterways] };
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const near = `${i + a}_${j + b}`, [dx, dz] = [a * size, b * size];
    const beside = ({ p }: { p: Points }) => {
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let n = 0; n < p.length; n += 2) {
        x0 = Math.min(x0, p[n]); x1 = Math.max(x1, p[n]);
        z0 = Math.min(z0, p[n + 1]); z1 = Math.max(z1, p[n + 1]);
      }
      return x1 + dx > -BESIDE && z1 + dz > -BESIDE && x0 + dx < size + BESIDE && z0 + dz < size + BESIDE;
    };
    const moved = (p: Points) => (a || b ? p.map((v, n) => v + (n % 2 ? dz : dx)) : p);
    for (const from of [outline.get(near), a || b ? cellAt(near) : null]) {
      if (!from) continue;
      for (const r of from.roads) if (beside(r)) all.roads.push({ ...r, p: moved(r.p) });
      for (const w of from.waterways) if (beside(w)) all.waterways.push({ ...w, p: moved(w.p) });
      for (const c of from.areas) if (c.k !== 'green' && beside(c)) all.areas.push({ ...c, p: moved(c.p), ...(c.o && { o: c.o.map(moved) }) });
      // One floor: a house of another square is only in the way here, its yard is made there.
      for (const h of from.buildings) if (beside(h)) all.buildings.push(a || b ? { ...h, p: moved(h.p), ...(h.o && { o: h.o.map(moved) }), l: 1 } : h);
      if (a || b) for (const p of from.pavements) if (beside({ p })) all.roads.push({ p: moved(p), w: 24, c: 3 });
      yield;
    }
  }
  return all;
}

/** Work too long for one frame is a generator that stops for breath now and then; this runs it to the end at once. */
export function finish<T>(job: Generator<void, T>): T {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}
