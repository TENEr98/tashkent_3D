import type { Building, Points } from '../types.ts';

interface Spot { x: number; y: number; z: number }
type Corner = readonly [x: number, z: number];

/** How tall a tree is follows from its place, decimetres from the corner of its square; one in seven is a slim poplar. */
export function treeAt(x: number, z: number) {
  const hash = ((x * 73 + z * 151) % 997) / 997;
  const poplar = hash > 0.86;
  const height = poplar ? 13 + hash * 6 : 5.5 + hash * 6;
  return { hash, poplar, height, width: height * (poplar ? 0.8 : 1.05) };
}

/** Shares of the way from a to b at which it comes over the outlines and leaves them again, by turns. Inner rings are courtyards. */
function over(rings: Points[], a: Spot, b: Spot) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const cuts: number[] = [];
  let within = false;
  for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ex, ez, x, z] = [p[j] - p[i], p[j + 1] - p[i + 1], p[i] - a.x, p[i + 1] - a.z];
    if (z > 0 !== z + ez > 0 && x - (ex * z) / ez > 0) within = !within;
    const det = dx * ez - dz * ex;
    const [t, along] = [(x * ez - z * ex) / det, (x * dz - z * dx) / det];
    if (det && t > 0 && t < 1 && along >= 0 && along < 1) cuts.push(t);
  }
  cuts.sort((s, t) => s - t);
  if (within) cuts.unshift(0);
  return cuts.length % 2 ? [...cuts, 1] : cuts;
}

/** Does one of the houses stand between two places, or around one of them? Houses are measured from `corner`, places are in metres. */
export function walled(houses: Building[], [ox, oz]: Corner, from: Spot, to: Spot) {
  const [a, b] = [from, to].map(({ x, y, z }) => ({ x: (x - ox) * 10, y: y * 10, z: (z - oz) * 10 }));
  /** Is all of the outline further out than both ends? */
  const aside = (p: Points, axis: 0 | 1, s: number, t: number) => {
    let [low, high] = [Infinity, -Infinity];
    for (let i = axis; i < p.length; i += 2) [low, high] = [Math.min(low, p[i]), Math.max(high, p[i])];
    return high < Math.min(s, t) || low > Math.max(s, t);
  };
  return houses.some(({ p, o = [], h, m = 0 }) => {
    if (Math.min(a.y, b.y) >= h || Math.max(a.y, b.y) <= m || aside(p, 0, a.x, b.x) || aside(p, 1, a.z, b.z)) return false;
    const cuts = over([p, ...o], a, b).map(t => a.y + (b.y - a.y) * t);
    return cuts.some((y, i) => i % 2 === 0 && Math.min(y, cuts[i + 1]) < h && Math.max(y, cuts[i + 1]) > m);
  });
}

/** Is there the crown of a tree between two places? `trees` are x, z by turns, decimetres from `corner`. */
export function leafy(trees: Points, [ox, oz]: Corner, from: Spot, to: Spot) {
  for (let i = 0; i < trees.length; i += 2) {
    const { height, width } = treeAt(trees[i], trees[i + 1]);
    // A crown is an egg over the trunk; measured in its own widths and heights it is a ball of radius one.
    const [wide, tall] = [width * 0.4, height * 0.38];
    const [x, y, z] = [(from.x - ox - trees[i] / 10) / wide, (from.y - height * 0.62) / tall, (from.z - oz - trees[i + 1] / 10) / wide];
    const [dx, dy, dz] = [(to.x - from.x) / wide, (to.y - from.y) / tall, (to.z - from.z) / wide];
    const t = Math.max(0, Math.min(1, -(x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1)));
    if (Math.hypot(x + dx * t, y + dy * t, z + dz * t) < 1) return true;
  }
  return false;
}
