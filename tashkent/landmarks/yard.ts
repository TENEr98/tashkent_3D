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
/** A table with four chairs and a candle. */
export const table = (m: Model, x: number, z: number, y = 0, cloth: Look = '#f1ece2', chair: Look = '#6b4a33') => m.fine(() => {
  m.cylinder(cloth, 0.52, 0.52, 0.05, x, y + 0.72, z, 10);
  m.cylinder(chair, 0.05, 0.24, 0.72, x, y, z, 6);
  m.cylinder('#ffd68f', 0.05, 0.05, 0.13, x, y + 0.77, z, 5);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    m.box(chair, 0.42, 0.46, 0.42, x + dx * 0.82, y, z + dz * 0.82);
    m.box(chair, dz ? 0.42 : 0.06, 0.5, dx ? 0.42 : 0.06, x + dx * 1.02, y + 0.46, z + dz * 1.02);
  }
});
export const parasol = (m: Model, x: number, z: number, look: Look, y = 0, r = 1.7) => {
  m.bar('#d8d2c4', [x, y, z], [x, y + 2.9, z], 0.04, 0.04, 5);
  m.turned(look, [[r, 2.3], [0.04, 2.95]], x, y, z, 8);
  m.turned(look, [[0.04, 2.92], [r, 2.27]], x, y, z, 8);
};
/** Lamps on a slack string. */
export const garland = (m: Model, a: [number, number, number], b: [number, number, number], n = 10, sag = 0.5) => {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); m.turned('glow#ffd287', [[0.04, -0.2], [0.1, -0.1], [0.04, 0]], x, y, z, 5); }
  m.fine(() => { for (let i = 0; i < 6; i++) m.bar('#23262a', at(i / 6), at((i + 1) / 6), 0.015, 0.015, 3); });
};
