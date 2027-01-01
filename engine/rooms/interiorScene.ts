import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Layout, type RoomKind, turn } from './interior.ts';
import type { Item, ItemKind } from './interiorFurniture.ts';

export const HEIGHT = 2.7;
/** Walls are cut here when one looks from above. */
const CUT = 1.5;
const SILL = 0.85;
const LINTEL = 2.25;
const DOORWAY = 2.05;

/** A box with a colour in every vertex: l along x, h up, d along z, y is its bottom. */
function box(css: string, l: number, h: number, d: number, x = 0, y = 0, z = 0) {
  return tint(new THREE.BoxGeometry(l, h, d).translate(x, y + h / 2, z), css);
}
function tint(geometry: THREE.BufferGeometry, css: string) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const c = new THREE.Color(css);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}
const tube = (css: string, r: number, h: number, x: number, y: number, z: number) => tint(new THREE.CylinderGeometry(r, r, h, 14).translate(x, y + h / 2, z), css);
const legs = (css: string, l: number, d: number, h: number, z: number) => [-1, 1].flatMap(a => [-1, 1].map(b => box(css, 0.06, h, 0.06, a * (l / 2 - 0.06), 0, z + b * (d / 2 - 0.06))));
const chair = (css: string, x: number, z: number, back: 1 | -1) => [box(css, 0.42, 0.05, 0.42, x, 0.43, z), box(css, 0.42, 0.45, 0.04, x, 0.48, z + back * 0.19), box('#5b4a3a', 0.34, 0.43, 0.34, x, 0, z)];

const WOODS = ['#8a5f3c', '#b58a5b', '#6d4a33', '#d8cdbb'];
const CLOTHS = ['#7d8f9a', '#a2574a', '#5f7d6a', '#b89a62', '#6b6687'];
const CARPETS = [['#7a1f24', '#e0c79a', '#9c3a35'], ['#23415f', '#d9cba6', '#3f6a86'], ['#6b2a1d', '#d8a860', '#8f4b2a']];

/** Every piece stands with the middle of its back at the origin and faces +z. */
const PIECES: Record<ItemKind, (l: number, d: number, n: number) => THREE.BufferGeometry[]> = {
  bed: (l, d, n) => [
    box(WOODS[n % 3], l, 0.95, 0.07, 0, 0, 0.035), box(WOODS[n % 3], l, 0.3, d - 0.07, 0, 0, d / 2 + 0.035), box('#f2efe8', l - 0.08, 0.2, d - 0.15, 0, 0.3, d / 2 + 0.03),
    box(CLOTHS[n % 5], l - 0.04, 0.07, d * 0.62, 0, 0.47, d * 0.67), ...[-1, 1].map(s => box('#ffffff', l * 0.38, 0.12, 0.42, s * l * 0.23, 0.5, 0.36)),
  ],
  cot: (l, d, n) => [box(WOODS[n % 4], l, 0.75, 0.06, 0, 0, 0.03), box(WOODS[n % 4], l, 0.28, d - 0.06, 0, 0, d / 2 + 0.03), box('#f2efe8', l - 0.06, 0.18, d - 0.12, 0, 0.28, d / 2 + 0.03), box(CLOTHS[(n + 1) % 5], l - 0.03, 0.06, d * 0.62, 0, 0.44, d * 0.67), box('#ffffff', l * 0.62, 0.11, 0.38, 0, 0.46, 0.32)],
  wardrobe: (l, d, n) => {
    const leaves = Math.round(l / 0.6);
    return [box(WOODS[n % 4], l, 2.15, d - 0.03, 0, 0, d / 2 - 0.015), ...Array.from({ length: leaves }, (_, i) => box(WOODS[(n + 1) % 4], l / leaves - 0.03, 2.02, 0.025, ((i + 0.5) / leaves - 0.5) * l, 0.08, d - 0.015))];
  },
  sofa: (l, d, n) => [box(CLOTHS[n % 5], l, 0.4, d, 0, 0.05, d / 2), box(CLOTHS[n % 5], l, 0.45, 0.24, 0, 0.42, 0.12), ...[-1, 1].flatMap(s => [box(CLOTHS[n % 5], 0.2, 0.6, d, s * (l / 2 - 0.1), 0.05, d / 2), box('#e8dfcf', l / 2 - 0.26, 0.12, d - 0.32, s * (l / 4 - 0.1), 0.42, d / 2 + 0.12)])],
  tv: (l, d, n) => [box(WOODS[n % 3], l, 0.45, d, 0, 0, d / 2), box('#111416', Math.min(1.2, l - 0.1), 0.68, 0.05, 0, 0.55, d * 0.4), box('#111416', 0.3, 0.1, 0.18, 0, 0.45, d * 0.4)],
  dining: (l, d, n) => [
    box('#efe6d4', l, 0.05, d - 0.9, 0, 0.72, d / 2), ...legs(WOODS[n % 3], l, d - 0.9, 0.72, d / 2), tube('#2f6f9f', 0.14, 0.05, 0, 0.77, d / 2), tube('#f6f4ef', 0.09, 0.12, 0.3, 0.77, d / 2),
    ...(l > 1.2 ? [-0.32, 0.32] : [0]).flatMap(x => [...chair(WOODS[n % 3], x * l * 0.75, 0.24, -1), ...chair(WOODS[n % 3], x * l * 0.75, d - 0.24, 1)]),
  ],
  counter: (l, d) => [
    box('#e9e4d8', l - 0.6, 0.86, d - 0.04, -0.3, 0, d / 2 - 0.02), box('#5a5f60', l - 0.6, 0.04, d, -0.3, 0.86, d / 2),
    // A white gas stove at the right end, a steel sink at the left.
    box('#f7f7f5', 0.58, 0.9, d, l / 2 - 0.3, 0, d / 2), box('#23272a', 0.44, 0.3, 0.02, l / 2 - 0.3, 0.32, d), ...[-0.13, 0.13].flatMap(x => [-0.13, 0.13].map(z => tube('#1b1d1f', 0.085, 0.03, l / 2 - 0.3 + x, 0.9, d / 2 + z))),
    box('#c3cbce', 0.5, 0.02, 0.4, -l / 2 + 0.45, 0.9, d / 2), box('#87949a', 0.4, 0.015, 0.3, -l / 2 + 0.45, 0.915, d / 2), box('#dfe5e7', 0.04, 0.25, 0.04, -l / 2 + 0.45, 0.9, 0.08),
    box('#e9e4d8', l - 0.6, 0.65, 0.32, -0.3, 1.5, 0.16), box('#d5dadb', 0.56, 0.12, 0.45, l / 2 - 0.3, 1.6, 0.225),
  ],
  fridge: (l, d) => [box('#f4f6f6', l, 1.8, d - 0.04, 0, 0, d / 2 - 0.02), box('#e3e8e9', l - 0.02, 1.15, 0.03, 0, 0.04, d - 0.02), box('#e3e8e9', l - 0.02, 0.55, 0.03, 0, 1.22, d - 0.02), box('#7f898d', 0.03, 0.4, 0.04, -l / 2 + 0.07, 0.75, d)],
  tub: (l, d) => [box('#ffffff', l, 0.1, d, 0, 0, d / 2), ...[0.04, d - 0.04].map(z => box('#ffffff', l, 0.58, 0.08, 0, 0, z)), ...[-1, 1].map(s => box('#ffffff', 0.08, 0.58, d, s * (l / 2 - 0.04), 0, d / 2)), box('#a9d3dd', l - 0.16, 0.02, d - 0.16, 0, 0.36, d / 2), box('#9aa5a9', 0.05, 0.25, 0.12, l / 2 - 0.06, 0.58, d / 2)],
  toilet: (_, d) => [box('#ffffff', 0.38, 0.38, 0.17, 0, 0.4, 0.09), tint(new THREE.CylinderGeometry(0.19, 0.13, 0.4, 14).scale(1, 1, 1.25).translate(0, 0.2, Math.min(d, 0.68) - 0.26), '#ffffff'), tint(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 14).scale(1, 1, 1.25).translate(0, 0.415, Math.min(d, 0.68) - 0.26), '#dfe4e5')],
  basin: (l, d) => [box('#ffffff', l, 0.16, d, 0, 0.7, d / 2), box('#b8d5dc', l - 0.14, 0.01, d - 0.14, 0, 0.86, d / 2 + 0.03), box('#ffffff', 0.16, 0.7, 0.16, 0, 0, 0.14), box('#bcd3da', l, 0.65, 0.02, 0, 1.2, 0.01), box('#9aa5a9', 0.04, 0.14, 0.12, 0, 0.86, 0.08)],
  shoes: (l, d, n) => [box(WOODS[n % 4], l, 0.5, d, 0, 0, d / 2), box(WOODS[(n + 1) % 4], l, 0.12, 0.03, 0, 1.6, 0.015), ...[-0.3, 0, 0.3].map((x, i) => box(CLOTHS[(n + i) % 5], 0.2, 0.7, 0.12, x * l, 0.92, 0.1))],
  desk: (l, d, n) => [box(WOODS[(n + 1) % 2], l, 0.04, 0.65, 0, 0.72, 0.33), ...[-1, 1].map(s => box(WOODS[(n + 1) % 2], 0.04, 0.72, 0.6, s * (l / 2 - 0.03), 0, 0.33)), box('#15181a', 0.55, 0.33, 0.03, 0, 0.88, 0.2), box('#15181a', 0.2, 0.12, 0.12, 0, 0.76, 0.2), box('#2b2f31', 0.44, 0.02, 0.15, 0, 0.76, 0.45), ...chair('#3a4850', 0, d - 0.3, 1)],
  shelves: (l, d, n) => [box(WOODS[n % 3], l, 2, 0.03, 0, 0, 0.015), ...[-1, 1].map(s => box(WOODS[n % 3], 0.03, 2, d, s * (l / 2 - 0.015), 0, d / 2)), ...[0, 0.5, 1, 1.5, 1.97].map(y => box(WOODS[n % 3], l, 0.03, d, 0, y, d / 2)), ...[0.03, 0.53, 1.03, 1.53].flatMap((y, i) => [0, 1, 2, 3].map(k => box(CLOTHS[(n + i + k) % 5], l * 0.2, 0.22 + ((i * 3 + k * 5) % 4) * 0.04, d * 0.6, (k - 1.5) * l * 0.23, y, d * 0.4)))],
  // The board is at the end the rows look at, the pupils sit behind the desk.
  pupils: (l, d) => [box('#c9a26b', l, 0.03, 0.5, 0, 0.72, 0.27), ...legs('#4c6a86', l, 0.5, 0.72, 0.27), ...[-0.3, 0.3].flatMap(x => [box('#c9a26b', 0.38, 0.03, 0.36, x, 0.42, d - 0.22), box('#c9a26b', 0.38, 0.22, 0.03, x, 0.62, d - 0.04), box('#4c6a86', 0.3, 0.42, 0.28, x, 0, d - 0.22)])],
  board: l => [box('#8a6a45', l, 1.2, 0.03, 0, 0.85, 0.015), box('#1f4a3a', l - 0.1, 1.1, 0.02, 0, 0.9, 0.035)],
  kurpacha: (l, d, n) => {
    const [dark, light, mid] = CARPETS[n % 3];
    return [
      box(dark, l, 0.02, d, 0, 0.005, d / 2), box(mid, l, 0.12, 0.62, 0, 0.02, 0.31), ...[-1, 1].map(s => box(mid, 0.62, 0.12, d - 0.62, s * (l / 2 - 0.31), 0.02, d / 2 + 0.31)),
      ...[-0.36, 0, 0.36].map(x => box(light, 0.1, 0.005, 0.62, x * l, 0.14, 0.31)), ...[-0.3, 0.05, 0.36].map(x => box(light, 0.5, 0.26, 0.16, x * l, 0.14, 0.09)),
      box('#7a5232', l - 1.5, 0.05, d - 1.15, 0, 0.3, d / 2 + 0.38), ...legs('#7a5232', l - 1.5, d - 1.15, 0.3, d / 2 + 0.38), tube('#2f6f9f', 0.15, 0.05, 0, 0.35, d / 2 + 0.38), tube('#d9a441', 0.11, 0.04, 0.25, 0.35, d / 2 + 0.5), tube('#f4f1e8', 0.07, 0.13, -0.25, 0.35, d / 2 + 0.25),
    ];
  },
  topchan: (l, d, n) => [box('#7a5232', l, 0.08, d, 0, 0.42, d / 2), ...legs('#5f3f27', l, d, 0.45, d / 2), ...[0.03, d - 0.03].map(z => box('#5f3f27', z < 1 ? l : 0.3, 0.35, 0.05, z < 1 ? 0 : l / 2 - 0.15, 0.5, z)), box(CARPETS[n % 3][0], l - 0.12, 0.08, d - 0.12, 0, 0.5, d / 2), box('#8a5f3c', 0.7, 0.05, 0.6, 0, 0.78, d / 2), ...legs('#8a5f3c', 0.7, 0.6, 0.22, d / 2)],
  rug: (l, d, n) => {
    const colours = CARPETS[n % 3];
    return [1, 0.88, 0.8, 0.45, 0.38].map((s, i) => box(colours[[0, 1, 2, 1, 0][i]], l - (1 - s) * Math.min(l, d), 0.004, d - (1 - s) * Math.min(l, d), 0, 0.004 + i * 0.004, d / 2));
  },
  prayer: (l, d) => [box('#1f5a45', l, 0.012, d, 0, 0, d / 2), box('#d9c27a', l - 0.14, 0.004, d - 0.14, 0, 0.012, d / 2), box('#2c7a5d', l - 0.2, 0.004, d - 0.2, 0, 0.016, d / 2)],
  bench: (l, d, n) => [box(WOODS[n % 3], l, 0.06, d, 0, 0.42, d / 2), box(WOODS[n % 3], l, 0.35, 0.04, 0, 0.52, 0.02), ...[-1, 1].map(s => box('#3b4246', 0.05, 0.42, d - 0.06, s * (l / 2 - 0.15), 0, d / 2))],
  steps: (l, d) => {
    // Up on one side, down on the other, turning at the window.
    const n = 9;
    const run = (d - 1) / n;
    return [
      ...Array.from({ length: n }, (_, i) => box(i % 2 ? '#a7a59f' : '#b3b1aa', l / 2 - 0.08, 0.15 * (i + 1), run, -l / 4 - 0.02, 0, d - (i + 0.5) * run)),
      ...Array.from({ length: n }, (_, i) => box(i % 2 ? '#8f8d87' : '#9a9892', l / 2 - 0.08, 0.02, run, l / 4 + 0.02, 0.002 + (n - i) * 0.004, d - (i + 0.5) * run)),
      box('#a7a59f', l, 1.38, 1, 0, 0, 0.5), box('#3f5f4c', 0.05, 0.05, d - 1, 0, 1.45, d / 2 + 0.5), ...Array.from({ length: 6 }, (_, i) => box('#3f5f4c', 0.03, 1.45, 0.03, 0, 0, 1.1 + (i * (d - 1.2)) / 5)),
    ];
  },
  column: (l, d) => [box('#e6e0d2', l, HEIGHT, d, 0, 0, d / 2)],
  plant: (l, d) => [tube('#a5603c', l * 0.36, 0.32, 0, 0, d / 2), ...[0, 1, 2, 3, 4].map(i => tint(new THREE.ConeGeometry(0.09, 0.75, 5).translate(0, 0.35, 0).rotateZ(i ? 0.45 : 0).rotateY(i * 1.6).translate(0, 0.35, d / 2), i % 2 ? '#3f7a45' : '#5a9455'))],
  boxes: (l, d) => [box('#b98d5a', l * 0.55, 0.4, d, -l * 0.2, 0, d / 2), box('#a87c4b', l * 0.4, 0.32, d * 0.8, l * 0.28, 0, d / 2), box('#c49a68', l * 0.42, 0.3, d * 0.8, -l * 0.18, 0.4, d / 2)],
};

type Floor = 'wood' | 'tile' | 'stone';
const FLOORS: Record<RoomKind, Floor> = {
  living: 'wood', bedroom: 'wood', studio: 'wood', hall: 'wood', office: 'wood', class: 'wood', open: 'wood',
  kitchen: 'tile', bath: 'tile', wc: 'tile', lobby: 'tile',
  stair: 'stone', landing: 'stone', corridor: 'stone', store: 'stone', loggia: 'stone',
};

/** Two metres of floor. */
function floorTexture(kind: Floor) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
  if (kind === 'wood') {
    for (let row = 0; row < 16; row++) {
      for (let i = -1; i < 4; i++) {
        const tone = rnd(row * 7 + ((i + 4) % 4));
        c.fillStyle = `hsl(${29 + tone * 5} ${40 + tone * 10}% ${50 + tone * 11}%)`;
        c.fillRect(i * 128 + (row % 4) * 32, row * 32, 127, 31);
      }
    }
  } else if (kind === 'tile') {
    c.fillStyle = '#b9b7b0';
    c.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) {
      c.fillStyle = (x + y) % 2 ? '#e9e7e1' : '#cfd8da';
      c.fillRect((x * 512) / 6 + 1.5, (y * 512) / 6 + 1.5, 512 / 6 - 3, 512 / 6 - 3);
    }
  } else {
    c.fillStyle = '#b9b5ab';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '70,65,60'},.16)`;
      c.fillRect(rnd(i + 0.1) * 512, rnd(i + 0.2) * 512, 3 + rnd(i + 0.3) * 5, 3 + rnd(i + 0.4) * 5);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.5, 0.5);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A flat room, seen from above or from below; texture coordinates are metres along the walls. */
function slab(p: number[], angle: number, y: number, up: boolean) {
  const shape = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1]))));
  const flat = shape.toNonIndexed();
  const at = flat.getAttribute('position');
  const uv = flat.getAttribute('uv');
  for (let i = 0; i < at.count; i += 3) {
    // Triangles come in the winding of the outline; turn them all the wanted way.
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector2(at.getX(i + k), at.getY(i + k)));
    const facesUp = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
    (facesUp === up ? [a, b, c] : [a, c, b]).forEach((v, k) => {
      at.setXYZ(i + k, v.x, y, v.y);
      uv.setXY(i + k, ...(turn([v.x, v.y], -angle) as [number, number]));
    });
  }
  flat.computeVertexNormals();
  return flat;
}

const PLASTER = '#efe9dc';
const WET = '#cfe0e2';

function wallParts(layout: Layout, top: number, solid: THREE.BufferGeometry[], glass: THREE.BufferGeometry[]) {
  const cut = top < HEIGHT;
  layout.walls.forEach(({ a, b, outer, openings }, k) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dz);
    const thick = outer ? 0.32 : 0.12;
    const place = (g: THREE.BufferGeometry) => g.rotateY(-Math.atan2(dz, dx)).translate(a[0], 0, a[1]);
    // Outer walls stand outdoors, so the rooms keep their size; a slight shift per wall keeps equal tops from flickering.
    const z = outer ? -thick / 2 : 0;
    const lift = (k % 5) * 0.002;
    const piece = (from: number, to: number, low: number, high: number) => {
      // Whole walls end above the ceiling, or the sun shines through the seam.
      const h = (cut ? Math.min(high, top + lift) : high === HEIGHT ? high + 0.2 : high) - low;
      if (to - from < 0.01 || h <= 0) return;
      const crown = cut && low + h >= top;
      solid.push(place(box(outer ? '#e2d8c4' : PLASTER, to - from, h, thick, (from + to) / 2, low, z)));
      if (crown) solid.push(place(box('#2c3a40', to - from, 0.012, thick, (from + to) / 2, low + h, z)));
      else if (low === 0) for (const side of outer ? [thick / 2] : [-thick / 2, thick / 2]) solid.push(place(box('#8b6a4b', to - from, 0.07, 0.03, (from + to) / 2, 0, z + side)));
    };
    let from = outer ? -0.3 : -0.06;
    for (const { kind, at, width, swing = 1 } of [...openings].sort((p, q) => p.at - q.at)) {
      const [l, r] = [at - width / 2, at + width / 2];
      piece(from, l, 0, HEIGHT);
      from = r;
      if (kind === 'window') {
        piece(l, r, 0, SILL);
        piece(l, r, LINTEL, HEIGHT);
        const high = Math.min(top, LINTEL);
        solid.push(place(box('#ffffff', width, 0.04, 0.5, at, SILL, z + 0.08)));
        for (const x of [l + 0.03, at, r - 0.03]) solid.push(place(box('#ffffff', 0.06, high - SILL, 0.07, x, SILL, z)));
        if (!cut) solid.push(place(box('#ffffff', width, 0.06, 0.07, at, LINTEL - 0.06, z)), place(box('#c9c4ba', width * 0.8, 0.5, 0.09, at, 0.15, 0.06)));
        glass.push(place(box('#cfe6ee', width, high - SILL, 0.015, at, SILL, z)));
      } else if (kind === 'gap') piece(l, r, 2.4, HEIGHT);
      else {
        piece(l, r, DOORWAY, HEIGHT);
        const high = Math.min(top, DOORWAY);
        const frame = kind === 'entrance' ? '#4a3a30' : '#9a7450';
        for (const x of [l, r]) solid.push(place(box(frame, 0.06, high, thick + 0.05, x, 0, z)));
        if (!cut) solid.push(place(box(frame, width + 0.06, 0.06, thick + 0.05, at, DOORWAY - 0.03, z)));
        // Indoors the leaf stands open, the front door is shut.
        if (kind === 'door') solid.push(place(box('#b98d62', 0.04, high - 0.03, width - 0.1, l + 0.05, 0.01, swing * (width / 2 + 0.02))));
        else solid.push(place(box('#5b4030', width - 0.06, high - 0.03, 0.06, at, 0.01, z)), place(box('#8d867b', width, 0.1, thick, at, -0.1, z)));
      }
    }
    piece(from, length + (outer ? 0.3 : 0.06), 0, HEIGHT);
  });
}

/** One floor as a group in the coordinates of the building. `cut` leaves out the ceiling and the upper half of the walls. */
export function interiorScene(layout: Layout, items: Item[], cut: boolean) {
  const group = new THREE.Group();
  const top = cut ? CUT : HEIGHT;
  const add = (parts: THREE.BufferGeometry[], material: THREE.Material, shadow = false) => {
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach(p => p.dispose());
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  for (const kind of ['wood', 'tile', 'stone'] as const) {
    const floors = layout.rooms.filter(r => FLOORS[r.kind] === kind).map(r => slab(r.p, layout.angle, 0, true));
    // Under everything, for the cracks between the rooms and walls that are not quite straight.
    if (kind === 'stone') floors.push(slab(layout.ring, layout.angle, -0.02, true));
    add(floors, new THREE.MeshStandardMaterial({ map: floorTexture(kind), roughness: kind === 'tile' ? 0.35 : 0.65 }));
  }
  const solid: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  wallParts(layout, top, solid, glass);
  // Tiles on the walls of wet rooms.
  if (!cut) for (const r of layout.rooms) if (r.kind === 'bath' || r.kind === 'wc') solid.push(...dado(r.p, layout));
  items.forEach(({ kind, x, z, turn: angle, l, d }, i) => {
    if (cut && kind === 'column') solid.push(box('#2c3a40', l, top, d, x, 0, z));
    else for (const g of PIECES[kind](l, d, i)) {
      g.computeBoundingBox();
      // Cupboards on the wall hang above the cut and would hide what is below them.
      if (!cut || g.boundingBox!.min.y < CUT) solid.push(g.rotateY(angle).translate(x, 0, z));
      else g.dispose();
    }
  });
  add(solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), true);
  add(glass, new THREE.MeshStandardMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  if (!cut) {
    // Faces down only, but still keeps the sun out.
    add([slab(layout.ring, layout.angle, HEIGHT, false)], new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 1 }), true);
    add(layout.rooms.flatMap(r => lampSpots(r.box).map(s => { const [x, z] = turn(s, layout.angle); return tube('#fff', 0.17, 0.06, x, HEIGHT - 0.07, z); })), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
  }
  return group;
}

/** Lamps every five metres. */
function lampSpots([u0, v0, u1, v1]: number[]) {
  const row = (a: number, b: number) => {
    const n = Math.max(1, Math.round((b - a) / 5));
    return Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
  };
  return row(u0, u1).flatMap(u => row(v0, v1).map(v => [u, v]));
}

/** Thin tiles on the walls of a bathroom, left out around its doors. */
function dado(p: number[], layout: Layout) {
  const out: THREE.BufferGeometry[] = [];
  const doors = layout.walls.flatMap(({ a, b, openings }) => openings.map(o => {
    const t = o.at / Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, half: o.width / 2 };
  }));
  for (let i = 0; i < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length]];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.1) continue;
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
    const holes = doors.map(d => ({ s: (d.x - ax) * dx + (d.z - az) * dz, off: Math.abs((d.x - ax) * dz - (d.z - az) * dx), half: d.half })).filter(d => d.off < 0.2 && d.s > 0 && d.s < length).sort((q, r) => q.s - r.s);
    let from = 0;
    for (const { s, half } of [...holes, { s: length + 1, half: 1 }]) {
      const to = s - half - 0.04;
      if (to - from > 0.05) out.push(box(WET, to - from, 1.8, 0.09, (from + to) / 2, 0, 0.045).rotateY(-Math.atan2(dz, dx)).translate(ax, 0, az));
      from = s + half + 0.04;
    }
  }
  return out;
}

export function disposeInterior(group: THREE.Group) {
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.MeshStandardMaterial).map?.dispose();
    (o.material as THREE.Material).dispose();
  });
}
