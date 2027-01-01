// Where the metro runs above the streets, and what stands there. The map says of every piece of track whether it is a tunnel or a bridge.
import { inside, type Pt } from './geo.ts';

export type Track = 'tunnel' | 'bridge' | 'ground';
/** Height of the track on a viaduct, metres, and the steepest climb a metro train is given. */
export const [HEIGHT, SLOPE] = [8, 0.04];
/** Points no further apart than this where the track climbs. */
const STEP = 20;

/** Pieces of a line that can be seen from the street, with the height of every point: out of the tunnel, up the ramp, along the viaduct. */
export function aloft(line: Pt[], kinds: Track[]): { p: Pt[]; y: number[] }[] {
  if (!kinds.includes('bridge')) return [];
  const p: Pt[] = [];
  const k: Track[] = [];
  line.forEach((q, i) => {
    if (i) {
      const [a, n] = [line[i - 1], Math.ceil(Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) / STEP)];
      // Between two points the track is what both of them are, and open ground next to a tunnel.
      const between: Track = kinds[i] === kinds[i - 1] ? kinds[i] : [kinds[i], kinds[i - 1]].includes('tunnel') ? 'ground' : 'bridge';
      for (let j = 1; j < n && between !== 'tunnel'; j++) {
        p.push([a[0] + ((q[0] - a[0]) * j) / n, a[1] + ((q[1] - a[1]) * j) / n]);
        k.push(between);
      }
    }
    p.push(q);
    k.push(kinds[i]);
  });
  /** Metres along the line to the nearest point of a kind. */
  const to = (kind: Track) => {
    const far = p.map((_, i) => (k[i] === kind ? 0 : Infinity));
    const gap = (i: number) => Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    for (let i = 1; i < p.length; i++) far[i] = Math.min(far[i], far[i - 1] + gap(i));
    for (let i = p.length - 1; i > 0; i--) far[i - 1] = Math.min(far[i - 1], far[i] + gap(i));
    return far;
  };
  const [tunnel, bridge] = [to('tunnel'), to('bridge')];
  const y = p.map((_, i) => Math.min(HEIGHT, SLOPE * tunnel[i], k[i] === 'bridge' ? HEIGHT : Math.max(0, HEIGHT - SLOPE * bridge[i])));
  const pieces: { p: Pt[]; y: number[] }[] = [];
  for (let i = 0; i < p.length; i++) {
    if (!y[i]) continue;
    const from = Math.max(0, i - 1);
    while (i < p.length && y[i]) i++;
    pieces.push({ p: p.slice(from, i + 1), y: y.slice(from, i + 1) });
  }
  return pieces;
}

/** A station on the viaduct: its middle on the track, the direction of the track in radians, and its length. */
export interface Hall { p: Pt; angle: number; length: number }
/** The building the track runs through is the station itself; null for a house that only stands near. */
export function hallIn(outer: Pt[], pieces: { p: Pt[] }[]): Hall | null {
  const [xs, zs] = [outer.map(q => q[0]), outer.map(q => q[1])];
  const box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  if (Math.hypot(box[1] - box[0], box[3] - box[2]) < 50) return null;
  for (const { p } of pieces) {
    const within: Pt[] = [];
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]];
      if (Math.max(a[0], b[0]) < box[0] || Math.min(a[0], b[0]) > box[1] || Math.max(a[1], b[1]) < box[2] || Math.min(a[1], b[1]) > box[3]) continue;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
      for (let j = 0; j < n; j++) {
        const q: Pt = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n];
        if (inside(q, outer)) within.push(q);
      }
    }
    if (within.length < 2) continue;
    const [first, last] = [within[0], within.at(-1)!];
    const length = Math.hypot(last[0] - first[0], last[1] - first[1]);
    if (length > 40) return { p: [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2], angle: Math.atan2(last[1] - first[1], last[0] - first[0]), length };
  }
  return null;
}
