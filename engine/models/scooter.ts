import * as THREE from 'three';
import { SCOOTER } from '../people/motions.ts';
import type { Model } from './assets.ts';
import type { Part } from './many.ts';
import { Maker, type Point } from './maker.ts';

// A scooter with a box for what is delivered on its rack: made of numbers, no firm and no make. Metres, x ahead.

/** The hips of whoever rides it. */
export const ASTRIDE: Point = [-0.27, 0.9, 0];
/** Its wheels: where the axles are, and the radius. */
const [FRONT, REAR, WHEEL] = [0.6, -0.58, 0.215];
type Skin = 'Shell' | 'Trim' | 'Box';
const [DARK, WHITE, STEEL, RUBBER] = ['#1b1d20', '#e9ebea', '#a7acaf', '#141516'];

/** Box: its colour is that of the instance. */
export function makeScooter(): Model {
  const m = new Maker<Skin>(['Shell']), [hx, hy] = ASTRIDE;
  /** A side view, as thick as said, with soft edges. */
  const slab = (skin: Skin, css: string, side: [number, number][], thick: number, soft = 0.03) => {
    const shape = new THREE.Shape(side.map(([x, y]) => new THREE.Vector2(x, y)));
    m.add(skin, css, new THREE.ExtrudeGeometry(shape, { depth: thick - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft * 0.7, bevelSegments: 2, curveSegments: 3 }).translate(0, 0, -thick / 2 + soft));
  };
  const disc = (css: string, x: number, y: number, r: number, wide: number, sides = 20, z = 0) => m.add('Trim', css, new THREE.CylinderGeometry(r, r, wide, sides).rotateX(Math.PI / 2).translate(x, y, z));
  for (const x of [FRONT, REAR]) {
    disc(RUBBER, x, WHEEL, WHEEL, 0.085, 24);
    disc(STEEL, x, WHEEL, 0.135, 0.09, 18);
    disc(DARK, x, WHEEL, 0.05, 0.1, 10);
  }
  // The fork, the shield before the legs, the board, and the tail over the engine.
  for (const s of [1, -1]) m.rod('Trim', STEEL, [FRONT, WHEEL, s * 0.062], [0.45, 0.66, s * 0.05], 0.018);
  for (let i = 0; i < 6; i++) {
    const at = (k: number, z: number): Point => [FRONT + 0.245 * Math.cos(0.5 + k * 0.36), WHEEL + 0.245 * Math.sin(0.5 + k * 0.36), z], mid = 0.5 + (i + 0.5) * 0.36;
    m.quad('Shell', WHITE, [at(i, 0.06), at(i + 1, 0.06), at(i + 1, -0.06), at(i, -0.06)], [Math.cos(mid), Math.sin(mid), 0]);
  }
  slab('Shell', WHITE, [[0.31, 0.3], [0.4, 0.31], [0.5, 0.5], [0.46, 0.78], [0.36, 0.97], [0.29, 0.95], [0.34, 0.7]], 0.36);
  slab('Trim', DARK, [[-0.1, 0.28], [0.34, 0.28], [0.34, 0.345], [-0.1, 0.345]], 0.34, 0.015);
  slab('Shell', WHITE, [[-0.08, 0.33], [-0.02, 0.42], [-0.1, 0.72], [-0.55, 0.76], [-0.88, 0.74], [-0.82, 0.6], [-0.5, 0.5], [-0.36, 0.36]], 0.3);
  slab('Trim', DARK, [[-0.06, hy - 0.16], [-0.09, hy - 0.1], [-0.4, hy - 0.085], [-0.62, hy - 0.06], [-0.64, hy - 0.15]], 0.27, 0.025);
  slab('Trim', '#33373a', [[-0.3, 0.2], [-0.56, 0.16], [-0.7, 0.24], [-0.6, 0.4], [-0.34, 0.38]], 0.16, 0.02);
  m.rod('Trim', STEEL, [-0.36, 0.26, 0.12], [-0.86, 0.34, 0.14], 0.042);
  // Handlebars, grips, mirrors, and the lamps.
  const [gx, gy, gz] = [hx + SCOOTER.grip[0], hy + SCOOTER.grip[1], SCOOTER.grip[2]];
  slab('Shell', WHITE, [[0.24, 0.96], [0.44, 0.95], [0.45, 1.04], [0.34, 1.1], [0.24, 1.07]], 0.24);
  disc('#dfe7ea', 0.455, 0.995, 0.062, 0.1, 12);
  for (const s of [1, -1]) {
    m.rod('Trim', DARK, [0.33, 1.03, s * 0.1], [gx, gy, s * (gz - 0.06)], 0.014);
    m.rod('Trim', RUBBER, [gx, gy, s * (gz - 0.07)], [gx - 0.02, gy, s * (gz + 0.06)], 0.02);
    m.rod('Trim', DARK, [gx + 0.05, gy, s * (gz - 0.05)], [gx + 0.09, 1.22, s * (gz + 0.02)], 0.007);
    m.add('Trim', DARK, new THREE.SphereGeometry(0.055, 8, 6).scale(0.3, 0.75, 1).translate(gx + 0.09, 1.25, s * (gz + 0.04)));
  }
  m.box('Trim', '#8d1a1c', [-0.905, 0.63, -0.07], [-0.87, 0.71, 0.07]);
  m.box('Trim', WHITE, [-0.915, 0.46, -0.1], [-0.905, 0.58, 0.1]);
  m.rod('Trim', DARK, [-0.84, 0.6, 0], [-0.91, 0.52, 0], 0.012);
  // The rack, and the box with a lid.
  for (const s of [1, -1]) m.rod('Trim', DARK, [-0.5, 0.79, s * 0.11], [-1.02, 0.87, s * 0.15], 0.012);
  m.box('Box', '#ffffff', [-1.06, 0.88, -0.22], [-0.63, 1.3, 0.22]);
  m.box('Trim', DARK, [-1.066, 1.215, -0.226], [-0.624, 1.235, 0.226]);
  m.box('Trim', '#c9ccca', [-1.063, 1.0, -0.14], [-1.061, 1.08, 0.14]);
  const looks: Record<Skin, THREE.MeshStandardMaterialParameters> = { Shell: { roughness: 0.35 }, Trim: { roughness: 0.6 }, Box: { roughness: 0.8 } };
  return m.parts().map(({ skin, geometry }) => ({ geometry, material: Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, ...looks[skin] }), { name: skin }) }));
}

/** An open helmet with a visor, the middle of the head at the origin; the shell takes the colour of the instance. */
export function helmet(): Part[] {
  const shell = new THREE.SphereGeometry(0.143, 16, 9, 0, Math.PI * 2, 0, 1.75).scale(1.1, 1.02, 0.98), p = shell.getAttribute('position');
  // Cut away before the face.
  for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.03 && p.getY(i) < 0.035) p.setY(i, 0.035 + (p.getY(i) - 0.035) * 0.05);
  shell.computeVertexNormals();
  const visor = new THREE.SphereGeometry(0.15, 12, 4, Math.PI * 0.72, Math.PI * 0.56, 1.28, 0.36).scale(1.12, 1, 1);
  return [
    { geometry: shell, material: new THREE.MeshStandardMaterial({ roughness: 0.25, side: THREE.DoubleSide }) },
    { geometry: visor, material: new THREE.MeshStandardMaterial({ color: '#15191c', roughness: 0.1, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), plain: true },
  ];
}
