// Autumn on the move: leaves in the air under the turning trees, drifts along kerbs and fences, and the heaps the yard keepers rake.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { city } from '../city.ts';
import type { Points } from '../types.ts';
import { type Grove, modelOf } from './planting.ts';
import { fallen, monthOf } from './treeLooks.ts';
import { type Many, standing } from '../models/many.ts';
import { KINDS } from './planting.ts';
import { stationary } from './stationary.ts';

export interface Tree { x: number; z: number; kind: number; radius: number; height: number }
const COLOURS = ['#c99a2e', '#b9832a', '#d2b238', '#a2662a', '#c4551f'].map(css => new THREE.Color(css));

export const treesOf = ({ spots, looks }: Grove, ox: number, oz: number): Tree[] =>
  Array.from({ length: looks.length / 4 }, (_, i) => {
    const model = looks[i * 4 + 1];
    const { radius, height } = modelOf(model);
    return { x: ox + spots[i * 4], z: oz + spots[i * 4 + 1], kind: Math.floor(model / 3), radius: radius * spots[i * 4 + 2], height: height * spots[i * 4 + 3] };
  });

/** How fast the leaves of every kind come down on this day, 0 to 1: from when they turn till the branches are bare. */
export const falling = (date: string) => KINDS.map(kind => {
  const [, , turn, , , bare] = city.trees?.year[kind] ?? [0, 0, 10, 11, 10.5, 11.8];
  const month = monthOf(date), t = ((month < 6 ? month + 12 : month) - turn) / (bare - turn);
  return city.trees?.year[kind] && t > 0 && t < 1 ? 4 * t * (1 - t) : 0;
});

// ---------- in the air ----------

/** Seconds a leaf takes from the crown to the ground, and metres a second of sideways speed for the strength of the wind. */
const FALL = 6;
const CARRY = 30;

export interface Leaf { tree: Tree; /** Its own numbers, 0 to 1. */ seed: number }

/** The leaves in the air near a place: so many under every tree as its kind sheds just now. Wet leaves do not fly. */
export function airborne(trees: Tree[], date: string, wet: number, x: number, z: number, reach = 45, most = 700): Leaf[] {
  if (wet > 0.15) return [];
  const rate = falling(date);
  const near = trees.filter(t => rate[t.kind] > 0.05 && Math.hypot(t.x - x, t.z - z) < reach).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const leaves: Leaf[] = [];
  for (const tree of near) {
    for (let i = 0; i < Math.round(14 * rate[tree.kind]) && leaves.length < most; i++) leaves.push({ tree, seed: (((tree.x * 13.37 + tree.z * 7.77 + i * 0.618) % 1) + 1) % 1 });
  }
  return leaves;
}

/** Where a leaf is at `time` seconds: it sets out anywhere in the crown, sinks, swings, and the wind takes it along. */
export function leafAt({ tree, seed }: Leaf, time: number, breeze: { x: number; y: number }): [x: number, y: number, z: number] {
  const t = (time / FALL + seed * 7.31) % 1;
  const a = seed * 41.3, out = Math.sqrt((seed * 17.9) % 1) * tree.radius;
  const swing = Math.sin(time * 2.2 + seed * 30) * 0.35;
  return [tree.x + Math.cos(a) * out + swing + breeze.x * CARRY * t * FALL, (1 - t) * tree.height * 0.75 + 0.03, tree.z + Math.sin(a) * out + Math.cos(time * 1.7 + seed * 20) * 0.35 + breeze.y * CARRY * t * FALL];
}

// ---------- along kerbs and fences ----------

/** A stretch of leaves: its middle, the unit vector along it, and how thick they lie. */
export interface Drift { x: number; z: number; dx: number; dz: number; thick: number; kind: number }

/** Pieces of the lines, metres, with the tree nearest to each that sheds onto it. */
function stretches(lines: Points[], ox: number, oz: number, trees: Tree[], date: string, within: number) {
  const thick = fallen(date);
  const squares = new Map<string, Tree[]>();
  for (const t of trees) if (thick[t.kind] > 0.05) {
    const key = `${Math.floor(t.x / within)}_${Math.floor(t.z / within)}`;
    (squares.get(key) ?? squares.set(key, []).get(key)!).push(t);
  }
  const found: { x: number; z: number; dx: number; dz: number; thick: number; kind: number }[] = [];
  for (const p of lines) {
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [ox + p[i - 2] / 10, oz + p[i - 1] / 10, ox + p[i] / 10, oz + p[i + 1] / 10];
      const long = Math.hypot(bx - ax, bz - az);
      for (let at = 1.5; at < long; at += 3) {
        const [x, z] = [ax + ((bx - ax) * at) / long, az + ((bz - az) * at) / long];
        const [i0, j0] = [Math.floor(x / within), Math.floor(z / within)];
        let tree: Tree | undefined;
        for (let u = -1; u <= 1 && !tree; u++) for (let v = -1; v <= 1 && !tree; v++) tree = squares.get(`${i0 + u}_${j0 + v}`)?.find(t => Math.hypot(t.x - x, t.z - z) < within);
        if (tree) found.push({ x, z, dx: (bx - ax) / long, dz: (bz - az) / long, thick: thick[tree.kind], kind: tree.kind });
      }
    }
  }
  return found;
}

/** Leaves pile up in the lee of a kerb or a fence: on the side the wind blows to, the more the squarer it blows across. */
export function drifts(lines: Points[], ox: number, oz: number, trees: Tree[], date: string, breeze: { x: number; y: number }): Drift[] {
  const wind = Math.hypot(breeze.x, breeze.y) || 1;
  return stretches(lines, ox, oz, trees, date, 10).map(s => {
    let [nx, nz] = [-s.dz, s.dx];
    const across = (nx * breeze.x + nz * breeze.y) / wind;
    if (across < 0) [nx, nz] = [-nx, -nz];
    return { ...s, x: s.x + nx * 0.45, z: s.z + nz * 0.45, thick: s.thick * (0.35 + 0.65 * Math.abs(across)) };
  });
}

/** The heaps raked together along the pavements, from the middle of November till they are carted away: one or two in every quarter. */
export function piles(lines: Points[], ox: number, oz: number, trees: Tree[], date: string): { x: number; z: number; size: number }[] {
  const month = monthOf(date);
  if (!(month >= 11.5 || month < 1.35)) return [];
  const quarters = new Map<string, number>();
  // Raked leaves are gathered where they lay thick in November, however few are left now.
  return stretches(lines, ox, oz, trees, `${date.slice(0, 4)}-11-15`, 7).flatMap(s => {
    const luck = (((s.x * 12.9898 + s.z * 78.233) % 1) + 1) % 1;
    const key = `${Math.floor(s.x / 120)}_${Math.floor(s.z / 120)}`;
    const there = quarters.get(key) ?? 0;
    if (luck > 0.12 || there >= 1 + (Math.abs(Math.floor(s.x / 120)) % 2)) return [];
    quarters.set(key, there + 1);
    // On the edge of the pavement, out of the way.
    return [{ x: s.x - s.dz * 1.1, z: s.z + s.dx * 1.1, size: 0.7 + luck * 4 }];
  });
}

// ---------- in the scene ----------

interface Square { trees: Tree[]; lines: Points[]; x: number; z: number; /** What lies there on the day and with the wind of `key`. */ lying?: { key: string; drifts: Drift[]; piles: ReturnType<typeof piles> } }

/** Drifts and heaps are laid this far from where one looks, metres: further off they are not to be told apart. */
const NEAR = 500;

export class Leaves {
  readonly group = stationary(new THREE.Group());
  /** Drawn by Trees into its map of the ground, over the heaps under the crowns. */
  readonly litter: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private squares = new Map<string, Square>();
  private air: THREE.InstancedMesh;
  private heaps: Many | null = null;
  private flying: Leaf[] = [];
  private date = '';
  private wet = 0;
  /** The wind the drifts were laid for, and where the flyers were chosen. */
  private laid = '';
  private chosen = '';

  constructor(map: { value: THREE.Vector3 }) {
    const face = new THREE.CircleGeometry(0.11, 5).scale(1, 0.65, 1).rotateX(-Math.PI / 2);
    // Two faces that both look up to the sky: a leaf lets the light through, and turned away from it would be black.
    const back = face.clone();
    back.index!.array.reverse();
    const leaf = mergeGeometries([face, back]);
    this.air = new THREE.InstancedMesh(leaf, new THREE.MeshLambertMaterial(), 700);
    this.air.frustumCulled = false;
    this.air.count = 0;
    this.group.add(this.air);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 2, 1, 0, 3, 2]);
    geometry.instanceCount = 0;
    this.litter = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { map },
      vertexShader: `uniform vec3 map; attribute vec4 spot, colour; varying vec2 vAt; varying vec4 vLeaves;
        void main() {
          vAt = position.xy;
          vLeaves = colour;
          vec2 at = spot.xy + spot.zw * position.x * 1.8 + vec2(-spot.w, spot.z) * position.y * 0.6;
          gl_Position = vec4(vec2(at.x - map.x, map.y - at.y) / map.z * 2.0, 0.0, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying vec4 vLeaves;
        void main() {
          float thick = vLeaves.a * (1.0 - smoothstep(0.4, 1.0, abs(vAt.y))) * (1.0 - smoothstep(0.7, 1.0, abs(vAt.x)));
          gl_FragColor = vec4(vLeaves.rgb * thick, thick);
        }`,
    }));
    this.litter.frustumCulled = false;
  }

  add(key: string, x: number, z: number, grove: Grove, lines: Points[]) {
    this.squares.set(key, { trees: treesOf(grove, x, z), lines, x, z });
    this.chosen = '';
  }
  remove(key: string) {
    if (this.squares.delete(key)) this.chosen = '';
  }

  setMoment(date: string, wet: number) {
    [this.date, this.wet] = [date, wet];
    this.chosen = '';
    // Another wetness changes only what flies.
  }

  /**
   * Lays the drifts and heaps round the place looked at, anew when the day, the wind or the squares there have changed; each square
   * is worked out once. True when the map of the ground has to be drawn again.
   */
  lay(breeze: THREE.Vector2, { x, z }: { x: number; z: number }) {
    if (!this.date) return false;
    const day = `${this.date} ${Math.round(breeze.angle() * 4)}`;
    const near = [...this.squares].filter(([, s]) => Math.hypot(Math.max(s.x - x, 0, x - s.x - 1000), Math.max(s.z - z, 0, z - s.z - 1000)) < NEAR);
    const key = `${day} ${near.map(([name]) => name).join()}`;
    if (key !== this.laid) {
      // One square a frame: there may be thousands of stretches in it.
      const next = near.find(([, s]) => s.lying?.key !== day)?.[1];
      if (next) {
        next.lying = { key: day, drifts: drifts(next.lines, next.x, next.z, next.trees, this.date, breeze), piles: piles(next.lines, next.x, next.z, next.trees, this.date) };
        return false;
      }
      this.laid = key;
      this.spread(near.map(([, s]) => s.lying!));
      return true;
    }
    this.heaps?.settle();
    return false;
  }

  private spread(lying: NonNullable<Square['lying']>[]) {
    const found = lying.flatMap(l => l.drifts);
    const geometry = this.litter.geometry;
    geometry.dispose();
    geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(found.flatMap(d => [d.x, d.z, d.dx, d.dz])), 4));
    geometry.setAttribute('colour', new THREE.InstancedBufferAttribute(new Float32Array(found.flatMap((d, i) => [...COLOURS[(d.kind + i) % COLOURS.length].toArray(), d.thick])), 4));
    geometry.instanceCount = found.length;

    if (this.heaps) {
      this.group.remove(this.heaps);
      this.heaps.dispose();
      this.heaps = null;
    }
    const matrix = new THREE.Matrix4();
    const places = lying.flatMap(l => l.piles).map(({ x, z, size }) => matrix.makeScale(size, size * 0.75, size * 0.85).setPosition(x, 0, z).clone());
    if (places.length) this.group.add((this.heaps = standing([{ geometry: mound, material: dry }], places)));
  }

  /** Moves the leaves in the air; `time` is that of the city in seconds, so a pause holds them. True when something moves in sight. */
  update(camera: THREE.Camera, target: THREE.Vector3, time: number, breeze: THREE.Vector2) {
    // From high up a leaf is less than a point.
    const low = camera.position.y < 70;
    const key = low ? `${Math.round(target.x / 15)}_${Math.round(target.z / 15)}` : '-';
    if (key !== this.chosen) {
      this.chosen = key;
      const near = [...this.squares.values()].filter(s => target.x > s.x - 60 && target.x < s.x + 1060 && target.z > s.z - 60 && target.z < s.z + 1060);
      this.flying = low ? airborne(near.flatMap(s => s.trees), this.date, this.wet, target.x, target.z) : [];
      this.air.count = this.flying.length;
      this.flying.forEach((leaf, i) => this.air.setColorAt(i, COLOURS[Math.floor(leaf.seed * 97) % COLOURS.length]));
      if (this.air.instanceColor) this.air.instanceColor.needsUpdate = true;
    }
    if (!this.flying.length) return false;
    const matrix = new THREE.Matrix4(), turn = new THREE.Euler();
    this.flying.forEach((leaf, i) => {
      const [x, y, z] = leafAt(leaf, time, breeze);
      this.air.setMatrixAt(i, matrix.makeRotationFromEuler(turn.set(time * 2 + leaf.seed * 9, leaf.seed * 20, time * 1.3)).setPosition(x, y, z));
    });
    this.air.instanceMatrix.needsUpdate = true;
    return true;
  }
}

const mound = new THREE.IcosahedronGeometry(1, 1).scale(1, 0.55, 1);
{
  // A heap of leaves is ragged, not a ball.
  const p = mound.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const rough = 0.8 + (((p.getX(i) * 37.1 + p.getZ(i) * 91.7 + p.getY(i) * 53.3) % 1) + 1) % 1 * 0.4;
    p.setXYZ(i, p.getX(i) * rough, Math.max(-0.02, p.getY(i) * rough), p.getZ(i) * rough);
  }
  mound.computeVertexNormals();
}
const dry = new THREE.MeshLambertMaterial({ color: '#9a6f2c' });
