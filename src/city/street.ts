import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, part } from './models.ts';
import { CELL, cellOrigin, Kind, type Cell } from './types.ts';

// Ordinary things of a Tashkent pavement. Metres, on the ground in the middle of the thing, face to the road (+x), z along the street.

export interface StreetThing {
  make(): THREE.BufferGeometry;
  /** Where it stands: at the kerb or by a wall. */
  side: 'kerb' | 'wall';
  /** How much room around must be free, metres from the middle. */
  reach: number;
}

// Sun-faded and dusty paint.
const IRON = '#3f4446';
const STEEL = '#62696b';
const CONCRETE = '#aca79b';
const PALE = '#d8d5cb';
const DARK = '#22272a';
const GLASS = '#384a50';

export const cyl = (r: number, from: number, to: number, x = 0, z = 0, sides = 8, top = r, open = false) =>
  new THREE.CylinderGeometry(top, r, to - from, sides, 1, open).translate(x, (from + to) / 2, z);
/** A turned shape from radius and height pairs. */
export const lathe = (profile: [r: number, y: number][], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** A flat patch on a face that looks at the road: paper, screens, slits. */
export const face = (x: number, y: number, z: number, w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z);
export const flat = (g: THREE.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
export const times = <T>(n: number, each: (i: number) => T) => Array.from({ length: n }, (_, i) => each(i));

const bin = () => [
  part(lathe([[0.001, 0.2], [0.15, 0.2], [0.175, 0.23], [0.185, 0.6], [0.19, 0.66]], 9), '#565d5f'),
  part(new THREE.TorusGeometry(0.195, 0.015, 3, 10).rotateX(Math.PI / 2).translate(0, 0.66, 0), '#7a8183'),
  part(flat(new THREE.CircleGeometry(0.18, 10), 0.645), '#191c1d'),
  ...[-0.195, 0.195].flatMap(z => [part(cyl(0.015, 0, 0.69, 0, z, 5, 0.015, true), IRON), part(cyl(0.035, 0, 0.012, 0, z * 0.82, 5), IRON)]),
  part(new THREE.TorusGeometry(0.195, 0.015, 4, 8, Math.PI).rotateY(Math.PI / 2).translate(0, 0.69, 0), IRON),
  // The cap that keeps the rain out hangs under the arch.
  part(new THREE.SphereGeometry(0.17, 10, 2, 0, Math.PI * 2, 0, 0.9).scale(1, 0.55, 1).translate(0, 0.757, 0), '#4a5153'),
];

const bollards = () =>
  [-1.42, 0, 1.42].flatMap(z => [
    part(lathe([[0.08, 0], [0.08, 0.05], [0.055, 0.09], [0.046, 0.62], [0.062, 0.65], [0.038, 0.68], [0.068, 0.73], [0.052, 0.778], [0.001, 0.8]], 9).translate(0, 0, z), '#34393b'),
    part(cyl(0.053, 0.52, 0.59, 0, z, 9, 0.052, true), '#cfccbd'),
  ]);

const pillar = () => {
  const sheets = ['#b4604f', '#d5c48f', '#5f8494', '#d8d3c4', '#7e9368', '#c58a4c', '#8a6b80', '#d1b9a0'];
  return [
    part(lathe([[0.54, 0], [0.54, 0.16], [0.52, 0.2], [0.52, 0.3], [0.5, 0.33]], 20), CONCRETE),
    part(cyl(0.5, 0.3, 2.55, 0, 0, 20, 0.5, true), '#5d665f'),
    // Sheets of different height, pasted with gaps and some over others.
    ...sheets.map((css, i) =>
      part(new THREE.CylinderGeometry(0.506, 0.506, 0.82 + (i % 3) * 0.09, 3, 1, true, (i * Math.PI) / 4 + 0.05, 0.69).translate(0, 1.82 - (i % 2) * 0.09, 0), css)),
    ...sheets.map((_, i) =>
      part(new THREE.CylinderGeometry(0.508, 0.508, 0.6 + (i % 2) * 0.12, 3, 1, true, (i * Math.PI) / 4 + 0.42, 0.6).translate(0, 0.83 + (i % 3) * 0.05, 0), sheets[(i + 3) % 8])),
    part(lathe([[0.5, 2.5], [0.55, 2.55], [0.67, 2.62], [0.675, 2.68], [0.63, 2.71], [0.4, 2.86], [0.16, 2.97], [0.05, 3.0]], 20), '#4f6b5c'),
    part(new THREE.SphereGeometry(0.055, 8, 5).translate(0, 3.045, 0), '#4f6b5c'),
  ];
};

const bikes = () => [
  part(box(0.07, 0.04, 2.4, 0, 0.02), STEEL),
  ...[-1.15, -0.383, 0.383, 1.15].flatMap(z => [
    part(new THREE.TorusGeometry(0.275, 0.025, 6, 10, Math.PI).translate(0, 0.5, z), '#8d9597'),
    ...[-0.275, 0.275].map(x => part(cyl(0.025, 0.02, 0.5, x, z, 8, 0.025, true), '#8d9597')),
  ]),
];

const postbox = () => [
  part(box(0.2, 0.03, 0.2, -0.02, 0.015), IRON),
  part(box(0.08, 0.64, 0.09, -0.02, 0.35), IRON),
  part(box(0.3, 0.52, 0.45, -0.02, 0.9), '#3d6187'),
  part(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 8, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.6, 1).translate(-0.02, 1.16, 0), '#35567a'),
  // The slot under its hood.
  part(face(0.132, 1.075, 0, 0.27, 0.028), '#111518'),
  part(new THREE.BoxGeometry(0.09, 0.014, 0.32).rotateZ(-0.35).translate(0.157, 1.115, 0), '#2c4866'),
  part(face(0.132, 0.98, 0, 0.45, 0.07), PALE),
  part(box(0.012, 0.25, 0.33, 0.134, 0.8), '#47709a'),
  part(cyl(0.022, -0.006, 0.006, 0, 0, 8).rotateZ(Math.PI / 2).translate(0.146, 0.82, 0.11), '#c4c6c2'),
  part(face(0.1405, 0.73, -0.04, 0.16, 0.05), '#dcd9cd'),
];

const cabinet = () => [
  part(box(0.42, 0.16, 1.2, 0, 0.08), CONCRETE),
  part(box(0.34, 1.22, 1.14, -0.01, 0.77), '#7b8380'),
  part(box(0.42, 0.045, 1.2, 0, 1.4), '#68706d'),
  part(new THREE.BoxGeometry(0.4, 0.035, 1.16).rotateZ(-0.05).translate(-0.005, 1.433, 0), '#737b78'),
  ...[-0.283, 0.283].flatMap(z => [
    part(box(0.02, 1.14, 0.545, 0.165, 0.77, z), '#969e9a'),
    ...times(4, i => part(face(0.1765, 0.34 + i * 0.05, z, 0.32, 0.016), DARK)),
    ...times(3, i => part(face(0.1765, 1.24 - i * 0.05, z, 0.32, 0.016), DARK)),
  ]),
  ...[-0.06, 0.06].map(z => part(box(0.028, 0.15, 0.026, 0.188, 0.82, z), '#2c3032')),
  part(new THREE.CircleGeometry(0.12, 3, Math.PI / 2).rotateY(Math.PI / 2).translate(0.1765, 0.96, 0.29), '#d9ae2e'),
  part(new THREE.PlaneGeometry(0.022, 0.085).rotateY(Math.PI / 2).rotateX(0.35).translate(0.178, 0.955, 0.29), DARK),
  part(face(0.1765, 0.96, -0.28, 0.17, 0.1), PALE),
];

const pump = () => {
  const paint = '#3f7a72';
  return [
    part(box(0.55, 0.035, 0.3, 0, 0.0175), '#928e84'),
    ...[-0.132, 0.132].map(z => part(box(0.55, 0.05, 0.036, 0, 0.06, z), CONCRETE)),
    ...[-0.257, 0.257].map(x => part(box(0.036, 0.05, 0.228, x, 0.06), CONCRETE)),
    ...times(3, i => part(flat(new THREE.PlaneGeometry(0.02, 0.17).translate(0.1 + i * 0.045, 0, 0), 0.037), DARK)),
    part(lathe([[0.1, 0.035], [0.1, 0.09], [0.068, 0.13], [0.058, 0.68], [0.082, 0.71], [0.08, 0.9], [0.095, 0.93], [0.06, 1], [0.001, 1.04]], 8).translate(-0.1, 0, 0), paint),
    part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.05, 0.78, 0), new THREE.Vector3(0.14, 0.86, 0), new THREE.Vector3(0.14, 0.67, 0)), 6, 0.028, 6), paint),
    part(cyl(0.035, 0.65, 0.68, 0.14, 0, 7), '#2d5650'),
    // The lever: up from the head and back.
    part(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 6).rotateZ(1.0).translate(-0.18, 1.08, 0), '#2d3234'),
    part(cyl(0.012, 1.0, 1.06, -0.1, 0, 6), '#2d3234'),
    part(new THREE.SphereGeometry(0.035, 6, 4).translate(-0.256, 1.115, 0), '#2d3234'),
  ];
};

/** Uneven on purpose, the same every time: 0..1. */
export const jitter = (i: number) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;

const planter = () => {
  return [
    ...[-0.62, 0.62].map(z => part(box(0.6, 0.45, 0.06, 0, 0.225, z), CONCRETE)),
    ...[-0.27, 0.27].map(x => part(box(0.06, 0.45, 1.18, x, 0.225), CONCRETE)),
    ...[-0.625, 0.625].map(z => part(box(0.6, 0.05, 0.05, 0, 0.475, z), '#c0bbae')),
    ...[-0.275, 0.275].map(x => part(box(0.05, 0.05, 1.2, x, 0.475), '#c0bbae')),
    ...[-0.301, 0.301].map(x => part(face(x, 0.25, 0, 1.0, 0.2), '#98938a')),
    part(flat(new THREE.PlaneGeometry(0.5, 1.2), 0.43), '#4a3b2e'),
    ...times(14, i => part(new THREE.IcosahedronGeometry(0.13, 0).scale(1, 0.85, 1).rotateY(i).translate((i % 2 ? 0.11 : -0.11), 0.53 + jitter(i) * 0.1, -0.48 + Math.floor(i / 2) * 0.16), ['#5c7646', '#4c653c', '#6d8450'][i % 3])),
    ...times(60, i => {
      const [x, z] = [(jitter(i + 3) - 0.5) * 0.48, -0.56 + ((i % 30) / 29) * 1.12];
      // Three colours in three drifts.
      const colour = ['#bf4f48', '#d9aa3a', '#d8d2e0'][(Math.floor((i % 30) / 5) + (i > 29 ? 1 : 0)) % 3];
      return part(new THREE.OctahedronGeometry(0.042).scale(1, 0.6, 1).rotateY(i).translate(x, 0.66 + jitter(i + 11) * 0.12 + (Math.abs(x) < 0.12 ? 0.045 : 0), z), colour);
    }),
  ];
};

const grate = () => [
  // Black earth seen through the slots.
  part(flat(new THREE.RingGeometry(0.25, 0.62, 24), 0.008), '#26231f'),
  ...[-0.625, 0.625].flatMap(a => [part(box(0.05, 0.04, 1.3, a, 0.02), IRON), part(box(1.2, 0.04, 0.05, 0, 0.02, a), IRON)]),
  ...[[0.25, 0.29], [0.41, 0.435], [0.56, 0.6]].map(([from, to]) => part(flat(new THREE.RingGeometry(from, to, 24), 0.038), '#565a59')),
  ...times(24, i => part(box(0.31, 0.02, 0.028, 0.43, 0.026).rotateY((i / 24) * Math.PI * 2), '#4c5152')),
  // The corners outside the biggest ring.
  ...[-1, 1].flatMap(x => [-1, 1].map(z => part(new THREE.BoxGeometry(0.25, 0.03, 0.03).rotateY(x * z * -Math.PI / 4).translate(x * 0.52, 0.02, z * 0.52), IRON))),
];

const fridge = () => {
  const white = '#dcdcd4';
  const drinks = ['#a84b3c', '#cf8e32', '#5d8a53', '#3f6f96', '#d6d3c6', '#6d4a35'];
  return [
    part(box(0.05, 1.82, 0.7, -0.3, 0.91), white),
    ...[-0.33, 0.33].map(z => part(box(0.6, 1.82, 0.04, 0.0, 0.91, z), white)),
    part(box(0.6, 0.18, 0.62, 0, 0.09), '#c4c4bc'),
    ...times(4, i => part(face(0.301, 0.05 + i * 0.03, 0, 0.5, 0.012), DARK)),
    // The bright cap with no brand on it.
    part(box(0.64, 0.23, 0.7, 0, 1.835), '#e8e4d6'),
    part(face(0.321, 1.835, 0, 0.56, 0.1), '#7fa3b0'),
    part(face(-0.27, 0.95, 0, 0.62, 1.54), '#8d9b9e'),
    ...times(5, shelf => {
      const y = 0.2 + shelf * 0.3;
      return [
        part(box(0.5, 0.015, 0.62, -0.02, y), '#b9bfbf'),
        ...times(5, i => {
          const css = drinks[(shelf * 2 + (i > 2 ? 1 : 0)) % drinks.length];
          const z = -0.24 + i * 0.12;
          return [part(cyl(0.043, y, y + 0.16, 0.19, z, 5, 0.043, true), css), part(cyl(0.043, y + 0.16, y + 0.235, 0.19, z, 5, 0.014, true), css)];
        }).flat(),
      ];
    }).flat(),
    // The frame of the glass door and its handle.
    ...[-0.32, 0.32].map(z => part(box(0.04, 1.54, 0.06, 0.305, 0.95, z), '#a9adab')),
    ...[0.2, 1.7].map(y => part(box(0.04, 0.05, 0.58, 0.305, y), '#a9adab')),
    part(box(0.025, 0.6, 0.025, 0.3375, 1.05, 0.29), '#3d4244'),
  ];
};

const kiosk = () => {
  const wall = '#d6cfbc';
  const trim = '#4f7580';
  const goods = ['#b0533f', '#d19a3a', '#5f8a57', '#44708f', '#d8d4c6', '#80566f', '#c56f43'];
  return [
    part(box(1.66, 0.1, 2.56, -0.17, 0.05), '#77736a'),
    part(box(0.06, 2.24, 2.5, -0.97, 1.22), wall),
    ...[-1.22, 1.22].map(z => part(box(1.54, 2.24, 0.06, -0.17, 1.22, z), wall)),
    // The front: a panel below, a band above and posts round the window.
    part(box(0.06, 0.82, 2.38, 0.57, 0.51), wall),
    part(face(0.602, 0.5, 0, 2.2, 0.5), trim),
    part(box(0.06, 0.42, 2.38, 0.57, 2.13), trim),
    part(face(0.602, 2.13, 0, 1.5, 0.2), PALE),
    ...[-1.1, 1.1].map(z => part(box(0.08, 1.0, 0.18, 0.58, 1.42, z), wall)),
    ...[-0.34, 0.34].map(z => part(box(0.03, 1.0, 0.025, 0.59, 1.42, z), '#8d9496')),
    // Inside: the back of the shop and three shelves of goods.
    part(face(0.05, 1.45, 0, 2.38, 1.25), '#3a342c'),
    ...[1.02, 1.35, 1.67].flatMap((y, shelf) => [
      part(box(0.28, 0.025, 2.2, 0.22, y), '#a89878'),
      ...times(13, i => {
        const [h, w] = [0.14 + ((i * 7 + shelf * 3) % 5) * 0.024, 0.09 + ((i + shelf) % 3) * 0.022];
        return part(box(0.1, h, w, 0.28, y + h / 2 + 0.012, -0.96 + i * 0.16), goods[(i * 3 + shelf) % goods.length]);
      }),
    ]),
    part(box(0.3, 0.05, 2.1, 0.73, 0.93), '#9aa0a1'),
    ...[-0.8, 0.8].map(z => part(new THREE.BoxGeometry(0.03, 0.24, 0.03).rotateZ(-0.75).translate(0.69, 0.82, z), IRON)),
    part(box(0.06, 0.12, 0.4, 0.83, 1.015, -0.75), '#d9ae2e'),
    // Awning, striped.
    ...times(8, i => part(new THREE.BoxGeometry(0.46, 0.025, 0.318).rotateZ(-0.28).translate(0.78, 1.99, -1.113 + i * 0.318), i % 2 ? '#d9d3c2' : '#a85848')),
    // Roof with a lip.
    part(box(1.78, 0.1, 2.6, -0.11, 2.39), '#8f948f'),
    part(box(1.7, 0.04, 2.52, -0.11, 2.46), '#6f7471'),
    // The door in the side.
    part(box(0.72, 1.92, 0.03, -0.35, 1.07, 1.262), trim),
    part(box(0.46, 0.5, 0.012, -0.35, 1.55, 1.28), GLASS),
    part(box(0.035, 0.14, 0.04, -0.07, 1.06, 1.28), '#c9cbc6'),
    // Air conditioner on top.
    part(box(0.36, 0.26, 0.74, -0.55, 2.57, -0.6), '#d5d6cf'),
    ...times(4, i => part(face(-0.369, 2.5 + i * 0.047, -0.72, 0.36, 0.015), '#5c6162')),
    part(new THREE.CircleGeometry(0.095, 10).rotateY(Math.PI / 2).translate(-0.369, 2.57, -0.39), '#4a5052'),
  ];
};

const atm = () => {
  // The side of the machine: plinth, shelf of the keys, leaning screen, hood.
  const side = new THREE.Shape(([[-0.3, 0], [0.19, 0], [0.19, 0.92], [0.28, 0.98], [0.28, 1.02], [0.17, 1.1], [0.08, 1.56], [0.08, 1.62], [0.3, 1.68], [0.28, 1.9], [-0.3, 1.9]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  const lean = Math.atan2(0.09, 0.46);
  return [
    part(new THREE.ExtrudeGeometry(side, { depth: 0.75, bevelEnabled: false }).translate(0, 0, -0.375), '#8d989c'),
    part(face(0.133, 1.33, 0, 0.54, 0.4).translate(-0.133, -1.33, 0).rotateZ(lean).translate(0.135, 1.33, 0), '#20282d'),
    part(face(0, 0, 0, 0.42, 0.29).rotateZ(lean).translate(0.138, 1.33, 0), '#5f98b4'),
    ...times(12, i => part(flat(new THREE.PlaneGeometry(0.026, 0.045), 0).rotateZ(0.63).translate(0.25 - Math.floor(i / 3) * 0.028, 1.045 + Math.floor(i / 3) * 0.02, -0.13 + (i % 3) * 0.065), PALE)),
    part(face(0.194, 0.84, -0.18, 0.18, 0.03), '#1b2023'),
    part(face(0.194, 0.84, 0.18, 0.14, 0.1), '#3a4144'),
    part(face(0.194, 0.45, 0, 0.66, 0.7), '#77848a'),
    part(face(0.2905, 1.78, 0, 0.66, 0.11), '#e6e3d2'),
    part(box(0.02, 0.025, 0.7, 0.28, 1.668), '#f3e8b4'),
  ];
};

const board = () => {
  const lean = Math.atan2(0.26, 1.08);
  return [1, -1].flatMap(s => {
    // One leaf, built upright and leaned to the other.
    const leaf = (g: THREE.BufferGeometry) => (s < 0 ? g.rotateY(Math.PI) : g).rotateZ(s * lean).translate(s * 0.278, 0.006, 0);
    return [
      ...[-0.28, 0.28].map(z => part(leaf(box(0.03, 1.12, 0.04, 0, 0.56, z)), '#8a6a48')),
      part(leaf(box(0.018, 0.82, 0.52, 0, 0.66)), '#6f5539'),
      part(leaf(face(s * 0.011, 0.66, 0, 0.46, 0.74).translate(s < 0 ? 0.022 : 0, 0, 0)), '#ded8c6'),
      part(leaf(face(s * 0.013, 0.86, 0, 0.36, 0.2).translate(s < 0 ? 0.026 : 0, 0, 0)), '#b4604f'),
      part(leaf(face(s * 0.013, 0.54, 0.02, 0.3, 0.24).translate(s < 0 ? 0.026 : 0, 0, 0)), '#d2a447'),
    ];
  });
};

const gas = () => {
  const yellow = '#cfa93a';
  return [
    ...[-0.22, 0.22].flatMap(z => [part(box(0.04, 0.32, 0.04, -0.03, 0.16, z), IRON), part(box(0.14, 0.012, 0.09, -0.03, 0.006, z), IRON)]),
    part(box(0.3, 0.55, 0.57, -0.01, 0.59), yellow),
    part(box(0.35, 0.035, 0.6, 0, 0.8825), '#b59230'),
    part(box(0.014, 0.49, 0.5, 0.147, 0.59), '#dcb945'),
    ...times(4, i => part(face(0.1545, 0.4 + i * 0.042, 0, 0.3, 0.015), '#4a3d17')),
    ...times(3, i => part(face(0.1545, 0.79 - i * 0.042, 0, 0.3, 0.015), '#4a3d17')),
    part(box(0.02, 0.06, 0.025, 0.163, 0.62, 0.19), DARK),
    part(cyl(0.03, 0, 0.34, 0.07, 0.11, 8), yellow),
    part(cyl(0.045, 0.19, 0.23, 0.07, 0.11, 8), '#a8892c'),
    part(cyl(0.03, 0, 0.34, 0.07, -0.11, 8), yellow),
  ];
};

const thing = (parts: () => THREE.BufferGeometry[], side: StreetThing['side'], reach: number): StreetThing => ({ make: () => mergeGeometries(parts()), side, reach });

export const STREET = {
  bin: thing(bin, 'kerb', 0.25),
  bollards: thing(bollards, 'kerb', 1.5),
  pillar: thing(pillar, 'kerb', 0.7),
  bikes: thing(bikes, 'wall', 1.25),
  postbox: thing(postbox, 'wall', 0.3),
  cabinet: thing(cabinet, 'wall', 0.65),
  pump: thing(pump, 'kerb', 0.35),
  planter: thing(planter, 'kerb', 0.75),
  grate: thing(grate, 'kerb', 0.95),
  fridge: thing(fridge, 'wall', 0.5),
  kiosk: thing(kiosk, 'wall', 1.65),
  atm: thing(atm, 'wall', 0.5),
  board: thing(board, 'wall', 0.45),
  gas: thing(gas, 'wall', 0.35),
} satisfies Record<string, StreetThing>;
export type StreetKind = keyof typeof STREET;

// ---------- where they stand ----------

export interface Placed {
  kind: StreetKind;
  /** Metres of the city, like the stops and doors given to dress(). */
  x: number;
  z: number;
  /** Degrees, where the face looks, as for the lamps of Cell.lamps. */
  angle: number;
}

/** Room a thing takes on the ground, along and across the street, and how often it is wanted. */
const PLACING: Record<StreetKind, [along: number, across: number, weight: number]> = {
  bin: [0.42, 0.42, 3], bollards: [3, 0.16, 1.5], pillar: [1.08, 1.08, 0.6], bikes: [2.4, 0.6, 1],
  postbox: [0.45, 0.38, 0.6], cabinet: [1.2, 0.42, 1], pump: [0.3, 0.57, 1], planter: [1.3, 0.6, 1.5],
  grate: [1.3, 1.3, 2], fridge: [0.7, 0.68, 1.2], kiosk: [2.6, 2, 1.2], atm: [0.75, 0.6, 1],
  board: [0.6, 0.6, 1], gas: [0.6, 0.35, 1],
};
const KINDS = Object.keys(PLACING) as StreetKind[];
/** Half of the raised pavement, as drawn by pavementGeometry (geometry.ts draws with three.js, so not imported). */
const HALF = 1.2;
/** The data of a cell says nothing about lamps and crossings beyond it. */
const BORDER = 8;
/** From the road edge to a thing: the mapped middle line is simplified, and its road may belong to a neighbouring cell. */
const KERB_GAP = 0.1;
/** How far from the middle of a pavement a tree still grows "by" it: street trees of the map stand about 2.2 m off. */
const TREE_BAND = 2.6;
const SQUARE = 16;
const ACROSS = Math.ceil(CELL / SQUARE);

interface Segment { ax: number; az: number; bx: number; bz: number; half: number; pavement?: true }
interface Point { x: number; z: number; r: number }
interface Square { points: Point[]; segments: Segment[]; trees: number[]; houses: number[][]; placed: { kind: StreetKind; u: number; v: number }[] }

export function hash(a: number, b: number, salt: number) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Math.hypot is several times slower, and this runs for every candidate place. */
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** Distance from a point to a segment. */
export function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return length(x - ax - dx * t, z - az - dz * t);
}

/** Distance from a segment to the box |u| <= a, |v| <= b, in the axes of the box. */
export function toBox(u0: number, v0: number, u1: number, v1: number, a: number, b: number) {
  // Does it go through: clip it by the four sides.
  let from = 0, to = 1;
  for (const [p, d, half] of [[u0, u1 - u0, a], [v0, v1 - v0, b]]) {
    if (!d) {
      if (Math.abs(p) > half) from = 2;
      continue;
    }
    const [s, t] = [(-half - p) / d, (half - p) / d];
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  if (from <= to) return 0;
  const outside = (u: number, v: number) => length(Math.max(0, Math.abs(u) - a), Math.max(0, Math.abs(v) - b));
  return Math.min(outside(u0, v0), outside(u1, v1), toSegment(a, b, u0, v0, u1, v1), toSegment(-a, b, u0, v0, u1, v1), toSegment(a, -b, u0, v0, u1, v1), toSegment(-a, -b, u0, v0, u1, v1));
}

/** Even-odd over all rings, so a courtyard is outside. */
export function insideOf(rings: number[][], x: number, z: number) {
  let inside = false;
  for (const p of rings) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const az = p[i + 1] / 10, bz = p[j + 1] / 10;
      if (az > z !== bz > z && x < p[i] / 10 + ((z - az) / (bz - az)) * (p[j] / 10 - p[i] / 10)) inside = !inside;
    }
  }
  return inside;
}

/** Things of one cell, key as in cellKey. `stops` and `doors` (metro entrances too): x, z pairs in metres of the city. */
export function dress(cell: Cell, key: string, stops: number[], doors: number[]): Placed[] {
  const [ox, oz] = cellOrigin(key);
  // Only the squares along pavements are filled: most of the cell is never asked about.
  const grid = new Array<Square | undefined>(ACROSS * ACROSS);
  const index = (v: number) => Math.max(0, Math.min(ACROSS - 1, Math.floor(v / SQUARE)));
  const over = (x0: number, z0: number, x1: number, z1: number, add: (s: Square) => void) => {
    for (let i = index(x0), i1 = index(x1); i <= i1; i++) {
      for (let j = index(z0), j1 = index(z1); j <= j1; j++) {
        const s = grid[i * ACROSS + j];
        if (s) add(s);
      }
    }
  };

  const lines = cell.pavements.map(p => p.map(v => v / 10));
  for (const p of lines) {
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2], p[i - 1], p[i], p[i + 1]];
      for (let i0 = index(Math.min(ax, bx) - 3); i0 <= index(Math.max(ax, bx) + 3); i0++) {
        for (let j0 = index(Math.min(az, bz) - 3); j0 <= index(Math.max(az, bz) + 3); j0++) grid[i0 * ACROSS + j0] ??= { points: [], segments: [], trees: [], houses: [], placed: [] };
      }
    }
  }
  const segment = (ax: number, az: number, bx: number, bz: number, half: number, around: number, pavement?: true) => {
    const s: Segment = { ax, az, bx, bz, half, pavement };
    over(Math.min(ax, bx) - around, Math.min(az, bz) - around, Math.max(ax, bx) + around, Math.max(az, bz) + around, q => q.segments.push(s));
  };
  const point = (x: number, z: number, r: number) => {
    // Stops and doors of the whole city come in; over() would pile the far ones up in the edge squares.
    if (x > -r && z > -r && x < CELL + r && z < CELL + r) over(x - r, z - r, x + r, z + r, q => q.points.push({ x, z, r }));
  };

  for (const p of lines) for (let i = 2; i < p.length; i += 2) segment(p[i - 2], p[i - 1], p[i], p[i + 1], 0, 2, true);
  for (const road of cell.roads) {
    if (road.c === 3) continue;
    const p = road.p, half = road.w / 20;
    for (let i = 2; i < p.length; i += 2) segment(p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10, half, half + 2);
  }
  for (const b of cell.buildings) {
    const rings = [b.p, ...(b.o ?? [])];
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      x0 = Math.min(x0, b.p[i] / 10);
      z0 = Math.min(z0, b.p[i + 1] / 10);
      x1 = Math.max(x1, b.p[i] / 10);
      z1 = Math.max(z1, b.p[i + 1] / 10);
    }
    // Walls reach 4 m further: the kiosk and its like ask how far the nearest one is.
    for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) segment(p[j] / 10, p[j + 1] / 10, p[i] / 10, p[i + 1] / 10, 0, 4);
    over(x0, z0, x1, z1, q => q.houses.push(...rings));
  }
  for (let i = 0; i < cell.lamps.length; i += 3) point(cell.lamps[i] / 10, cell.lamps[i + 1] / 10, 3);
  for (let i = 0; i < cell.crossings.length; i += 4) point(cell.crossings[i] / 10, cell.crossings[i + 1] / 10, 8);
  for (let i = 0; i < stops.length; i += 2) point(stops[i] - ox, stops[i + 1] - oz, 10);
  for (let i = 0; i < doors.length; i += 2) point(doors[i] - ox, doors[i + 1] - oz, 2.5);
  for (let i = 0; i < cell.trees.length; i += 2) {
    const x = cell.trees[i] / 10, z = cell.trees[i + 1] / 10;
    over(x - 2, z - 2, x + 2, z + 2, q => q.trees.push(x, z));
  }

  // Houses by 50 m squares, private ones and the rest: a water pump stands only among private houses.
  const around = new Map<number, [houses: number, others: number]>();
  for (const b of cell.buildings) {
    const k = Math.floor(b.p[0] / 500) * 4096 + Math.floor(b.p[1] / 500);
    let n = around.get(k);
    if (!n) around.set(k, (n = [0, 0]));
    n[b.k === Kind.house ? 0 : 1]++;
  }
  const amongHouses = (x: number, z: number) => {
    let houses = 0, others = 0;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const n = around.get((Math.floor(x / 50) + i) * 4096 + Math.floor(z / 50) + j);
        houses += n?.[0] ?? 0;
        others += n?.[1] ?? 0;
      }
    }
    return houses >= 8 && others * 10 <= houses;
  };

  const placed: (Placed & { u: number; v: number })[] = [];
  const same = new Map<StreetKind, typeof placed>();

  /** Whether the thing may stand at x, z of the cell with its face along (fx, fz); puts it there if so. */
  function put(kind: StreetKind, x: number, z: number, fx: number, fz: number) {
    if (x < BORDER || z < BORDER || x > CELL - BORDER || z > CELL - BORDER) return false;
    const q = grid[index(x) * ACROSS + index(z)];
    if (!q) return false;
    for (const p of q.points) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) return false;
    if (kind !== 'grate') for (let i = 0; i < q.trees.length; i += 2) if ((q.trees[i] - x) ** 2 + (q.trees[i + 1] - z) ** 2 < 4) return false;
    const gap = kind === 'bin' ? 25 : kind === 'grate' ? 0 : 40;
    for (const t of same.get(kind) ?? []) if ((t.u - x) ** 2 + (t.v - z) ** 2 < gap * gap) return false;
    const reach = STREET[kind].reach;
    for (const t of q.placed) if ((t.u - x) ** 2 + (t.v - z) ** 2 < (reach + STREET[t.kind].reach) ** 2) return false;
    if (kind === 'pump' && !amongHouses(x, z)) return false;
    const [along, across] = PLACING[kind];
    const indoors = kind === 'kiosk' || kind === 'atm' || kind === 'fridge';
    // No part of the thing is further than this from its middle.
    const size = length(across, along) / 2;
    let wall = false;
    for (const s of q.segments) {
      // A grate lies flat, people walk over it.
      if (s.pavement && kind === 'grate') continue;
      const off = toSegment(x, z, s.ax, s.az, s.bx, s.bz);
      if (indoors && !s.pavement && !s.half && off < 4) wall = true;
      if (off > s.half + size + 0.01) continue;
      const ax = s.ax - x, az = s.az - z, bx = s.bx - x, bz = s.bz - z;
      const d = toBox(ax * fx + az * fz, az * fx - ax * fz, bx * fx + bz * fz, bz * fx - bx * fz, across / 2, along / 2);
      // Never across the middle of a pavement: one half of it, 1.2 m, stays free to walk.
      if (d < s.half + 0.01) return false;
    }
    if (indoors && !wall) return false;
    if (insideOf(q.houses, x, z)) return false;
    const thing = { kind, x: ox + x, z: oz + z, u: x, v: z, angle: Math.round((Math.atan2(fz, fx) * 1800) / Math.PI) / 10 };
    placed.push(thing);
    // Every square another thing could reach it from.
    over(x - 3.3, z - 3.3, x + 3.3, z + 3.3, o => o.placed.push(thing));
    same.get(kind)?.push(thing) ?? same.set(kind, [thing]);
    return true;
  }

  const turn = new Float64Array(KINDS.length), order = new Array<number>(KINDS.length).fill(0);

  /** Tries the kinds one by one at a place on the middle line of a pavement, in an order of its own. */
  function fill(x: number, z: number, tx: number, tz: number) {
    if (x < BORDER - 3 || z < BORDER - 3 || x > CELL - BORDER + 3 || z > CELL - BORDER + 3) return false;
    const q = grid[index(x) * ACROSS + index(z)];
    if (!q) return false;
    // Nothing stands further than 2.6 m from the line: whole stretches by a crossing or a stop are passed at once.
    for (const p of q.points) if (p.r > TREE_BAND && (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r - TREE_BAND) ** 2) return false;
    // The road is to the left of the line.
    const rx = tz, rz = -tx;
    const gx = Math.round((ox + x) * 10), gz = Math.round((oz + z) * 10);
    // A weighted shuffle: the greater the weight, the earlier a kind tends to come.
    for (let i = 0; i < KINDS.length; i++) {
      turn[i] = hash(gx, gz, i) ** (1 / PLACING[KINDS[i]][2]);
      let j = i;
      for (; j > 0 && turn[order[j - 1]] < turn[i]; j--) order[j] = order[j - 1];
      order[j] = i;
    }
    for (const n of order) {
      const kind = KINDS[n];
      if (kind === 'grate') {
        // Exactly under a tree that grows by this pavement.
        for (let i = 0; i < q.trees.length; i += 2) {
          const dx = q.trees[i] - x, dz = q.trees[i + 1] - z;
          if (Math.abs(dx * tx + dz * tz) <= 1 && Math.abs(dx * rx + dz * rz) <= TREE_BAND && put(kind, q.trees[i], q.trees[i + 1], rx, rz)) return true;
        }
        continue;
      }
      const across = PLACING[kind][1];
      // By the kerb or at the far side; what is wider than the free half stands partly behind the pavement.
      const off = STREET[kind].side === 'kerb' ? HALF - across / 2 - KERB_GAP : across < HALF - 0.04 ? across / 2 + 0.03 - HALF : -across / 2 - 0.03;
      if (put(kind, x + rx * off, z + rz * off, rx, rz)) return true;
    }
    return false;
  }

  for (const p of lines) {
    let length = 0;
    for (let i = 2; i < p.length; i += 2) length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    // The last 6 m of a line stay empty: the kerb comes down there.
    let next = 6 + 3 * hash(Math.round((ox + p[0]) * 10), Math.round((oz + p[1]) * 10), 99);
    let from = 0;
    for (let i = 2; i < p.length && next <= length - 6; i += 2) {
      const ax = p[i - 2], az = p[i - 1];
      const size = Math.hypot(p[i] - ax, p[i + 1] - az);
      const tx = (p[i] - ax) / size, tz = (p[i + 1] - az) / size;
      while (next < from + size && next <= length - 6) {
        const x = ax + tx * (next - from), z = az + tz * (next - from);
        if (!fill(x, z, tx, tz)) {
          next += 1;
          continue;
        }
        const h = hash(Math.round((ox + x) * 10), Math.round((oz + z) * 10), 98);
        next += Math.hypot(ox + x, oz + z) < 3000 ? 6 + 3 * h : 9 + 6 * h;
      }
      from += size;
    }
  }
  return placed.map(({ kind, x, z, angle }) => ({ kind, x, z, angle }));
}
