import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel, type Model, type ModelName } from '../models/assets.ts';
import * as models from '../models/models.ts';
import type { Prop } from './parks-layout.ts';

/** Where a part of a thing stands at the moment, in the axes of the thing: x ahead, one unit is its size. */
type Pose = (m: THREE.Matrix4, time: number, seed: number, copy: number) => THREE.Matrix4;
export interface Part {
  make(): Model | Promise<Model>;
  /** Copies in one thing: cabins of a wheel. */
  copies?: number;
  pose?: Pose;
  /** Moves all the time. */
  moves?: true;
  when?: Kind['when'];
  /** Metres from which it is worth drawing; the reach of the kind when missing. */
  far?: number;
}
export interface Kind {
  far: number;
  parts: Part[];
  /** Only from April to October, or only in the hours of the open season. */
  when?: 'summer' | 'bathing';
  tints?: string[];
  y?: number;
}

/** Shines at night by as much as `glow` says. */
export const glow = { value: 0 };
export const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
/** The same paint with lamps on it. */
export const lit = painted.clone();
lit.onBeforeCompile = shader => {
  shader.uniforms.glow = glow;
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float glow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * glow;');
};
export const textured: THREE.MeshStandardMaterial[] = [];

export function part(geometry: THREE.BufferGeometry, css: string, paint = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const c = new THREE.Color(css);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  g.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(n).fill(paint), 1));
  g.setAttribute('swing', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}
export const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
const tube = (r: number, h: number, x: number, y: number, z = 0, top = r, n = 10) => new THREE.CylinderGeometry(top, r, h, n).translate(x, y + h / 2, z);
/** A straight bar between two points. */
export function bar(a: number[], b: number[], r: number, n = 6) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const way = to.clone().sub(from);
  return new THREE.CylinderGeometry(r, r, way.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray());
}
const around = <T>(n: number, make: (a: number, i: number) => T) => Array.from({ length: n }, (_, i) => make((i / n) * Math.PI * 2, i));
/** Own things are drawn in metres at the size they are usually built and shrunk to one unit. */
const own = (size: number, parts: () => THREE.BufferGeometry[], material: THREE.Material = painted) => () => [{ geometry: mergeGeometries(parts()).scale(1 / size, 1 / size, 1 / size), material }];

/** Downloaded model with its longest horizontal side, or its height, made one unit; plain materials become one with coloured vertices. */
async function model(name: ModelName, { tall = 1, lamps = false, unit }: { tall?: number; lamps?: boolean; unit?: number } = {}): Promise<Model> {
  const loaded = await loadModel(name);
  const all = new THREE.Box3();
  for (const { geometry } of loaded) {
    geometry.computeBoundingBox();
    all.union(geometry.boundingBox!);
  }
  const size = all.getSize(new THREE.Vector3());
  const k = tall / (unit ?? Math.max(size.x, size.z));
  const plain: THREE.BufferGeometry[] = [];
  const result: Model = [];
  for (const { geometry, material } of loaded) {
    geometry.scale(k, k, k);
    const m = material as THREE.MeshStandardMaterial;
    if (!m.map) plain.push(part(geometry, `#${m.color.getHexString()}`));
    else {
      if (lamps) {
        Object.assign(m, { emissiveMap: m.map, emissiveIntensity: glow.value });
        m.emissive.set('#fff');
        textured.push(m);
      }
      m.side = THREE.DoubleSide;
      result.push({ geometry, material: m });
    }
  }
  if (plain.length) result.push({ geometry: mergeGeometries(plain), material: lamps ? lit : painted });
  return result;
}
const one = (name: ModelName, far: number, more: Partial<Kind> & { lamps?: boolean } = {}): Kind => ({ far, ...more, parts: [{ make: () => model(name, more) }] });

/** Somebody sitting: a body and a head. */
const rider = (x: number, y: number, z: number, i: number) => {
  const shirts = ['#c8372d', '#2f6fb0', '#f0f0ea', '#e8b13a', '#3f8f5a', '#6b4b8a'];
  return [part(new THREE.CapsuleGeometry(0.17, 0.32, 2, 6).translate(x, y + 0.35, z), shirts[i % shirts.length]), part(new THREE.SphereGeometry(0.12, 7, 6).translate(x, y + 0.78, z), '#c99a78')];
};
const RAINBOW = ['#d8352f', '#f0a81f', '#f4e04a', '#3da65a', '#2c86c9', '#7a4aa8'];

const ferris = 40.52;
const hub = 22.74 / ferris;
const WHEEL: Part[] = [
  { make: () => model('ferrisbase', { unit: ferris }) },
  { make: () => model('ferris', { unit: ferris, lamps: true }), moves: true, pose: (m, t, seed) => m.makeTranslation(0, hub, 0).multiply(new THREE.Matrix4().makeRotationZ(t * 0.009 + seed)).multiply(new THREE.Matrix4().makeTranslation(0, -17.77 / ferris, 0)) },
  {
    make: () => model('cabin', { unit: ferris, lamps: true }),
    copies: 20,
    moves: true,
    far: 1500,
    pose: (m, t, seed, copy) => {
      const a = t * 0.009 + seed + (copy / 20) * Math.PI * 2;
      return m.makeTranslation((Math.cos(a) * 17.2) / ferris, hub + (Math.sin(a) * 17.2 - 4.5) / ferris, 0);
    },
  },
];

const mast = (h: number, r: number, css: string) => [part(tube(r * 1.6, 0.5, 0, 0, 0, r * 1.5, 20), '#8d9397'), part(tube(r, h, 0, 0.3, 0, r * 0.75, 16), css)];
const chairs: Part[] = [
  { make: own(13, () => [part(tube(4.6, 0.25, 0, 0, 0, 4.5, 32), '#9aa3a6'), ...mast(6.4, 0.55, '#d8352f'), ...around(8, a => part(box(0.08, 4.6, 0.3, 0.56, 3).rotateY(a), '#f4e04a'))], lit) },
  {
    make: own(13, () => [
      ...around(16, (a, i) => part(new THREE.CylinderGeometry(0.4, 4.1, 1.5, 3, 1, true, 0, Math.PI / 8).rotateY(a).translate(0, 7.7, 0), i % 2 ? '#f6f3ea' : '#d8352f')),
      ...around(16, a => part(box(0.12, 0.6, 1.62, 4.08, 6.75).rotateY(a), '#f0a81f')),
      ...around(16, (a, i) => {
        // Chains lean outwards at the speed it turns.
        const seat = [part(bar([4, 6.6, -0.2], [6.1, 2.4, -0.2], 0.015, 3), '#b8bec2'), part(bar([4, 6.6, 0.2], [6.1, 2.4, 0.2], 0.015, 3), '#b8bec2'), part(box(0.45, 0.08, 0.5, 6.1, 2.35), RAINBOW[i % 6]), part(box(0.07, 0.5, 0.5, 5.9, 2.6), RAINBOW[i % 6])];
        return [...seat, ...(i % 3 ? rider(6.1, 2.35, 0, i) : [])].map(g => g.rotateY(a));
      }).flat(),
    ], lit),
    moves: true,
    pose: (m, t, seed) => m.makeRotationY(t * 0.85 + seed),
  },
];
const pirate: Part[] = [
  { make: own(13, () => [part(box(11, 0.3, 5.4, 0, 0.15), '#8c6a48'), ...[-1, 1].flatMap(z => [part(bar([-3.4, 0.2, z * 2.4], [0, 8.6, z * 1.9], 0.2), '#2c5f8f'), part(bar([3.4, 0.2, z * 2.4], [0, 8.6, z * 1.9], 0.2), '#2c5f8f')]), part(bar([0, 8.6, -2.3], [0, 8.6, 2.3], 0.28, 12), '#f0a81f')], lit) },
  {
    make: own(13, () => {
      // Side view of a boat, cut out and made three slices thick so that it narrows downwards.
      const slice = (low: number, wide: number, css: string) => {
        const side = new THREE.Shape();
        side.moveTo(-5.6, 2.2).quadraticCurveTo(0, -2.1, 5.8, 2.6).lineTo(5.2, 1.4 + low).quadraticCurveTo(0, -3.4 + low * 0.6, -5, 1.1 + low).closePath();
        return part(new THREE.ExtrudeGeometry(side, { depth: wide, bevelEnabled: false, curveSegments: 14 }).translate(0, -6.5, -wide / 2), css);
      };
      const hull = [slice(0, 1.5, '#5f3419'), slice(0.55, 2.2, '#7a4524'), slice(1.1, 2.7, '#e0a030')];
      return [
        ...hull,
        ...[-1, 1].flatMap(z => [-3, 3].map(x => part(bar([0, 0, z * 1.4], [x, -6.2 + 0.6, z * 1.05], 0.11), '#cfd5d8'))),
        part(bar([0, -6.4, 0], [0, -1.2, 0], 0.13), '#5b3a22'),
        part(new THREE.CylinderGeometry(1.5, 1.7, 2.4, 10, 1, true, -0.7, 1.4).rotateY(Math.PI / 2).translate(-1.1, -3, 0), '#f3ead2'),
        ...[-3.6, -2.4, 2.4, 3.6].flatMap((x, i) => [-0.6, 0.6].flatMap((z, j) => rider(x, -6.45 + (x / 5) ** 2 * 2, z, i * 2 + j))),
        part(new THREE.ConeGeometry(0.3, 1.8, 6).rotateZ(-1).translate(5.8, -4.2, 0), '#f0a81f'),
      ];
    }, lit),
    moves: true,
    pose: (m, t, seed) => m.makeTranslation(0, 8.6 / 13, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.sin(t * 1.15 + seed) * 0.85 * (0.65 + 0.35 * Math.sin(t * 0.11 + seed)))),
  },
];
const hammers: Part[] = [
  { make: own(13, () => [part(box(6, 0.3, 6, 0, 0.15), '#50585c'), ...[-1, 1].flatMap(z => [-1, 1].map(x => part(bar([x * 2.4, 0.2, z * 2.6], [0, 9, z * 1.1], 0.22), '#7a4aa8'))), part(bar([0, 9, -1.4], [0, 9, 1.4], 0.4, 12), '#f4e04a')], lit) },
  {
    make: own(13, () => [
      part(bar([0, -7, 0], [0, 4.4, 0], 0.3, 8), '#e8ecee'),
      part(box(1.4, 1.6, 0.9, 0, 5), '#d8352f'),
      part(tube(1.7, 0.5, 0, -7.6, 0, 1.7, 20), '#f0a81f'),
      ...around(10, (a, i) => [part(box(0.55, 1, 0.6, 2, -7.2), RAINBOW[i % 6]), ...rider(2.1, -7.5, 0, i)].map(g => g.rotateY(a))).flat(),
    ], lit),
    moves: true,
    pose: (m, t, seed) => m.makeTranslation(0, 9 / 13, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.sin(t * 0.8 + seed) * 1.9)).multiply(new THREE.Matrix4().makeRotationY(t * 1.4)),
  },
];
const disc: Part[] = [
  { make: own(11, () => [part(tube(5.3, 0.35, 0, 0, 0, 5.2, 32), '#565e62'), ...around(12, (a, i) => part(box(0.2, 1, 0.2, 5.1, 0.7).rotateY(a), RAINBOW[i % 6])), part(new THREE.TorusGeometry(5.1, 0.05, 4, 40).rotateX(Math.PI / 2).translate(0, 1.2, 0), '#e8ecee')], lit) },
  {
    make: own(11, () => [
      part(tube(4.2, 0.3, 0, 0.9, 0, 4.4, 32), '#2c86c9'),
      part(tube(0.8, 1.4, 0, 1.1, 0, 0.3, 14), '#f4e04a'),
      ...around(10, (a, i) => [part(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1).rotateX(Math.PI).translate(3.1, 2, 0), RAINBOW[i % 6]), ...rider(3, 1.4, 0.2, i)].map(g => g.rotateY(a))).flat(),
    ], lit),
    moves: true,
    pose: (m, t, seed) => m.makeRotationY(t * 0.4).multiply(new THREE.Matrix4().makeTranslation(0, 0.06, 0)).multiply(new THREE.Matrix4().makeRotationX(0.16 * Math.sin(t * 0.3 + seed))).multiply(new THREE.Matrix4().makeRotationY(-t * 1.3)),
  },
];
const drop: Part[] = [
  {
    make: own(28, () => [
      part(tube(3.4, 0.4, 0, 0, 0, 3.4, 24), '#565e62'),
      ...[-0.7, 0.7].flatMap(x => [-0.7, 0.7].map(z => part(box(0.16, 26, 0.16, x, 13.2, z), '#e8ecee'))),
      ...Array.from({ length: 13 }, (_, i) => [0, 1, 2, 3].map(k => part(bar([-0.7, i * 2 + 0.4, 0.7], [0.7, i * 2 + 2.4, 0.7], 0.05, 4).rotateY((k * Math.PI) / 2), '#d8352f'))).flat(),
      part(tube(1.5, 1.6, 0, 26.2, 0, 0.2, 12), '#f0a81f'),
    ], lit),
  },
  {
    make: own(28, () => [part(tube(1.7, 0.9, 0, 0.6, 0, 1.7, 16), '#2c86c9'), ...around(12, (a, i) => [part(box(0.5, 1.2, 0.55, 1.9, 1.1), RAINBOW[i % 6]), ...rider(2.1, 0.75, 0, i)].map(g => g.rotateY(a))).flat()], lit),
    moves: true,
    // Slowly up, a rest at the top, and down.
    pose: (m, t, seed) => {
      const s = (t + seed * 5) % 26;
      const h = s < 14 ? s / 14 : s < 17 ? 1 : s < 18.7 ? 1 - ((s - 17) / 1.7) ** 2 * 0.92 : s < 21 ? 0.08 * (1 - (s - 18.7) / 2.3) : 0;
      return m.makeTranslation(0, (h * 23) / 28, 0);
    },
  },
];

/** Low hedges with a way through to the middle. */
const maze = own(38, () =>
  [18, 14.5, 11, 7.5, 4].flatMap((r, ring) => {
    const gate = ring % 2 ? 2.2 : 5.3;
    return around(8, (_, i) => {
      const [side, half] = [Math.floor(i / 2), i % 2 ? 1 : -1];
      const open = ring === 0 ? side === 1 : side === Math.floor(gate) % 4;
      const long = open ? r - 1.1 : r;
      return part(box(1, 1.9, long, r, 0.95, half * (r - long / 2)).rotateY((side * Math.PI) / 2), i % 3 ? '#3f6b33' : '#47763a');
    });
  }),
);
const bed = own(3, () => [
  part(new THREE.TorusGeometry(1.42, 0.09, 5, 28).rotateX(Math.PI / 2).translate(0, 0.08, 0), '#c9c3b6'),
  part(tube(1.4, 0.12, 0, 0, 0, 1.35, 24), '#4b3a2a'),
]);
const flowers = own(3, () => [
  ...[[1.18, 30], [0.9, 23], [0.6, 15], [0.28, 7]].flatMap(([r, n], ring) =>
    around(n, (a, i) => {
      const at: [number, number, number] = [Math.cos(a + ring) * r, 0, Math.sin(a + ring) * r];
      return [part(new THREE.ConeGeometry(0.11, 0.24, 4).rotateX(Math.PI).translate(at[0], 0.23, at[2]), '#4c7d38'), part(new THREE.OctahedronGeometry(0.07 + (i % 3) * 0.012, 0).translate(at[0], 0.33 + ring * 0.04, at[2]), ring % 2 ? '#f7f3e6' : '#ffffff', ring % 2 ? 0 : 1)];
    }).flat(),
  ),
], models.actorMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }).material);

/** A pointed arch on two pillars; the name goes on the beam. */
const gate = own(8, () => {
  const half = 3.4;
  const outer = new THREE.Shape([[-half - 0.9, 0], [-half - 0.9, 6], [half + 0.9, 6], [half + 0.9, 0], [half, 0], [half, 2.6], [half * 0.86, 3.6], [half * 0.5, 4.4], [0, 4.9], [-half * 0.5, 4.4], [-half * 0.86, 3.6], [-half, 2.6], [-half, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  return [
    part(new THREE.ExtrudeGeometry(outer, { depth: 0.9, bevelEnabled: false }).translate(0, 0, -0.45).rotateY(Math.PI / 2), '#e6dcc4'),
    ...[-1, 1].flatMap(z => [
      part(box(1.1, 6.6, 0.95, 0, 3.3, z * (half + 0.9)), '#d9cbaa'),
      part(box(1.14, 0.5, 1, 0, 5.4, z * (half + 0.9)), '#1f8f9a'),
      part(new THREE.SphereGeometry(0.62, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 6.6, z * (half + 0.9)), '#1f9aa6'),
    ]),
    part(box(1, 0.22, half * 2 + 1, 0, 6.1), '#1f8f9a'),
  ];
});
const stage = own(14, () => [
  part(box(9, 1, 13, 0, 0.5), '#6d5a48'),
  part(box(9.1, 0.12, 13.1, 0, 1.02), '#a98a63'),
  part(new THREE.SphereGeometry(6.4, 20, 10, Math.PI / 2, Math.PI, 0, Math.PI / 2).scale(1, 1.02, 1).translate(1.5, 1, 0), '#e9e4d6'),
  part(new THREE.TorusGeometry(6.4, 0.28, 6, 24, Math.PI).rotateY(Math.PI / 2).translate(1.5, 1, 0), '#1f8f9a'),
  ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(z => part(box(0.45, 0.45, 5, 7 + i * 1.5, 0.35, z * 3.1), '#8d6a45'))),
]);
/** Rail fence around a strip of sand, with a shelter for the night. */
const pen = own(15, () => [
  part(tube(7.2, 0.06, 0, 0, 0, 7.2, 32), '#c2ab7d'),
  ...around(26, a => part(box(0.12, 1.5, 0.12, 7.3, 0.75).rotateY(a), '#6b4f35')),
  ...[0.45, 0.9, 1.35].map(y => part(new THREE.TorusGeometry(7.3, 0.045, 4, 52).rotateX(Math.PI / 2).translate(0, y, 0), '#8a6846')),
  part(box(2.6, 2, 0.15, -4.4, 1, -1.6), '#7d5f43'), part(box(2.6, 2, 0.15, -4.4, 1, 1.6), '#7d5f43'), part(box(0.15, 2, 3.2, -5.6, 1), '#7d5f43'),
  part(box(3.3, 0.14, 4, -4.4, 2.15).rotateZ(0.04), '#a3453a'),
  ...[[3, 2, 0.6], [2.2, 3.1, 0.45], [-1, -4.4, 0.5]].map(([x, z, r]) => part(new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.8, 1).translate(x, r * 0.5, z), '#93897b')),
]);
const teahouse = own(6, () => [
  part(box(6, 0.35, 5, 0, 0.35), '#6b4a30'),
  ...[-2.6, 0, 2.6].flatMap(x => [-2.1, 2.1].map(z => part(box(0.18, 2.6, 0.18, x, 1.8, z), '#5a3a24'))),
  ...[-2.1].map(z => part(box(5.2, 2.2, 0.08, 0, 1.7, z), '#efe6cf')),
  ...[-2, -1.2, -0.4, 0.4, 1.2, 2].map(x => part(box(0.06, 2.2, 0.12, x, 1.7, -2.1), '#5a3a24')),
  part(new THREE.CylinderGeometry(1.6, 4.9, 1.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.85).translate(0, 3.6, 0), '#3b4348'),
  part(new THREE.CylinderGeometry(0.2, 2, 0.9, 4).rotateY(Math.PI / 4).scale(1, 1, 0.7).translate(0, 4.5, 0), '#444d52'),
]);

const SKIN = ['#c99a78', '#b9825f', '#d8ad8c', '#a8714f'];
const swimmer = own(0.5, () => [part(new THREE.SphereGeometry(0.115, 9, 7).translate(0, 0.17, 0), '#ffffff', 1), part(new THREE.SphereGeometry(0.12, 9, 4, 0, Math.PI * 2, 0, 1.4).translate(-0.012, 0.185, 0), '#2a1f19'), part(new THREE.CapsuleGeometry(0.1, 0.24, 3, 8).rotateX(Math.PI / 2).translate(0, -0.02, 0), '#ffffff', 1)], models.actorMaterial({ roughness: 0.7, metalness: 0 }).material);
const bob: Pose = (m, t, seed) => m.makeTranslation(Math.sin(t * 0.21 + seed * 9) * 1.2, Math.sin(t * 1.7 + seed * 40) * 0.05, Math.cos(t * 0.17 + seed * 5) * 1.2);

/** People in line are drawn by people.ts. */
export const KINDS: Record<Exclude<Prop, 'person'>, Kind> = {
  wheel: { far: 5000, parts: WHEEL },
  carousel: { far: 700, parts: [{ make: () => model('carousel', { lamps: true }), moves: true, pose: (m, t, seed) => m.makeRotationY(-t * 0.35 + seed) }] },
  swans: { far: 700, parts: [{ make: () => model('swans', { lamps: true }), moves: true, pose: (m, t, seed) => m.makeRotationY(t * 0.3 + seed) }] },
  chairs: { far: 900, parts: chairs },
  pirate: { far: 900, parts: pirate },
  hammers: { far: 900, parts: hammers },
  disc: { far: 700, parts: disc },
  drop: { far: 1800, parts: drop },
  autodrome: {
    far: 600,
    parts: [
      { make: () => model('autodrome', { lamps: true }) },
      {
        make: () => model('bumpercar', { tall: 0.11 }),
        copies: 7,
        moves: true,
        far: 200,
        // Every car wanders over the floor on a loop of its own.
        pose: (m, t, seed, i) => {
          const [a, b] = [0.31 + i * 0.043, 0.23 + i * 0.037];
          const [x, z] = [Math.sin(t * a + seed + i) * 0.3 - 0.06, Math.sin(t * b + i * 2.1) * 0.27];
          const heading = Math.atan2(Math.cos(t * b + i * 2.1) * 0.27 * b, Math.cos(t * a + seed + i) * 0.3 * a);
          return m.makeRotationY(-heading).setPosition(x, 0.052, z);
        },
      },
    ],
  },
  bouncy: one('bouncy', 500),
  trampoline: one('trampoline', 300),
  playtower: one('playtower', 350),
  playslide: one('playslide', 350),
  swings: one('swings', 350),
  seesaw: one('seesaw', 200),
  booth: one('ticketbooth', 300, { lamps: true }),
  popcorn: one('popcorn', 220, { lamps: true }),
  cafe: one('cafetable', 250),
  bed: { far: 260, parts: [{ make: bed }, { make: flowers, when: 'summer' }], tints: ['#d8352f', '#f0a81f', '#e86aa0', '#7a4aa8', '#f4e04a', '#e0532f'] },
  gate: { far: 900, parts: [{ make: gate }] },
  stage: { far: 600, parts: [{ make: stage }] },
  maze: { far: 900, parts: [{ make: maze }] },
  swanboat: { far: 900, y: -0.05, when: 'summer', parts: [{ make: () => model('swanboat'), moves: true, pose: (m, t, seed) => m.makeRotationY(-(t * 0.09 + seed)).multiply(new THREE.Matrix4().makeTranslation(0, Math.sin(t + seed) * 0.008, -2)) }] },
  lounger: one('lounger', 320, { when: 'bathing' }),
  umbrella: one('umbrella', 420, { when: 'bathing' }),
  ring: { far: 260, y: 0.1, when: 'bathing', parts: [{ make: () => model('swimring'), moves: true, pose: bob }] },
  swimmer: { far: 260, y: 0.17, when: 'bathing', tints: SKIN, parts: [{ make: swimmer, moves: true, pose: bob }] },
  pen: { far: 700, parts: [{ make: pen }] },
  tiger: { far: 350, parts: [{ make: () => model('tiger').then(stripes) }] },
  lioness: one('tiger', 350),
  bear: one('bear', 350),
  hippo: one('hippo', 350),
  giraffe: one('giraffe', 500),
  elephant: one('elephant', 500),
  zebra: one('zebra', 350),
  bridge: one('arcbridge', 600),
  lantern: { far: 300, parts: [{ make: () => model('stonelantern', { lamps: true }) }] },
  teahouse: { far: 700, parts: [{ make: teahouse }] },
};

/** The model is the body of a big cat without a pattern: tigers get theirs here. */
function stripes(cat: Model): Model {
  for (const { geometry } of cat) {
    const p = geometry.getAttribute('position');
    const c = geometry.getAttribute('color');
    if (!c) continue;
    for (let i = 0; i < p.count; i += 3) {
      const at = (k: 'getX' | 'getY' | 'getZ') => (p[k](i) + p[k](i + 1) + p[k](i + 2)) / 3;
      const dark = Math.sin(at('getX') * 75 + Math.sin(at('getY') * 30) * 0.9) > 0.62 && at('getY') > 0.12;
      for (let k = i; k < i + 3; k++) dark ? c.setXYZ(k, 0.02, 0.016, 0.012) : c.setXYZ(k, c.getX(k), c.getY(k) * 0.62, c.getZ(k) * 0.35);
    }
  }
  return cat;
}
