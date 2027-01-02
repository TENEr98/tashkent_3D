// The green cross over the door of a pharmacy: lit while it is open, so at night only those on duty glow.
import * as THREE from 'three';
import { hoursOf, openAt } from '../hours.ts';
import { placeOf } from '../people/errands.ts';
import type { SearchEntry } from '../types.ts';
import { stationary } from './stationary.ts';

export interface Pharmacy { x: number; z: number; hours?: string }
/** A house of the map: its outline, decimetres from `ox`, `oz`. */
export interface Walls { p: number[]; ox: number; oz: number }

export const pharmaciesOf = (names: SearchEntry[], hours: Map<string, string>): Pharmacy[] =>
  names.filter(([name, , , more]) => placeOf(`${name} ${more ?? ''}`) === 'pharmacy').map(([, x, z]) => ({ x, z, hours: hours.get(`${x},${z}`) }));

/** Where the map says nothing, one pharmacy in eight is taken to be on duty all night. Assumed. */
const onDuty = ({ x, z }: Pharmacy) => Math.abs(x * 7 + z * 13) % 8 === 0;
export const lit = (p: Pharmacy, hour: number, weekday: number, rest: boolean, month: number) =>
  openAt(hoursOf('pharmacy', { weekday, rest, month }, p.hours ?? (onDuty(p) ? '24/7' : undefined)).spans, hour);

/** On the wall nearest to the point of the map, facing away from the house; null when no wall is near: such a pharmacy gets no sign. */
export function onWall(p: Pharmacy, houses: Walls[]) {
  let best: { x: number; z: number; turn: number; away: number } | null = null;
  for (const { p: ring, ox, oz } of houses) {
    const x = (p.x - ox) * 10, z = (p.z - oz) * 10;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, dx, dz] = [ring[j], ring[j + 1], ring[i] - ring[j], ring[i + 1] - ring[j + 1]];
      const long = Math.hypot(dx, dz);
      if (long < 30) continue;
      const t = Math.max(0.15, Math.min(0.85, ((x - ax) * dx + (z - az) * dz) / (long * long)));
      const [qx, qz] = [ax + dx * t, az + dz * t];
      const away = Math.hypot(qx - x, qz - z) / 10;
      if (away > 15 || away >= (best?.away ?? Infinity)) continue;
      // Which side is outside is told by stepping off the wall and asking whether one is still in the house.
      let [nx, nz] = [dz / long, -dx / long];
      if (inside(ring, qx + nx, qz + nz)) [nx, nz] = [-nx, -nz];
      // Out in front of the balconies, which stand 1.2 m from the wall.
      best = { x: ox + (qx + nx * 13) / 10, z: oz + (qz + nz * 13) / 10, turn: Math.atan2(nx, nz), away };
    }
  }
  return best;
}
function inside(p: number[], x: number, z: number) {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

const cross = () => {
  const shape = new THREE.Shape();
  const [a, b] = [0.13, 0.4];
  [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]].forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
};
/** From further than this a cross of eighty centimetres is a point. */
const SEEN = 250;

export class PharmacySigns {
  readonly group = stationary(new THREE.Group());
  private all: Pharmacy[] = [];
  private on = new THREE.InstancedMesh(cross(), new THREE.MeshBasicMaterial({ color: '#35e07a', toneMapped: false }), 64);
  private off = new THREE.InstancedMesh(this.on.geometry, new THREE.MeshLambertMaterial({ color: '#2c7a4b' }), 64);
  private chosen = '';

  constructor() {
    this.group.add(this.on, this.off);
    for (const mesh of [this.on, this.off]) [mesh.count, mesh.frustumCulled] = [0, false];
  }
  learn(all: Pharmacy[]) {
    this.all = all;
    this.chosen = '';
  }

  /** True when a sign has come, gone, gone out or lit up. `houses` is asked only when the signs are chosen anew. */
  update(camera: THREE.Vector3, hour: number, day: { weekday: number; rest: boolean; month: number }, houses: () => Walls[]) {
    const key = camera.y > 150 ? '-' : `${Math.round(camera.x / 40)} ${Math.round(camera.z / 40)} ${Math.floor(hour * 4)} ${day.weekday} ${this.all.length}`;
    if (key === this.chosen) return false;
    this.chosen = key;
    const near = key === '-' ? [] : this.all.filter(p => Math.hypot(p.x - camera.x, p.z - camera.z) < SEEN);
    const walls = near.length ? houses() : [];
    const matrix = new THREE.Matrix4();
    this.on.count = this.off.count = 0;
    for (const p of near) {
      const at = onWall(p, walls);
      const mesh = lit(p, hour, day.weekday, day.rest, day.month) ? this.on : this.off;
      if (at && mesh.count < 64) mesh.setMatrixAt(mesh.count++, matrix.makeRotationY(at.turn).setPosition(at.x, 3.1, at.z));
    }
    this.on.instanceMatrix.needsUpdate = this.off.instanceMatrix.needsUpdate = true;
    return true;
  }
}
