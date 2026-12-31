import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Stock, Thing } from '../types.ts';

// Everything here is one metre per unit and faces +x.

interface Look {
  /** Takes the colour of the instance: car paint, clothes. */
  paint?: boolean;
  /** How far the vertex swings when walking: 1 at the foot of one leg, -1 at the other. */
  swing?: (y: number) => number;
}
export function part(geometry: THREE.BufferGeometry, css: string, { paint = false, swing }: Look = {}) {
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
export const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z);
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
  mergeGeometries([side, -side].flatMap(z => [part(box(0.08, 0.2, 0.42, front, y, z), '#fff3cf'), part(box(0.08, 0.16, 0.42, -front, y, z), '#a81710')]));
/** Brake lights, over the tail lamps; there is a third one behind the rear window. */
export const brakes = (front: number, side: number, y: number) =>
  mergeGeometries([side, -side].map(z => part(box(0.1, 0.13, 0.36, -front, y, z), '#ff2a18')).concat(part(box(0.06, 0.05, 0.5, -front * 0.72, y + 0.5), '#ff2a18')));
/** Amber lamps at both ends of one side: the right one when `side` is positive. */
export const indicators = (front: number, side: number, y: number) => mergeGeometries([front, -front].map(x => part(box(0.12, 0.12, 0.2, x, y, side), '#ff9a1a')));
/** What the headlights make visible in the air before them: open cones, v along them for a picture that fades. */
export const cones = (front: number, side: number, y: number) =>
  mergeGeometries([side, -side].map(z => new THREE.CylinderGeometry(0.1, 0.75, 9, 16, 1, true).translate(0, -4.5, 0).rotateZ(Math.PI / 2 - 0.01).translate(front, y, z)));

type Corner = [number, number, number];
/**
 * Lamps of the cars made for this city: x, height and side of the corners of each lit patch, as their scripts in scripts/models
 * print them. front: the glass before each reflector; tail: the red cells; third: the brake light behind the rear window;
 * cones: how far ahead, to the side and up they begin.
 */
export const OWN = {
  cobalt: {
    front: [
      [[1.822, 0.731, 0.804], [1.829, 0.783, 0.781], [1.858, 0.823, 0.748], [1.924, 0.827, 0.714], [1.988, 0.793, 0.692], [2.024, 0.74, 0.688], [2.024, 0.684, 0.708], [1.989, 0.649, 0.746], [1.929, 0.647, 0.782], [1.862, 0.678, 0.804]],
      [[2.026, 0.708, 0.699], [2.025, 0.731, 0.69], [2.036, 0.745, 0.673], [2.052, 0.746, 0.655], [2.069, 0.733, 0.64], [2.08, 0.709, 0.638], [2.081, 0.687, 0.646], [2.071, 0.672, 0.663], [2.055, 0.672, 0.682], [2.037, 0.686, 0.696]],
    ],
    tail: [
      [[-2.043, 1.053, 0.658], [-1.89, 1.054, 0.741], [-1.929, 0.993, 0.757], [-2.076, 0.992, 0.656]],
      [[-2.122, 0.866, 0.622], [-1.998, 0.866, 0.755], [-2.028, 0.798, 0.746], [-2.139, 0.798, 0.601]],
    ],
    third: [-1.56, 1.17],
    cones: [2, 0.74, 0.74],
  },
  gentra: {
    front: [
      [[2.045, 0.679, 0.602], [2.03, 0.711, 0.576], [2.025, 0.728, 0.545], [2.046, 0.721, 0.529], [2.076, 0.695, 0.525], [2.095, 0.662, 0.536], [2.099, 0.638, 0.561], [2.087, 0.632, 0.589], [2.066, 0.648, 0.606]],
    ],
    tail: [
      [[-1.879, 0.923, 0.737], [-1.878, 0.931, 0.732], [-1.939, 0.869, 0.741], [-1.942, 0.816, 0.754]],
      [[-1.878, 0.931, 0.732], [-1.877, 0.94, 0.726], [-1.933, 0.924, 0.718], [-1.939, 0.869, 0.741]],
      [[-1.877, 0.94, 0.726], [-1.876, 0.948, 0.719], [-1.916, 0.981, 0.653], [-1.933, 0.924, 0.718]],
      [[-1.942, 0.816, 0.754], [-1.939, 0.869, 0.741], [-1.994, 0.826, 0.726], [-1.998, 0.754, 0.737]],
      [[-1.939, 0.869, 0.741], [-1.933, 0.924, 0.718], [-1.986, 0.9, 0.706], [-1.994, 0.826, 0.726]],
      [[-1.933, 0.924, 0.718], [-1.916, 0.981, 0.653], [-1.96, 0.978, 0.639], [-1.986, 0.9, 0.706]],
      [[-1.998, 0.754, 0.737], [-1.994, 0.826, 0.726], [-2.038, 0.819, 0.694], [-2.044, 0.745, 0.703]],
      [[-1.994, 0.826, 0.726], [-1.986, 0.9, 0.706], [-2.029, 0.894, 0.677], [-2.038, 0.819, 0.694]],
      [[-1.986, 0.9, 0.706], [-1.96, 0.978, 0.639], [-1.996, 0.975, 0.622], [-2.029, 0.894, 0.677]],
      [[-2.044, 0.745, 0.703], [-2.041, 0.788, 0.698], [-2.091, 0.788, 0.633], [-2.096, 0.737, 0.637]],
      [[-2.096, 0.737, 0.637], [-2.091, 0.788, 0.633], [-2.124, 0.749, 0.564], [-2.126, 0.729, 0.565]],
    ],
    third: [-1.62, 1.075],
    cones: [2.05, 0.56, 0.67],
  },
  onix: {
    front: [
      [[1.766, 0.747, 0.74], [1.764, 0.764, 0.732], [1.771, 0.775, 0.72], [1.791, 0.788, 0.695], [1.891, 0.762, 0.612], [1.923, 0.734, 0.601], [1.94, 0.713, 0.601], [1.948, 0.689, 0.615], [1.946, 0.666, 0.638], [1.933, 0.659, 0.659], [1.844, 0.665, 0.733], [1.822, 0.673, 0.744], [1.78, 0.716, 0.749]],
    ],
    tail: [
      [[-2.103, 0.977, 0.568], [-2.024, 0.982, 0.663], [-2.018, 0.97, 0.672], [-2.107, 0.964, 0.566]],
      [[-2.024, 0.982, 0.663], [-1.998, 0.989, 0.678], [-1.976, 1.01, 0.68], [-1.953, 1.011, 0.69], [-1.931, 0.969, 0.719], [-2.018, 0.97, 0.672]],
      [[-2.109, 0.955, 0.566], [-2.018, 0.954, 0.677], [-2.04, 0.938, 0.662], [-2.111, 0.942, 0.565]],
      [[-2.018, 0.954, 0.677], [-2, 0.949, 0.69], [-1.94, 0.897, 0.731], [-1.99, 0.897, 0.701], [-2.029, 0.931, 0.673], [-2.04, 0.938, 0.662]],
      [[-2.113, 0.984, 0.546], [-2.167, 0.978, 0.37], [-2.167, 0.967, 0.377], [-2.116, 0.972, 0.547]],
      [[-2.136, 0.961, 0.502], [-2.166, 0.958, 0.383], [-2.165, 0.948, 0.389], [-2.15, 0.946, 0.46]],
      [[-2.136, 0.961, 0.502], [-2.15, 0.946, 0.46], [-2.143, 0.918, 0.489], [-2.127, 0.917, 0.534]],
    ],
    third: [-1.682, 1.108],
    cones: [1.849, 0.69, 0.73],
  },
  onixPremier: {
    front: [
      [[1.821, 0.734, 0.712], [1.821, 0.76, 0.692], [1.833, 0.772, 0.67], [1.851, 0.761, 0.661], [1.867, 0.734, 0.669], [1.87, 0.706, 0.69], [1.856, 0.694, 0.711], [1.835, 0.706, 0.72]],
      [[1.929, 0.749, 0.577], [1.982, 0.736, 0.517], [2.029, 0.687, 0.493], [2.02, 0.675, 0.524], [1.952, 0.69, 0.608], [1.937, 0.704, 0.615], [1.926, 0.719, 0.613]],
      [[1.951, 0.679, 0.621], [1.889, 0.674, 0.693], [1.88, 0.685, 0.695], [1.925, 0.685, 0.647]],
      [[1.889, 0.674, 0.693], [1.785, 0.686, 0.759], [1.823, 0.699, 0.733], [1.88, 0.685, 0.695]],
      [[1.785, 0.686, 0.759], [1.731, 0.706, 0.775], [1.761, 0.73, 0.752], [1.823, 0.699, 0.733]],
      [[1.731, 0.706, 0.775], [1.645, 0.757, 0.78], [1.711, 0.772, 0.753], [1.761, 0.73, 0.752]],
      [[1.645, 0.757, 0.78], [1.581, 0.804, 0.771], [1.675, 0.8, 0.752], [1.711, 0.772, 0.753]],
    ],
    tail: [
      [[-2.103, 0.977, 0.568], [-2.024, 0.982, 0.663], [-2.018, 0.97, 0.672], [-2.107, 0.964, 0.566]],
      [[-2.024, 0.982, 0.663], [-1.998, 0.989, 0.678], [-1.976, 1.01, 0.68], [-1.953, 1.011, 0.69], [-1.931, 0.969, 0.719], [-2.018, 0.97, 0.672]],
      [[-2.109, 0.955, 0.566], [-2.018, 0.954, 0.677], [-2.04, 0.938, 0.662], [-2.111, 0.942, 0.565]],
      [[-2.018, 0.954, 0.677], [-2, 0.949, 0.69], [-1.94, 0.897, 0.731], [-1.99, 0.897, 0.701], [-2.029, 0.931, 0.673], [-2.04, 0.938, 0.662]],
      [[-2.113, 0.984, 0.546], [-2.167, 0.978, 0.37], [-2.167, 0.967, 0.377], [-2.116, 0.972, 0.547]],
      [[-2.136, 0.961, 0.502], [-2.166, 0.958, 0.383], [-2.165, 0.948, 0.389], [-2.15, 0.946, 0.46]],
      [[-2.136, 0.961, 0.502], [-2.15, 0.946, 0.46], [-2.143, 0.918, 0.489], [-2.127, 0.917, 0.534]],
    ],
    third: [-1.682, 1.108],
    cones: [1.849, 0.69, 0.73],
  },
  spark: {
    front: [
      [[1.516, 0.746, 0.63], [1.516, 0.786, 0.616], [1.537, 0.813, 0.586], [1.57, 0.815, 0.553], [1.605, 0.79, 0.528], [1.624, 0.749, 0.521], [1.622, 0.707, 0.535], [1.604, 0.681, 0.566], [1.574, 0.68, 0.6], [1.539, 0.706, 0.625]],
    ],
    tail: [
      [[-1.589, 1.005, 0.652], [-1.603, 1.006, 0.631], [-1.588, 1.064, 0.618], [-1.583, 1.051, 0.625], [-1.584, 1.025, 0.642]],
      [[-1.603, 1.006, 0.631], [-1.613, 1.006, 0.608], [-1.597, 1.083, 0.585], [-1.594, 1.078, 0.601], [-1.588, 1.064, 0.618]],
      [[-1.613, 1.006, 0.608], [-1.626, 1.005, 0.582], [-1.608, 1.083, 0.553], [-1.602, 1.085, 0.569], [-1.597, 1.083, 0.585]],
      [[-1.626, 1.005, 0.582], [-1.642, 1.004, 0.552], [-1.625, 1.069, 0.525], [-1.615, 1.078, 0.538], [-1.608, 1.083, 0.553]],
      [[-1.642, 1.004, 0.552], [-1.659, 1.001, 0.521], [-1.654, 1.026, 0.514], [-1.636, 1.054, 0.515], [-1.625, 1.069, 0.525]],
    ],
    third: [-1.48, 1.366],
    cones: [1.6, 0.57, 0.745],
  },
  tracker: {
    front: [
      [[1.865, 0.871, 0.709], [1.895, 0.83, 0.697], [1.894, 0.813, 0.711], [1.86, 0.813, 0.751], [1.812, 0.82, 0.789], [1.783, 0.84, 0.801], [1.761, 0.87, 0.803]],
      [[1.985, 0.78, 0.594], [1.846, 0.791, 0.777], [1.865, 0.801, 0.753], [1.978, 0.786, 0.602]],
      [[1.846, 0.791, 0.777], [1.77, 0.815, 0.82], [1.786, 0.82, 0.808], [1.865, 0.801, 0.753]],
      [[1.77, 0.815, 0.82], [1.707, 0.876, 0.832], [1.725, 0.876, 0.823], [1.786, 0.82, 0.808]],
      [[2.0, 0.793, 0.559], [1.933, 0.814, 0.655], [1.94, 0.825, 0.636], [1.996, 0.799, 0.561]],
      [[1.933, 0.814, 0.655], [1.883, 0.868, 0.689], [1.892, 0.87, 0.675], [1.94, 0.825, 0.636]],
    ],
    tail: [
      [[-1.646, 1.1, 0.821], [-1.738, 1.098, 0.804], [-1.74, 1.12, 0.791], [-1.655, 1.106, 0.817]],
      [[-1.738, 1.098, 0.804], [-1.809, 1.097, 0.785], [-1.801, 1.159, 0.749], [-1.74, 1.12, 0.791]],
      [[-1.809, 1.097, 0.785], [-1.87, 1.096, 0.757], [-1.847, 1.193, 0.703], [-1.801, 1.159, 0.749]],
      [[-1.87, 1.096, 0.757], [-1.906, 1.094, 0.71], [-1.869, 1.193, 0.665], [-1.847, 1.193, 0.703]],
      [[-1.906, 1.094, 0.71], [-1.921, 1.092, 0.661], [-1.894, 1.187, 0.609], [-1.869, 1.193, 0.665]],
      [[-1.93, 1.092, 0.636], [-1.965, 1.092, 0.576], [-1.935, 1.182, 0.52], [-1.91, 1.184, 0.579]],
      [[-1.965, 1.092, 0.576], [-2.002, 1.093, 0.503], [-1.958, 1.179, 0.451], [-1.935, 1.182, 0.52]],
      [[-2.002, 1.093, 0.503], [-1.99, 1.153, 0.422], [-1.987, 1.156, 0.425], [-1.958, 1.179, 0.451]],
    ],
    third: [-1.83, 1.446],
    cones: [1.9, 0.74, 0.82],
  },
  matiz: {
    front: [[[1.543, 0.783, 0.41], [1.586, 0.738, 0.397], [1.622, 0.696, 0.411], [1.642, 0.667, 0.448], [1.64, 0.659, 0.499], [1.617, 0.675, 0.549], [1.579, 0.709, 0.586], [1.536, 0.754, 0.599], [1.5, 0.796, 0.585], [1.48, 0.825, 0.547], [1.482, 0.833, 0.497], [1.505, 0.817, 0.446]]],
    tail: [[[-1.626, 0.868, 0.555], [-1.606, 0.912, 0.563], [-1.58, 0.942, 0.589], [-1.552, 0.949, 0.626], [-1.539, 0.931, 0.655], [-1.536, 0.892, 0.685], [-1.543, 0.844, 0.701], [-1.563, 0.805, 0.692], [-1.599, 0.787, 0.661], [-1.624, 0.793, 0.61], [-1.631, 0.823, 0.571]]],
    third: [-1.57, 1.04],
    cones: [1.6, 0.5, 0.73],
  },
  matizBest: {
    front: [[[1.543, 0.783, 0.41], [1.586, 0.738, 0.397], [1.622, 0.696, 0.411], [1.642, 0.667, 0.448], [1.64, 0.659, 0.499], [1.617, 0.675, 0.549], [1.579, 0.709, 0.586], [1.536, 0.754, 0.599], [1.5, 0.796, 0.585], [1.48, 0.825, 0.547], [1.482, 0.833, 0.497], [1.505, 0.817, 0.446]]],
    tail: [[[-1.579, 0.95, 0.585], [-1.559, 0.958, 0.611], [-1.499, 0.956, 0.654], [-1.457, 0.933, 0.68], [-1.443, 0.906, 0.698], [-1.445, 0.872, 0.716], [-1.635, 0.884, 0.484], [-1.618, 0.922, 0.508]]],
    third: [-1.57, 1.04],
    cones: [1.6, 0.5, 0.73],
  },
} satisfies Record<string, { front: Corner[][]; tail: Corner[][]; third: [number, number]; cones: Corner }>;
export type Own = keyof typeof OWN;
export const OWN_NAMES = Object.keys(OWN) as Own[];

const patches = (cells: Corner[][], css: string, out = 0) =>
  [1, -1].flatMap(side => cells.map(corners => {
    const points = corners.map(([x, y, z]) => new THREE.Vector3(x, y, side * z));
    const middle = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
    const outward = points[0].clone().sub(middle).cross(points[1].clone().sub(middle)).normalize();
    // Whatever the order of the corners, the light looks away from the car.
    if (outward.dot(middle.clone().setY(0)) < 0) {
      points.reverse();
      outward.negate();
    }
    const g = new THREE.BufferGeometry().setFromPoints(points.flatMap((p, i) => [middle, p, points[(i + 1) % points.length]].map(v => v.clone().addScaledVector(outward, out))));
    g.computeVertexNormals();
    return part(g, css);
  }));
export const ownLamps = (name: Own) => mergeGeometries([...patches(OWN[name].front as Corner[][], '#fff3cf'), ...patches(OWN[name].tail as Corner[][], '#a81710')]);
export const ownBrakes = (name: Own) => mergeGeometries([...patches(OWN[name].tail as Corner[][], '#ff2a18', 0.004), part(box(0.05, 0.035, 0.3, ...OWN[name].third), '#ff2a18')]);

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

/** Marks where one looks into the ground, and the ground everywhere else: see the lid in scene.ts. */
export const PIT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
export const LID = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
export const metroPit = () => new THREE.PlaneGeometry(7.4, 3.4).rotateX(-Math.PI / 2).translate(0.3, 0, 0);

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

export const spark = () => new THREE.OctahedronGeometry(0.28).scale(1, 1.6, 1);

/** The arm reaches over the road, towards +x. */
/** In yards and side streets: lower, older. */
export const yardLamp = () => mergeGeometries([part(new THREE.CylinderGeometry(0.06, 0.1, 6, 6).translate(0, 3, 0), '#7d7a70'), part(box(0.9, 0.06, 0.06, 0.45, 6), '#7d7a70'), part(new THREE.ConeGeometry(0.28, 0.24, 8, 1, true).translate(0.95, 5.98, 0), '#5c5a52')]);
/** On the paths of parks: a lantern on a cast post. */
export const lantern = () => mergeGeometries([part(new THREE.CylinderGeometry(0.05, 0.08, 3.4, 8).translate(0, 1.7, 0), '#20282a'), part(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 8).translate(0, 0.2, 0), '#20282a'), part(new THREE.ConeGeometry(0.26, 0.16, 8).translate(0, 4.02, 0), '#20282a')]);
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

/** The topchan of a teahouse from afar, in the colours of the model; its open side looks along +x. */
export const topchan = () =>
  mergeGeometries([
    part(box(2, 0.14, 2.4, 0, 0.45), '#4a2f22'),
    ...[-0.94, 0.94].flatMap(x => [-1.14, 0, 1.14].map(z => part(box(0.1, 0.4, 0.1, x, 0.2, z), '#4a2f22'))),
    part(box(0.05, 0.45, 2.3, -0.96, 0.75), '#5a3a28'),
    ...[-1.17, 1.17].map(z => part(box(1.75, 0.45, 0.05, -0.08, 0.75, z), '#5a3a28')),
    part(box(0.6, 0.18, 2.1, -0.62, 0.62), '#46507c'),
    ...[-0.8, 0.8].map(z => part(box(1.2, 0.1, 0.55, 0.28, 0.58, z), '#c9a58f')),
    part(box(0.75, 0.05, 0.95, 0.3, 0.79), '#cfc0a0'),
    ...[-1.02, 1.02].flatMap(x => [-1.22, 1.22].map(z => part(box(0.11, 2.2, 0.11, x, 1.1, z), '#4a2f22'))),
    part(box(2.5, 0.16, 2.8, 0, 2.3), '#4d6a34'),
  ]);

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
