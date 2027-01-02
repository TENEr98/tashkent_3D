import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { actorMaterial, box, part } from './models.ts';
import type { Part } from './many.ts';

// Tables of cafes and restaurants, metres. Whoever sits on a chair looks along +x; painted parts take the colour of the place.

const PAINT = { paint: true };
const rod = (r: number, h: number, x: number, y: number, z: number, sides = 6) => new THREE.CylinderGeometry(r, r, h, sides).translate(x, y + h / 2, z);
const legs = (reach: number, h: number, r: number) => [-1, 1].flatMap(x => [-1, 1].map(z => part(rod(r, h, x * reach, 0, z * reach, 5), '#ffffff', PAINT)));
/** Seen from both sides. */
const both = (g: THREE.BufferGeometry) => {
  const open = g.index ? g.toNonIndexed() : g;
  const back = open.clone();
  for (const name of Object.keys(back.attributes)) {
    const a = back.getAttribute(name) as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
      const [p, q] = [a.getComponent(i, k), a.getComponent(i + 2, k)];
      a.setComponent(i, k, q);
      a.setComponent(i + 2, k, p);
    }
  }
  const n = back.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return mergeGeometries([open, back]);
};
/** Standing slats round the back, from one arm to the other. */
const shell = (n: number, r: number, y: number, h: number, css: string, wide: number, half = 1.9) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI + ((i / (n - 1)) * 2 - 1) * half;
  return part(box(0.025, h, wide, 0, 0).rotateY(-a).translate(Math.cos(a) * r, y + h / 2, Math.sin(a) * r), css, PAINT);
});

const CHAIRS = {
  /** Bent wood, as in the old cafes of Vienna. */
  wood: () => [
    ...legs(0.17, 0.44, 0.016),
    part(new THREE.CylinderGeometry(0.21, 0.2, 0.035, 14).translate(0, 0.45, 0), '#ffffff', PAINT),
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 14).translate(0, 0.472, 0), '#c9ab7c'),
    ...[-0.18, 0.18].map(z => part(rod(0.015, 0.3, -0.19, 0.44, z), '#ffffff', PAINT)),
    ...[0.18, 0.105].map(r => part(new THREE.TorusGeometry(r, 0.014, 5, 10, Math.PI).rotateY(Math.PI / 2).scale(1, 0.9, 1).translate(-0.19, 0.74, 0), '#ffffff', PAINT)),
    ...[-0.105, 0.105].map(z => part(rod(0.011, 0.28, -0.19, 0.46, z, 5), '#ffffff', PAINT)),
  ],
  /** An armchair of rattan with a cushion. */
  wicker: () => [
    ...legs(0.2, 0.34, 0.02),
    part(new THREE.CylinderGeometry(0.29, 0.25, 0.1, 14).translate(0, 0.37, 0), '#e4e4e4', PAINT),
    part(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14).translate(0.02, 0.44, 0), '#efe7d6'),
    ...shell(13, 0.285, 0.38, 0.36, '#dcdcdc', 0.085),
    ...[0.56, 0.74].map(y => part(new THREE.TorusGeometry(0.29, 0.02, 5, 16, 3.8).rotateX(Math.PI / 2).rotateY(1.9 + Math.PI).translate(0, y, 0), '#ffffff', PAINT)),
  ],
  /** A light metal frame with woven back. */
  iron: () => [
    ...[-0.24, 0.24].flatMap(z => [part(box(0.03, 0.64, 0.03, 0.24, 0.32, z), '#ffffff', PAINT), part(box(0.03, 0.82, 0.03, -0.24, 0.41, z), '#ffffff', PAINT), part(box(0.5, 0.03, 0.05, 0, 0.65, z), '#ffffff', PAINT), part(box(0.48, 0.03, 0.03, 0, 0.4, z), '#ffffff', PAINT)]),
    part(box(0.46, 0.07, 0.44, 0.01, 0.43), '#b9bab8'),
    part(box(0.05, 0.34, 0.44, -0.23, 0.64), '#d9d8d2'),
    ...[0.52, 0.6, 0.68, 0.76].map(y => part(box(0.06, 0.012, 0.44, -0.23, y), '#a5a59f')),
  ],
} satisfies Record<string, () => THREE.BufferGeometry[]>;
export type Chair = keyof typeof CHAIRS;

const foot = (spread: number) => [part(rod(0.032, 0.7, 0, 0.02, 0, 8), '#2c2926'), part(box(spread, 0.03, 0.07, 0, 0.015), '#2c2926'), part(box(0.07, 0.03, spread, 0, 0.015), '#2c2926')];
const SHAPES = {
  round: () => [...foot(0.46), part(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 20).translate(0, 0.735, 0), '#ffffff', PAINT), part(new THREE.CylinderGeometry(0.365, 0.35, 0.014, 20).translate(0, 0.714, 0), '#4b4038')],
  square: () => [...foot(0.6), part(box(0.8, 0.032, 0.8, 0, 0.734), '#ffffff', PAINT), part(box(0.76, 0.02, 0.76, 0, 0.71), '#4b4038')],
  /** Under a cloth that hangs over the edge, longest at the corners. */
  cloth: () => [...foot(0.6), part(box(0.82, 0.012, 0.82, 0, 0.744), '#ffffff', PAINT), part(both(new THREE.CylinderGeometry(0.58, 0.635, 0.24, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.628, 0)), '#ececec', PAINT), ...[0, 1, 2, 3].map(i => part(both(new THREE.ConeGeometry(0.1, 0.2, 3, 1, true).rotateX(Math.PI).translate(0.6, 0.43, 0).rotateY(Math.PI / 4 + (i * Math.PI) / 2)), '#dedede', PAINT))],
  /** Plates, glasses, a teapot with its bowls and flat bread. */
  setting: () => [
    ...[0, 1, 2, 3].flatMap(i => {
      const at = (g: THREE.BufferGeometry) => g.rotateY((i * Math.PI) / 2);
      return [
        part(at(new THREE.CylinderGeometry(0.115, 0.08, 0.016, 14).translate(0.27, 0.76, 0)), '#f3f0e7'),
        part(at(new THREE.SphereGeometry(0.07, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0.27, 0.766, 0)), ['#d39a45', '#7c4125', '#7f9a4a', '#c9853a'][i]),
        part(at(new THREE.CylinderGeometry(0.03, 0.024, 0.11, 8).translate(0.2, 0.806, 0.17)), ['#b9cdd3', '#8e2f33', '#c9d8da', '#b9cdd3'][i]),
        part(at(new THREE.CylinderGeometry(0.045, 0.022, 0.045, 10).translate(0.3, 0.775, -0.16)), i % 2 ? '#f6f4ee' : '#31609c'),
      ];
    }),
    part(new THREE.SphereGeometry(0.075, 12, 8).scale(1, 0.9, 1).translate(-0.03, 0.82, 0.05), '#31609c'),
    part(new THREE.SphereGeometry(0.03, 8, 4).translate(-0.03, 0.89, 0.05), '#f6f4ee'),
    part(new THREE.CylinderGeometry(0.01, 0.016, 0.1, 6).rotateZ(-0.9).translate(0.06, 0.84, 0.05), '#f6f4ee'),
    part(new THREE.SphereGeometry(0.11, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(0.06, 0.752, -0.07), '#c98c46'),
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).translate(0.06, 0.777, -0.07), '#a86a2d'),
  ],
  parasol: () => [
    part(new THREE.CylinderGeometry(0.27, 0.3, 0.07, 14).translate(0, 0.035, 0), '#6d6b66'),
    part(rod(0.026, 2.72, 0, 0, 0, 8), '#d8d3c6'),
    part(both(new THREE.ConeGeometry(1.62, 0.56, 8, 1, true).translate(0, 2.54, 0)), '#ffffff', PAINT),
    part(both(new THREE.CylinderGeometry(1.62, 1.6, 0.17, 8, 1, true).translate(0, 2.175, 0)), '#ededed', PAINT),
    ...Array.from({ length: 8 }, (_, i) => part(new THREE.CylinderGeometry(0.009, 0.009, 1.6, 4).rotateZ(Math.PI / 2 - 0.34).translate(0.78, 2.5, 0).rotateY((i * Math.PI) / 4), '#b9b4a8')),
  ],
} satisfies Record<string, () => THREE.BufferGeometry[]>;
export type Thing = Chair | keyof typeof SHAPES;

const made = new Map<string, Part[]>();
let matt: THREE.Material | undefined;
/** Made when first wanted. */
export const thing = (name: Thing): Part[] => {
  matt ??= actorMaterial({ roughness: 0.75, metalness: 0 }).material;
  const parts = made.get(name) ?? [{ geometry: mergeGeometries((name in CHAIRS ? CHAIRS[name as Chair] : SHAPES[name as keyof typeof SHAPES])()), material: matt }];
  made.set(name, parts);
  return parts;
};
