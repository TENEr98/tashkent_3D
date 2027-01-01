import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { photo } from '../models/assets.ts';

/** The set called «Пахта», cotton in flower: cobalt, white bolls and gold. Every home in Tashkent has it. */

/** Rows of textures/pakhta.webp counted from its top, as shares: the bolls are between BLUE and STEM. */
const BLUE = 0.3;
const WHITE = 0.566;
const STEM = 0.77;
const LINE = 0.912;
const GOLD = 0.016;

let glaze: THREE.MeshStandardMaterial | undefined;
export const china = () => (glaze ??= new THREE.MeshStandardMaterial({ name: 'china', map: photo('pakhta.webp'), roughness: 0.12 }));

/** What is turned on a potter's wheel: radius, height and row of the picture, along the outside from below. White has no picture. */
function thrown(rings: number[][], segments: number) {
  const shape = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const row = rings[i % rings.length][2];
    uv.setXY(i, row === undefined ? 0.5 : uv.getX(i), 1 - (row ?? WHITE));
  }
  return shape;
}

/** The highest point of a bowl over its middle, and the foot under it. */
export const RIM = 0.0287;
export const FOOT = 0.022;
const BOWL = [
  [0, -0.022, 0.95], [0.021, -0.022, 0.95], [0.022, -0.015, LINE], [0.024, -0.012, LINE], [0.0265, -0.0095, 0.66], [0.04, 0.004, 0.56], [0.047, 0.018, 0.44], [0.0492, 0.0252, 0.375],
  [0.0492, 0.0252, 0.01], [0.05, 0.028, GOLD], [0.0487, RIM, GOLD], [0.0487, RIM], [0.0475, 0.0265], [0.037, 0.006], [0.02, -0.01], [0, -0.012],
];
/** A tea bowl, its middle at the origin. `tea`: with some in it, for those who are too far to see its level. */
export function bowl(segments: number, tea = false) {
  const shape = thrown(BOWL, segments);
  if (!tea) return shape;
  const round = new THREE.CircleGeometry(0.0385, segments).rotateX(-Math.PI / 2).translate(0, 0.009, 0);
  round.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: round.getAttribute('position').count }, () => [0.5, 1 - LINE]).flat(), 2));
  return mergeGeometries([shape, round]);
}

/** The end of the spout, where tea leaves it. The teapot stands on the origin, its spout looks along +x. */
export const SPOUT = [0.158, 0.144, 0] as const;
const BODY = [
  [0, 0, 0.98], [0.047, 0, 0.97], [0.05, 0.002, 0.96], [0.049, 0.008, 0.93], [0.055, 0.014, LINE], [0.063, 0.02, 0.86], [0.074, 0.032, STEM], [0.0835, 0.05, 0.69], [0.0885, 0.07, 0.6], [0.0875, 0.088, 0.51],
  [0.081, 0.105, 0.42], [0.069, 0.119, 0.34], [0.06, 0.1245, BLUE], [0.06, 0.1245, GOLD], [0.0615, 0.1265, GOLD], [0.0605, 0.129, GOLD], [0.0605, 0.129, BLUE], [0.05, 0.137, 0.25], [0.034, 0.1455, 0.2], [0.02, 0.151, 0.15], [0.0125, 0.1555, 0.12],
  [0.0118, 0.16, 0.1], [0.0165, 0.167, 0.08], [0.0155, 0.174, 0.05], [0.0155, 0.174, GOLD], [0.008, 0.179, GOLD], [0, 0.18, GOLD],
];
/** Middle of the bar and its thickness. grips.handle of models/people/near/moves.json closes round this very bar. */
const HANDLE = [[-0.066, 0.032, 0.01], [-0.082, 0.034, 0.0095], [-0.108, 0.039, 0.0092], [-0.126, 0.053, 0.0092], [-0.134, 0.07, 0.0092], [-0.136, 0.082, 0.0092], [-0.133, 0.094, 0.0092], [-0.124, 0.105, 0.0092], [-0.108, 0.114, 0.0092], [-0.088, 0.119, 0.0095], [-0.062, 0.1195, 0.0105]];
const NECK = [[0.07, 0.042, 0.0185], [0.093, 0.056, 0.016], [0.112, 0.08, 0.0132], [0.127, 0.106, 0.011], [0.142, 0.13, 0.0095], [0.158, 0.144, 0.009]];

/** A bent bar in the plane of the spout, blue all over. */
function bar(points: number[][], around: number, along: number, gold = false) {
  const middle = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const thick = new THREE.CatmullRomCurve3(points.map(([, , r], i) => new THREE.Vector3(i, r, 0)));
  const shape = new THREE.TubeGeometry(middle, along, 1, around);
  const [position, normal, uv] = ['position', 'normal', 'uv'].map(name => shape.getAttribute(name));
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (around + 1)) / along;
    const at = middle.getPointAt(t);
    const r = thick.getPoint(middle.getUtoTmapping(t, 0)).y;
    position.setXYZ(i, at.x + normal.getX(i) * r, at.y + normal.getY(i) * r, normal.getZ(i) * r);
    uv.setXY(i, 0.5, 1 - (gold && t > 0.97 ? GOLD : BLUE));
  }
  return shape;
}
export const teapot = () => mergeGeometries([thrown(BODY, 48), bar(NECK, 16, 20, true), bar(HANDLE, 12, 28)]);
