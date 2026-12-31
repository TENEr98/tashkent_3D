import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Stock, Thing } from './types.ts';

// Everything here is one metre per unit and faces +x.

interface Look {
  /** Takes the colour of the instance: car paint, clothes. */
  paint?: boolean;
  /** How far the vertex swings when walking: 1 at the foot of one leg, -1 at the other. */
  swing?: (y: number) => number;
}
function part(geometry: THREE.BufferGeometry, css: string, { paint = false, swing }: Look = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const c = new THREE.Color(css);
  const y = g.getAttribute('position');
  const n = y.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(n).fill(paint ? 1 : 0), 1));
  g.setAttribute('swing', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => swing?.(y.getY(i)) ?? 0), 1));
  return g;
}
const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
const wheel = (r: number, x: number, z: number) => new THREE.CylinderGeometry(r, r, 0.22, 10).rotateX(Math.PI / 2).translate(x, r, z);
/** Narrows the top of a box: windscreens, noses. */
function taper(g: THREE.BufferGeometry, x: number, z: number) {
  const p = g.getAttribute('position');
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const middle = (min.x + max.x) / 2;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > (min.y + max.y) / 2) p.setXYZ(i, middle + (p.getX(i) - middle) * x, p.getY(i), p.getZ(i) * z);
  g.computeVertexNormals();
  return g;
}
/** A smooth hull through cross-sections: x, half width, bottom, top, and how far the top leans in. */
function loft(sections: [x: number, half: number, bottom: number, top: number, lean: number][]) {
  const ring = 12;
  const position: number[] = [];
  const index: number[] = [];
  for (const [x, half, bottom, top, lean] of sections) {
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2 + Math.PI / ring;
      // A rounded rectangle: the powers square off the circle.
      const across = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.42;
      const up = (Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5 + 1) / 2;
      position.push(x, bottom + (top - bottom) * up, across * half * (1 - lean * up));
    }
  }
  for (let s = 0; s < sections.length - 1; s++) {
    for (let i = 0; i < ring; i++) {
      const [p, q] = [s * ring + i, s * ring + ((i + 1) % ring)];
      index.push(p, p + ring, q, q, p + ring, q + ring);
    }
  }
  const last = (sections.length - 1) * ring;
  for (let i = 1; i < ring - 1; i++) index.push(0, i, i + 1, last, last + i + 1, last + i);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3)).setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** An ordinary white Tashkent sedan. */
export const car = () =>
  mergeGeometries([
    part(loft([[-2.2, 0.72, 0.42, 0.86, 0.06], [-2.08, 0.83, 0.3, 0.97, 0.08], [-1.4, 0.87, 0.24, 1.0, 0.09], [0, 0.88, 0.22, 0.96, 0.08], [0.95, 0.87, 0.23, 0.94, 0.09], [1.75, 0.84, 0.26, 0.82, 0.1], [2.1, 0.76, 0.32, 0.72, 0.08], [2.2, 0.62, 0.38, 0.62, 0.05]]), '#ffffff', { paint: true }),
    part(loft([[-1.72, 0.7, 0.86, 0.98, 0.05], [-1.0, 0.76, 0.86, 1.4, 0.2], [-0.3, 0.77, 0.86, 1.45, 0.21], [0.35, 0.76, 0.86, 1.4, 0.2], [1.15, 0.72, 0.84, 0.95, 0.05]]), '#141c22'),
    part(loft([[-0.98, 0.5, 1.37, 1.43, 0], [-0.8, 0.58, 1.37, 1.47, 0.05], [0.1, 0.58, 1.37, 1.48, 0.05], [0.34, 0.5, 1.36, 1.43, 0]]), '#ffffff', { paint: true }),
    ...[-0.7, 0.7].map(z => part(new THREE.BoxGeometry(0.08, 0.52, 0.05).rotateX(-z * 0.32).translate(-0.3, 1.16, z), '#ffffff', { paint: true })),
    ...[-1.32, 1.36].flatMap(x => [-0.77, 0.77].flatMap(z => [
      part(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 18).rotateX(Math.PI / 2).translate(x, 0.32, z), '#121314'),
      part(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 10).rotateX(Math.PI / 2).translate(x, 0.32, z), '#b4babd'),
    ])),
    part(box(0.05, 0.12, 0.9, 2.18, 0.46), '#16191b'),
    part(box(0.03, 0.11, 0.46, -2.2, 0.6), '#eceeec'),
    ...[-0.55, 0.55].flatMap(z => [part(box(0.16, 0.1, 0.32, 2.07, 0.64, z), '#f3f6f7'), part(box(0.1, 0.15, 0.3, -2.14, 0.78, z), '#a3161a')]),
    ...[-0.93, 0.93].map(z => part(box(0.12, 0.11, 0.2, 0.66, 0.98, z), '#ffffff', { paint: true })),
  ]);

/** The same car in a hundred triangles, for the thousands that stand in the yards. */
export const parkedCar = () =>
  mergeGeometries([
    part(taper(box(4.4, 0.66, 1.74, 0, 0.62).toNonIndexed(), 0.97, 0.95), '#ffffff', { paint: true }),
    part(taper(box(2.75, 0.48, 1.56, -0.28, 1.17).toNonIndexed(), 0.62, 0.84), '#18222a'),
    part(box(1.55, 0.04, 1.26, -0.28, 1.42), '#ffffff', { paint: true }),
    ...[-1.32, 1.36].flatMap(x => [-0.79, 0.79].map(z => part(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 7).rotateX(Math.PI / 2).translate(x, 0.32, z), '#141516'))),
  ]);

/** Lamps of a car or bus, drawn unlit at night. */
export const headlights = (front: number, side: number, y: number) =>
  mergeGeometries([side, -side].flatMap(z => [part(box(0.08, 0.2, 0.42, front, y, z), '#fff3cf'), part(box(0.08, 0.16, 0.42, -front, y, z), '#ff2414')]));

export const bus = () =>
  mergeGeometries([
    part(box(12, 1.15, 2.5, 0, 0.95), '#ffffff', { paint: true }),
    part(box(11.9, 1.05, 2.44, 0, 2.05), '#1c2a33'),
    part(box(12, 0.45, 2.5, 0, 2.8), '#ffffff', { paint: true }),
    ...[-5.4, -2.6, 0.4, 3.2].map(x => part(box(0.16, 1.05, 2.5, x, 2.05), '#ffffff', { paint: true })),
    ...[-3.6, 3.9].flatMap(x => [-1.16, 1.16].map(z => part(wheel(0.48, x, z), '#17181a'))),
    part(box(0.05, 0.3, 1.6, 6.01, 2.8), '#ffae2b'),
  ]);

const STONE = '#a9a49a';
const BRONZE = '#5d5138';
const figure = (scale: number, y: number, x = 0) => [
  part(new THREE.CylinderGeometry(0.2, 0.42, 1.25, 9).scale(scale, scale, scale).translate(x, y + 0.62 * scale, 0), BRONZE),
  part(new THREE.CapsuleGeometry(0.22, 0.42, 3, 9).scale(scale * 0.85, scale, scale * 1.25).translate(x, y + 1.45 * scale, 0), BRONZE),
  part(new THREE.SphereGeometry(0.15, 10, 8).scale(scale, scale * 1.15, scale).translate(x, y + 2.05 * scale, 0), BRONZE),
  part(new THREE.CapsuleGeometry(0.07, 0.55, 2, 6).rotateZ(1).scale(scale, scale, scale).translate(x + 0.32 * scale, y + 1.6 * scale, 0.25 * scale), BRONZE),
  part(new THREE.CapsuleGeometry(0.07, 0.6, 2, 6).scale(scale, scale, scale).translate(x, y + 1.35 * scale, -0.33 * scale), BRONZE),
];
const serviceSign = (css: string) => mergeGeometries([...[-0.13, 0.13].map(z => part(box(0.012, 0.36, 0.012, 0, 0.18, z), '#7f878a')), part(box(0.02, 0.13, 0.36, 0, 0.3), css)]);
export const serviceBoard = () => new THREE.PlaneGeometry(0.34, 0.11).rotateY(Math.PI / 2).translate(0.011, 0.3, 0);

const stripe = (css: string, y: number, h: number, length: number, half: number, x = 0) => [-half, half].map(z => part(box(length, h, 0.02, x, y, z), css));
/** Police sedan: the ordinary car in livery, with a light bar. */
export const policeCar = () => mergeGeometries([car(), ...stripe('#1b57b5', 0.7, 0.2, 3.1, 0.885), ...stripe('#2f9a4a', 0.55, 0.07, 3.1, 0.89), part(box(0.3, 0.08, 1.1, -0.3, 1.5), '#2a2f33')]);
export const ambulance = () =>
  mergeGeometries([
    part(loft([[-2.6, 0.9, 0.4, 2.2, 0.06], [-2.5, 0.97, 0.3, 2.35, 0.08], [0.6, 0.98, 0.28, 2.38, 0.08], [1.25, 0.96, 0.28, 2.15, 0.12], [1.9, 0.94, 0.3, 1.3, 0.08], [2.5, 0.88, 0.32, 1.1, 0.08], [2.62, 0.78, 0.4, 0.95, 0.05]]), '#f6f7f7'),
    part(loft([[1.02, 0.84, 1.3, 2.1, 0.1], [1.35, 0.86, 1.28, 2.03, 0.14], [1.88, 0.84, 1.2, 1.36, 0.05]]), '#17212a'),
    ...stripe('#d3202a', 1.05, 0.22, 4.3, 0.985, -0.3),
    ...[-0.99, 0.99].flatMap(z => [part(box(0.5, 0.15, 0.02, -1.2, 1.65, z), '#d3202a'), part(box(0.15, 0.5, 0.02, -1.2, 1.65, z), '#d3202a')]),
    ...[-1.6, 1.7].flatMap(x => [-0.88, 0.88].map(z => part(wheel(0.36, x, z), '#141516'))),
    part(box(0.3, 0.1, 1.2, 0.4, 2.42), '#2a2f33'),
  ]);
/** One half of a light bar at height y. */
export const beacon = (x: number, y: number, half: number, side: 1 | -1) => new THREE.BoxGeometry(0.24, 0.13, half * 0.9).translate(x, y, (side * half) / 2);

/** Every monument is modelled one unit tall or wide and scaled to its size, facing +x. */
export const things: Record<Thing, () => THREE.BufferGeometry> = {
  rider: () =>
    mergeGeometries([
      part(box(0.62, 0.42, 0.34, 0, 0.21), '#8c4f43'),
      part(box(0.68, 0.05, 0.4, 0, 0.025), STONE),
      part(new THREE.CapsuleGeometry(0.075, 0.24, 4, 10).rotateZ(Math.PI / 2 + 0.08).translate(0, 0.65, 0), BRONZE),
      part(new THREE.CapsuleGeometry(0.04, 0.14, 3, 8).rotateZ(-0.6).translate(0.19, 0.75, 0), BRONZE),
      part(new THREE.CapsuleGeometry(0.03, 0.08, 3, 8).rotateZ(-1.9).translate(0.27, 0.81, 0), BRONZE),
      ...[[0.13, 0.04, 0.0], [0.17, -0.04, 0.5], [-0.14, 0.04, -0.12], [-0.12, -0.04, 0.12]].map(([x, z, lean]) => part(new THREE.CylinderGeometry(0.018, 0.014, 0.21, 6).rotateZ(lean).translate(x + lean * 0.08, 0.52 + Math.abs(lean) * 0.06, z), BRONZE)),
      part(new THREE.CylinderGeometry(0.008, 0.025, 0.2, 5).rotateZ(-0.5).translate(-0.23, 0.6, 0), BRONZE),
      part(new THREE.CapsuleGeometry(0.045, 0.1, 3, 8).translate(0, 0.81, 0), BRONZE),
      part(new THREE.SphereGeometry(0.032, 8, 6).translate(0, 0.925, 0), BRONZE),
      part(new THREE.ConeGeometry(0.032, 0.05, 8).translate(0, 0.965, 0), BRONZE),
      part(new THREE.CapsuleGeometry(0.014, 0.15, 2, 6).rotateZ(-1.15).translate(0.09, 0.88, 0.05), BRONZE),
    ]),
  statue: () => mergeGeometries([part(box(0.4, 0.06, 0.4, 0, 0.03), STONE), part(box(0.27, 0.36, 0.27, 0, 0.22), '#7d6a62'), part(box(0.32, 0.03, 0.32, 0, 0.415), STONE), ...figure(0.26, 0.43)]),
  bust: () => mergeGeometries([part(box(0.34, 0.62, 0.34, 0, 0.31), '#7d6a62'), part(new THREE.SphereGeometry(0.17, 10, 8).scale(0.75, 0.7, 1.15).translate(0, 0.7, 0), BRONZE), part(new THREE.SphereGeometry(0.095, 10, 8).scale(1, 1.2, 0.95).translate(0.01, 0.89, 0), BRONZE)]),
  obelisk: () => mergeGeometries([part(box(0.6, 0.05, 0.6, 0, 0.025), STONE), part(box(0.36, 0.1, 0.36, 0, 0.1), STONE), part(new THREE.CylinderGeometry(0.06, 0.15, 0.78, 4).rotateY(Math.PI / 4).translate(0, 0.54, 0), '#c9c2b4'), part(new THREE.ConeGeometry(0.06, 0.07, 4).rotateY(Math.PI / 4).translate(0, 0.965, 0), '#d8a83a')]),
  stele: () => mergeGeometries([part(box(0.36, 0.1, 0.9, 0, 0.05), STONE), part(box(0.13, 0.86, 0.66, 0, 0.53), '#3b3a3c'), part(box(0.01, 0.4, 0.46, 0.071, 0.6), '#c9a24a')]),
  sculpture: () => mergeGeometries([part(new THREE.CylinderGeometry(0.28, 0.32, 0.2, 14).translate(0, 0.1, 0), STONE), part(new THREE.TorusKnotGeometry(0.2, 0.055, 64, 8).translate(0, 0.62, 0), '#b9c4c9')]),
  flame: () => mergeGeometries([part(new THREE.CylinderGeometry(0.95, 1, 0.12, 5).translate(0, 0.06, 0), '#6b3a34'), part(new THREE.CylinderGeometry(0.3, 0.38, 0.14, 10).translate(0, 0.18, 0), BRONZE), part(new THREE.ConeGeometry(0.13, 0.5, 8).translate(0, 0.48, 0), '#ff8a1c'), part(new THREE.ConeGeometry(0.07, 0.3, 7).translate(0.03, 0.42, 0.03), '#ffd75a')]),
  plane: () => {
    const wing = (z: number, sweep: number) => part(new THREE.BoxGeometry(0.2, 0.012, 0.42).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, sweep, 0)).translate(-0.06, 0.42, z), '#b9c0c4');
    return mergeGeometries([
      part(new THREE.CylinderGeometry(0.03, 0.06, 0.4, 7).translate(0, 0.2, 0), '#8c9194'),
      part(new THREE.CapsuleGeometry(0.055, 0.72, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.43, 0), '#c8ced1'),
      part(new THREE.SphereGeometry(0.05, 8, 6).scale(1.7, 1, 0.8).translate(0.2, 0.475, 0), '#1d3a4a'),
      wing(0.23, -0.6),
      wing(-0.23, 0.6),
      part(box(0.12, 0.16, 0.014, -0.38, 0.54), '#b3322c'),
      part(box(0.09, 0.012, 0.3, -0.4, 0.45), '#b9c0c4'),
    ]);
  },
  tank: () => mergeGeometries([part(box(0.9, 0.16, 0.13, 0, 0.09, 0.18), '#2d3126'), part(box(0.9, 0.16, 0.13, 0, 0.09, -0.18), '#2d3126'), part(box(0.86, 0.13, 0.36, 0, 0.2), '#4d5738'), part(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 10).translate(-0.04, 0.32, 0), '#4d5738'), part(new THREE.CylinderGeometry(0.018, 0.02, 0.55, 7).rotateZ(-Math.PI / 2 + 0.05).translate(0.36, 0.34, 0), '#4d5738')]),
  locomotive: () => mergeGeometries([part(box(1, 0.03, 0.2, 0, 0.09), '#7c1f1b'), part(new THREE.CylinderGeometry(0.095, 0.095, 0.62, 14).rotateZ(Math.PI / 2).translate(0.14, 0.22, 0), '#1c1e20'), part(box(0.24, 0.26, 0.24, -0.32, 0.23), '#1c1e20'), part(box(0.28, 0.02, 0.27, -0.32, 0.37), '#7c1f1b'), part(new THREE.CylinderGeometry(0.035, 0.025, 0.1, 10).translate(0.36, 0.35, 0), '#1c1e20'), ...[-0.34, -0.1, 0.06, 0.22, 0.38].flatMap(x => [-0.09, 0.09].map(z => part(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14).rotateX(Math.PI / 2).translate(x, 0.06, z), '#a3231d')))]),
  fountain: () =>
    mergeGeometries([
      part(new THREE.CylinderGeometry(0.5, 0.52, 0.09, 24, 1, true).translate(0, 0.045, 0), '#cfc8b9'),
      part(new THREE.RingGeometry(0.44, 0.5, 24).rotateX(-Math.PI / 2).translate(0, 0.09, 0), '#ddd7ca'),
      part(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2).translate(0, 0.065, 0), '#4fa3c4'),
      ...Array.from({ length: 7 }, (_, i) => {
        const [r, h] = i ? [0.27, 0.3] : [0, 0.62];
        return part(new THREE.ConeGeometry(0.035, h, 7).translate(Math.cos(i) * r, 0.06 + h / 2, Math.sin(i) * r), '#e8f5fb');
      }),
    ]),
  bench: () => mergeGeometries([part(box(0.45, 0.06, 1.7, 0, 0.45), '#8a5a35'), part(box(0.06, 0.4, 1.7, -0.22, 0.72), '#8a5a35'), ...[-0.7, 0.7].map(z => part(box(0.42, 0.45, 0.07, 0, 0.22, z), '#33383a'))]),
  playground: () =>
    mergeGeometries([
      part(box(1.1, 0.01, 1.1, 0, 0.008), '#b3664a'),
      ...[[-0.36, -0.28], [-0.36, -0.08], [-0.16, -0.28], [-0.16, -0.08]].map(([x, z]) => part(box(0.02, 0.36, 0.02, x, 0.18, z), '#e0b02c')),
      part(box(0.22, 0.015, 0.22, -0.26, 0.19, -0.18), '#2f7fc4'),
      part(new THREE.ConeGeometry(0.19, 0.12, 4).rotateY(Math.PI / 4).translate(-0.26, 0.42, -0.18), '#c93a30'),
      part(new THREE.BoxGeometry(0.42, 0.012, 0.09).rotateZ(-0.46).translate(0.03, 0.1, -0.18), '#e0b02c'),
      ...[-0.26, 0.26].flatMap(x => [-0.05, 0.05].map(z => part(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5).rotateX(z * 5).translate(x, 0.16, 0.26 + z), '#2f7fc4'))),
      part(box(0.54, 0.014, 0.014, 0, 0.325, 0.26), '#2f7fc4'),
      ...[-0.1, 0.1].flatMap(x => [part(box(0.07, 0.01, 0.03, x, 0.07, 0.26), '#c93a30'), part(box(0.004, 0.25, 0.004, x, 0.2, 0.26), '#5a6063')]),
    ]),
  // The turning parts of the wheel and the carousel are separate, see `spinning`.
  wheel: () => mergeGeometries([part(box(0.3, 0.02, 0.36, 0, 0.01), STONE), ...[-0.09, 0.09].flatMap(z => [-0.16, 0.16].map(x => part(new THREE.CylinderGeometry(0.008, 0.012, 0.56, 6).rotateZ(x * 1.85).translate(x, 0.27, z), '#dfe5e8')))]),
  carousel: () => mergeGeometries([part(new THREE.CylinderGeometry(0.5, 0.52, 0.05, 20).translate(0, 0.025, 0), '#b9473d'), part(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10).translate(0, 0.3, 0), '#f0d48a')]),
  ride: () => {
    // A small roller coaster: a closed track on posts.
    const track = new THREE.CatmullRomCurve3(Array.from({ length: 10 }, (_, i) => new THREE.Vector3(Math.cos((i / 10) * Math.PI * 2) * 0.46, 0.14 + (i % 3) * 0.13, Math.sin((i / 10) * Math.PI * 2) * 0.4)), true);
    return mergeGeometries([
      part(new THREE.TubeGeometry(track, 60, 0.012, 5, true), '#d8342c'),
      ...Array.from({ length: 20 }, (_, i) => track.getPoint(i / 20)).map(p => part(box(0.012, p.y, 0.012, p.x, p.y / 2, p.z), '#e8ecee')),
      part(box(0.16, 0.05, 0.06, 0.46, 0.17), '#2f7fc4'),
    ]);
  },
  // Signs on two posts; the text is a separate board, see serviceBoard.
  hospital: () => serviceSign('#c8202a'),
  police: () => serviceSign('#123f8f'),
  fire: () => serviceSign('#c8202a'),
  billboard: () => mergeGeometries([part(new THREE.CylinderGeometry(0.035, 0.045, 0.8, 8).translate(0, 0.4, 0), '#6b7275'), part(box(0.07, 0.52, 1.04, 0, 1.06), '#4b5255')]),
  fuel: () => mergeGeometries([part(box(1.7, 0.09, 1.1, 0, 0.55), '#e9edee'), part(box(1.72, 0.05, 1.12, 0, 0.53), '#1f8a4f'), ...[-0.55, 0.55].flatMap(x => [-0.34, 0.34].map(z => part(box(0.04, 0.52, 0.04, x, 0.26, z), '#c9cfd1'))), things.pumps()]),
  pumps: () =>
    mergeGeometries([
      ...[-0.4, 0.05, 0.5].flatMap(x => [part(box(0.22, 0.02, 0.1, x, 0.01), '#c9c4b8'), part(box(0.08, 0.17, 0.05, x, 0.1), '#1f8a4f'), part(box(0.05, 0.05, 0.052, x, 0.14), '#dfe9ea')]),
      part(box(0.05, 0.75, 0.05, 1.05, 0.37, 0.85), '#8b9194'),
      part(box(0.05, 0.42, 0.26, 1.05, 0.72, 0.85), '#1f8a4f'),
      ...[0.6, 0.69, 0.78].map(y => part(box(0.055, 0.05, 0.2, 1.05, y, 0.85), '#f4f6f5')),
    ]),
};

/** Parts that turn: the wheel about its axle at half height, the carousel about its post. */
export const spinning = {
  wheel: () =>
    mergeGeometries([
      ...[-0.06, 0.06].flatMap(z => [part(new THREE.TorusGeometry(0.42, 0.007, 5, 48).translate(0, 0, z), '#f2f5f6'), ...Array.from({ length: 12 }, (_, i) => part(new THREE.BoxGeometry(0.84, 0.005, 0.005).rotateZ((i / 12) * Math.PI).translate(0, 0, z), '#cfd8dc'))]),
      ...Array.from({ length: 24 }, (_, i) => part(new THREE.SphereGeometry(0.026, 8, 6).translate(Math.cos((i / 24) * Math.PI * 2) * 0.43, Math.sin((i / 24) * Math.PI * 2) * 0.43, 0), ['#d8342c', '#2f7fc4', '#e0b02c', '#2f9a57'][i % 4])),
    ]),
  carousel: () =>
    mergeGeometries([
      part(new THREE.ConeGeometry(0.52, 0.2, 16).translate(0, 0.62, 0), '#d8453c'),
      part(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 16, 1, true).translate(0, 0.5, 0), '#f0d48a'),
      ...Array.from({ length: 10 }, (_, i) => {
        const [x, z] = [Math.cos((i / 10) * Math.PI * 2) * 0.4, Math.sin((i / 10) * Math.PI * 2) * 0.4];
        return [part(box(0.012, 0.46, 0.012, x, 0.28, z), '#f0d48a'), part(new THREE.SphereGeometry(0.05, 7, 5).scale(1, 0.8, 1).translate(x, 0.2 + (i % 2) * 0.08, z), ['#f4f4f2', '#2f7fc4', '#e0b02c'][i % 3])];
      }).flat(),
    ]),
};
export const poster = () => mergeGeometries([1, -1].map(side => new THREE.PlaneGeometry(0.98, 0.46).rotateY((side * Math.PI) / 2).translate(side * 0.037, 1.06, 0)));
/** Light on the road ahead of a vehicle. */
export const beam = () => new THREE.PlaneGeometry(17, 7).rotateX(-Math.PI / 2).translate(10.5, 0.07, 0);

/** Platform roof of a station on the viaduct, 8 m above the street. */
export const station = () =>
  mergeGeometries([
    ...[-6.4, 6.4].map(z => part(box(80, 0.5, 3.4, 0, 8.9, z), '#c9c4b8')),
    ...[-7.8, 7.8].flatMap(z => [part(box(80, 2.6, 0.12, 0, 10.4, z), '#8fb7c4'), ...[-30, -10, 10, 30].map(x => part(box(1, 8.6, 1, x, 4.3, z), '#b7b3aa'))]),
    part(new THREE.CylinderGeometry(9.4, 9.4, 80, 20, 1, true, -0.95, 1.9).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 5.6, 0), '#dfe6e8'),
  ]);

/** Unseen ground around the stairs: it writes depth only, so the pit shows through its opening and nowhere else. */
export const metroMask = () => {
  const plate = new THREE.Shape([[-13, -12], [13, -12], [13, 12], [-13, 12]].map(([x, z]) => new THREE.Vector2(x, z)));
  plate.holes.push(new THREE.Path([[-3.4, -1.7], [-3.4, 1.7], [4, 1.7], [4, -1.7]].map(([x, z]) => new THREE.Vector2(x, z))));
  return new THREE.ShapeGeometry(plate).rotateX(Math.PI / 2).translate(0, 0.01, 0);
};

/** One metre of tower crane mast is one unit; the jib is built at the height of 1 and turns. */
export const craneMast = () => mergeGeometries([...[-0.6, 0.6].flatMap(x => [-0.6, 0.6].map(z => part(new THREE.BoxGeometry(0.14, 1, 0.14).translate(x, 0.5, z), '#e3b21c'))), ...Array.from({ length: 16 }, (_, i) => part(new THREE.BoxGeometry(1.3, 0.004, 1.3).translate(0, i / 16, 0), '#c99c14'))]);
export const craneJib = () =>
  mergeGeometries([
    part(box(1.8, 2, 1.8, 0, 1), '#e8ebec'),
    part(box(0.5, 5, 0.5, 0, 4), '#e3b21c'),
    ...[-0.5, 0.5].map(z => part(box(38, 0.14, 0.14, 19, 2, z), '#e3b21c')),
    part(box(38, 0.12, 0.12, 19, 3.1), '#e3b21c'),
    ...Array.from({ length: 19 }, (_, i) => part(new THREE.BoxGeometry(0.08, 1.5, 0.08).rotateZ(i % 2 ? 0.75 : -0.75).translate(1 + i * 2, 2.55, 0), '#c99c14')),
    part(box(12, 0.3, 1.1, -6, 2), '#e3b21c'),
    part(box(2.4, 2.4, 1.6, -11, 1.4), '#8d8a84'),
    part(box(0.05, 13, 0.05, 27, -4.5), '#33383a'),
    part(box(3, 0.4, 1.2, 27, -11.2), '#b3aea4'),
  ]);
export interface Species {
  name: string;
  /** Model on the wing and its colour, null to keep its own; body length in metres. */
  flying: { model: 'gliding' | 'sparrow'; colour: string | null; size: number };
  standing: { model: 'pigeon' | 'rook' | 'myna'; colour: string | null; size: number } | null;
  months: [from: number, to: number];
  height: number;
}
/** Birds one really meets in Tashkent, and the months they are there. */
export const SPECIES: Species[] = [
  { name: 'сизый голубь', flying: { model: 'gliding', colour: '#8d98a5', size: 0.33 }, standing: { model: 'pigeon', colour: null, size: 0.33 }, months: [1, 12], height: 24 },
  { name: 'майна', flying: { model: 'gliding', colour: '#5b4030', size: 0.25 }, standing: { model: 'myna', colour: '#6a4a36', size: 0.25 }, months: [1, 12], height: 10 },
  { name: 'домовый воробей', flying: { model: 'sparrow', colour: null, size: 0.16 }, standing: null, months: [1, 12], height: 6 },
  { name: 'малая горлица', flying: { model: 'gliding', colour: '#b08a80', size: 0.26 }, standing: { model: 'pigeon', colour: '#e0b7a6', size: 0.26 }, months: [1, 12], height: 12 },
  { name: 'грач', flying: { model: 'gliding', colour: '#15161a', size: 0.46 }, standing: { model: 'rook', colour: null, size: 0.46 }, months: [11, 3], height: 38 },
  { name: 'чёрный стриж', flying: { model: 'gliding', colour: '#2a2521', size: 0.18 }, standing: null, months: [4, 8], height: 52 },
];

/** Post at the origin with the arm over the road towards +x; the lenses face -z. */
export const signalPost = () =>
  mergeGeometries([
    part(new THREE.CylinderGeometry(0.07, 0.1, 5.6, 7).translate(0, 2.8, 0), '#5e6568'),
    part(box(3.4, 0.09, 0.09, 1.7, 5.5), '#5e6568'),
    ...[[0, 3], [3.2, 5.2]].map(([x, y]) => part(box(0.36, 1.05, 0.24, x, y), '#1b1e20')),
  ]);
export const signalLens = (place: 0 | 1 | 2) =>
  mergeGeometries([[0, 3], [3.2, 5.2]].map(([x, y]) => new THREE.CircleGeometry(0.13, 12).rotateY(Math.PI).translate(x, y + 0.33 - place * 0.33, -0.13)));

const pole = () => part(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 6).translate(0, 1.45, 0), '#8b9194');
const plate = (sides: number, r: number, css: string, out: number, turn = 0) => part(new THREE.CircleGeometry(r, sides, turn).rotateY(-Math.PI / 2).translate(-out, 2.6, 0), css);
const back = () => part(box(0.02, 0.4, 0.4, 0.02, 2.6), '#8b9194');
/** Road signs face -x, towards the driver who comes along +x. */
export const signs = {
  crossing: () => mergeGeometries([pole(), back(), part(box(0.03, 0.68, 0.68, 0, 2.6), '#1857b8'), plate(3, 0.31, '#f5f7f8', 0.02, Math.PI / 2), part(box(0.01, 0.22, 0.07, -0.026, 2.58), '#15181a')]),
  priority: () => mergeGeometries([pole(), back(), plate(4, 0.42, '#f5f7f8', 0.02), plate(4, 0.3, '#f2b705', 0.026)]),
  speed: () => {
    const digit = (z: number, bars: [number, number, number, number][]) => bars.map(([y, dz, h, w]) => part(box(0.006, h, w, -0.035, 2.6 + y, z + dz), '#15181a'));
    // 60, seen from -x, reads from -z to +z.
    const zero: [number, number, number, number][] = [[0.11, 0, 0.03, 0.13], [-0.11, 0, 0.03, 0.13], [0, 0.05, 0.25, 0.03], [0, -0.05, 0.25, 0.03]];
    const six: [number, number, number, number][] = [[0.11, 0, 0.03, 0.13], [-0.11, 0, 0.03, 0.13], [0, 0, 0.03, 0.13], [0, -0.05, 0.25, 0.03], [-0.055, 0.05, 0.13, 0.03]];
    return mergeGeometries([pole(), back(), plate(20, 0.36, '#c81e1e', 0.02), plate(20, 0.28, '#f5f7f8', 0.026), ...digit(-0.095, six), ...digit(0.095, zero)]);
  },
};

export const train = () =>
  mergeGeometries([
    part(box(18.6, 2.5, 2.7, 0, 2), '#ffffff', { paint: true }),
    part(box(18.4, 0.9, 2.76, 0, 2.5), '#17242c'),
    ...[-6, -2, 2, 6].map(x => part(box(1.3, 1.9, 2.8, x, 1.95), '#dfe4e6')),
    part(box(17, 0.7, 2.2, 0, 0.45), '#2b2e30'),
  ]);

const bogies = (reach: number) => [-reach, reach].flatMap(x => [part(box(2.8, 0.35, 2.1, x, 0.75), '#26292b'), ...[-0.9, 0.9].flatMap(d => [-0.76, 0.76].map(z => part(new THREE.CylinderGeometry(0.46, 0.46, 0.13, 14).rotateX(Math.PI / 2).translate(x + d, 0.7, z), '#3a3d3f')))]);
/** Railway carriages, standing on rails 0.24 m above the street. */
export const stock: Record<Stock, () => THREE.BufferGeometry> = {
  engine: () =>
    mergeGeometries([
      ...bogies(5.2),
      part(box(17.6, 0.5, 2.9, 0, 1.25), '#22272b'),
      part(loft([[-9, 1.2, 1.4, 3.6, 0.1], [-8.4, 1.45, 1.4, 4.1, 0.06], [8.4, 1.45, 1.4, 4.1, 0.06], [9, 1.2, 1.4, 3.6, 0.1]]), '#1f7d5a'),
      ...[-1.47, 1.47].flatMap(z => [part(box(17, 0.35, 0.03, 0, 2, z), '#f0c534'), ...[-3, 0, 3].map(x => part(box(1.5, 0.7, 0.03, x, 3, z), '#16222a'))]),
      ...[-8.75, 8.75].map(x => part(box(0.5, 0.85, 2.1, x, 3.15), '#16222a')),
      ...[-4, 4].flatMap(x => [part(box(2.2, 0.06, 0.06, x, 4.75), '#9a3a2a'), part(new THREE.BoxGeometry(1.4, 0.05, 1.5).translate(x, 4.8, 0), '#b7bcbe')]),
    ]),
  coach: () =>
    mergeGeometries([
      ...bogies(8.6),
      part(box(24.4, 0.35, 2.9, 0, 1.2), '#2a2e31'),
      part(loft([[-12.2, 1.42, 1.3, 4, 0.07], [12.2, 1.42, 1.3, 4, 0.07]]), '#f1f4f5'),
      ...[-1.43, 1.43].flatMap(z => [part(box(24.2, 0.4, 0.03, 0, 1.75, z), '#1f6fb5'), part(box(24.2, 0.1, 0.03, 0, 2.05, z), '#2f9a57'), ...Array.from({ length: 10 }, (_, i) => part(box(1.35, 0.85, 0.05, -9.5 + i * 2.1, 2.8, z), '#1a2831')), ...[-11.4, 11.4].map(x => part(box(0.8, 2, 0.05, x, 2.4, z), '#c9d1d4'))]),
    ]),
  box: () => mergeGeometries([...bogies(4.6), part(box(13.6, 0.3, 2.8, 0, 1.2), '#2a2e31'), part(box(13.6, 2.7, 2.85, 0, 2.7), '#7d3f30'), part(box(13.8, 0.12, 3, 0, 4.1), '#5f3226'), ...[-1.45, 1.45].flatMap(z => [part(box(3, 2.3, 0.05, 0, 2.6, z), '#6b3529'), ...[-6, -4.4, -2.8, 2.8, 4.4, 6].map(x => part(box(0.12, 2.6, 0.08, x, 2.7, z), '#5f3226'))])]),
  tank: () => mergeGeometries([...bogies(4.2), part(box(12.4, 0.25, 2.4, 0, 1.2), '#2a2e31'), part(new THREE.CapsuleGeometry(1.42, 9.2, 5, 18).rotateZ(Math.PI / 2).translate(0, 2.8, 0), '#3b4145'), part(new THREE.CylinderGeometry(0.5, 0.5, 0.45, 12).translate(0, 4.35, 0), '#2c3033'), ...[-3, 3].map(x => part(box(0.18, 2.95, 2.95, x, 2.8), '#e2b62a'))]),
  hopper: () => mergeGeometries([...bogies(4.4), part(box(13, 0.3, 2.7, 0, 1.2), '#2a2e31'), part(box(13, 1.9, 2.9, 0, 2.3), '#5d6a72'), part(box(12.6, 0.12, 2.6, 0, 3.12), '#2e2a26'), ...[-1.48, 1.48].flatMap(z => Array.from({ length: 8 }, (_, i) => part(box(0.14, 1.9, 0.08, -5.9 + i * 1.69, 2.3, z), '#49545b')))]),
};

export const plane = () => {
  const white = '#eef1f3';
  const wing = (side: number) => {
    const shape = new THREE.Shape([new THREE.Vector2(3, 0), new THREE.Vector2(-3.5, 0), new THREE.Vector2(-6, 17), new THREE.Vector2(-4.4, 17)]);
    return new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }).rotateX(Math.PI / 2).scale(1, 1, side).translate(1, 3.1, 0);
  };
  // Mirroring flips the triangles, so both sides are drawn.
  return mergeGeometries([
    part(new THREE.CylinderGeometry(1.95, 1.95, 29, 14).rotateZ(Math.PI / 2).translate(0, 3.8, 0), white),
    part(new THREE.SphereGeometry(1.95, 14, 8).scale(1.7, 1, 1).translate(14.5, 3.8, 0), white),
    part(new THREE.CylinderGeometry(1.95, 0.5, 7, 14).rotateZ(-Math.PI / 2).translate(-18, 4.2, 0), white),
    part(wing(1), '#c9d0d4'),
    part(wing(-1), '#c9d0d4'),
    part(taper(box(5, 6, 0.4, -18.5, 8.2).toNonIndexed(), 0.5, 1), '#1a7f9c'),
    part(box(2.6, 0.25, 12, -19.5, 5, 0), '#c9d0d4'),
    ...[-5.8, 5.8].map(z => part(new THREE.CylinderGeometry(1.05, 0.85, 4, 12).rotateZ(-Math.PI / 2).translate(2.2, 1.9, z), '#1a7f9c')),
    ...[[11, 0], [-1.5, 2.8], [-1.5, -2.8]].map(([x, z]) => part(box(0.5, 2.2, 0.5, x, 1.1, z), '#33383b')),
  ]);
};

export const person = () => {
  const limb = (r: number, l: number, y: number, z: number) => new THREE.CapsuleGeometry(r, l, 2, 7).translate(0, y, z);
  const leg = (z: number, sign: number) => [
    part(limb(0.078, 0.7, 0.45, z), '#2d3340', { swing: y => (0.88 - y) * sign }),
    part(box(0.27, 0.09, 0.11, 0.05, 0.045, z), '#1d1b1a', { swing: y => (0.88 - y) * sign }),
  ];
  const arm = (z: number, sign: number) => [
    part(limb(0.052, 0.46, 1.16, z), '#ffffff', { paint: true, swing: y => (1.42 - y) * sign * 0.8 }),
    part(new THREE.SphereGeometry(0.055, 7, 5).translate(0, 0.85, z), '#c99a78', { swing: () => 0.55 * sign * 0.8 }),
  ];
  return mergeGeometries([
    ...leg(0.09, 1),
    ...leg(-0.09, -1),
    part(new THREE.CapsuleGeometry(0.15, 0.32, 4, 10).scale(0.82, 1, 1.3).translate(0, 1.16, 0), '#ffffff', { paint: true }),
    ...arm(0.24, -1),
    ...arm(-0.24, 1),
    part(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 7).translate(0, 1.47, 0), '#c99a78'),
    part(new THREE.SphereGeometry(0.105, 10, 8).scale(1, 1.2, 0.92).translate(0.01, 1.62, 0), '#c99a78'),
    part(new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1.03, 1.15, 0.97).translate(-0.012, 1.64, 0), '#241d1a'),
  ]);
};

/** An orange vest and a helmet. */
export const worker = () => {
  const body = person();
  const paint = body.getAttribute('paint');
  const color = body.getAttribute('color');
  const vest = new THREE.Color('#f07a18');
  for (let i = 0; i < paint.count; i++) if (paint.getX(i)) {
    color.setXYZ(i, vest.r, vest.g, vest.b);
    paint.setX(i, 0);
  }
  return mergeGeometries([body, part(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.68, 0), '#f5c518'), part(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 12).translate(0.03, 1.68, 0), '#f5c518')]);
};
export const spark = () => new THREE.OctahedronGeometry(0.28).scale(1, 1.6, 1);

/** The arm reaches over the road, towards +x. */
export const lamp = () =>
  mergeGeometries([
    part(new THREE.CylinderGeometry(0.06, 0.11, 8, 6).translate(0, 4, 0), '#6c7275'),
    part(box(1.8, 0.08, 0.08, 0.9, 8), '#6c7275'),
    part(box(0.7, 0.1, 0.28, 1.9, 7.95), '#c9cdcf'),
  ]);

/** Open side towards the road, +x. */
export const busStop = () =>
  mergeGeometries([
    part(box(1.6, 0.1, 4.2, 0, 2.5), '#1b6d7c'),
    part(box(0.06, 2.1, 4, -0.7, 1.4), '#a9c4ca'),
    ...[-1.95, 1.95].map(z => part(box(0.1, 2.5, 0.1, 0.6, 1.25, z), '#4b5356')),
    part(box(0.4, 0.08, 2.6, -0.4, 0.5), '#8a6a48'),
    part(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6).translate(1, 1.4, 2.6), '#4b5356'),
    part(box(0.05, 0.55, 0.55, 1, 2.7, 2.6), '#1c5fd0'),
  ]);

/**
 * Stairs to the metro, going down towards +x. They really lie below the street: the ground is painted first and
 * writes no depth, so the pit shows through it. Its walls face inwards only, or they would be seen from outside.
 */
export const metroEntrance = () => {
  const granite = '#8f8a84';
  const marble = '#d9d4ca';
  const steel = '#c3cacd';
  const [from, to, half, depth] = [-3.4, 4, 1.7, 3.9];
  const inner = (points: [number, number, number][], css: string) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 0, 2, 3].flatMap(i => points[i])), 3));
    g.computeVertexNormals();
    return part(g, css);
  };
  const steps = 13;
  const run = (to - from) / steps;
  const M = new THREE.Shape([[-0.5, -0.45], [-0.5, 0.45], [-0.26, 0.45], [0, 0], [0.26, 0.45], [0.5, 0.45], [0.5, -0.45], [0.28, -0.45], [0.28, 0.1], [0.06, -0.28], [-0.06, -0.28], [-0.28, 0.1], [-0.28, -0.45]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arch = (r: number, x: number) => part(new THREE.TorusGeometry(r, 0.06, 6, 18, Math.PI).rotateY(Math.PI / 2).scale(1, 0.55, 1).translate(x, 2.35, 0), steel);
  return mergeGeometries([
    // The pit.
    ...Array.from({ length: steps }, (_, i) => {
      const [x, y] = [from + i * run, (-depth * i) / steps];
      return [
        inner([[x, y, half], [x + run, y, half], [x + run, y, -half], [x, y, -half]], i % 2 ? '#b9b4aa' : '#c6c1b7'),
        inner([[x + run, y, half], [x + run, y - depth / steps, half], [x + run, y - depth / steps, -half], [x + run, y, -half]], '#77726b'),
      ];
    }).flat(),
    inner([[from, 0, -half], [from, -depth, -half], [to, -depth, -half], [to, 0, -half]], marble),
    inner([[from, 0, half], [to, 0, half], [to, -depth, half], [from, -depth, half]], marble),
    inner([[to, 0, half], [to, 0, -half], [to, -depth, -half], [to, -depth, half]], '#26241f'),
    // Handrails follow the stairs.
    ...[-half + 0.12, half - 0.12].map(z => part(new THREE.BoxGeometry(8.35, 0.06, 0.06).rotateZ(-Math.atan2(depth, to - from)).translate(0.3, -depth / 2 + 0.95, z), steel)),
    // Granite parapet with a pale coping.
    ...[-half - 0.16, half + 0.16].flatMap(z => [part(box(7.7, 0.95, 0.3, 0.35, 0.475, z), granite), part(box(7.8, 0.08, 0.42, 0.35, 0.99, z), marble)]),
    part(box(0.3, 0.95, 4, 4.15, 0.475), granite),
    part(box(0.42, 0.08, 4.1, 4.15, 0.99), marble),
    part(box(1, 0.05, 4, -3.95, 0.025), '#a7a199'),
    // Glass walls between steel posts, under a vaulted glass roof.
    ...[-half - 0.16, half + 0.16].flatMap(z => [
      part(box(7.2, 1.3, 0.04, 0.35, 1.7, z), '#9fc3cf'),
      ...[-3.3, -1.45, 0.4, 2.25, 4.1].map(x => part(box(0.1, 2.4, 0.1, x, 1.2, z), steel)),
      part(box(7.6, 0.1, 0.12, 0.4, 2.38, z), steel),
    ]),
    part(box(0.04, 1.3, 3.6, 4.15, 1.7), '#9fc3cf'),
    ...[-3.3, -1.45, 0.4, 2.25, 4.1].map(x => arch(half + 0.18, x)),
    ...[1, -1].map(side => {
      const vault = new THREE.CylinderGeometry(half + 0.2, half + 0.2, 7.5, 20, 1, true, 0, Math.PI);
      if (side < 0) vault.setIndex([...vault.index!.array].reverse());
      const g = vault.toNonIndexed();
      g.computeVertexNormals();
      return part(g.rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(0.4, 2.35, 0), '#b8d3dc');
    }),
    // Name board over the way in, and the pillar with the letter.
    part(box(0.12, 0.42, 3.6, -3.42, 2.42), '#1553c4'),
    ...[-0.9, 0, 0.9].map(z => part(box(0.02, 0.1, 0.6, -3.49, 2.42, z), '#ffffff')),
    part(box(0.34, 4.4, 1.1, -4.3, 2.2, 3), '#2b3034'),
    part(box(0.4, 1.36, 1.36, -4.3, 4.9, 3), '#1553c4'),
    ...[1, -1].map(side => part(new THREE.ExtrudeGeometry(M, { depth: 0.04, bevelEnabled: false }).rotateY((side * Math.PI) / 2).translate(-4.3 + side * 0.2, 4.9, 3), '#ffffff')),
    ...[1, -1].map(side => part(box(0.02, 0.09, 0.7, -4.3 + side * 0.18, 3.6, 3), '#ffffff')),
  ]);
};

/** Paint goes only where the model asks for it, and legs swing with `time`. */
export function actorMaterial(parameters: THREE.MeshStandardMaterialParameters = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, ...parameters });
  const time = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float paint, swing;\nuniform float time;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nif (paint < 0.5) vColor.rgb = color.rgb;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          transformed.x += swing * 0.45 * sin(time * 7.0 + float(gl_InstanceID) * 1.7);
        #endif`,
      );
  };
  return { material, time };
}
