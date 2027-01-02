import * as THREE from 'three';
import { cyl, flat, hash } from './kit.ts';
import { box, part } from '../models/models.ts';
import { laneCount } from '../traffic/lanes.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, type Cell } from '../types.ts';
import type { Spot } from '../traffic/ride.ts';

// The covers of the wells under the roads. Where exactly they lie nobody tells, so they follow the rules by which sewers are laid: along the road in one
// of the lanes, a well at least every fifty metres, and a pair for water before the crossings. Some have sunk, some rattle under a wheel.

/** Metres between two wells of a sewer of common width; of the cables that lie beside it under the avenues; and of both under small streets. */
const [APART, CABLES, SMALL] = [50, 68, 80];
const [IRON, RIM, DARK] = ['#4d4f50', '#6b6d6c', '#141516'];
/** A cast lid in its frame, 64 cm across, and around it the asphalt that was laid anew. `deep`: how far it has sunk below the road. */
const lid = (deep: number) => () => {
  const at = 0.012, rim = (from: number, to: number, css: string, y = at) => part(new THREE.RingGeometry(from, to, 20, 1).rotateX(-Math.PI / 2).translate(0, y, 0), css);
  return mergeGeometries([
    // Patched by a square or by a round piece, never quite as dark as the road.
    part(flat(new THREE.PlaneGeometry(1.5, 1.36), 0.006), deep ? '#2b2c2d' : '#3c3d3e'),
    rim(0.32, 0.4, RIM), rim(0.3, 0.325, DARK), ...(deep ? [rim(0.4, 0.5, '#1d1e1f', 0.009)] : []),
    part(flat(new THREE.CircleGeometry(0.305, 20), at - 0.002), deep ? '#393b3c' : IRON), rim(0.235, 0.26, RIM, at + 0.003), rim(0.1, 0.12, RIM, at + 0.003),
    // Studs for the tyres, and two slots for the hook.
    ...Array.from({ length: 10 }, (_, i) => part(box(0.07, 0.006, 0.022, 0.178, at + 0.002).rotateY((i * Math.PI) / 5), RIM)),
    ...[-0.28, 0.28].map(x => part(flat(new THREE.PlaneGeometry(0.035, 0.05), at + 0.004).translate(x, 0, 0), DARK)),
  ]);
};
/** For water: smaller, with a strap across. */
const valve = () =>
  mergeGeometries([
    part(flat(new THREE.PlaneGeometry(0.62, 0.62), 0.006), '#383939'), part(cyl(0.2, 0.004, 0.013, 0, 0, 14), RIM), part(cyl(0.16, 0.012, 0.016, 0, 0, 14), IRON), part(box(0.26, 0.004, 0.05, 0, 0.018), RIM),
  ]);

export const COVERS = {
  lid: { make: lid(0), side: 'kerb', reach: 1.1 },
  sunk: { make: lid(0.04), side: 'kerb', reach: 1.1 },
  valve: { make: valve, side: 'kerb', reach: 0.6 },
} as const;
export interface Cover { kind: keyof typeof COVERS; /** Metres of the city. */ x: number; z: number; /** Degrees. */ angle: number; /** How far a wheel drops into it, metres. */ deep: number; /** Rattles when one drives over it. */ loose: boolean }

/** The covers in the roads of a square; the cell has to be whole, see whole(). */
export function covers(cell: Pick<Cell, 'roads' | 'crossings'>, [ox, oz]: readonly [number, number]): Cover[] {
  const found: Cover[] = [];
  for (const { p, w, c, o, y } of cell.roads) {
    // Small streets have them too, but further apart; none on bridges.
    if (c > 1 || y || w < 55) continue;
    const wide = w / 10, lanes = laneCount(wide, !!o), usable = o ? wide : wide / 2, luck = (n: number) => hash(Math.round(p[0]), Math.round(p[1]), 40 + n);
    // Mostly in the second lane from the kerb, where there is one, and in the middle of it: cars have it between their wheels when they keep their lane.
    const lane = Math.max(0, lanes - 1 - (lanes > 1 && luck(0) < 0.65 ? 1 : 0)), middle = (of: number) => (o ? -wide / 2 : 0) + ((of + 0.5) * usable) / lanes, line = middle(lane) + (luck(1) - 0.5) * 1.1;
    let length = 0;
    for (let i = 2; i < p.length; i += 2) length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 10;
    const row = (apart: number, off: number, first: number) => Array.from({ length: Math.max(0, Math.floor((length - 12) / apart) + 1) }, (_, n) => ({ at: first + n * apart, off, kind: 'lid' as const }));
    const wells = [...row(c ? APART : SMALL, line, 8 + luck(2) * 12), ...(c && lanes > 1 ? row(CABLES, middle(lane ? lane - 1 : 1) + (luck(3) - 0.5) * 1.1, 22 + luck(4) * 20) : []),
      ...(c && length > 60 ? [14, 15.3].map((back, k) => ({ at: length - back, off: line + (k ? 1.1 : -0.9), kind: 'valve' as const })) : [])];
    let walked = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10], step = Math.hypot(bx - ax, bz - az);
      for (const { at, off, kind } of wells) {
        if (at < walked || at >= walked + step) continue;
        const [dx, dz] = [(bx - ax) / step, (bz - az) / step], shift = off + (hash(Math.round(ax * 10), Math.round(at * 10), 47) - 0.5) * 0.5, x = ax + dx * (at - walked) - dz * shift, z = az + dz * (at - walked) + dx * shift;
        // What lies beyond belongs to the next square.
        if (x < 0 || z < 0 || x >= CELL || z >= CELL) continue;
        const chance = hash(Math.round(x * 10), Math.round(z * 10), 43), sunk = kind === 'lid' && chance < (c ? 0.3 : 0.45);
        found.push({ kind: sunk ? 'sunk' : kind, x: ox + x, z: oz + z, angle: (Math.atan2(dz, dx) * 180) / Math.PI + (chance - 0.5) * 16, deep: sunk ? 0.03 + chance * 0.08 : 0.008, loose: kind === 'lid' && chance > 0.84 });
      }
      walked += step;
    }
  }
  return found;
}

/** What of it a wheel feels: the covers, and the worn places of the cell, `holes` as in Cell. */
export const spotsOf = (lids: Cover[], holes: number[], [ox, oz]: readonly [number, number]): Spot[] => [
  ...lids.map(({ x, z, kind, deep, loose }) => ({ x, z, reach: kind === 'valve' ? 0.2 : 0.34, deep, loose })),
  ...Array.from({ length: holes.length / 4 }, (_, i) => holes.slice(i * 4, i * 4 + 4)).filter(([, , , size]) => size > 0)
    .map(([x, z, , size]) => ({ x: ox + x / 10, z: oz + z / 10, reach: size / 24, deep: Math.min(0.1, 0.035 + size * 0.0015), loose: false })),
];
