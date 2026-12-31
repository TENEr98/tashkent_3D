import type { Model } from './kit.ts';
import type { Look } from './looks.ts';

// Things that stand before the doors.

/** Flags on poles before the doors; the first is the one of the country. */
const FLAGS: [Look, Look, Look][] = [['#1f8fd0', '#f2f2ee', '#2f9a4e'], ['#c8342b', '#f2f2ee', '#2b4fa0'], ['#f2f2ee', '#c8342b', '#f2f2ee'], ['#2b4fa0', '#e8c23a', '#2b4fa0'], ['#c8342b', '#c8342b', '#c8342b'], ['#2f9a4e', '#f2f2ee', '#c8342b']];
export function flags(m: Model, x: number, z: number, n: number, gap = 2, h = 9) {
  for (let i = 0; i < n; i++) {
    const at = x + (i - (n - 1) / 2) * gap;
    m.bar('shine#d5d9db', [at, 0, z], [at, h, z], 0.06, 0.03, 6);
    FLAGS[i % FLAGS.length].forEach((look, k) => m.plate(look, [[at, h - 0.5 - k * 0.42, z], [at + 1.9, h - 0.62 - k * 0.42, z + 0.16], [at + 1.9, h - 1.04 - k * 0.42, z + 0.16], [at, h - 0.92 - k * 0.42, z]]));
  }
}
/** A clipped tree in a tub. */
export const tree = (m: Model, x: number, z: number, h = 3) => { m.box('stone#6d6a66', 0.9, 0.6, 0.9, x, 0, z); m.turned('#3b5a31', [[0.2, 0], [h * 0.26, h * 0.2], [h * 0.2, h * 0.6], [0, h]], x, 0.5, z, 9); };
