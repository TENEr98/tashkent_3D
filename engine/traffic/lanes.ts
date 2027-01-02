/** Narrowest lane, metres. */
const LANE = 3.2;

/** Lanes in one direction of a road `w` metres wide. */
export const laneCount = (w: number, oneway?: boolean | 1) => Math.max(1, Math.floor((oneway ? w : w / 2) / LANE));

export interface LaneLine { at: number; solid: boolean }
/** Painted lines of a road, metres to the right of its middle: the two edges first, then what lies between them. */
export function laneLines(w: number, oneway?: boolean | 1, bus?: boolean | 1): LaneLine[] {
  const half = w / 2;
  const lanes = laneCount(w, oneway);
  const usable = oneway ? w : half;
  const lines: LaneLine[] = [{ at: 0.5 - half, solid: true }, { at: half - 0.5, solid: true }];
  for (let i = 1; i < lanes; i++) {
    const at = (i * usable) / lanes;
    // A bus lane is kept apart by a solid line.
    const solid = !!bus && i === lanes - 1;
    if (oneway) lines.push({ at: at - half, solid });
    else lines.push({ at, solid }, { at: -at, solid });
  }
  // Below 5.5 m there is no room for two marked lanes.
  if (!oneway && w >= 5.5) lines.push(...(lanes > 1 ? [{ at: -0.16, solid: true }, { at: 0.16, solid: true }] : [{ at: 0, solid: false }]));
  return lines;
}

/** Arrows on the road, as numbered in the texture. */
export const ARROW = { left: 0, ahead: 1, right: 2, leftAhead: 3, aheadRight: 4, leftRight: 5, back: 6, bus: 7 } as const;
/** An arrow on the road: where it is, which way one drives over it, and what it says. */
export interface Mark { x: number; z: number; fx: number; fz: number; kind: number }
/** Where each of them lets one go: -1 left, 0 ahead, 1 right. A lane for buses is for nobody else. */
export const LETS: readonly (readonly number[])[] = [[-1], [0], [1], [-1, 0], [0, 1], [-1, 1], [-1], []];
/** The arrows of a cell, `list` as in Cell. */
export const marksOf = (list: number[], [ox, oz]: readonly [number, number]): Mark[] =>
  Array.from({ length: list.length / 4 }, (_, i) => list.slice(i * 4, i * 4 + 4)).map(([x, z, degrees, kind]) => ({ x: ox + x / 10, z: oz + z / 10, fx: Math.cos((degrees * Math.PI) / 180), fz: Math.sin((degrees * Math.PI) / 180), kind }));
