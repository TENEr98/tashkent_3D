import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, part } from './models.ts';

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

const cyl = (r: number, from: number, to: number, x = 0, z = 0, sides = 8, top = r, open = false) =>
  new THREE.CylinderGeometry(top, r, to - from, sides, 1, open).translate(x, (from + to) / 2, z);
/** A turned shape from radius and height pairs. */
const lathe = (profile: [r: number, y: number][], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** A flat patch on a face that looks at the road: paper, screens, slits. */
const face = (x: number, y: number, z: number, w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z);
const flat = (g: THREE.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
const times = <T>(n: number, each: (i: number) => T) => Array.from({ length: n }, (_, i) => each(i));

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
    part(lathe([[0.575, 0], [0.575, 0.16], [0.54, 0.2], [0.54, 0.3], [0.5, 0.33]], 20), CONCRETE),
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

const planter = () => {
  // Uneven on purpose, the same every time.
  const jitter = (i: number) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;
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

