import { sunVector } from '../sky/sun.ts';

export interface Block { ring: [x: number, z: number][]; height: number }
const STEP = 10; // minutes

/** Is a point at height y hidden from the sun by one of the blocks? */
export function shaded(x: number, y: number, z: number, sun: readonly [number, number, number], blocks: Block[]) {
  const flat = Math.hypot(sun[0], sun[2]);
  if (flat < 1e-6) return false;
  const [dx, dz, climb] = [sun[0] / flat, sun[2] / flat, sun[1] / flat];
  for (const { ring, height } of blocks) {
    if (height <= y) continue;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az, bx, bz] = [ring[j][0] - x, ring[j][1] - z, ring[i][0] - x, ring[i][1] - z];
      const [ex, ez] = [bx - ax, bz - az];
      const det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-9) continue;
      const distance = (ax * ez - az * ex) / det;
      const along = (ax * dz - az * dx) / det;
      if (distance > 0.05 && along >= 0 && along <= 1 && y + distance * climb < height) return true;
    }
  }
  return false;
}

/** Minutes of direct sun a point gets on a clear day. */
export function sunMinutes(point: { x: number; y: number; z: number }, date: string, blocks: Block[]) {
  let minutes = 0;
  for (let m = 4 * 60; m < 21 * 60; m += STEP) {
    const sun = sunVector(date, m / 60);
    // The last two degrees are lost in haze and trees.
    if (sun[1] > 0.035 && !shaded(point.x, point.y, point.z, sun, blocks)) minutes += STEP;
  }
  return minutes;
}
