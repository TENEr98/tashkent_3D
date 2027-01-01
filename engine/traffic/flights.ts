import type { Runway } from '../types.ts';

export interface Plane { x: number; y: number; z: number; heading: number; pitch: number }
const EVERY = 150; // seconds between movements on one runway; landings and take-offs alternate
const APPROACH = 9000;

/** One aircraft per runway at `clock` seconds, moving into the wind (degrees it blows from). */
export function planeAt(runway: Runway, index: number, clock: number, wind: number): Plane | null {
  let [ax, az, bx, bz] = runway;
  const length = Math.hypot(bx - ax, bz - az);
  // Heading towards the wind: north is -z, east is +x.
  const [wx, wz] = [Math.sin((wind * Math.PI) / 180), -Math.cos((wind * Math.PI) / 180)];
  if ((bx - ax) * wx + (bz - az) * wz < 0) [ax, az, bx, bz] = [bx, bz, ax, az];
  const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
  const turn = clock + index * 60;
  const t = turn % EVERY;
  const landing = Math.floor(turn / EVERY) % 2 === 0;
  let s: number;
  let y = 0;
  let pitch = 0;
  if (landing) {
    const touch = Math.min(400, length / 5);
    const flying = (APPROACH + touch) / 74;
    if (t < flying) {
      s = -APPROACH + t * 74;
      y = (touch - s) * 0.0524; // the usual 3 degree glide path
      pitch = 0.05;
    } else {
      const roll = Math.min(t - flying, 68 / 1.9);
      s = touch + 70 * roll - 0.95 * roll * roll;
      if (t - flying > 68 / 1.9 || s > length) return null; // off to the taxiway
    }
  } else {
    const run = 80 / 2.4;
    if (t < run) s = 1.2 * t * t;
    else {
      s = 1.2 * run * run + (t - run) * 85;
      y = Math.max(0, t - run - 1) * 11;
      pitch = Math.min(0.2, (t - run) * 0.05);
    }
    if (s > 11_000) return null;
  }
  return { x: ax + dx * s, y, z: az + dz * s, heading: Math.atan2(dz, dx), pitch };
}
