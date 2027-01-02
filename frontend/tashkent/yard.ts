// What stands in the yards of Tashkent and not in those of any city.
import * as THREE from 'three';
import { flat, jitter, times } from '../../engine/ground/kit.ts';
import { bit, chip, sheet, thing, tube, type YardThing } from '../../engine/ground/yard.ts';
import { part } from '../../engine/models/models.ts';

/** The pride of a yard: two swans cut out of old tyres, in a bed of flowers. */
const swans = () => {
  const white = '#f4f3ee';
  // The outline of a raised wing, from the shoulder round the tips of the feathers.
  const wing: [x: number, y: number, out: number][] = [[0.2, 0.17, 0.24], [0.08, 0.38, 0.31], [-0.12, 0.5, 0.36], [-0.4, 0.54, 0.38], [-0.3, 0.41, 0.36], [-0.46, 0.38, 0.35], [-0.32, 0.28, 0.32], [-0.42, 0.22, 0.29], [-0.2, 0.14, 0.26]];
  const bird = (at: number, way: number) => {
    const p = (x: number, y: number, z: number) => [at + way * x, y, z];
    return [
      // Half a tyre in the ground makes the body.
      part(new THREE.TorusGeometry(0.27, 0.12, 4, 9).rotateX(Math.PI / 2).scale(1.2, 1, 0.9).translate(at, 0.12, 0), white),
      part(flat(new THREE.CircleGeometry(0.2, 8), 0.19).translate(at, 0, 0), '#d9d7cf'),
      // The neck: a thick S, the head bent to the other swan.
      tube([p(0.28, 0.16, 0), p(0.5, 0.34, 0), p(0.34, 0.6, 0), p(0.36, 0.73, 0), p(0.52, 0.72, 0)], 0.072, 8, 4, white),
      part(new THREE.SphereGeometry(0.09, 6, 4).scale(1.3, 0.92, 0.95).translate(at + way * 0.55, 0.716, 0), white),
      part(new THREE.ConeGeometry(0.05, 0.19, 5).rotateZ(way * -2.0).translate(at + way * 0.7, 0.655, 0), '#e0571f'),
      ...[-0.082, 0.082].map(z => chip(0.028, at + way * 0.58, 0.74, z, '#141414')),
      ...[-1, 1].map(side => sheet(
        wing.map(([x, y, out]) => p(x, y, side * out)),
        wing.slice(2).map((_, i) => [0, i + 1, i + 2]),
        '#e6e5df',
      )),
      sheet([p(-0.3, 0.2, -0.14), p(-0.3, 0.2, 0.14), p(-0.56, 0.36, 0)], [[0, 1, 2]], white),
    ];
  };
  return [
    part(flat(new THREE.CircleGeometry(1, 18), 0.03).scale(1.45, 1, 0.75), '#54402f'),
    ...times(16, i => {
      const a = (i / 16) * Math.PI * 2;
      return part(new THREE.OctahedronGeometry(0.085).scale(1.2, 0.7, 1).rotateY(-a).translate(1.4 * Math.cos(a), 0.06, 0.7 * Math.sin(a)), i % 3 ? '#b9b4a6' : '#948f83');
    }),
    ...bird(-0.78, 1),
    ...bird(0.78, -1),
    ...times(8, i => {
      // Flowers in front of the birds and behind them, never inside.
      const [x, z] = [-0.9 + (i % 4) * 0.6, (i < 4 ? -1 : 1) * (0.45 + jitter(i) * 0.08)];
      return [bit(0.075, x, 0.15 + jitter(i + 7) * 0.06, z, ['#b8453a', '#d9ac33', '#c9579a'][i % 3]), chip(0.1, x + 0.04, 0.08, z, '#4e7a52')];
    }).flat(),
  ];
};

export const SWANS: YardThing & { room: [across: number, along: number] } = { ...thing(swans, 1.5), room: [3, 1.6] };
