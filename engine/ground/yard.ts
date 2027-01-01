import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRICK, cyl, flat, hash, insideOf, jitter, lathe, length, PLASTER, times, toBox, toSegment } from './kit.ts';
import { box, part } from '../models/models.ts';
import { CELL, cellOrigin, Kind, type Cell, type Road, type Transport } from '../types.ts';

// The things of a Tashkent courtyard. Metres, on the ground in the middle of the thing, face +x, length along z.

const IRON = '#3f4446';
const STEEL = '#70787a';
const WOOD = '#8a6a48';
const RUST = '#8a5234';
const WHITE = '#e6e4da';
const BLUE = '#3d7ba6';
const RED = '#b8453a';
const YELLOW = '#d9ac33';
const GREEN = '#4e7a52';

/** A bar from one point to another. */
function rod(a: number[], b: number[], r: number, css: string, sides = 5) {
  const from = new THREE.Vector3(...(a as [number, number, number]));
  const way = new THREE.Vector3(...(b as [number, number, number])).sub(from);
  const g = new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  return part(g.translate(...from.addScaledVector(way, 0.5).toArray()), css);
}

/** Triangles seen from both sides, unless only one is ever looked at. */
function sheet(points: number[][], faces: number[][], css: string, single = false) {
  const out: number[] = [];
  for (const [a, b, c] of faces) {
    out.push(...points[a], ...points[b], ...points[c]);
    if (!single) out.push(...points[a], ...points[c], ...points[b]);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return part(g, css);
}
/** Thin cloth lets the light through: no side of it is quite in the shade. */
function thin(g: THREE.BufferGeometry) {
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.5, 0.86, n.getZ(i) * 0.5);
  return g;
}
/** A flat four-cornered piece, corners in order. */
const quad = (a: number[], b: number[], c: number[], d: number[], css: string) => sheet([a, b, c, d], [[0, 1, 2], [0, 2, 3]], css);
/** A rectangle that looks at +x. */
const front = (x: number, z: number, y: number, w: number, h: number, css: string) => part(new THREE.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z), css);
const ball = (r: number, x: number, y: number, z: number, css: string, sx = 1, sy = 1, sz = 1) => part(new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z), css);
const bit = (r: number, x: number, y: number, z: number, css: string) => part(new THREE.OctahedronGeometry(r).translate(x, y, z), css);
const tube = (points: number[][], r: number, segments: number, sides: number, css: string) =>
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...(p as [number, number, number])))), segments, r, sides), css);
/** A part on which the material draws bricks or blotches and dust. */
const grainy = (g: THREE.BufferGeometry, grain: number) => g.setAttribute('uv', new THREE.Float32BufferAttribute(times(g.getAttribute('position').count, () => [0, grain]).flat(), 2));
/** The cheapest lump there is: four triangles. */
const chip = (r: number, x: number, y: number, z: number, css: string) => part(new THREE.TetrahedronGeometry(r).translate(x, y, z), css);

// ---------- washing and carpets ----------

const LINES = [-0.66, -0.23, 0.23, 0.66];
/** The height of a line: it sags in the middle. */
const sag = (z: number) => 1.855 - 0.13 * (1 - (z / 2.46) ** 2);

/** Cloth over a line from z0 to z1: it follows the line at the top and waves a little below. */
function cloth(x: number, z0: number, z1: number, drop: number, css: string, from = 0) {
  const points: number[][] = [], faces: number[][] = [];
  for (let i = 0; i <= 4; i++) {
    const z = z0 + ((z1 - z0) * i) / 4, top = sag(z) - from;
    const wave = i % 2 ? 0.06 : -0.015;
    points.push([x, top, z], [x + wave * 0.5, top - drop * 0.5, z], [x + wave, top - drop + (i % 2) * 0.03, z]);
    if (!i) continue;
    for (const k of [0, 1]) {
      const a = (i - 1) * 3 + k;
      faces.push([a, a + 3, a + 4], [a, a + 4, a + 1]);
    }
  }
  return thin(sheet(points, faces, css));
}
/** A garment cut from an outline: z to the side of its middle, y down from the line. */
function garment(x: number, z: number, outline: [number, number][], css: string) {
  const faces = THREE.ShapeUtils.triangulateShape(outline.map(([a, b]) => new THREE.Vector2(a, b)), []);
  return thin(sheet(outline.map(([a, b]) => [x, sag(z + a) - b, z + a]), faces, css));
}
const SHIRT: [number, number][] = [[-0.19, 0], [0.19, 0], [0.42, 0.2], [0.33, 0.33], [0.2, 0.22], [0.2, 0.72], [-0.2, 0.72], [-0.2, 0.22], [-0.33, 0.33], [-0.42, 0.2]];
const TROUSERS: [number, number][] = [[-0.19, 0], [0.19, 0], [0.24, 0.92], [0.07, 0.92], [0, 0.3], [-0.07, 0.92], [-0.24, 0.92]];
const small = (o: [number, number][]) => o.map(([a, b]) => [a * 0.55, b * 0.55] as [number, number]);

const linen = () => {
  const [a, b, c, d] = LINES;
  return [
    ...[-2.46, 2.46].flatMap(z => [
      part(cyl(0.04, 0, 1.87, 0, z, 6), '#56777c'),
      part(box(1.4, 0.05, 0.07, 0, 1.875, z), '#56777c'),
      rod([0, 1.4, z], [0.45, 1.86, z], 0.018, '#56777c', 3),
      rod([0, 1.4, z], [-0.45, 1.86, z], 0.018, '#56777c', 3),
    ]),
    ...LINES.map(x => tube([-2.46, -1.23, 0, 1.23, 2.46].map(z => [x, sag(z), z]), 0.007, 8, 3, '#4a4f52')),
    cloth(a, -2.2, -0.75, 1.15, '#e9e7de'),
    cloth(a, -0.55, 0.0, 0.75, '#c98f9a'),
    garment(a, 0.55, SHIRT, '#c4544a'),
    garment(a, 1.45, SHIRT, '#e4e2d8'),
    cloth(b, -1.9, -1.35, 0.8, '#4f9a96'),
    cloth(b, -1.9, -1.35, 0.1, '#e8e2cd', 0.55),
    garment(b, -0.6, TROUSERS, '#3e5472'),
    cloth(b, 0.1, 1.7, 1.1, '#a9c3d8'),
    garment(c, -1.7, SHIRT, '#d9b344'),
    cloth(c, -1.15, 0.2, 1.2, '#d6cbb6'),
    garment(c, 0.75, small(SHIRT), '#d96d6d'),
    garment(c, 1.25, small(TROUSERS), '#5a86a8'),
    garment(c, 1.75, small(SHIRT), '#7fae6a'),
    cloth(d, -2.0, -1.55, 0.65, '#d98d4a'),
    cloth(d, -1.25, -0.8, 0.65, '#8a6fa8'),
    garment(d, 0.1, TROUSERS, '#4b4f55'),
    cloth(d, 0.7, 2.1, 0.95, '#dfe6e4'),
  ];
};

const rack = () => {
  const red = '#9e2b2b', cream = '#e2cfa3', dark = '#3b2230';
  // The carpet on one side: field, border of two stripes, diamonds.
  const side = (x: number, out: number, low: number) => {
    const layer = (n: number) => x + out * 0.004 * n;
    // Corners go round as seen from -x, so for the other side they are taken backwards.
    const one = (corners: number[][], css: string) => sheet(corners, out > 0 ? [[0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]], css, true);
    const panel = (px: number, z0: number, z1: number, y0: number, y1: number, css: string) => one([[px, y0, z0], [px, y0, z1], [px, y1, z1], [px, y1, z0]], css);
    const diamond = (z: number, y: number, w: number, h: number, css: string, n: number) => one([[layer(n), y - h, z], [layer(n), y, z + w], [layer(n), y + h, z], [layer(n), y, z - w]], css);
    const middle = (low + 1.66) / 2, high = 1.66 - low;
    return [
      panel(layer(0), -1.05, 1.05, low, 1.68, red),
      panel(layer(1), -0.98, 0.98, low + 0.07, 1.63, cream),
      panel(layer(2), -0.89, 0.89, low + 0.15, 1.57, dark),
      panel(layer(3), -0.84, 0.84, low + 0.2, 1.53, red),
      ...[-0.54, 0, 0.54].flatMap(z => [
        diamond(z, middle, z ? 0.2 : 0.28, high * (z ? 0.22 : 0.32), cream, 4),
        diamond(z, middle, z ? 0.13 : 0.19, high * (z ? 0.15 : 0.23), dark, 5),
        diamond(z, middle, 0.06, high * 0.08, YELLOW, 6),
      ]),
      ...times(11, i => diamond(-0.935 + i * 0.187, low + 0.11, 0.035, 0.03, dark, 3)),
      // Fringe.
      ...times(21, i => panel(x, -1.04 + i * 0.104, -1.01 + i * 0.104, low - 0.09, low, cream)),
    ];
  };
  return [
    ...[-1.26, 1.26].flatMap(z => [part(cyl(0.035, 0, 1.68, 0, z, 6), '#3f6a70'), part(box(0.4, 0.05, 0.08, 0, 0.025, z), '#3f6a70')]),
    part(cyl(0.028, -1.3, 1.3, 0, 0, 5, 0.028, true).rotateX(Math.PI / 2).translate(0, 1.66, 0), '#3f6a70'),
    ...side(0.05, 1, 0.42),
    ...side(-0.05, -1, 0.98),
    quad([0.05, 1.68, -1.05], [0.05, 1.68, 1.05], [-0.05, 1.68, 1.05], [-0.05, 1.68, -1.05], red),
  ];
};

// ---------- the children's corner ----------

/** A tube from a to b, painted, with bare rusty lengths where the paint has come off. */
function worn(a: number[], b: number[], r: number, css: string, seed: number) {
  const at = (t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const from = 0.2 + jitter(seed) * 0.5;
  return [rod(a, at(from), r, css), rod(at(from), at(from + 0.09), r, RUST), rod(at(from + 0.09), b, r, css)];
}

const swing = () => [
  ...[-1.45, 1.45].flatMap((z, i) => [
    ...worn([-0.76, 0.015, z], [0, 2.25, z], 0.045, BLUE, i + 1),
    ...worn([0.76, 0.015, z], [0, 2.25, z], 0.045, BLUE, i + 5),
    rod([-0.42, 1.0, z], [0.42, 1.0, z], 0.025, BLUE),
  ]),
  part(cyl(0.05, -1.5, 1.5, 0, 0, 8).rotateX(Math.PI / 2).translate(0, 2.25, 0), YELLOW),
  ...[-0.62, 0.62].flatMap((z, i) => {
    const x = i ? 0.3 : 0; // one of them is left swinging
    const y = i ? 0.55 : 0.48;
    return [
      ...[-0.24, 0.24].map(dz => rod([0, 2.25, z + dz], [x, y, z + dz], 0.012, STEEL, 3)),
      part(box(0.26, 0.05, 0.56, x, y, z), i ? RED : GREEN),
      part(box(0.1, 0.008, 0.2, x + 0.04, y + 0.028, z + 0.08), WOOD),
    ];
  }),
];

const slide = () => {
  const deck = 1.2;
  const posts = [-0.36, 0.36].flatMap(x => [-1.15, -0.5].map(z => [x, z]));
  // The trough: a floor and two raised edges along a curve.
  const way: [z: number, y: number][] = [[-0.5, 1.2], [-0.15, 1.08], [0.75, 0.52], [1.35, 0.3], [1.8, 0.28]];
  const chute = way.slice(1).flatMap(([z, y], i) => {
    const [z0, y0] = way[i];
    return [
      quad([-0.25, y0, z0], [0.25, y0, z0], [0.25, y, z], [-0.25, y, z], '#b9c2c4'),
      ...[-0.25, 0.25].map(x => quad([x, y0 - 0.03, z0], [x, y0 + 0.14, z0], [x, y + 0.14, z], [x, y - 0.03, z], RED)),
    ];
  });
  return [
    ...posts.map(([x, z]) => part(cyl(0.035, 0, 1.85, x, z, 6), YELLOW)),
    part(box(0.78, 0.06, 0.7, 0, deck - 0.03, -0.83), GREEN),
    // A little house roof.
    ...[-1, 1].map(s => quad([0, 2.2, -1.22], [0, 2.2, -0.43], [s * 0.45, 1.82, -0.43], [s * 0.45, 1.82, -1.22], s < 0 ? RED : '#a23c33')),
    ...[-1.18, -0.47].map(z => sheet([[-0.4, 1.85, z], [0.4, 1.85, z], [0, 2.18, z]], [[0, 1, 2]], YELLOW)),
    ...[-0.36, 0.36].map(x => rod([x, 1.55, -1.15], [x, 1.55, -0.5], 0.02, BLUE)),
    // The ladder.
    ...[-0.24, 0.24].map(x => rod([x, 0.012, -1.78], [x, 1.55, -1.12], 0.028, BLUE)),
    ...times(5, i => rod([-0.24, 0.22 + i * 0.23, -1.68 + i * 0.098], [0.24, 0.22 + i * 0.23, -1.68 + i * 0.098], 0.018, STEEL)),
    ...chute,
    part(box(0.06, 0.27, 0.06, 0, 0.135, 1.6), IRON),
    quad([-0.12, 1.11, -0.18], [0.02, 1.11, -0.18], [0.06, 0.56, 0.7], [-0.08, 0.56, 0.7], '#8f9698'),
  ];
};

const sandbox = () => {
  const rim = ['#4f86a6', '#d0a13a', '#5f8a57', '#b5564a'];
  // The cap of the mushroom: radius and height.
  const cap: [number, number][] = [[1.0, 1.84], [0.86, 2.04], [0.55, 2.2], [0.001, 2.3]];
  const dot = (ring: number, a: number) => {
    const [r0, y0] = cap[ring], [r1, y1] = cap[ring + 1];
    const out = new THREE.Vector3(y1 - y0, r0 - r1, 0).normalize();
    const g = new THREE.CircleGeometry(ring ? 0.085 : 0.1, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out));
    return part(g.translate((r0 + r1) / 2 + out.x * 0.03, (y0 + y1) / 2 + out.y * 0.03, 0).rotateY(a), WHITE);
  };
  return [
    ...[-1.23, 1.23].map((z, i) => part(box(2.6, 0.3, 0.14, 0, 0.15, z), rim[i])),
    ...[-1.23, 1.23].map((x, i) => part(box(0.14, 0.3, 2.32, x, 0.15), rim[i + 2])),
    ...[-1, 1].flatMap(x => [-1, 1].map(z => part(box(0.34, 0.04, 0.34, x * 1.13, 0.32, z * 1.13), WOOD))),
    part(flat(new THREE.PlaneGeometry(2.36, 2.36), 0.2), '#d9c08c'),
    ...[[0.7, 0.55, 0.3], [-0.65, 0.3, 0.22], [0.2, -0.75, 0.17]].map(([x, z, r]) => part(new THREE.ConeGeometry(r, r * 0.7, 5).translate(x, 0.2 + r * 0.35, z), '#cfb47c')),
    // A child's bucket and spade.
    part(cyl(0.08, 0.2, 0.38, -0.55, -0.55, 7, 0.11), RED),
    part(box(0.34, 0.03, 0.09, -0.2, 0.22, -0.45), BLUE),
    part(cyl(0.07, 0, 1.95, 0, 0, 8), '#e3d9bd'),
    part(lathe(cap, 12), RED),
    part(flat(new THREE.CircleGeometry(1.0, 12), 0).rotateX(Math.PI).translate(0, 1.84, 0), '#e3d9bd'),
    ...times(5, i => dot(0, (i / 5) * Math.PI * 2)),
    ...times(4, i => dot(1, (i / 4) * Math.PI * 2 + 0.5)),
  ];
};

const ladder = () => {
  // An arch over the children: height of the rails at z.
  const top = (z: number) => 2.17 * Math.sqrt(Math.max(0, 1 - (z / 1.57) ** 2)) ** 0.75;
  const along = times(13, i => -1.57 * Math.cos((i / 12) * Math.PI));
  return [
    ...[-0.445, 0.445].flatMap((x, side) => along.slice(1).map((z, i) => rod([x, top(along[i]), along[i]], [x, top(z), z], 0.032, i === 3 + side * 4 ? RUST : i < 6 ? RED : YELLOW))),
    ...along.slice(1, -1).map((z, i) => rod([-0.445, top(z), z], [0.445, top(z), z], 0.022, i % 2 ? BLUE : GREEN, 4)),
    ...[-1.55, 1.55].flatMap(z => [-0.445, 0.445].map(x => part(cyl(0.06, 0, 0.06, x, z, 4), IRON))),
  ];
};

// ---------- sitting ----------

const domino = () => [
  part(box(0.8, 0.05, 1.8, 0, 0.695), '#6f8f87'),
  ...[-0.75, 0.75].map(z => part(box(0.6, 0.67, 0.07, 0, 0.335, z), IRON)),
  ...[-0.85, 0.85].flatMap(x => [
    part(box(0.29, 0.05, 1.8, x, 0.45), WOOD),
    ...[-0.7, 0.7].map(z => part(box(0.22, 0.43, 0.07, x, 0.215, z), IRON)),
  ]),
  // The game: tiles with a line across, laid end to end.
  ...[[0, -0.3, 0], [0, -0.165, 0], [0, -0.03, 0], [0.055, 0.075, 1], [-0.22, 0.4, 0.5], [0.2, -0.5, 2]].flatMap(([x, z, a]) => [
    part(new THREE.BoxGeometry(0.065, 0.022, 0.128).rotateY(a * 1.57).translate(x, 0.731, z), WHITE),
    part(flat(new THREE.PlaneGeometry(0.055, 0.012), 0).rotateY(a * 1.57).translate(x, 0.743, z), '#222'),
  ]),
  ...[[-0.22, -0.62], [0.24, 0.55], [-0.2, 0.68]].flatMap(([x, z]) => [
    part(lathe([[0.03, 0.72], [0.062, 0.765]], 5).translate(x, 0, z), '#f0eee6'),
    part(lathe([[0.062, 0.765], [0.052, 0.765], [0.03, 0.73]], 5).translate(x, 0, z), '#2f5f9e'),
  ]),
  // A teapot, blue and white.
  part(new THREE.SphereGeometry(0.075, 6, 3).scale(1, 0.55, 1).translate(0.04, 0.73, 0.62), '#2f5f9e'),
  bit(0.022, 0.04, 0.772, 0.62, WHITE),
  rod([0.04, 0.72, 0.68], [0.04, 0.772, 0.76], 0.012, '#2f5f9e', 4),
];

const seat = () => {
  const paint = '#4a7f74';
  const lean = -0.22;
  return [
    ...[-0.75, 0.75].flatMap(z => [
      part(box(0.06, 0.45, 0.06, 0.2, 0.225, z), IRON),
      part(box(0.06, 0.45, 0.06, -0.17, 0.225, z), IRON),
      part(box(0.5, 0.04, 0.06, 0.02, 0.43, z), IRON),
      part(new THREE.BoxGeometry(0.05, 0.5, 0.06).rotateZ(-lean).translate(-0.215, 0.66, z), IRON),
    ]),
    ...[-0.14, 0.02, 0.18].map((x, i) => part(box(0.13, 0.035, 1.8, x + 0.045, 0.468), i === 1 ? '#8f7a5c' : paint)),
    ...[0.66, 0.838].map((y, i) => part(new THREE.BoxGeometry(0.03, 0.125, 1.8).rotateZ(-lean).translate(-0.2 - (y - 0.66) * 0.22, y, 0), i ? paint : '#5d8c80')),
    // Paint worn to the wood where people sit.
    ...[[0.2, -0.45, 0.26], [-0.1, 0.5, 0.34], [0.22, 0.3, 0.16]].map(([x, z, w]) => part(flat(new THREE.PlaneGeometry(0.06, w), 0.487).translate(x, 0, z), WOOD)),
  ];
};

// ---------- flowers ----------

const swan = () => {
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
      return [bit(0.075, x, 0.15 + jitter(i + 7) * 0.06, z, [RED, YELLOW, '#c9579a'][i % 3]), chip(0.1, x + 0.04, 0.08, z, GREEN)];
    }).flat(),
  ];
};

const ROSES = [[0.55, -1.8], [0.6, -0.55], [-0.45, -1.2], [-0.5, 1.9], [0.55, 1.75]];
const garden = () => {
  const fence = ['#4f86a6', WHITE];
  const pickets: [number, number][] = [
    ...[-1.18, 1.18].flatMap(x => times(14, i => [x, -2.48 + i * 0.3815] as [number, number])),
    ...[-2.48, 2.48].flatMap(z => times(5, i => [-0.79 + i * 0.395, z] as [number, number])),
  ];
  return [
    part(flat(new THREE.PlaneGeometry(2.3, 4.9), 0.03), '#54402f'),
    ...pickets.map(([x, z], i) => part(cyl(0.02, 0, 0.45 + (i % 2) * 0.02, x, z, 3, 0.02, true), fence[i % 2])),
    ...[-1.18, 1.18].map(x => part(box(0.03, 0.035, 4.99, x, 0.33), fence[0])),
    ...[-2.48, 2.48].map(z => part(box(2.4, 0.035, 0.03, 0, 0.33, z), fence[0])),
    // The flowers of the roses; the bushes themselves are among the leaves.
    ...ROSES.flatMap(([x, z], n) => times(8, i => bit(0.045 + jitter(i + n) * 0.02, x + Math.cos(i * 2.4) * (0.1 + jitter(i + 40) * 0.2), 0.4 + jitter(i + n * 7) * 0.36, z + Math.sin(i * 2.4) * (0.1 + jitter(i + 40) * 0.2), n % 2 ? '#e58aa0' : '#b8303a'))),
    // A sapling tied to a stake, its trunk whitened.
    part(cyl(0.03, 0, 0.3, 0.05, 0.55, 5), WHITE),
    part(cyl(0.022, 0.3, 0.95, 0.05, 0.55, 5), '#6d533c'),
    part(cyl(0.012, 0, 0.8, 0.13, 0.55, 3, 0.012, true), WOOD),
  ];
};

/** A bush of crossed cards that take their leaves from the crown of a tree in the photographs, see leafMaterial() in scene.ts. */
function bush(x: number, z: number, r: number, from: number, to: number, turn: number) {
  return times(3, i => {
    const g = new THREE.PlaneGeometry(r * 2, to - from).rotateY(turn + (i * Math.PI) / 3).translate(x, (from + to) / 2, z);
    const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
    for (let k = 0; k < p.count; k++) {
      // Lit as one round volume.
      const v = new THREE.Vector3(p.getX(k) - x, (p.getY(k) - from) * 0.8 + 0.1, p.getZ(k) - z).normalize();
      n.setXYZ(k, v.x, v.y, v.z);
      uv.setXY(k, 0.14 + uv.getX(k) * 0.72, 0.42 + uv.getY(k) * 0.56);
    }
    return g;
  });
}
const gardenLeaves = () => mergeGeometries([
  ...ROSES.flatMap(([x, z], i) => bush(x, z, 0.4, 0.04, 0.82, i)),
  // Raihon: low and round.
  ...[[-0.6, -0.1], [-0.55, 0.45], [-0.6, 1.0], [0.05, -2.0], [0.65, 1.05]].flatMap(([x, z], i) => bush(x, z, 0.26, 0.0, 0.42, i)),
  ...bush(0.05, 0.55, 0.34, 0.62, 1.24, 0.5),
]);

// ---------- the far edge ----------

const garage = () => {
  // Light paint: every garage gets a colour of its own from the tints.
  const paint = '#cfd1cb', dim = '#a8aba5', rust = '#8c4f2c';
  return [
    part(box(6, 2.05, 3.14, 0, 1.025), paint),
    // Two slopes of the roof and the gables under them.
    ...[-1, 1].map(s => quad([-3, 2.4, 0], [3, 2.4, 0], [3, 2.05, s * 1.6], [-3, 2.05, s * 1.6], s < 0 ? '#8d8f8a' : '#7d807b')),
    ...[-3, 3].map(x => sheet([[x, 2.05, -1.6], [x, 2.05, 1.6], [x, 2.4, 0]], [[0, 1, 2]], dim)),
    // The gates: two leaves, the gap between them, stiffeners, hinges and the lock.
    ...[-0.71, 0.71].map(z => front(3.002, z, 0.97, 1.36, 1.84, dim)),
    front(3.004, 0, 0.97, 0.035, 1.86, IRON),
    ...[0.3, 1.0, 1.7].flatMap(y => [-1.33, 1.33].map(z => front(3.006, z, y, 0.2, 0.07, IRON))),
    front(3.008, 0, 1.0, 0.3, 0.05, IRON),
    part(box(0.03, 0.13, 0.11, 3.0, 0.93, 0.06), '#33383a'),
    // Rust creeping up from the ground and down from the hinges.
    ...[[-1.1, 0.14, 0.6, 0.24], [-0.5, 0.12, 0.62, 0.14], [0.7, 0.18, 0.9, 0.3], [1.34, 0.75, 0.09, 0.42], [-1.34, 1.5, 0.08, 0.3], [0.35, 1.72, 0.3, 0.1]].map(([z, y, w, h], i) =>
      part(new THREE.CircleGeometry(0.5, 6, i).scale(w, h, 1).rotateY(Math.PI / 2).translate(3.01, y, z), rust)),
    ...[-1, 1].flatMap(s => [
      // Ribs of the iron sheet and rust along the foot.
      ...times(6, i => part(box(0.05, 2.0, 0.02, -2.5 + i, 1.0, s * 1.58), dim)),
      part(new THREE.CircleGeometry(0.5, 7).scale(2.3, 0.3, 1).rotateY(s < 0 ? Math.PI : 0).translate(s * 1.3, 0.16, s * 1.574), rust),
    ]),
  ].map(g => grainy(g, PLASTER));
};

const bins = () => {
  const iron = ['#5f7d6a', '#6c8a77'];
  // A wall of profiled sheet between two points of the ground.
  const corrugated = (x0: number, z0: number, x1: number, z1: number, n: number) => {
    const run = Math.hypot(x1 - x0, z1 - z0);
    const [nx, nz] = [-(z1 - z0) / run, (x1 - x0) / run];
    return times(n, i => {
      const at = (k: number) => [x0 + ((x1 - x0) * k) / n + nx * (k % 2 ? 0.035 : -0.035), z0 + ((z1 - z0) * k) / n + nz * (k % 2 ? 0.035 : -0.035)];
      const [ax, az] = at(i), [bx, bz] = at(i + 1);
      return quad([ax, 0.08, az], [bx, 0.08, bz], [bx, 1.8, bz], [ax, 1.8, az], iron[i % 2]);
    });
  };
  return [
    ...corrugated(-0.965, -2.465, -0.965, 2.465, 18),
    ...[-2.465, 2.465].flatMap(z => corrugated(-0.965, z, 1.0, z, 8)),
    ...[-2.46, 2.46].flatMap(z => [-0.96, 0.96].map(x => part(box(0.08, 1.8, 0.08, x, 0.9, z), IRON))),
    ...[-1.55, 0, 1.55].flatMap((z, i) => {
      const css = ['#3f6f8f', '#4c7a4a', '#3f6f8f'][i];
      return [
        // Wider at the top, as they are.
        part(new THREE.CylinderGeometry(0.71, 0.57, 0.9, 4, 1, true).rotateY(Math.PI / 4).scale(1.0, 1, 1.28).translate(0.1, 0.62, z), css),
        part(new THREE.BoxGeometry(1.06, 0.05, 1.33).rotateZ(i === 1 ? 0.5 : -0.06).translate(i === 1 ? -0.05 : 0.1, i === 1 ? 1.33 : 1.1, z), '#2f3538'),
        ...[-0.38, 0.38].map(dz => part(cyl(0.085, -0.035, 0.035, 0, 0, 5).rotateX(Math.PI / 2).translate(0.45, 0.085, z + dz), '#1d1f20')),
        // Rubbish heaped in the open one.
        ...(i === 1 ? times(6, k => bit(0.2, -0.2 + (k % 3) * 0.3, 1.08 + jitter(k) * 0.08, z - 0.3 + (k % 2) * 0.55, ['#d8d5cb', '#3a3f45', '#b08a5a'][k % 3])) : []),
      ];
    }),
  ];
};

const booth = () => {
  const door = '#66737a';
  return [
    grainy(part(box(3.9, 3.15, 4.9, 0, 1.575), '#a86a4c'), BRICK),
    part(box(4.0, 0.25, 5.0, 0, 3.275), '#8d8a82'),
    // Iron doors with louvres and the sign of high voltage.
    ...[-1.2, 0.7].flatMap(z => [
      part(box(0.05, 2.3, 1.5, 1.97, 1.15, z), door),
      front(1.997, z, 1.15, 0.03, 2.3, '#3d464b'),
      ...[-0.37, 0.37].flatMap(dz => times(5, i => front(1.998, z + dz, 0.3 + i * 0.09, 0.55, 0.04, '#2b3236'))),
      sheet([[2.0, 1.45, z + 0.1], [2.0, 1.45, z + 0.66], [2.0, 1.94, z + 0.38]], [[0, 1, 2]], '#e0b92c'),
      sheet([[2.004, 1.82, z + 0.4], [2.004, 1.65, z + 0.31], [2.004, 1.66, z + 0.39], [2.004, 1.5, z + 0.34], [2.004, 1.63, z + 0.45], [2.004, 1.62, z + 0.38]], [[0, 1, 2], [3, 4, 5]], '#1d1d1d'),
    ]),
    part(box(0.08, 0.6, 0.9, 1.95, 2.7, 1.9), '#3d464b'),
    ...times(4, i => front(1.995, 1.9, 2.5 + i * 0.13, 0.8, 0.05, door)),
  ];
};

const pipe = () => {
  const yellow = '#d8ae2b';
  return [
    ...[-3.42, 3.42].flatMap(z => [
      part(box(0.3, 0.06, 0.16, 0, 0.03, z), '#8d8a82'),
      part(cyl(0.06, 0, 4.45, 0, z, 6, 0.06, true), yellow),
      part(new THREE.SphereGeometry(0.08, 5, 3).translate(0, 4.5, z), yellow),
      part(cyl(0.075, 1.0, 1.06, 0, z, 5, 0.075, true), '#a8892c'),
    ]),
    part(cyl(0.08, -3.42, 3.42, 0, 0, 8, 0.08, true).rotateX(Math.PI / 2).translate(0, 4.52, 0), yellow),
    ...[-1.7, 1.7].map(z => part(cyl(0.1, -0.05, 0.05, 0, 0, 5, 0.1, true).rotateX(Math.PI / 2).translate(0, 4.5, z), '#a8892c')),
    // A valve wheel on one post.
    part(new THREE.TorusGeometry(0.11, 0.018, 3, 6).rotateY(Math.PI / 2).translate(0.13, 1.4, 3.42), RED),
    rod([0, 1.4, 3.42], [0.13, 1.4, 3.42], 0.02, IRON, 4),
  ];
};

export interface YardThing {
  make(): THREE.BufferGeometry;
  /** For the photographs of the trees. */
  leaves?(): THREE.BufferGeometry;
  /** Half of the longer side on the ground, metres. */
  reach: number;
  /** Colours that each one standing is multiplied by, so that a row of them is not a copy. */
  tints?: string[];
}

const thing = (parts: () => THREE.BufferGeometry[], reach: number, more: Partial<YardThing> = {}): YardThing => ({
  make: () => {
    const all = parts();
    // They merge only when all have the same attributes.
    if (all.some(g => g.hasAttribute('uv'))) for (const g of all) if (!g.hasAttribute('uv')) grainy(g, 0);
    return mergeGeometries(all);
  },
  reach,
  ...more,
});

export const YARD = {
  linen: thing(linen, 2.5),
  rack: thing(rack, 1.3),
  swing: thing(swing, 1.5),
  slide: thing(slide, 1.8),
  sandbox: thing(sandbox, 1.3),
  ladder: thing(ladder, 1.6),
  domino: thing(domino, 1),
  seat: thing(seat, 0.9),
  swan: thing(swan, 1.5),
  garage: thing(garage, 3, { tints: ['#b98a6c', '#d9a878', '#9fb0a0', '#93a9bd', '#e6e2d6', '#a47c68', '#b5b9b4'] }),
  bins: thing(bins, 2.5),
  booth: thing(booth, 2.5),
  pipe: thing(pipe, 3.5),
  garden: thing(garden, 2.5, { leaves: gardenLeaves }),
} satisfies Record<string, YardThing>;
export type YardKind = keyof typeof YARD;

// ---------- where they stand ----------

export interface YardPlaced {
  kind: YardKind;
  /** Metres of the city, like the doors given to yards(). */
  x: number;
  z: number;
  /** Degrees, where the face looks. */
  angle: number;
}

/** One courtyard: the staircase doors that open into it and what stands there. */
export interface Courtyard {
  x: number;
  z: number;
  doors: number;
  things: YardPlaced[];
}

/** What is already on the map and not in the cell: parks.json and Transport.things. */
export interface Taken {
  parks?: { p: number[][] }[];
  things?: Transport['things'];
  /** Things of the streets, see street.ts. */
  street?: { x: number; z: number }[];
}

/** Room on the ground, across (the way it faces) and along; metres. */
const SPOT: Record<YardKind, [across: number, along: number]> = {
  linen: [1.45, 5], rack: [0.45, 2.6], swing: [1.6, 3], slide: [0.95, 3.6], sandbox: [2.6, 2.6], ladder: [1.05, 3.25],
  domino: [2, 1.8], seat: [0.6, 1.8], swan: [3, 1.6], garage: [6.05, 3.2], bins: [2, 5], booth: [4, 5], pipe: [0.3, 7.05], garden: [2.4, 5],
};
/** A yard may do without some of these, so that the next one differs; they come back when it would have too little. */
const OPTIONAL: YardKind[] = ['slide', 'ladder', 'swing', 'rack', 'domino', 'swan', 'sandbox'];
/** From a wall to anything, and half of the free strip before a door. */
const WALL = 1.5;
const STRIP = 1;
/** Roads of the next cell may reach over the edge. */
const EDGE = 4;
const SQUARE = 16;
const ACROSS = Math.ceil(CELL / SQUARE);
/** No thing reaches further from its middle than this, so an obstacle is remembered that far around. */
const ROOM = 3.7;

interface Segment { ax: number; az: number; bx: number; bz: number; half: number; soft?: true }
interface Square { segments: Segment[]; points: number[] }
/** A door: the point 2 m before it and the way the wall looks. */
interface Door { x: number; z: number; nx: number; nz: number }
/** The doors of one wall. */
interface Front { x: number; z: number; nx: number; nz: number; from: number; to: number; doors: Door[] }

/**
 * Courtyards of one cell, by steps; key as in cellKey. `doors` (of staircases, others are stepped round): x, z pairs in metres of
 * the city. `mains`: every road that may reach in from outside, see waysAround(): without them things end up on the roads.
 */
export function* plan(cell: Cell, key: string, doors: number[], mains: Road[] = [], taken: Taken = {}): Generator<void, Courtyard[]> {
  const [ox, oz] = cellOrigin(key);
  const near: number[] = [];
  for (let i = 0; i < doors.length; i += 2) {
    const x = doors[i] - ox, z = doors[i + 1] - oz;
    if (x > -10 && z > -10 && x < CELL + 10 && z < CELL + 10) near.push(x, z);
  }

  const houses = cell.buildings.map(b => {
    const rings = [b.p, ...(b.o ?? [])];
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < b.p.length; i += 2) {
      box[0] = Math.min(box[0], b.p[i] / 10);
      box[1] = Math.min(box[1], b.p[i + 1] / 10);
      box[2] = Math.max(box[2], b.p[i] / 10);
      box[3] = Math.max(box[3], b.p[i + 1] / 10);
    }
    return { b, rings, box, yard: b.k === Kind.block && (b.l ?? Math.round(b.h / 30)) >= 3 };
  });

  // Which wall each door belongs to: the one it is 2 m in front of.
  const fronts = new Map<string, Front>();
  const before: Door[] = [];
  const alone: number[] = [];
  for (let n = 0; n < near.length; n += 2) {
    if (n % 64 === 0) yield;
    const x = near[n], z = near[n + 1];
    let found = false;
    for (let h = 0; h < houses.length && !found; h++) {
      const { b, box, yard } = houses[h];
      if (b.k === Kind.house || x < box[0] - 3 || z < box[1] - 3 || x > box[2] + 3 || z > box[3] + 3) continue;
      const p = b.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ax = p[j] / 10, az = p[j + 1] / 10, dx = p[i] / 10 - ax, dz = p[i + 1] / 10 - az;
        const size = length(dx, dz);
        if (size <= 14) continue;
        const t = ((x - ax) * dx + (z - az) * dz) / (size * size);
        const off = ((x - ax) * dz - (z - az) * dx) / size;
        if (t < 0 || t > 1 || Math.abs(Math.abs(off) - 2) > 0.15) continue;
        const s = Math.sign(off);
        const door = { x, z, nx: (s * dz) / size, nz: (-s * dx) / size };
        if (insideOf(houses[h].rings, x, z)) continue;
        before.push(door);
        found = true;
        if (!yard) break;
        const id = `${h} ${j}`;
        let front = fronts.get(id);
        if (!front) fronts.set(id, (front = { x: 0, z: 0, nx: door.nx, nz: door.nz, from: 0, to: 0, doors: [] }));
        front.doors.push(door);
        break;
      }
    }
    if (!found) alone.push(x, z);
  }
  for (const f of fronts.values()) {
    for (const d of f.doors) {
      f.x += d.x / f.doors.length;
      f.z += d.z / f.doors.length;
    }
    const along = f.doors.map(d => (d.z - f.z) * f.nx - (d.x - f.x) * f.nz);
    f.from = Math.min(...along);
    f.to = Math.max(...along);
  }

  // Walls that look into the same space make one yard; the longest wall begins it.
  const left = [...fronts.values()].sort((a, b) => b.doors.length - a.doors.length || a.x - b.x || a.z - b.z);
  const groups: Front[][] = [];
  while (left.length) {
    const seed = left.shift()!;
    const group = [seed];
    for (let i = 0; i < left.length; i++) {
      const f = left[i];
      const dx = f.x - seed.x, dz = f.z - seed.z;
      const ahead = dx * seed.nx + dz * seed.nz, aside = dz * seed.nx - dx * seed.nz;
      const facing = f.nx * seed.nx + f.nz * seed.nz;
      const same = facing > 0.7 ? Math.abs(ahead) < 10 && Math.abs(aside) < 55 : facing < -0.7 ? ahead > 0 && ahead < 60 && Math.abs(aside) < 40 : ahead > -5 && length(dx, dz) < 40;
      if (same || length(dx, dz) < 45) group.push(...left.splice(i--, 1));
    }
    groups.push(group);
  }

  // What is in the way, by squares; only those near a yard are filled.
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
  for (const g of groups) {
    for (const f of g) {
      for (let i = index(f.x - 64), i1 = index(f.x + 64); i <= i1; i++) {
        for (let j = index(f.z - 64), j1 = index(f.z + 64); j <= j1; j++) grid[i * ACROSS + j] ??= { segments: [], points: [] };
      }
    }
  }
  const segment = (ax: number, az: number, bx: number, bz: number, half: number, soft?: true) => {
    const s: Segment = { ax, az, bx, bz, half, soft };
    const r = half + ROOM;
    // Only the squares it really passes near: a long slanting wall has a huge box around it.
    // Most of what reaches in from the squares around does not.
    if (Math.max(ax, bx) < -r || Math.max(az, bz) < -r || Math.min(ax, bx) > CELL + r || Math.min(az, bz) > CELL + r) return;
    const far = r + SQUARE * 0.71;
    for (let i = index(Math.min(ax, bx) - r), i1 = index(Math.max(ax, bx) + r); i <= i1; i++) {
      for (let j = index(Math.min(az, bz) - r), j1 = index(Math.max(az, bz) + r); j <= j1; j++) {
        const q = grid[i * ACROSS + j];
        if (q && toSegment((i + 0.5) * SQUARE, (j + 0.5) * SQUARE, ax, az, bx, bz) <= far) q.segments.push(s);
      }
    }
  };
  const point = (x: number, z: number, r: number) => {
    if (x > -20 && z > -20 && x < CELL + 20 && z < CELL + 20) over(x - r - ROOM, z - r - ROOM, x + r + ROOM, z + r + ROOM, q => q.points.push(x, z, r));
  };
  const line = (p: number[], half: number, closed = false, soft?: true) => {
    for (let i = closed ? 0 : 2, j = closed ? p.length - 2 : 0; i < p.length; j = i, i += 2) segment(p[j] / 10, p[j + 1] / 10, p[i] / 10, p[i + 1] / 10, half, soft);
  };

  yield;
  const roads = [...cell.roads, ...mains];
  // `soft` is what the gas pipe may pass over: ways, not houses or places.
  for (const road of roads) line(road.p, road.w / 20, false, true);
  yield;
  for (const p of cell.pavements) line(p, 1.2, false, true);
  for (const w of cell.waterways) line(w.p, w.w / 20);
  for (const { rings } of houses) for (const r of rings) line(r, WALL, true);
  yield;
  const closed: number[][][] = cell.areas.filter(a => a.k !== 'green').map(a => [a.p, ...(a.o ?? [])]);
  // Parks of the whole city come in.
  for (const park of taken.parks ?? []) closed.push(park.p.map(r => r.map((v, i) => v - (i % 2 ? oz : ox) * 10)));
  const grounds = closed.flatMap(rings => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        box[0] = Math.min(box[0], ring[i] / 10);
        box[1] = Math.min(box[1], ring[i + 1] / 10);
        box[2] = Math.max(box[2], ring[i] / 10);
        box[3] = Math.max(box[3], ring[i + 1] / 10);
      }
    }
    return box[0] < CELL && box[1] < CELL && box[2] > 0 && box[3] > 0 ? [{ rings, box }] : [];
  });
  for (const { rings } of grounds) for (const r of rings) line(r, 0.2, true);
  for (let i = 0; i < cell.parked.length; i += 3) {
    const x = cell.parked[i] / 10, z = cell.parked[i + 1] / 10, a = (cell.parked[i + 2] * Math.PI) / 180;
    const dx = Math.cos(a) * 1.35, dz = Math.sin(a) * 1.35;
    segment(x - dx, z - dz, x + dx, z + dz, 0.95);
  }
  for (const d of before) segment(d.x - d.nx * 2, d.z - d.nz * 2, d.x + d.nx * 4, d.z + d.nz * 4, STRIP);
  for (let i = 0; i < alone.length; i += 2) point(alone[i], alone[i + 1], 2.5);
  for (let i = 0; i < cell.trees.length; i += 2) point(cell.trees[i] / 10, cell.trees[i + 1] / 10, 0.35);
  for (let i = 0; i < cell.lamps.length; i += 3) point(cell.lamps[i] / 10, cell.lamps[i + 1] / 10, 0.4);
  for (const [kind, room] of [['playground', 0], ['bench', 1.2]] as const) {
    const list = taken.things?.[kind] ?? [];
    for (let i = 0; i < list.length; i += 4) point(list[i] - ox, list[i + 1] - oz, room || list[i + 3] / 14 + 1);
  }
  // A kiosk is the biggest of them.
  for (const t of taken.street ?? []) point(t.x - ox, t.z - oz, 1.6);

  /** Whether a rectangle of the ground with its face along (fx, fz) is free. */
  function free(x: number, z: number, fx: number, fz: number, across: number, along: number, above: boolean) {
    const a = across / 2, b = along / 2;
    const reach = length(a, b);
    if (x - reach < EDGE || z - reach < EDGE || x + reach > CELL - EDGE || z + reach > CELL - EDGE) return false;
    const q = grid[index(x) * ACROSS + index(z)];
    if (!q) return false;
    const p = q.points;
    for (let i = 0; i < p.length; i += 3) {
      const dx = p[i] - x, dz = p[i + 1] - z;
      if (length(Math.max(0, Math.abs(dx * fx + dz * fz) - a), Math.max(0, Math.abs(dz * fx - dx * fz) - b)) < p[i + 2]) return false;
    }
    for (const s of q.segments) {
      if (above && s.soft) continue;
      if (toSegment(x, z, s.ax, s.az, s.bx, s.bz) > s.half + reach + 0.05) continue;
      const ax = s.ax - x, az = s.az - z, bx = s.bx - x, bz = s.bz - z;
      if (toBox(ax * fx + az * fz, az * fx - ax * fz, bx * fx + bz * fz, bz * fx - bx * fz, a, b) < s.half + 0.03) return false;
    }
    return true;
  }
  const within = (h: { rings: number[][]; box: number[] }, x: number, z: number) => x > h.box[0] && x < h.box[2] && z > h.box[1] && z < h.box[3] && insideOf(h.rings, x, z);
  /** Stretches of the drives: ends, half width, whether it is a small street. */
  const drives: [ax: number, az: number, bx: number, bz: number, half: number, street: boolean][] = [];
  for (const { p, w, c } of roads) {
    if (c < 2) for (let i = 2; i < p.length; i += 2) drives.push([p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10, w / 20, c === 0]);
  }
  const result: Courtyard[] = [];
  const signatures: { x: number; z: number; list: string }[] = [];
  for (const group of groups) {
    yield;
    const all = group.flatMap(f => f.doors);
    const main = group[0];
    const gx = Math.round((ox + main.x) * 10), gz = Math.round((oz + main.z) * 10);
    let salt = 0;
    const random = () => hash(gx, gz, salt++);
    // The middle of the space: between facing walls, else some steps from the doors.
    const facing = group.find(f => f.nx * main.nx + f.nz * main.nz < -0.7);
    const gap = facing ? (facing.x - main.x) * main.nx + (facing.z - main.z) * main.nz : 26;
    const out = Math.max(5, Math.min(18, gap / 2));
    const mid = { x: main.x + main.nx * out, z: main.z + main.nz * out };
    const tx = -main.nz, tz = main.nx;
    const things: YardPlaced[] = [];
    const count = (kind: YardKind) => things.filter(t => t.kind === kind).length;

    // Walls round the yard, four numbers each.
    const walls: number[] = [];
    const round = (h: { box: number[] }) => h.box[0] < mid.x + 70 && h.box[2] > mid.x - 70 && h.box[1] < mid.z + 70 && h.box[3] > mid.z - 70;
    // Nothing of the yard stands further off, so the rest of the cell is not asked about.
    const walled = houses.filter(round);
    const local = [...walled, ...grounds.filter(round)];
    const covered = (x: number, z: number) => local.some(h => within(h, x, z));
    for (const h of walled) {
      const p = h.b.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) walls.push(p[j] / 10, p[j + 1] / 10, p[i] / 10, p[i + 1] / 10);
    }
    /** No house between the door and the place: then it is the same yard. */
    function seen(d: Door, x: number, z: number) {
      const ax = d.x, az = d.z, ux = x - ax, uz = z - az;
      if (ux * ux + uz * uz > 4900) return false;
      for (let i = 0; i < walls.length; i += 4) {
        const cx = walls[i] - ax, cz = walls[i + 1] - az, ex = walls[i + 2] - ax, ez = walls[i + 3] - az;
        if (ux * cz - uz * cx > 0 === ux * ez - uz * ex > 0) continue;
        const wx = ex - cx, wz = ez - cz;
        if (wx * -cz - wz * -cx > 0 !== wx * (uz - cz) - wz * (ux - cx) > 0) return false;
      }
      return true;
    }
    // Three doors are enough to ask: trying all of a long house costs much and finds little more.
    const lookout = [all[0], all[all.length >> 1], all[all.length - 1]];
    const fits = (kind: YardKind, x: number, z: number, fx: number, fz: number, from: Door[] = lookout) => {
      const [across, along] = SPOT[kind];
      return free(x, z, fx, fz, across, along, false) && !covered(x, z) && from.some(d => seen(d, x, z));
    };
    const stand = (kind: YardKind, x: number, z: number, fx: number, fz: number) => {
      const [a, b] = [SPOT[kind][0] / 2, SPOT[kind][1] / 2];
      const corner = (u: number, v: number) => [x + u * fx - v * fz, z + u * fz + v * fx];
      const corners = [corner(a, b), corner(-a, b), corner(-a, -b), corner(a, -b)];
      // The next things keep a step away; the spine keeps small ones from landing inside a big one.
      const spine = Math.abs(a - b), narrow = Math.min(a, b);
      const [sx, sz] = a > b ? [fx * spine, fz * spine] : [-fz * spine, fx * spine];
      segment(x - sx, z - sz, x + sx, z + sz, narrow);
      for (let i = 0; i < 4; i++) segment(corners[i][0], corners[i][1], corners[(i + 1) % 4][0], corners[(i + 1) % 4][1], 0.4);
      things.push({ kind, x: ox + x, z: oz + z, angle: Math.round((Math.atan2(fz, fx) * 1800) / Math.PI) / 10 });
    };
    /** The nearest free place around a wish, turned along the yard one way or the other. */
    const around = (kind: YardKind, x: number, z: number, radius: number) => {
      const turn = random() < 0.5;
      for (let r = 0; r <= radius; r += 2.5) {
        const steps = Math.max(1, Math.round((r * Math.PI * 2) / 3.5));
        const start = random() * Math.PI * 2;
        for (let i = 0; i < steps; i++) {
          const a = start + (i / steps) * Math.PI * 2;
          const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
          for (let k = 0; k < 2; k++) {
            const flip = (k === 0) === turn;
            const fx = flip ? main.nx : tx, fz = flip ? main.nz : tz;
            if (!fits(kind, px, pz, fx, fz)) continue;
            stand(kind, px, pz, fx, fz);
            return true;
          }
        }
      }
      return false;
    };

    // Seats by the doors, backs to the wall.
    let seats = 0;
    for (const d of all) {
      if (seats >= 4 || random() > 0.6) continue;
      const side = random() < 0.5 ? 1 : -1;
      for (const s of [side, -side]) {
        const x = d.x - d.nz * s * 2.45, z = d.z + d.nx * s * 2.45;
        if (!fits('seat', x, z, d.nx, d.nz, [d])) continue;
        stand('seat', x, z, d.nx, d.nz);
        seats++;
        break;
      }
    }
    // Front gardens under the windows between the doors.
    for (const d of all) {
      for (const s of [1, -1]) {
        if (count('garden') >= 3 || random() > 0.5) continue;
        for (const step of [7, 10.5, 4.8]) {
          const x = d.x - d.nz * s * step + d.nx * 0.8, z = d.z + d.nx * s * step + d.nz * 0.8;
          if (!fits('garden', x, z, d.nx, d.nz, [d])) continue;
          stand('garden', x, z, d.nx, d.nz);
          break;
        }
      }
    }

    if (all.length < 3) {
      if (!things.length) continue;
      result.push({ x: ox + mid.x, z: oz + mid.z, doors: all.length, things });
      continue;
    }

    // Garages, bins, the booth and the pipe stand by the way in.
    // Looked for only if something is wanted there: most of the work of a yard is here.
    type Way = [x: number, z: number, ux: number, uz: number, half: number, street: boolean];
    let found: Way[] | undefined;
    const nearWays = () => {
      if (found) return found;
      const ways: Way[] = [];
      for (let n = 0; n < drives.length; n++) {
        const d = drives[n];
        const ax = d[0], az = d[1], bx = d[2], bz = d[3];
        // By the sides of its box first: nearly all roads are far off.
        if ((ax < mid.x - 55 && bx < mid.x - 55) || (ax > mid.x + 55 && bx > mid.x + 55) || (az < mid.z - 55 && bz < mid.z - 55) || (az > mid.z + 55 && bz > mid.z + 55)) continue;
        const half = d[4], street = d[5];
        const size = length(bx - ax, bz - az);
        for (let at = 1; at < size; at += 3) {
          const x = ax + ((bx - ax) * at) / size, z = az + ((bz - az) * at) / size;
          if (length(x - mid.x, z - mid.z) < 55) ways.push([x, z, (bx - ax) / size, (bz - az) / size, half, street]);
        }
      }
      const off = (w: Way) => (w[0] - mid.x) ** 2 + (w[1] - mid.z) ** 2;
      return (found = ways.sort((a, b) => off(a) - off(b)));
    };
    const byWay = (kind: YardKind, rows: number, least: number) => {
      for (const [x, z, ux, uz, half] of nearWays()) {
        for (const s of [1, -1]) {
          // Face to the road, a little off it.
          const fx = uz * s, fz = -ux * s;
          const off = half + SPOT[kind][0] / 2 + 0.3;
          const row: [number, number][] = [];
          for (let i = 0; i < rows; i++) {
            const px = x - fx * off + ux * i * (SPOT[kind][1] + 0.12), pz = z - fz * off + uz * i * (SPOT[kind][1] + 0.12);
            if (!fits(kind, px, pz, fx, fz)) break;
            row.push([px, pz]);
          }
          if (row.length < least) continue;
          for (const [px, pz] of row) stand(kind, px, pz, fx, fz);
          return true;
        }
      }
      return false;
    };
    if (random() < 0.55) byWay('garage', 3 + Math.floor(random() * 4), 3);
    if (random() < 0.8) byWay('bins', 1, 1);
    if (random() < 0.25) byWay('booth', 1, 1);
    if (random() < 0.4) {
      for (const [x, z, ux, uz, half, street] of nearWays()) {
        // The posts stand clear of the way and of all else; the pipe itself crosses it.
        if (!street || half > 2.9) continue;
        const posts = [-3.42, 3.42].map(v => [x - v * uz, z + v * ux]);
        if (!posts.every(([px, pz]) => free(px, pz, ux, uz, 0.35, 0.3, false) && !covered(px, pz))) continue;
        if (!free(x, z, ux, uz, ...SPOT.pipe, true) || !lookout.some(d => seen(d, x, z))) continue;
        for (const [px, pz] of posts) segment(px - ux * 0.15, pz - uz * 0.15, px + ux * 0.15, pz + uz * 0.15, 0.5);
        things.push({ kind: 'pipe', x: ox + x, z: oz + z, angle: Math.round((Math.atan2(uz, ux) * 1800) / Math.PI) / 10 });
        break;
      }
    }

    // The children's things together in the middle, grown-ups' beside them.
    const skip = new Set<YardKind>();
    for (let i = 0; i < 2; i++) skip.add(OPTIONAL[Math.floor(random() * OPTIONAL.length)]);
    const end = (s: number) => {
      const at = (s > 0 ? main.to : main.from) + s * 8;
      return [main.x + tx * at + main.nx * 6, main.z + tz * at + main.nz * 6] as const;
    };
    const side = random() < 0.5 ? 1 : -1;
    const wishes: [YardKind, number, number][] = [
      ['swing', mid.x, mid.z],
      ['sandbox', mid.x + tx * 4 * side, mid.z + tz * 4 * side],
      ['slide', mid.x - tx * 4 * side, mid.z - tz * 4 * side],
      ['ladder', mid.x + tx * 8 * side, mid.z + tz * 8 * side],
      ['domino', mid.x - tx * 11 * side, mid.z - tz * 11 * side],
      ['linen', ...end(side)],
      ['rack', ...end(-side)],
    ];
    if (random() < 0.45) wishes.push(['swan', main.doors[0].x + main.nx * 5, main.doors[0].z + main.nz * 5]);
    const skipped: typeof wishes = [];
    for (const wish of wishes) {
      if (skip.has(wish[0])) skipped.push(wish);
      else around(...wish, 18);
    }
    const kinds = () => new Set(things.map(t => t.kind)).size;
    for (const wish of skipped) if (kinds() < 6) around(...wish, 18);
    // A small or crowded yard: whatever still finds a place.
    for (const kind of ['seat', 'rack', 'domino', 'sandbox', 'linen', 'swing', 'garden'] as const) if (kinds() < 5 && !count(kind)) around(kind, mid.x, mid.z, 30);

    // Not the same set as the yard next door.
    const list = () => things.map(t => t.kind).sort().join();
    const now = list();
    if (signatures.some(s => s.list === now && length(s.x - mid.x, s.z - mid.z) < 120)) {
      const extra = skipped.find(w => !count(w[0]));
      if (!extra || !around(...extra, 18)) {
        const spare = things.findIndex((t, i) => things.findIndex(o => o.kind === t.kind) !== i);
        if (spare >= 0) things.splice(spare, 1);
        else around('seat', mid.x, mid.z, 30);
      }
    }
    if (!things.length) continue;
    signatures.push({ x: mid.x, z: mid.z, list: list() });
    result.push({ x: ox + mid.x, z: oz + mid.z, doors: all.length, things });
  }
  return result;
}

/** The things of all courtyards of one cell, see plan(). */
export function* yards(...where: Parameters<typeof plan>): Generator<void, YardPlaced[]> {
  return (yield* plan(...where)).flatMap(y => y.things);
}
