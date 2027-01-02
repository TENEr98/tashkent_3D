import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, part } from '../../../engine/models/models.ts';
import { cyl, face, flat, jitter, lathe, times } from '../../../engine/ground/kit.ts';

// Things of a wedding and of a shared meal. Metres, face to +x. On the ground in the middle of the thing;
// karnay and surnay start at the mouthpiece, the doira at the lowest point of its rim.

export interface FeastThing {
  make(): THREE.BufferGeometry;
  /** How much room around must be free, metres from the origin. */
  reach: number;
}

// Shapes follow:
// karnay, its two swollen joints and flared bell: https://carnyx.org.uk/uzbek-karnay/
// qozon: https://en.wikipedia.org/wiki/Kazan_(cookware)
// tobut, head end wider than the feet, four legs: https://uz.wikipedia.org/wiki/Tobut

const BRASS = ['#c79c42', '#a98232', '#dcb65c'];
const IRON = '#2b2c2e';
const WOOD = '#7a5636';
const RICE = '#e3b65a';
const CARROT = ['#e0741f', '#c95f16'];
const MEAT = ['#6b3a24', '#53301f'];

const ball = (r: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
const bit = (r: number, x: number, y: number, z: number) => new THREE.OctahedronGeometry(r).translate(x, y, z);
/** A turned shape whose axis is x: radius and distance from the origin. */
const along = (profile: [r: number, x: number][], sides: number) => lathe(profile, sides).rotateZ(-Math.PI / 2);

const karnay = () => {
  const turned = (css: string, ...profile: [number, number][]) => part(along(profile, 8), css);
  return [
    turned(BRASS[2], [0.011, 0], [0.032, 0.008], [0.019, 0.045]),
    turned(BRASS[0], [0.019, 0.045], [0.021, 0.84]),
    turned(BRASS[1], [0.021, 0.84], [0.046, 0.87], [0.052, 0.9], [0.046, 0.93], [0.025, 0.96]),
    turned(BRASS[0], [0.025, 0.96], [0.031, 1.73]),
    turned(BRASS[1], [0.031, 1.73], [0.07, 1.78], [0.085, 1.85], [0.07, 1.92], [0.033, 1.97]),
    // The bell and its lip, and the dark of its inside.
    turned(BRASS[0], [0.033, 1.97], [0.037, 2.2], [0.048, 2.36], [0.07, 2.47], [0.105, 2.55], [0.14, 2.592]),
    turned(BRASS[2], [0.14, 2.592], [0.138, 2.6], [0.125, 2.596]),
    turned('#5e4517', [0.125, 2.596], [0.07, 2.5], [0.001, 2.38]),
    ...[[0.45, 0.02], [1.35, 0.028], [2.2, 0.037]].map(([x, r]) => turned(BRASS[2], [r, x - 0.018], [r + 0.009, x], [r, x + 0.018])),
  ];
};

const surnay = () => {
  const wood = '#4a2c1c';
  const turned = (css: string, ...profile: [number, number][]) => part(along(profile, 8), css);
  return [
    // Reed, the disc the lips rest on and the brass neck.
    turned('#cdb477', [0.002, 0], [0.006, 0.012], [0.004, 0.035]),
    turned(BRASS[2], [0.004, 0.035], [0.028, 0.038], [0.028, 0.044], [0.006, 0.047]),
    turned(BRASS[0], [0.008, 0.047], [0.013, 0.1]),
    turned(wood, [0.013, 0.1], [0.02, 0.105], [0.017, 0.13], [0.02, 0.36], [0.026, 0.41], [0.047, 0.473]),
    turned(BRASS[1], [0.047, 0.473], [0.047, 0.48], [0.036, 0.478]),
    turned('#1c100a', [0.036, 0.478], [0.001, 0.42]),
    // Seven holes on top.
    ...times(7, i => part(flat(new THREE.CircleGeometry(0.0065, 3), 0.0205 + i * 0.0002).translate(0.15 + i * 0.031, 0, 0), '#120a06')),
  ];
};

const doira = () => {
  // Stands on its rim; the open side with the rings looks at +x.
  const rim = (css: string, ...profile: [number, number][]) => part(along(profile, 14).translate(0, 0.25, 0), css);
  return [
    rim('#8a5a32', [0.25, -0.03], [0.25, 0.03]),
    rim('#b07c48', [0.25, 0.03], [0.222, 0.03]),
    rim('#6e4526', [0.222, 0.03], [0.222, -0.02]),
    ...[1, -1].map(s => part(new THREE.CircleGeometry(0.235, 14).rotateY((s * Math.PI) / 2).translate(-0.022 + s * 0.001, 0.25, 0), '#ead9b4')),
    ...times(12, i => {
      const a = (i / 12) * Math.PI * 2;
      return part(new THREE.TorusGeometry(0.022, 0.0045, 3, 5).rotateY(Math.PI / 2 - 0.6).translate(0.012, 0.25 + Math.sin(a) * 0.199, Math.cos(a) * 0.199), i % 2 ? '#b96a34' : '#d08a48');
    }),
  ];
};

/** A loose heap: a mound with a rough top, grains of carrot and meat lying on it. */
function plov(radius: number, from: number, height: number, sides: number, carrots: number, meat: number, size: number) {
  const top = (d: number) => from + height * (1 - (d / radius) ** 2);
  const mound = lathe([[radius, from], [radius * 0.75, top(radius * 0.75)], [radius * 0.4, top(radius * 0.4)], [0.001, from + height]], sides);
  const p = mound.getAttribute('position');
  // The same shift for the same point, so that the seam stays closed.
  for (let i = 0; i < p.count; i++) if (p.getY(i) > from) p.setY(i, p.getY(i) + (jitter(Math.round(p.getX(i) * 997 + p.getZ(i) * 631)) - 0.5) * height * 0.45);
  /** A place on the heap, spread evenly. */
  const on = (i: number, n: number) => {
    const d = radius * 0.85 * Math.sqrt((i + 0.5) / n), a = i * 2.4;
    return [Math.cos(a) * d, top(d), Math.sin(a) * d] as const;
  };
  return [
    part(mound, RICE),
    ...times(carrots, i => {
      const [x, y, z] = on(i, carrots);
      return part(new THREE.BoxGeometry(size * 3, size * 0.85, size * 0.85).rotateZ((jitter(i) - 0.5) * 0.7).rotateY(jitter(i + 7) * 3).translate(x, y + size * 0.2, z), CARROT[i % 2]);
    }),
    ...times(meat, i => {
      const [x, y, z] = on(i + 0.3, meat);
      return part(new THREE.IcosahedronGeometry(size * 1.5, 0).scale(1.2, 0.75, 1).rotateY(i * 2).translate(x * 0.75, y + size * 0.3, z * 0.75), MEAT[i % 2]);
    }),
  ];
}

const qozon = () => {
  // The mouth of the hearth looks at +x.
  const gap = 0.95, from = Math.PI / 2 + gap / 2, arc = Math.PI * 2 - gap;
  const ring = (css: string, ...profile: [number, number][]) => part(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 14, from, arc), css);
  const clay = ['#a4553a', '#b8684a', '#96492f', '#ad5f41'];
  return [
    ring('#c9b59a', [0.585, 0], [0.585, 0.45], [0.44, 0.45]),
    ring('#3a2a22', [0.44, 0.45], [0.44, 0]),
    // Bricks, course by course, mortar showing between them.
    ...times(3, row => times(13, i => {
      const a = from + ((i + 0.5 + (row % 2) * 0.3) / 13.4) * arc;
      return part(new THREE.PlaneGeometry(0.228, 0.128).rotateY(a).translate(Math.sin(a) * 0.598, 0.08 + row * 0.148, Math.cos(a) * 0.598), clay[(i * 3 + row) % 4]);
    })).flat(),
    // Side walls of the mouth.
    ...[from, from + arc].map((a, i) => part(new THREE.PlaneGeometry(0.16, 0.45).rotateY(a + (i ? 0 : Math.PI)).rotateY(Math.PI / 2).translate(Math.sin(a) * 0.515, 0.225, Math.cos(a) * 0.515), '#96492f')),
    // The pot: cast iron, rim rolled out, dark inside.
    part(lathe([[0.001, 0.25], [0.2, 0.28], [0.37, 0.39], [0.47, 0.56], [0.505, 0.74], [0.53, 0.775]], 16), IRON),
    part(lathe([[0.53, 0.775], [0.515, 0.8], [0.485, 0.785]], 16), '#55585c'),
    part(lathe([[0.485, 0.785], [0.43, 0.66]], 16), '#1b1b1d'),
    ...[-1, 1].map(s => part(new THREE.TorusGeometry(0.085, 0.022, 4, 6, Math.PI).rotateX((s * Math.PI) / 2).translate(0, 0.785, s * 0.515), '#55585c')),
    ...plov(0.47, 0.73, 0.185, 16, 15, 8, 0.028),
    // Logs pushed into the mouth, coals and flames under the pot.
    ...[[-0.14, 0.12], [0.02, -0.08], [0.15, 0.1]].flatMap(([z, turn], i) => {
      const log = (g: THREE.BufferGeometry) => g.rotateZ(-Math.PI / 2).rotateY(turn).translate(0.41, 0.055 + (i === 1 ? 0.04 : 0), z);
      return [part(log(cyl(0.048, -0.22, 0.22, 0, 0, 6, 0.042, true)), '#6a4628'), part(log(new THREE.CircleGeometry(0.042, 6).rotateX(-Math.PI / 2).translate(0, 0.22, 0)), '#d8b27c')];
    }),
    ...times(10, i => part(bit(0.04, 0.18 + jitter(i) * 0.2, 0.04, (jitter(i + 5) - 0.5) * 0.4), ['#ff7a1f', '#3a2620', '#ffab2e'][i % 3])),
    ...[-0.12, 0, 0.11].map((z, i) => part(new THREE.ConeGeometry(0.045, 0.17 + (i % 2) * 0.07, 4, 1, true).translate(0.25, 0.15 + (i % 2) * 0.035, z), i % 2 ? '#ffc23d' : '#ff8a24')),
  ];
};

const kapgir = () => {
  const steel = '#9aa1a5';
  return [
    // The shallow round bowl with its holes.
    part(lathe([[0.001, 0], [0.07, 0.004], [0.11, 0.03]], 9).translate(0.34, 0, 0), '#7d8488'),
    part(lathe([[0.11, 0.03], [0.102, 0.033], [0.068, 0.012], [0.001, 0.009]], 9).translate(0.34, 0, 0), steel),
    ...[[0, 0], ...times(7, i => [0.058, (i / 7) * Math.PI * 2])].map(([r, a]) => part(flat(new THREE.CircleGeometry(0.014, 4), 0.0135).translate(0.34 + Math.cos(a) * r, 0, Math.sin(a) * r), '#202325')),
    part(new THREE.BoxGeometry(0.46, 0.012, 0.022).rotateZ(-0.03).translate(0.02, 0.031, 0), steel),
    part(cyl(0.02, -0.11, 0.11, 0, 0, 6).rotateZ(-Math.PI / 2).translate(-0.31, 0.022, 0), WOOD),
    part(new THREE.TorusGeometry(0.022, 0.006, 3, 5).rotateX(Math.PI / 2).translate(-0.43, 0.022, 0), steel),
  ];
};

const lagan = () => [
  part(lathe([[0.001, 0], [0.12, 0], [0.13, 0.012], [0.21, 0.045]], 12), '#1f4f8c'),
  part(lathe([[0.21, 0.045], [0.198, 0.05], [0.15, 0.028], [0.001, 0.022]], 12), '#2763a8'),
  // White pattern along the rim.
  ...times(12, i => part(flat(new THREE.CircleGeometry(0.018, 4), 0).rotateZ(0.4).translate(0.178, 0.0435, 0).rotateY((i / 12) * Math.PI * 2), '#eef0ea')),
  ...plov(0.152, 0.028, 0.075, 10, 8, 3, 0.013),
  // A head of garlic and quince on top.
  part(lathe([[0.001, 0.1], [0.026, 0.11], [0.028, 0.125], [0.014, 0.14], [0.003, 0.155]], 5), '#e9e2d0'),
  ...[[-0.055, 0.03], [0.04, -0.055]].map(([x, z], i) => part(new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.8, 1).rotateY(i).translate(x, 0.115, z), '#e2bd2f')),
];

/** The height of the table. */
const TOP = 0.75;

/** A flat round bread with the pressed pattern in the middle. */
function non(x: number, z: number, i: number) {
  const at = (g: THREE.BufferGeometry) => g.translate(x, TOP, z);
  return [
    part(at(lathe([[0.1, 0], [0.128, 0.018], [0.102, 0.042], [0.058, 0.02], [0.001, 0.018]], 9)), i % 2 ? '#d99a48' : '#cf8c3c'),
    part(at(flat(new THREE.CircleGeometry(0.05, 7), 0.0225)), '#efc983'),
    ...times(6, k => part(at(bit(0.007, Math.cos(k * 1.05) * 0.027, 0.024, Math.sin(k * 1.05) * 0.027)), '#8d5521')),
  ];
}

const table = () => {
  const cloth = '#f1ece0', fold = '#dcd5c4';
  const at = (g: THREE.BufferGeometry, x: number, z: number) => g.translate(x, 0, z);
  const piala = (x: number, z: number) => [
    part(at(lathe([[0.022, TOP], [0.048, TOP + 0.022], [0.056, TOP + 0.05], [0.047, TOP + 0.045]], 6), x, z), '#2b5c99'),
    part(at(flat(new THREE.CircleGeometry(0.048, 6), TOP + 0.032), x, z), '#a5652a'),
  ];
  const teapot = (x: number, z: number) => [
    part(at(lathe([[0.04, TOP], [0.085, TOP + 0.045], [0.08, TOP + 0.095], [0.045, TOP + 0.125], [0.001, TOP + 0.14]], 8), x, z), '#f4f1e8'),
    part(at(cyl(0.088, TOP + 0.052, TOP + 0.078, 0, 0, 8, 0.086, true), x, z), '#2b5c99'),
    part(at(new THREE.CylinderGeometry(0.01, 0.022, 0.11, 5, 1, true).rotateX(0.75).translate(0, TOP + 0.09, 0.11), x, z), '#f4f1e8'),
    part(at(new THREE.TorusGeometry(0.042, 0.01, 3, 6, Math.PI).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, TOP + 0.075, -0.08), x, z), '#f4f1e8'),
    part(at(bit(0.018, 0, TOP + 0.147, 0), x, z), '#2b5c99'),
  ];
  const dish = (x: number, z: number, food: string) => [
    part(at(flat(new THREE.CircleGeometry(0.072, 7), TOP + 0.004), x, z), '#fbfaf5'),
    part(at(lathe([[0.054, TOP + 0.006], [0.001, TOP + 0.042]], 6), x, z), food),
  ];
  const fruit = (z: number) => [
    part(at(lathe([[0.07, TOP], [0.15, TOP + 0.03]], 10), 0, z), '#2b5c99'),
    ...[[-0.06, -0.04, '#c5352c'], [0.06, -0.03, '#e2bd2f'], [0, 0.065, '#c5352c'], [0.005, 0, '#8fae3e'], [-0.075, 0.05, '#6c2f6a']].map(([x, dz, css], i) =>
      part(at(ball(0.048, x as number, TOP + (i === 3 ? 0.11 : 0.05), dz as number), 0, z), css as string)),
  ];
  const water = (x: number, z: number) => [
    part(at(lathe([[0.038, TOP], [0.038, TOP + 0.17], [0.014, TOP + 0.22], [0.014, TOP + 0.245]], 6), x, z), '#a9d3e4'),
    part(at(cyl(0.017, TOP + 0.245, TOP + 0.27, 0, 0, 6, 0.017, true), x, z), '#2d6fb5'),
  ];
  const seats = [-1.6, -0.8, 0, 0.8, 1.6];
  // The hem hangs in folds: a zigzag of strips round the four sides.
  const hem = (from: [number, number], to: [number, number], n: number) => times(n, i => {
    const point = (k: number) => {
      const out = k % 2 ? 0 : 0.012;
      const x = from[0] + ((to[0] - from[0]) * k) / n, z = from[1] + ((to[1] - from[1]) * k) / n;
      return [x - Math.sign(x) * out, z - Math.sign(z) * out];
    };
    const [a, b] = [point(i), point(i + 1)];
    const g = new THREE.PlaneGeometry(1, 1);
    const p = g.getAttribute('position');
    for (let v = 0; v < 4; v++) {
      const [x, z] = v % 2 ? b : a;
      p.setXYZ(v, x, v < 2 ? TOP : 0.32, z);
    }
    g.computeVertexNormals();
    return part(g, i % 2 ? fold : cloth);
  });
  return [
    part(flat(new THREE.PlaneGeometry(0.8, 4), TOP), cloth),
    ...hem([0.4, 2], [0.4, -2], 16), ...hem([-0.4, -2], [-0.4, 2], 16),
    ...hem([-0.4, 2], [0.4, 2], 4), ...hem([0.4, -2], [-0.4, -2], 4),
    // The red runner of the middle.
    part(flat(new THREE.PlaneGeometry(0.24, 4), TOP + 0.002), '#8f2735'),
    ...[-0.36, 0.36].flatMap(x => [-1.85, 1.85].map(z => part(box(0.06, TOP - 0.02, 0.06, x, (TOP - 0.02) / 2, z), WOOD))),
    // A cup at every one of the ten places.
    ...seats.flatMap(z => [-0.31, 0.31].flatMap(x => piala(x, z + (x > 0 ? 0.11 : -0.11)))),
    ...[-1.6, -0.8, 0.8, 1.6].flatMap((z, i) => non(i % 2 ? 0.04 : -0.04, z + (i < 2 ? -0.12 : 0.12), i)),
    ...non(0, -0.12, 1),
    ...teapot(-0.06, -1.2), ...teapot(0.06, 1.2),
    ...fruit(-0.42), ...fruit(0.42),
    // Two rows of small dishes.
    ...[-1.45, -1, -0.62, -0.22, 0.25, 0.62, 1.02, 1.45].flatMap((z, i) => [-0.2, 0.2].flatMap((x, side) => dish(x, z, ['#c2452f', '#5f8c3a', '#e8e0c8', '#d98a2b', '#8a3550'][(i * 2 + side) % 5]))),
    ...[[-0.05, -0.68], [0.05, 0.14], [-0.05, 1.42], [0.05, -1.4]].flatMap(([x, z]) => water(x, z)),
  ];
};

const bench = () => {
  const colours = ['#8f2438', '#a93a44', '#7e2a52', '#a93a44'];
  // Cross-section of the quilted mat, soft at the corners.
  const section = new THREE.Shape(([[-0.165, 0.37], [0.165, 0.37], [0.175, 0.42], [0.11, 0.45], [-0.11, 0.45], [-0.175, 0.42]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return [
    part(box(0.32, 0.04, 4, 0, 0.35), WOOD),
    ...[-1.7, 1.7].flatMap(z => [-1, 1].map(s => part(new THREE.BoxGeometry(0.045, 0.34, 0.07).rotateZ(s * 0.3).translate(s * 0.07, 0.17, z), '#6a4a2e'))),
    ...colours.map((css, i) => {
      const g = new THREE.ExtrudeGeometry(section, { depth: 0.95, bevelEnabled: false }).translate(0, 0, -1.997 + i * 1.015);
      return part(g, css);
    }),
  ];
};

const arch = () => {
  const R = 1.4, spring = 1.45;
  const blooms = ['#f6f2ea', '#eb9db4', '#8e1f3b', '#f6f2ea', '#d8668a'];
  /** A point of the arch, s 0..1 from one foot over the top to the other. */
  const way = (s: number): [y: number, z: number] => {
    const post = spring / (2 * spring + Math.PI * R);
    if (s < post) return [(s / post) * spring, -R];
    if (s > 1 - post) return [((1 - s) / post) * spring, R];
    const a = ((s - post) / (1 - 2 * post)) * Math.PI;
    return [spring + Math.sin(a) * R, -Math.cos(a) * R];
  };
  /** Around the frame: k counts the places, spread from the foot to the foot. */
  const around = (i: number, n: number, out: number): [number, number, number] => {
    const [y, z] = way(0.035 + (0.93 * (i + 0.5)) / n);
    const a = i * 2.4, lift = y > spring ? (y - spring) / R : 0;
    const side = Math.cos(a) * out, deep = Math.sin(a) * out;
    return [deep, y + side * lift, z + side * (1 - lift) * Math.sign(z || 1)];
  };
  return [
    ...[-R, R].flatMap(z => [
      part(cyl(0.05, 0, spring, 0, z, 8, 0.05, true), '#e9e5dc'),
      part(box(0.42, 0.08, 0.42, 0, 0.04, z), '#d9d3c6'),
      // White cloth, gathered at the waist and spread on the ground.
      part(lathe([[0.2, 0.08], [0.07, 0.75], [0.14, spring]], 9).translate(-0.04, 0, z), '#faf8f2'),
      part(cyl(0.085, 0.72, 0.79, -0.04, z, 9, 0.085, true), '#8e1f3b'),
    ]),
    part(new THREE.TorusGeometry(R, 0.05, 4, 14, Math.PI).rotateY(Math.PI / 2).translate(0, spring, 0), '#e9e5dc'),
    // Flowers, thick above the waist of the posts.
    ...times(36, i => {
      const [x, y, z] = around(i * 0.8 + 3.6, 36, 0.11);
      return part(new THREE.IcosahedronGeometry(0.105 + jitter(i) * 0.035, 0).rotateY(i).translate(x, y, z), blooms[i % 5]);
    }),
    ...times(56, i => {
      const [x, y, z] = around(i * 0.82 + 5, 56, 0.2);
      return part(bit(0.075 + jitter(i + 9) * 0.02, x * 0.9 + 0.04, y, z), blooms[(i * 2 + 1) % 5]);
    }),
    ...times(40, i => {
      const [x, y, z] = around(i * 0.85 + 3, 40, 0.19);
      return part(new THREE.TetrahedronGeometry(0.1).scale(1, 1, 0.55).rotateX(i).translate(x * 0.7 - 0.05, y, z), i % 2 ? '#3f6b35' : '#56803f');
    }),
    // A string of warm lamps sagging in front of the flowers.
    ...times(23, i => {
      const [y, z] = way(0.08 + (0.84 * i) / 22);
      return part(bit(0.042, 0.3, y - (i % 2) * 0.07, z * 0.97), '#fff0a8');
    }),
  ];
};

const carpet = () => {
  const layer = (l: number, w: number, y: number, css: string) => part(flat(new THREE.PlaneGeometry(l, w), y), css);
  return [
    part(box(6, 0.016, 1.5, 0, 0.008), '#8c1c24'),
    // The border: gold, dark, and the red field inside.
    layer(5.86, 1.36, 0.017, '#d0a54a'),
    layer(5.74, 1.24, 0.018, '#3b1420'),
    layer(5.56, 1.06, 0.019, '#a8222c'),
    ...times(7, i => part(flat(new THREE.CircleGeometry(0.27, 4), 0.02).scale(1.3, 1, 1).translate(-2.34 + i * 0.78, 0, 0), i % 2 ? '#d0a54a' : '#5c1622')),
  ];
};

const bow = () => {
  const satin = '#d8486c', pale = '#f3e3e6';
  /** A flat ribbon on the hood from one point to another. */
  const ribbon = (ax: number, az: number, bx: number, bz: number, y: number, w: number, css: string) =>
    part(flat(new THREE.PlaneGeometry(Math.hypot(bx - ax, bz - az), w), 0).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, y, (az + bz) / 2), css);
  return [
    ...[-1, 1].flatMap(s => [
      ribbon(0.28, 0, -0.38, s * 0.585, 0.008, 0.17, satin),
      ribbon(0.28, 0, -0.38, s * 0.585, 0.01, 0.05, pale),
      // Loops and tails of the knot.
      part(new THREE.TorusGeometry(0.1, 0.042, 4, 9).scale(0.9, 1.45, 0.4).rotateX(Math.PI / 2 - s * 0.22).translate(0.28, 0.045, s * 0.17), satin),
      ribbon(0.28, 0, 0.43, s * 0.2, 0.006, 0.12, satin),
    ]),
    ...times(7, i => {
      const [x, z] = i ? [0.28 + Math.cos(i * 1.05) * 0.1, Math.sin(i * 1.05) * 0.1] : [0.28, 0];
      return part(new THREE.IcosahedronGeometry(i ? 0.055 : 0.062, 0).scale(1, 0.85, 1).rotateY(i).translate(x, i ? 0.048 : 0.074, z), i % 2 ? '#fdfaf4' : '#e78aa4');
    }),
  ];
};

const tobut = () => {
  const green = '#1f4a37', shade = '#1a3f2f';
  // Head at +x, a little wider than the feet.
  const narrow = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (0.92 + 0.08 * Math.max(-1, Math.min(1, p.getX(i) / 0.95))));
    return g;
  };
  // The cloth: hangs down the sides and lies over an even vault.
  const half: [number, number][] = [[0.315, 0.17], ...times(7, i => {
    const a = (i / 6) * Math.PI;
    return [Math.cos(a) * 0.3, 0.33 + Math.sin(a) * 0.27] as [number, number];
  }), [-0.315, 0.17]];
  const vault = new THREE.ExtrudeGeometry(new THREE.Shape(half.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 1.84, bevelEnabled: false, steps: 2 }).rotateY(Math.PI / 2).translate(-0.92, 0, 0);
  return [
    part(narrow(vault), green),
    ...[-0.93, 0.93].map(x => part(narrow(new THREE.ExtrudeGeometry(new THREE.Shape(half.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.012, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 0.006, 0, 0)), shade)),
    // Two long poles whose ends are the four handles.
    ...[-0.27, 0.27].map(z => part(narrow(cyl(0.028, -1.15, 1.15, 0, 0, 6).rotateZ(-Math.PI / 2).translate(0, 0.2, z)), WOOD)),
    ...[-0.8, 0.8].map(x => part(narrow(box(0.07, 0.05, 0.54, x, 0.2)), '#6a4a2e')),
    ...[-0.8, 0.8].flatMap(x => [-0.24, 0.24].map(z => part(narrow(box(0.07, 0.19, 0.06, x, 0.095, z)), '#6a4a2e'))),
  ];
};

const thing = (parts: () => THREE.BufferGeometry[], reach: number): FeastThing => ({ make: () => mergeGeometries(parts()), reach });

export const FEAST = {
  karnay: thing(karnay, 2.6),
  surnay: thing(surnay, 0.5),
  doira: thing(doira, 0.25),
  qozon: thing(qozon, 0.75),
  kapgir: thing(kapgir, 0.45),
  lagan: thing(lagan, 0.21),
  table: thing(table, 2.05),
  bench: thing(bench, 2),
  arch: thing(arch, 1.75),
  carpet: thing(carpet, 3.1),
  bow: thing(bow, 0.8),
  tobut: thing(tobut, 1.2),
} satisfies Record<string, FeastThing>;
export type FeastKind = keyof typeof FEAST;
