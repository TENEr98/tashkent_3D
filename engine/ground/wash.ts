import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { city } from '../city.ts';
import { cyl, face, jitter, times } from './kit.ts';
import { box, part } from '../models/models.ts';
import { type Building, type Cell, cellOrigin } from '../types.ts';
import { rect } from './walk.ts';

// Car washes. Metres, on the ground in the middle of the thing, the entry looks to +x, bays stand side by side along z.
// The layout and the sizes are used by tools/map/washes.ts to find room, so what is drawn is what was checked.

const DARK = '#23282b';
const STEEL = '#8b9294';
const IRON = '#454b4e';
const WHITE = '#e9ebe6';
const WET = '#4b4d4c';
const RED = '#b4392f';
const BLUE = '#2a62a8';
const YELLOW = '#e0b32c';

const flat = (w: number, l: number, x: number, y: number, z = 0) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, y, z);
const tube = (points: [number, number, number][], r: number, steps: number, sides = 4) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), steps, r, sides);
/** A coil of hose lying in the plane x = const. */
const coil = (r: number, x: number, y: number, z: number, thick = 0.018) =>
  new THREE.TorusGeometry(r, thick, 3, 10).rotateY(Math.PI / 2).translate(x, y, z);

// ---------- bay ----------

/** Roof edge and curtains; the washes of a neighbourhood take different ones. */
export const LOOKS = [
  { trim: '#2b67ad', curtain: '#9fc3d6', roof: '#aeb4b4' },
  { trim: '#c0412f', curtain: '#d9d4c2', roof: '#8d5d4c' },
  { trim: '#2f8a5b', curtain: '#8fb79d', roof: '#7f8b90' },
] as const;

/** Thick plastic film in folds, seen from both sides, along x at the given z. */
const curtain = (z: number, css: string) => {
  const [from, to, low, high, folds] = [-3.1, 1.2, 0.22, 2.82, 7];
  const p: number[] = [];
  times(folds, i => {
    const [a, b] = [from + ((to - from) * i) / folds, from + ((to - from) * (i + 1)) / folds];
    const [za, zb] = [z + (i % 2 ? 0.05 : -0.05), z + (i % 2 ? -0.05 : 0.05)];
    const quad = [[a, low, za], [b, low, zb], [b, high, zb], [a, high, za]];
    for (const n of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) p.push(...quad[n]);
  });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return part(g, css);
};

const bay = (look = 0) => {
  const { trim, curtain: film, roof } = LOOKS[look % LOOKS.length];
  return [
    ...[-3.17, 3.17].flatMap(x => [-1.93, 1.93].map(z => part(box(0.12, 3.2, 0.12, x, 1.6, z), IRON))),
    ...[-1.93, 1.93].map(z => part(box(6.46, 0.12, 0.1, 0, 2.92, z), IRON)),
    part(box(6.5, 0.07, 4, 0, 3.29), roof),
    // Ribs of the profiled sheet.
    ...times(5, i => part(box(6.5, 0.07, 0.16, 0, 3.36, -1.6 + i * 0.8), roof)),
    part(box(0.08, 0.42, 4, 3.21, 3.06), trim),
    part(face(3.256, 3.06, 0, 2.2, 0.16), WHITE),
    curtain(-1.86, film),
    curtain(1.86, film),
    // Wet floor, and the drain grate under the car.
    part(flat(6.4, 3.9, 0, 0.008), WET),
    part(flat(4.4, 0.8, -0.3, 0.014), '#17191a'),
    ...times(9, i => part(flat(0.1, 0.8, -2.3 + i * 0.5, 0.02), STEEL)),
    // Back wall of sheet, half height, and the boom with the hose and the gun.
    part(box(0.05, 1.5, 3.8, -3.2, 1.0), '#c9ccc6'),
    part(box(0.051, 0.22, 3.8, -3.195, 1.5), trim),
    part(box(1.3, 0.06, 0.06, -2.5, 2.75, -0.9), STEEL),
    part(tube([[-3.1, 1.2, -0.9], [-2.6, 2.4, -0.9], [-1.95, 2.7, -0.9], [-1.75, 1.9, -0.95], [-1.9, 1.15, -1.1]], 0.022, 8, 3), DARK),
    part(new THREE.BoxGeometry(0.05, 0.62, 0.05).rotateX(0.5).translate(-1.9, 0.92, -1.22), STEEL),
    part(box(0.09, 0.2, 0.08, -1.9, 1.18, -1.08), YELLOW),
  ];
};

// ---------- tunnel ----------

const tunnel = () => [
  // Two portals, thick and blue.
  ...[-5.3, 5.3].flatMap(x => [
    ...[-2.25, 2.25].map(z => part(box(0.4, 3.3, 0.5, x, 1.65, z), BLUE)),
    part(box(0.4, 0.55, 5, x, 3.52), BLUE),
    part(face(x + Math.sign(x) * 0.206, 3.52, 0, 3.4, 0.24), WHITE),
  ]),
  // Glass walls: a low kerb, thin frames and slanting glints, so the brushes are seen through.
  ...[-2.4, 2.4].flatMap(z => [
    part(box(10.2, 0.5, 0.14, 0, 0.25, z), '#b9bdb6'),
    ...[3.1].map(y => part(box(10.2, 0.07, 0.08, 0, y, z), STEEL)),
    ...[-2.6, 2.6].map(x => part(box(0.07, 2.6, 0.08, x, 1.8, z), STEEL)),
    ...times(3, i => part(new THREE.BoxGeometry(0.09, 1.5, 0.02).rotateZ(-0.6).translate(-3.9 + i * 3.9, 2.35, z), '#bfe0e6')),
  ]),
  part(box(10.6, 0.1, 5, 0, 3.7), '#dfe2dc'),
  // Floor and the two rails for the wheels.
  part(flat(11, 4.4, 0, 0.008), WET),
  ...[-0.85, 0.85].map(z => part(box(11, 0.05, 0.3, 0, 0.033, z), STEEL)),
  // Light at the entrance: red above green.
  part(box(0.2, 0.75, 0.32, 5.4, 2.55, 1.9), DARK),
  ...([[2.73, '#e5392d'], [2.38, '#35c45a']] as const).map(([y, css]) =>
    part(new THREE.CircleGeometry(0.12, 10).rotateY(Math.PI / 2).translate(5.502, y, 1.9), css)),
];

// ---------- brushes ----------

/** A shaggy roll along y, centred on its axis, blue and red rings. */
const roll = (r: number, length: number) =>
  times(5, i => {
    const g = new THREE.CylinderGeometry(r, r, length / 5, 16, 1, true);
    const p = g.getAttribute('position');
    for (let n = 0; n < p.count; n++) if ((n % 17) % 2) p.setXYZ(n, p.getX(n) * 0.62, p.getY(n), p.getZ(n) * 0.62);
    // Shaggy: the upper edge is turned by a tooth against the lower one, so the strands run aslant.
    for (let n = 0; n < p.count / 2; n++) {
      const [x, z, c, a] = [p.getX(n), p.getZ(n), Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)];
      p.setXYZ(n, x * c + z * a, p.getY(n), z * c - x * a);
    }
    if (i % 2) g.scale(0.9, 1, 0.9);
    g.translate(0, -length / 2 + (i + 0.5) * (length / 5), 0);
    return part(g, i % 2 ? RED : BLUE);
  });

const standing = () => [
  ...roll(0.49, 2.3),
  part(cyl(0.07, -1.25, 1.55, 0, 0, 6), STEEL),
  ...[-1.16, 1.16].map(y => part(cyl(0.3, y - 0.02, y + 0.02, 0, 0, 10), IRON)),
];
const lying = () => [
  ...roll(0.34, 1.9),
  part(cyl(0.06, -1.15, 1.15, 0, 0, 6), STEEL),
  ...[-0.97, 0.97].map(y => part(cyl(0.2, y - 0.02, y + 0.02, 0, 0, 10), IRON)),
].map(g => g.rotateX(Math.PI / 2));

/** The three brushes apart, each centred on its own axis of rotation: that is what the city turns. */
export const BRUSHES: { x: number; y: number; z: number; axis: 'y' | 'z'; make(): THREE.BufferGeometry }[] = [
  { x: 0, y: 1.4, z: -1.51, axis: 'y', make: () => mergeGeometries(standing()) },
  { x: 0, y: 1.4, z: 1.51, axis: 'y', make: () => mergeGeometries(standing()) },
  { x: 0, y: 2.55, z: 0, axis: 'z', make: () => mergeGeometries(lying()) },
];

const brushes = () => BRUSHES.map(b => b.make().translate(b.x, b.y, b.z));

// ---------- equipment ----------

const washer = () => [
  ...[-0.22, 0.22].map(z => part(cyl(0.13, -0.035, 0.035, 0, 0, 8).rotateX(Math.PI / 2).translate(-0.15, 0.13, z), DARK)),
  part(box(0.56, 0.05, 0.4, 0, 0.17), IRON),
  part(box(0.05, 0.14, 0.34, 0.23, 0.07), IRON),
  // Pump with its motor, yellow housing.
  part(box(0.36, 0.3, 0.36, 0.05, 0.35), YELLOW),
  part(cyl(0.11, -0.14, 0.14, 0, 0, 10).rotateZ(Math.PI / 2).translate(0.05, 0.6, 0), DARK),
  ...times(4, i => part(cyl(0.125, -0.012, 0.012, 0, 0, 10, 0.125, true).rotateZ(Math.PI / 2).translate(-0.04 + i * 0.06, 0.6, 0), IRON)),
  part(face(0.232, 0.36, 0, 0.26, 0.18), DARK),
  // Handle.
  ...[-0.17, 0.17].map(z => part(new THREE.BoxGeometry(0.035, 0.85, 0.035).rotateZ(0.18).translate(-0.2, 0.58, z), STEEL)),
  part(box(0.04, 0.04, 0.38, -0.277, 0.98), DARK),
  // Coiled hose on the handle, and the gun in its holder.
  part(coil(0.17, -0.26, 0.66, 0), DARK),
  part(coil(0.14, -0.275, 0.66, 0.015), DARK),
  part(new THREE.BoxGeometry(0.035, 0.6, 0.035).rotateZ(-0.12).translate(0.27, 0.66, 0.15), STEEL),
  part(box(0.07, 0.13, 0.05, 0.25, 0.38, 0.15), RED),
];

const foam = () => [
  part(cyl(0.2, 0, 0.07, 0, 0, 6), DARK),
  part(cyl(0.21, 0.07, 0.95, 0, 0, 10, 0.21, true), '#c3c9ca'),
  part(new THREE.SphereGeometry(0.21, 10, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.95, 0), '#d8dcdc'),
  part(cyl(0.218, 0.7, 0.78, 0, 0, 10, 0.218, true), BLUE),
  part(cyl(0.03, 1.05, 1.18, 0, 0, 6, 0.03, true), IRON),
  part(cyl(0.065, -0.02, 0.02, 0, 0, 6).rotateZ(Math.PI / 2).translate(0, 1.21, 0), WHITE),
  // Hose up to the foam lance with its bottle.
  part(tube([[0, 1.05, -0.05], [0, 1.3, -0.2], [0.23, 0.9, -0.23], [0.23, 0.5, 0], [0.22, 0.95, 0.2]], 0.025, 8, 3), YELLOW),
  part(new THREE.BoxGeometry(0.04, 0.55, 0.04).translate(0.22, 1.18, 0.2), STEEL),
  // The gun at its end: a wide pink bottle of foam under a red nozzle that looks ahead.
  part(cyl(0.065, 1.22, 1.39, 0.19, 0.2, 8), '#e58fb0'),
  part(box(0.13, 0.08, 0.07, 0.18, 1.45, 0.2), RED),
];

const vacuum = () => [
  ...times(3, i => part(box(0.09, 0.09, 0.09, Math.cos(i * 2.1) * 0.2, 0.045, Math.sin(i * 2.1) * 0.2), DARK)),
  part(cyl(0.29, 0.09, 0.78, 0, 0, 10, 0.27, true), YELLOW),
  part(cyl(0.3, 0.16, 0.22, 0, 0, 10, 0.3, true), DARK),
  part(cyl(0.28, 0.78, 0.86, 0, 0, 10), DARK),
  part(new THREE.SphereGeometry(0.22, 10, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(0, 0.86, 0), YELLOW),
  // Ribbed hose from the head in an arch to the wand with its wide nozzle.
  part(ribbed(tube([[-0.14, 0.95, -0.05], [-0.2, 1.35, -0.06], [-0.04, 1.56, 0], [0.14, 1.4, 0.14], [0.16, 1.02, 0.235]], 0.045, 16, 4), 16, 4), '#4a5054'),
  part(cyl(0.022, 0.05, 1.04, 0.16, 0.235, 5, 0.022, true), STEEL),
  part(box(0.3, 0.06, 0.1, 0.14, 0.03, 0.25), DARK),
];

/** Pinches every other ring of a tube. */
function ribbed(g: THREE.TubeGeometry, steps: number, sides: number) {
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 1; i < steps; i += 2) {
    const middle = g.parameters.path.getPointAt(i / steps);
    for (let n = i * (sides + 1); n < (i + 1) * (sides + 1); n++) {
      v.fromBufferAttribute(p, n).sub(middle).multiplyScalar(0.6).add(middle);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  return g;
}

const pail = (x: number, z: number, css: string) => [
  part(cyl(0.13, 0.006, 0.3, x, z, 10, 0.165, true), css),
  part(flat(0.22, 0.22, x, 0.25, z), '#9db8bf'),
  part(new THREE.TorusGeometry(0.165, 0.012, 3, 5, Math.PI).rotateY(Math.PI / 2).translate(x, 0.3, z), STEEL),
];

const buckets = () => [
  ...pail(-0.27, -0.1, RED),
  ...pail(0.11, -0.12, BLUE),
  // Rags over the rim and on the ground.
  part(box(0.14, 0.14, 0.025, 0.11, 0.25, 0.05), '#d8c063'),
  part(box(0.14, 0.02, 0.09, 0.11, 0.31, 0.02), '#d8c063'),
  part(new THREE.BoxGeometry(0.24, 0.03, 0.18).rotateY(0.4).translate(-0.3, 0.015, 0.19), '#8f5a86'),
  part(box(0.17, 0.08, 0.11, 0.03, 0.04, 0.19), YELLOW),
  ...[[0.33, -0.2, WHITE], [0.4, -0.02, '#3f9a5c'], [0.31, 0.12, '#c86a2e']].flatMap(([x, z, css]) => [
    part(cyl(0.048, 0, 0.26, x as number, z as number, 6), css as string),
    part(cyl(0.048, 0.26, 0.34, x as number, z as number, 6, 0.018, true), css as string),
  ]),
  // A long brush leaning on the red bucket.
  part(new THREE.BoxGeometry(0.025, 0.025, 0.5).rotateX(-0.75).translate(-0.4, 0.32, 0.03), '#a57c4e'),
  part(box(0.1, 0.09, 0.16, -0.4, 0.047, 0.21), BLUE),
];

/** A carpet over a bar that runs along z: two flaps that spread a little towards the ground. */
const carpet = (z: number, ground: string, pattern: string) =>
  [-1, 1].flatMap(side => {
    const lean = side * 0.2;
    // Built flat in the plane of the flap, hung from its top edge, then leaned out.
    const hung = (g: THREE.BufferGeometry) => g.rotateY((side * Math.PI) / 2).translate(0, -0.72, 0).rotateZ(lean).translate(side * 0.05, 1.93, z);
    const patch = (w: number, h: number, up: number, out: number) => hung(new THREE.PlaneGeometry(w, h).translate(0, up, out));
    return [
      part(patch(1.4, 1.44, 0, 0), ground),
      // Border, medallion, and the darker wet hem.
      part(patch(1.2, 1.22, 0.02, 0.006), pattern),
      part(patch(1.02, 1.04, 0.02, 0.012), ground),
      part(hung(new THREE.CircleGeometry(0.33, 4).scale(1, 1.3, 1).translate(0, 0.02, 0.018)), pattern),
      part(hung(new THREE.CircleGeometry(0.17, 4).scale(1, 1.3, 1).translate(0, 0.02, 0.024)), '#e3d4ae'),
      ...[-0.38, 0.38].flatMap(a => [-0.36, 0.4].map(b => part(hung(new THREE.CircleGeometry(0.09, 4).translate(a, b, 0.018)), '#e3d4ae'))),
      part(patch(1.4, 0.2, -0.63, 0.03), '#3c2a2a'),
    ];
  });

const carpets = () => [
  ...[-2.45, 2.45].flatMap(z => [
    part(box(0.09, 1.95, 0.09, 0, 0.975, z), IRON),
    part(box(1, 0.06, 0.09, 0, 0.03, z), IRON),
  ]),
  part(cyl(0.05, -2.5, 2.5, 0, 0, 8).rotateX(Math.PI / 2).translate(0, 1.95, 0), STEEL),
  ...carpet(-1.6, '#8e2f2b', '#d0a548'),
  ...carpet(0, '#2d4c6e', '#b8533f'),
  ...carpet(1.6, '#5f6d3a', '#8e2f2b'),
  part(flat(0.95, 4.8, 0, 0.006), WET),
];

// ---------- sign ----------

/** Strokes of the letters in a cell one wide and two high. shortcut: only those of AVTOMOYKA, others stay blank; add them when a city writes something else. */
const LETTERS: Record<string, number[][]> = {
  A: [[0, 0, 0.5, 2], [0.5, 2, 1, 0], [0.2, 0.7, 0.8, 0.7]],
  V: [[0, 2, 0.5, 0], [0.5, 0, 1, 2]],
  T: [[0, 2, 1, 2], [0.5, 0, 0.5, 2]],
  O: [[0, 0, 0, 2], [1, 0, 1, 2], [0, 2, 1, 2], [0, 0, 1, 0]],
  M: [[0, 0, 0, 2], [1, 0, 1, 2], [0, 2, 0.5, 0.9], [0.5, 0.9, 1, 2]],
  Y: [[0, 2, 0.5, 1], [1, 2, 0.5, 1], [0.5, 0, 0.5, 1]],
  K: [[0, 0, 0, 2], [0, 0.8, 1, 2], [0.3, 1.15, 1, 0]],
};

/** A word for a face that looks to +x: the reader's right is -z. */
const word = (text: string, y: number, w: number, h: number, gap: number) => {
  const left = -(text.length * (w + gap) - gap) / 2;
  return [...text].flatMap((letter, i) =>
    (LETTERS[letter] ?? []).map(([ax, ay, bx, by]) => {
      const [dx, dy] = [(bx - ax) * w, ((by - ay) * h) / 2];
      return new THREE.PlaneGeometry(Math.hypot(dx, dy) + 0.04, 0.045).rotateZ(Math.atan2(dy, dx))
        .translate(left + i * (w + gap) + ((ax + bx) / 2) * w, y + ((ay + by) / 4 - 0.5) * h, 0);
    }));
};

const shape = (points: [number, number][]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))));

const board = (car: boolean) => [
  ...word(city.signs?.wash ?? '', 3.82, 0.17, 0.4, 0.075).map(g => part(g, WHITE)),
  // A drop and a car from the side.
  part(shape([[0, 0.34], [-0.12, 0.13], [-0.17, -0.01], [-0.12, -0.13], [0, -0.17], [0.12, -0.13], [0.17, -0.01], [0.12, 0.13]]).translate(-0.62, 2.98, 0), '#8fd4f2'),
  ...(car ? [
  part(shape([[-0.6, 0], [0.6, 0], [0.61, 0.2], [0.38, 0.24], [0.2, 0.46], [-0.25, 0.46], [-0.43, 0.25], [-0.6, 0.2]]).translate(0.3, 2.86, 0), WHITE),
  part(shape([[-0.3, 0.26], [0.22, 0.26], [0.13, 0.4], [-0.2, 0.4]]).translate(0.3, 2.86, 0.004), BLUE),
  ...[-0.05, 0.65].flatMap(x => [
    part(new THREE.CircleGeometry(0.13, 8).translate(x, 2.87, 0.008), WHITE),
    part(new THREE.CircleGeometry(0.075, 6).translate(x, 2.87, 0.012), DARK),
  ]),
  ] : []),
  part(new THREE.PlaneGeometry(2.1, 0.05).translate(0, 3.47, 0), '#8fd4f2'),
];

const sign = () => [
  ...[-0.8, 0.8].map(z => part(cyl(0.06, 0, 2.65, 0, z, 6, 0.06, true), STEEL)),
  ...[-0.8, 0.8].map(z => part(box(0.3, 0.1, 0.3, 0, 0.05, z), '#aca79b')),
  part(box(0.14, 1.6, 2.4, 0, 3.4), BLUE),
  part(box(0.18, 0.05, 2.4, 0, 4.175), WHITE),
  // The name on both sides, the car on the front.
  ...[0, Math.PI].flatMap(turn => board(!turn).map(g => g.translate(0, 0, 0.073).rotateY(Math.PI / 2 + turn))),
];

// ---------- puddle ----------

const puddle = () => {
  const edge = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const p = edge.getAttribute('position');
  // A ragged edge; the outermost points keep the size.
  for (let i = 1; i < p.count; i++) {
    const k = (i - 1) % 4 ? 0.72 + jitter(((i - 1) % 16) + 3) * 0.24 : 1;
    p.setXYZ(i, p.getX(i) * k * 2.25, 0.012, p.getZ(i) * k * 1.5);
  }
  return [
    part(edge, '#33383a'),
    // Foam lies in heaps: low cones crowded round a few middles.
    ...[[-1.0, -0.45], [0.35, 0.55], [1.15, -0.35], [-0.2, -0.15]].flatMap(([x, z], heap) =>
      times(7, i => {
        const n = heap * 7 + i;
        const [a, d, r] = [n * 2.4, i ? 0.14 + jitter(n) * 0.34 : 0, (i ? 0.06 : 0.2) + jitter(n + 50) * 0.1];
        return part(new THREE.ConeGeometry(r, 0.012 + jitter(n + 9) * 0.006, 6, 1, true).rotateY(n).translate(x + Math.cos(a) * d, 0.021, z + Math.sin(a) * d), i % 3 === 1 ? '#c9d4d6' : '#f6f9f8');
      })),
  ];
};

// ---------- where to wait ----------

/** A small awning over a tapchan with a table and a teapot. */
const tea = () => [
  ...[-1.14, 1.14].flatMap(x => [-1.14, 1.14].map(z => part(box(0.08, 2.3, 0.08, x, 1.15, z), '#7a5a3c'))),
  part(new THREE.BoxGeometry(2.4, 0.06, 2.4).rotateZ(-0.05).translate(0, 2.36, 0), '#4f7f74'),
  part(box(0.05, 0.18, 2.4, 1.175, 2.2), '#d8d3c4'),
  ...[-0.85, 0.85].flatMap(x => [-0.85, 0.85].map(z => part(box(0.1, 0.4, 0.1, x, 0.2, z), '#6b4a2e'))),
  part(box(1.9, 0.08, 1.9, 0, 0.44), '#8a6440'),
  part(box(1.8, 0.05, 1.8, 0, 0.5), '#8e2f2b'),
  // Railings on three sides, the front is open.
  ...[[-0.92, 0, 0.05, 1.9], [0, -0.92, 1.9, 0.05], [0, 0.92, 1.9, 0.05]].flatMap(([x, z, l, w]) => [
    part(box(l, 0.06, w, x, 0.92, z), '#6b4a2e'),
    part(box(Math.max(0.05, l - 0.1), 0.24, Math.max(0.05, w - 0.1), x, 0.66, z), '#d0a548'),
  ]),
  part(box(0.6, 0.04, 0.8, 0, 0.74), '#a57c4e'),
  part(box(0.45, 0.2, 0.6, 0, 0.62), '#6b4a2e'),
  part(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 0.85, -0.1), '#2a4f8a'),
  ...[0.1, 0.26].map(z => part(cyl(0.035, 0.76, 0.82, 0.08, z, 8, 0.055), WHITE)),
  ...[-0.55, 0.55].map(z => part(box(1.0, 0.1, 0.4, 0, 0.575, z * 1.1), '#2d4c6e')),
];

// ---------- the set ----------

export interface WashThing {
  /** `look` changes colours, only the bay has them. */
  make(look?: number): THREE.BufferGeometry;
  /** Room on the ground, metres: across the entry (x) and along the row (z). */
  size: [x: number, z: number];
}
const thing = (size: WashThing['size'], parts: (look?: number) => THREE.BufferGeometry[]): WashThing => ({ make: look => mergeGeometries(parts(look)), size });

export const WASH = {
  bay: thing([6.5, 4], bay),
  tunnel: thing([11, 5], tunnel),
  brushes: thing([1, 4], brushes),
  washer: thing([0.6, 0.5], washer),
  foam: thing([0.5, 0.5], foam),
  vacuum: thing([0.6, 0.6], vacuum),
  buckets: thing([0.9, 0.6], buckets),
  carpets: thing([1, 5], carpets),
  sign: thing([0.3, 2.4], sign),
  puddle: thing([4.5, 3], puddle),
  tea: thing([2.4, 2.4], tea),
} satisfies Record<string, WashThing>;
export type WashKind = keyof typeof WASH;

export interface WashPart {
  kind: WashKind;
  /** From the middle of the wash, metres: towards the entry, and along the row. */
  ahead: number;
  aside: number;
  /** Degrees, added to the angle of the wash. */
  angle: number;
}

/**
 * The parts of one wash. Kind 0 is washed by hand, 1 is automatic. No bays at all: only a sign and a washer by a wall.
 * `look` swaps small things; give the same number to WASH.bay.make.
 */
export function washParts(bays: number, kind: 0 | 1, look: number): WashPart[] {
  const at = (k: WashKind, ahead: number, aside: number, angle = 0): WashPart => ({ kind: k, ahead, aside, angle });
  if (kind === 1) {
    return [
      at('tunnel', 0, -1.25), at('brushes', 0, -1.25), at('puddle', -3, -1.25),
      at('sign', 5.35, 2.5), at('vacuum', 2.6, 2.3), at('buckets', 1.2, 2.3),
    ];
  }
  if (!bays) return [at('sign', 0, 0.3), at('washer', 0, -1.2)];
  // A strip for carpets on one side, a wider one for waiting on the other.
  const half = (1.2 + bays * 4 + 2.5) / 2;
  const rest = half - 1.25;
  const [first, second]: WashKind[] = look % 2 ? ['vacuum', 'foam'] : ['foam', 'vacuum'];
  return [
    at('carpets', -0.6, -half + 0.6, 90),
    ...times(bays, i => {
      const z = -half + 3.2 + i * 4;
      return [at('bay', 0, z), at('washer', -2.7, z + 1.35), at('puddle', 0.9, z)];
    }).flat(),
    at('tea', -1.9, rest), at(first, 0.2, rest), at(second, 1.05, rest), at('buckets', 2.05, rest), at('sign', 3.1, rest),
  ];
}

/** The ground a wash takes, from its middle: ahead from, to, aside from, to. */
export function footprint(bays: number, kind: 0 | 1): [x0: number, x1: number, z0: number, z1: number] {
  const boxes = washParts(bays, kind, 0).map(p => {
    const [x, z] = p.angle % 180 ? [WASH[p.kind].size[1], WASH[p.kind].size[0]] : WASH[p.kind].size;
    return [p.ahead - x / 2, p.ahead + x / 2, p.aside - z / 2, p.aside + z / 2];
  });
  return [Math.min(...boxes.map(b => b[0])), Math.max(...boxes.map(b => b[1])), Math.min(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
}

/** Looks of washes given as x, z pairs: any two closer than `near` metres get different ones, where three are enough. */
export function washLooks(places: [x: number, z: number, ...unknown[]][], near = 400) {
  const around = places.map(([x, z], i) => places.flatMap(([u, v], j) => (i !== j && Math.hypot(x - u, z - v) < near ? [j] : [])));
  // Take out the least crowded one by one, then colour in the reverse order: this needs the fewest colours.
  const left = around.map(a => a.length);
  const order: number[] = [];
  const gone = new Set<number>();
  while (order.length < places.length) {
    let least = -1;
    for (let i = 0; i < places.length; i++) if (!gone.has(i) && (least < 0 || left[i] < left[least])) least = i;
    gone.add(least);
    order.push(least);
    for (const j of around[least]) left[j]--;
  }
  const looks = new Array<number>(places.length).fill(-1);
  for (const i of order.reverse()) {
    const used = around[i].map(j => looks[j]);
    looks[i] = LOOKS.findIndex((_, n) => !used.includes(n));
    if (looks[i] < 0) looks[i] = i % LOOKS.length;
  }
  return looks;
}

/** washes.json: the middle in metres, degrees of the entry, bays, 0 by hand or 1 automatic, the name on the map, metres from its front to the road. */
export type Wash = [x: number, z: number, angle: number, bays: number, kind: 0 | 1, name: string, drive: number];

/** The washes of a square, those by its edge outside too. */
export function washesIn(key: string, washes: Wash[]) {
  const [ox, oz] = cellOrigin(key);
  return washes.filter(([x, z]) => Math.abs(x - ox - 500) < 555 && Math.abs(z - oz - 500) < 555);
}

/** The ground of a wash that nothing else may take: itself with a yard before the bays, and the drive from there to the road. */
export function groundOf([, , , bays, kind, , drive]: Wash): number[][] {
  const [x0, x1, z0, z1] = footprint(bays, kind), row = washParts(bays, kind, 0).filter(p => p.kind === 'bay' || p.kind === 'tunnel');
  if (!row.length) return [[x0, x1, z0, z1]];
  const middle = (row[0].aside + row[row.length - 1].aside) / 2, road = drive + 0.4;
  // The two only touch: what lies in both would count as outside, see insideOf().
  return [[x0, x1 + Math.min(road, 7), z0, z1], ...(road > 7 ? [[x1 + 7, x1 + road, middle - 2.8, middle + 2.8]] : [])];
}

/** Whether something `room` metres around stands in the way of a wash. */
export function onWash(washes: Wash[], x: number, z: number, room: number) {
  return washes.some(wash => {
    const [wx, wz, angle] = wash;
    if (Math.abs(wx - x) > 50 || Math.abs(wz - z) > 50) return false;
    const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const [ahead, aside] = [(x - wx) * c + (z - wz) * s, (z - wz) * c - (x - wx) * s];
    return groundOf(wash).some(([x0, x1, z0, z1]) => ahead > x0 - room && ahead < x1 + room && aside > z0 - room && aside < z1 + room);
  });
}

/** The asphalt under the bays and out to the road, flat, in the axes of the wash; u and v in metres, as on the streets. */
export function apron(wash: Wash): THREE.BufferGeometry {
  const [[x0, x1], ...lane] = groundOf(wash), z = washParts(wash[3], wash[4], 0).flatMap(p => (/bay|tunnel/.test(p.kind) ? [p.aside - WASH[p.kind].size[1] / 2, p.aside + WASH[p.kind].size[1] / 2] : []));
  const slabs = [[x0, x1, Math.min(...z) - 0.3, Math.max(...z) + 0.3], ...lane].map(([a, b, c, d]) => flat(b - a, d - c, (a + b) / 2, 0, (c + d) / 2));
  const g = mergeGeometries(slabs), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) g.getAttribute('uv').setXY(i, p.getX(i), p.getZ(i));
  return g;
}

/** A square without the trees, cars and lamps that stand where there is a wash. */
export function clearWashes(key: string, cell: Cell, washes: Wash[]): Cell {
  const [ox, oz] = cellOrigin(key), near = washesIn(key, washes);
  if (!near.length) return cell;
  /** `step` numbers for each thing, x and z the first two. */
  const open = (list: number[], step: number, room: number) => list.filter((_, i) => !onWash(near, ox + list[i - (i % step)] / 10, oz + list[i - (i % step) + 1] / 10, room));
  return { ...cell, trees: open(cell.trees, 2, 1), parked: open(cell.parked, 3, 2), lamps: open(cell.lamps, 3, 0.4) };
}

/** What nobody walks or drives through: the sides and the back of a bay, the glass of the tunnel, the tapchan and the carpets. */
export function washWalls([x, z, angle, bays, kind]: Wash): Building[] {
  const sides: Partial<Record<WashKind, number[][]>> = {
    bay: [[-3.25, 3.25, -2, -1.8], [-3.25, 3.25, 1.8, 2], [-3.25, -3.1, -2, 2]],
    tunnel: [[-5.5, 5.5, -2.5, -2.3], [-5.5, 5.5, 2.3, 2.5]],
    tea: [[-1.2, 1.2, -1.2, 1.2]],
    carpets: [[-2.5, 2.5, -0.5, 0.5]],
  };
  return washParts(bays, kind, 0).flatMap(p => (sides[p.kind] ?? []).map(([x0, x1, z0, z1]) => rect(x, z, angle, [p.ahead + x0, p.ahead + x1, p.aside + z0, p.aside + z1])));
}

/** Lamps under the roofs, as LampLight takes them: like those of shops they burn as long as people come. */
export function washLights([x, z, angle, bays, kind]: Wash): number[] {
  const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  return washParts(bays, kind, 0).filter(p => /bay|tunnel|tea/.test(p.kind)).flatMap(p => [x + p.ahead * c - p.aside * s, z + p.ahead * s + p.aside * c, 4]);
}

/** A whole wash as one mesh, by steps, but for the brushes: those turn. u of the uv is 0.5 on the sign, as on the shops of detailGeometry. */
export function* washGeometry(bays: number, kind: 0 | 1, look: number): Generator<void, THREE.BufferGeometry> {
  const parts: THREE.BufferGeometry[] = [];
  for (const { kind: k, ahead, aside, angle } of washParts(bays, kind, look)) {
    if (k === 'brushes') continue;
    const g = WASH[k].make(look), p = g.getAttribute('position');
    // The board and what is on it, but not the tops of its posts.
    g.setAttribute('uv', new THREE.Float32BufferAttribute(times(p.count, i => [k === 'sign' && p.getY(i) > 2.5 && Math.abs(p.getX(i)) > 0.065 ? 0.5 : 0, 0]).flat(), 2));
    parts.push(g.rotateY((-angle * Math.PI) / 180).translate(ahead, 0, aside));
    yield;
  }
  return mergeGeometries(parts);
}
