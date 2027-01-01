import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { city } from '../city.ts';
import { box, part } from '../models/models.ts';
import type { Transport } from '../types.ts';

// Ways into the metro, one metre per unit, all on the same spot: x from -3.4 to 4, z within 2.1. People come from -x.

export const ENTRANCES = ['stairs', 'canopy', 'house', 'lift'] as const;
export type Entrance = (typeof ENTRANCES)[number];
/** Those that really go below the street and need a hole in it. */
export const PITS = new Set<Entrance>(['stairs', 'canopy']);

const GRANITE = '#8f8a84';
const MARBLE = '#d9d4ca';
const STEEL = '#c3cacd';
const GLASS = '#9fc3cf';
const [FROM, TO, HALF, DEPTH] = [-3.4, 4, 1.7, 3.9];

const M = () => new THREE.Shape([[-0.5, -0.45], [-0.5, 0.45], [-0.26, 0.45], [0, 0], [0.26, 0.45], [0.5, 0.45], [0.5, -0.45], [0.28, -0.45], [0.28, 0.1], [0.06, -0.28], [-0.06, -0.28], [-0.28, 0.1], [-0.28, -0.45]].map(([x, y]) => new THREE.Vector2(x, y)));
/** The letter on both faces of a board as thick as `depth`. */
const letter = (size: number, x: number, y: number, z: number, depth: number) =>
  [1, -1].map(side => part(new THREE.ExtrudeGeometry(M(), { depth: 0.04, bevelEnabled: false }).scale(size, size, 1).rotateY((side * Math.PI) / 2).translate(x + (side * depth) / 2, y, z), '#ffffff'));

/** The tall lit box by the stairs: a red head with the letter, blue faces below. */
const totem = () => [
  part(box(0.42, 0.9, 0.85, -4, 0.45, 2.55), '#a9776a'),
  part(box(0.3, 3.4, 0.7, -4, 2.6, 2.55), '#1f6fb8'),
  part(box(0.34, 0.85, 0.76, -4, 4.2, 2.55), '#d3222a'),
  ...letter(0.6, -4, 4.2, 2.55, 0.34),
  ...[3.45, 2.6, 1.75].map(y => part(box(0.32, 0.07, 0.72, -4, y, 2.55), '#15314f')),
  ...[1, -1].map(side => part(box(0.02, 0.12, 0.5, -4 + side * 0.16, 3.62, 2.55), '#ffffff')),
];

/**
 * Stairs going down towards +x. They really lie below the street: the ground is painted first and writes no depth,
 * so the pit shows through it. Its walls face inwards only, or they would be seen from outside.
 */
function pit(wall: string) {
  const inner = (points: [number, number, number][], css: string) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 0, 2, 3].flatMap(i => points[i])), 3));
    g.computeVertexNormals();
    return part(g, css);
  };
  const steps = 13;
  const run = (TO - FROM) / steps;
  return [
    ...Array.from({ length: steps }, (_, i) => {
      const [x, y] = [FROM + i * run, (-DEPTH * i) / steps];
      return [
        inner([[x, y, HALF], [x + run, y, HALF], [x + run, y, -HALF], [x, y, -HALF]], i % 2 ? '#b9b4aa' : '#c6c1b7'),
        inner([[x + run, y, HALF], [x + run, y - DEPTH / steps, HALF], [x + run, y - DEPTH / steps, -HALF], [x + run, y, -HALF]], '#77726b'),
      ];
    }).flat(),
    inner([[FROM, 0, -HALF], [FROM, -DEPTH, -HALF], [TO, -DEPTH, -HALF], [TO, 0, -HALF]], wall),
    inner([[FROM, 0, HALF], [TO, 0, HALF], [TO, -DEPTH, HALF], [FROM, -DEPTH, HALF]], wall),
    // Dark passage under a pale lintel with the name.
    inner([[TO, -1.3, HALF], [TO, -1.3, -HALF], [TO, -DEPTH, -HALF], [TO, -DEPTH, HALF]], '#26241f'),
    inner([[TO, 0, HALF], [TO, 0, -HALF], [TO, -1.3, -HALF], [TO, -1.3, HALF]], '#e3dfd4'),
    part(box(0.03, 0.16, 1.9, TO - 0.02, -0.6), '#5a4a34'),
    // Handrails follow the stairs.
    ...[-HALF + 0.12, HALF - 0.12].map(z => part(new THREE.BoxGeometry(8.35, 0.06, 0.06).rotateZ(-Math.atan2(DEPTH, TO - FROM)).translate(0.3, -DEPTH / 2 + 0.95, z), STEEL)),
  ];
}
const parapet = (stone: string, coping: string) => [
  ...[-HALF - 0.16, HALF + 0.16].flatMap(z => [part(box(7.7, 0.95, 0.3, 0.35, 0.475, z), stone), part(box(7.8, 0.08, 0.42, 0.35, 0.99, z), coping), part(box(0.5, 1.02, 0.46, FROM - 0.1, 0.51, z), '#a9776a')]),
  part(box(0.3, 0.95, 4, 4.15, 0.475), stone),
  part(box(0.42, 0.08, 4.1, 4.15, 0.99), coping),
  part(box(1, 0.05, 4, -3.95, 0.025), '#a7a199'),
];

export const entrance: Record<Entrance, () => THREE.BufferGeometry> = {
  /** Open stairs between stone walls, as in the old stations. */
  stairs: () => mergeGeometries([...pit(MARBLE), ...parapet(GRANITE, MARBLE), ...totem()]),

  /** The same stairs under a bent see-through roof, higher over the way in, with the letter on top. */
  canopy: () => {
    const span = HALF + 0.3;
    const ribs = [-3.3, -1.5, 0.3, 2.1, 3.9];
    const rise = (x: number) => 2.9 - (x + 3.3) * 0.14;
    const steps = 12;
    const at = (x: number, i: number): [number, number, number] => [x, rise(x) + Math.sin((i / steps) * Math.PI) * 0.75, -Math.cos((i / steps) * Math.PI) * span];
    const roof = [1, -1].map(side => {
      const p: number[] = [];
      for (let i = 0; i < steps; i++) {
        const [a, b, c, d] = [at(-3.6, i), at(4.1, i), at(4.1, i + 1), at(-3.6, i + 1)];
        p.push(...(side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).flat());
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
      g.computeVertexNormals();
      return part(g, '#b9b5a4');
    });
    return mergeGeometries([
      ...pit('#a8a297'),
      ...parapet('#77726b', '#b9b4aa'),
      ...roof,
      ...ribs.flatMap(x => [
        ...[-span, span].map(z => part(box(0.1, rise(x), 0.1, x, rise(x) / 2, z), '#7d8488')),
        ...Array.from({ length: steps }, (_, i) => {
          const [[, y0, z0], [, y1, z1]] = [at(x, i), at(x, i + 1)];
          return part(new THREE.BoxGeometry(0.08, 0.08, Math.hypot(y1 - y0, z1 - z0) + 0.03).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(x, (y0 + y1) / 2, (z0 + z1) / 2), '#7d8488');
        }),
      ]),
      // Pierced screens on both sides.
      ...[-span, span].flatMap(z => Array.from({ length: 6 }, (_, i) => part(new THREE.TorusGeometry(0.26, 0.035, 4, 8).translate(-3 + i * 0.56, 1.55, z), '#dfe3e4'))),
      part(box(0.4, 1.15, 1.15, -3.3, rise(-3.3) + 1.4), '#1b3fa0'),
      ...letter(0.85, -3.3, rise(-3.3) + 1.4, 0, 0.4),
    ]);
  },

  /** A small white station building under the viaduct. */
  house: () => mergeGeometries([
    part(box(7.2, 3.5, 4.1, 0.4, 1.75), '#e2e3df'),
    part(box(7.3, 0.55, 4.2, 0.4, 0.27), '#a59f95'),
    ...[1.15, 1.75, 2.35].flatMap(y => [-2.06, 2.06].map(z => part(box(7.22, 0.05, 0.03, 0.4, y, z), '#8d9192'))),
    part(box(7.6, 0.5, 4.5, 0.4, 3.75), '#eceeec'),
    // Ornament along the cornice.
    ...[-2.27, 2.27].flatMap(z => Array.from({ length: 12 }, (_, i) => part(new THREE.CircleGeometry(0.17, 4).rotateY(z > 0 ? 0 : Math.PI).translate(-3 + i * 0.62, 3.75, z), '#6d7577'))),
    // Glass front with doors.
    part(box(0.08, 2.6, 3.3, -3.24, 1.45), GLASS),
    ...[-1.65, -0.82, 0, 0.82, 1.65].map(z => part(box(0.12, 2.6, 0.08, -3.26, 1.45, z), '#4b5356')),
    ...[0.2, 2.2, 2.75].map(y => part(box(0.12, 0.08, 3.4, -3.26, y), '#4b5356')),
    part(box(1.4, 0.07, 4, -4, 2.95), '#b8d3dc'),
    ...[-1.8, 1.8].map(z => part(box(1.4, 0.06, 0.06, -4, 3.02, z), STEEL)),
    ...[0.08, 0.2].map((y, i) => part(box(1.6 - i * 0.5, 0.12, 4, -4 + i * 0.25, y - 0.02), '#b1aca2')),
    // Sign on the side and the letter over the door.
    ...[-2.1, 2.1].flatMap(z => [part(box(2.7, 0.75, 0.06, 1.3, 2.55, z), '#2a3350'), part(box(1.9, 0.18, 0.08, 1.3, 2.55, z), '#ffffff')]),
    part(box(0.24, 1, 1, -3.3, 4.5), '#1b3fa0'),
    ...letter(0.75, -3.3, 4.5, 0, 0.24),
  ]),

  /** Covered stairs up to the viaduct with a glass lift tower at the top. */
  lift: () => {
    const steps = 16;
    const slope = Math.atan2(5.2, 5.4);
    return mergeGeometries([
      ...Array.from({ length: steps }, (_, i) => part(box(0.36, 0.32, 2.4, FROM + ((i + 0.5) * 5.4) / steps, ((i + 0.5) * 5.2) / steps, -0.5), i % 2 ? '#b9b4aa' : '#c6c1b7')),
      ...[-1.75, 0.75].flatMap(z => [
        part(new THREE.BoxGeometry(7.5, 1.1, 0.05).rotateZ(slope).translate(-0.75, 3.35, z), GLASS),
        part(new THREE.BoxGeometry(7.5, 0.08, 0.08).rotateZ(slope).translate(-0.8, 4, z), STEEL),
        ...[-3.3, -1.5, 0.3].map(x => part(box(0.1, 2.6, 0.1, x, (x - FROM) * 0.96 + 1.3, z), STEEL)),
      ]),
      part(new THREE.BoxGeometry(7.9, 0.1, 2.9).rotateZ(slope).translate(-0.9, 5.25, -0.5), '#3f8fb5'),
      part(box(0.35, 4.6, 0.5, 1.2, 2.3, -0.5), '#b7b3aa'),
      part(box(2, 0.3, 4.1, 3, 5.1), '#c9c4b8'),
      part(box(1.9, 8.6, 1.9, 3, 4.3, 1), GLASS),
      ...[2.05, 3.95].flatMap(x => [0.05, 1.95].map(z => part(box(0.14, 8.7, 0.14, x, 4.35, z), '#5a6166'))),
      ...[2.2, 5.1, 8.65].map(y => part(box(2.1, 0.16, 2.1, 3, y, 1), '#5a6166')),
      ...totem(),
    ]);
  },
};

/** Which of them stands here: that of the nearest station. */
export function entranceKind(metro: Transport['metro'], x: number, z: number): Entrance {
  let best = { distance: Infinity, name: '', line: '' };
  for (const line of metro) for (const [name, sx, sz] of line.stops) {
    const distance = Math.hypot(sx - x, sz - z);
    if (distance < best.distance) best = { distance, name, line: line.name };
  }
  return city.metro?.entrance?.(best.name, best.line) ?? 'stairs';
}

/** An entrance in its place: metres of the city, and the direction its stairs lead, degrees. */
export interface Door { x: number; z: number; turn: number; kind: Entrance }
const [BACK, FRONT, SIDE] = [4.6, 4.9, 2.8];
/** Does an entrance stand on this spot? */
export function standsOn({ x, z, turn }: Omit<Door, 'kind'>, px: number, pz: number) {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const [ahead, aside] = [(px - x) * c + (pz - z) * s, (pz - z) * c - (px - x) * s];
  return ahead > -BACK && ahead < FRONT && Math.abs(aside) < SIDE;
}

/** For repeated tests, put each entrance in every square its stairs could reach at any angle. */
export function entranceIndex(entrances: number[]) {
  const reach = Math.ceil(Math.hypot(Math.max(BACK, FRONT), SIDE));
  const square = (v: number) => Math.floor(v / 32);
  const grid = new Map<string, Omit<Door, 'kind'>[]>();
  for (let i = 0; i < entrances.length; i += 3) {
    const door = { x: entrances[i], z: entrances[i + 1], turn: entrances[i + 2] };
    for (let x = square(door.x - reach); x <= square(door.x + reach); x++) {
      for (let z = square(door.z - reach); z <= square(door.z + reach); z++) {
        const key = `${x}_${z}`;
        const list = grid.get(key);
        if (list) list.push(door);
        else grid.set(key, [door]);
      }
    }
  }
  return (x: number, z: number) => grid.get(`${square(x)}_${square(z)}`)?.some(d => standsOn(d, x, z)) ?? false;
}

/** Where one walks in every kind: from FROM ahead, between left and right. Past `gone` one is in the metro. */
const PASSAGE: Record<Entrance, { to: number; left: number; right: number; rise: number; over: number; gone: number }> = {
  stairs: { to: TO, left: -HALF, right: HALF, rise: -DEPTH, over: TO - FROM, gone: 2.2 },
  canopy: { to: TO, left: -HALF, right: HALF, rise: -DEPTH, over: TO - FROM, gone: 2.2 },
  house: { to: TO, left: -HALF, right: HALF, rise: 0, over: 1, gone: -2.6 },
  // Up to the viaduct.
  lift: { to: 2, left: -1.7, right: 0.7, rise: 5.2, over: 5.4, gone: 1.2 },
};
/** Is a station with these hours shut now? The hours after midnight belong to the night. */
export const isShut = ([opens, shuts]: readonly [number, number], hour: number) => hour < opens || hour >= shuts;
const GATE = 2.15;
/** A folding grille across the way in. */
export function gate(kind: Entrance) {
  const { left, right } = PASSAGE[kind];
  const [wide, middle] = [right - left, (left + right) / 2];
  const bars = Math.round(wide / 0.16);
  return mergeGeometries([
    ...Array.from({ length: bars + 1 }, (_, i) => part(box(0.03, GATE, 0.03, FROM + 0.06, GATE / 2, left + (i * wide) / bars), '#59646a')),
    ...[0.08, GATE / 2, GATE].map(y => part(box(0.05, 0.05, wide, FROM + 0.06, y, middle), '#3c464b')),
  ]);
}
/** The plate on it, facing those who come; its picture is the whole of it. */
export const plate = (kind: Entrance) => new THREE.PlaneGeometry(1.5, 0.5).rotateY(-Math.PI / 2).translate(FROM + 0.02, 1.5, (PASSAGE[kind].left + PASSAGE[kind].right) / 2);
/** Half the width of somebody on foot, and how thick the walls beside the stairs are. */
const [BODY, WALL] = [0.3, 0.5];

/**
 * Somebody on foot wants to go from `was` to `now`: where they get to, how high they stand there, and whether that is in the metro already.
 * Null when the entrance is not in their way. One comes in by its open side only and slides along the walls.
 */
export function walkIn({ x, z, turn, kind }: Door, was: { x: number; z: number }, now: { x: number; z: number }): { x: number; z: number; y: number; inside: boolean } | null {
  const way = PASSAGE[kind];
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  type Local = readonly [ahead: number, aside: number];
  const local = (p: { x: number; z: number }): Local => [(p.x - x) * c + (p.z - z) * s, (p.z - z) * c - (p.x - x) * s];
  const taken = ([ahead, aside]: Local) => ahead > FROM && ahead < way.to + WALL && aside > way.left - WALL && aside < way.right + WALL;
  const open = ([ahead, aside]: Local) => ahead < way.to - BODY && aside > way.left + BODY && aside < way.right - BODY;
  const [from, to] = [local(was), local(now)];
  // Whoever was set down in the middle of a wall may walk out of it.
  if (!taken(to) || (taken(from) && !open(from))) return null;
  const within = taken(from) || from[0] <= FROM;
  const [ahead, aside] = ([to, [to[0], from[1]], [from[0], to[1]]] as Local[]).find(p => !taken(p) || (within && open(p))) ?? from;
  const share = Math.max(0, Math.min(1, (ahead - FROM) / way.over));
  const on = taken([ahead, aside]);
  return { x: x + ahead * c - aside * s, z: z + ahead * s + aside * c, y: on ? way.rise * share : 0, inside: on && ahead > way.gone };
}
