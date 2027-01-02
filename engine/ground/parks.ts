import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { waterMaterial } from './fountains.ts';
import { handOverPictures } from './handOver.ts';
import { bar, box, glow, type Kind, KINDS, lit, painted, type Part, part, textured } from './parks-models.ts';
import { type ParksData, type Pool, PROPS, type Slide } from './parks-layout.ts';
import { dressed, People } from '../people/people.ts';
import type { Points } from '../types.ts';
import { stationary } from './stationary.ts';

interface View { x: number; z: number; distance: number; hour: number }
/** x, z and radius in metres of something built on the first approach. */
interface Plot { x: number; z: number; far: number; make(): THREE.Object3D; built?: THREE.Object3D }

const TILE = 300;
const matrix = new THREE.Matrix4();
const local = new THREE.Matrix4();
const colour = new THREE.Color();
const chance = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** One part of all things of a kind: only the ones near the viewer are drawn. */
class Copies {
  group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private asked = false;
  private base: Float32Array;
  private seen: number[] = [];
  private kind: Kind;
  private part: Part;
  private far: number;
  private list: number[];
  constructor(kind: Kind, part: Part, list: number[]) {
    this.kind = kind;
    this.part = part;
    this.list = list;
    this.far = part.far ?? kind.far;
    const n = list.length / 4;
    this.base = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) {
      const [x, z, degrees, size] = list.slice(i * 4, i * 4 + 4);
      matrix.makeRotationY((-degrees * Math.PI) / 180).scale(new THREE.Vector3().setScalar(size / 10)).setPosition(x / 10, kind.y ?? 0, z / 10).toArray(this.base, i * 16);
    }
  }
  /** Chooses the things around the viewer; the model is fetched when the first one comes near. */
  choose(view: View, shown: boolean) {
    this.seen = [];
    if (shown && view.distance < this.far * 1.4) {
      for (let i = 0; i < this.list.length / 4; i++) if (Math.hypot(this.list[i * 4] / 10 - view.x, this.list[i * 4 + 1] / 10 - view.z) < this.far) this.seen.push(i);
    }
    if (this.seen.length && !this.asked) {
      this.asked = true;
      Promise.resolve(this.part.make()).then(
        parts => {
          const copies = (this.list.length / 4) * (this.part.copies ?? 1);
          for (const { geometry, material } of parts) {
            const mesh = new THREE.InstancedMesh(geometry, material, copies);
            mesh.frustumCulled = false;
            mesh.receiveShadow = true;
            if (this.kind.tints) mesh.setColorAt(0, colour.set('#fff'));
            this.meshes.push(mesh);
            this.group.add(mesh);
          }
          this.write(this.at);
        },
        error => console.error('This thing stays out of the parks', error),
      );
    }
    this.write(this.at);
  }
  /** The time of the city as it was last told, seconds. */
  private at = 0;
  /** True when something is moving in sight. */
  move(time: number) {
    this.at = time;
    if (!this.part.moves || !this.seen.length || !this.meshes.length) return false;
    this.write(time);
    return true;
  }
  shadows(on: boolean) {
    for (const mesh of this.meshes) mesh.castShadow = on;
  }
  private write(time: number) {
    const { pose, copies = 1 } = this.part;
    this.group.visible = this.seen.length > 0;
    for (const mesh of this.meshes) {
      let n = 0;
      for (const i of this.seen) {
        for (let k = 0; k < copies; k++) {
          matrix.fromArray(this.base, i * 16);
          if (pose) matrix.multiply(pose(local, time, chance(i + 1) * 7, k));
          mesh.setMatrixAt(n, matrix);
          if (this.kind.tints) mesh.setColorAt(n, colour.set(this.kind.tints[Math.floor(chance(i * 3 + 2) * this.kind.tints.length)]));
          n++;
        }
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

/** Parks, zoo, rides and water parks from parks.json. */
export class Parks {
  readonly group = stationary(new THREE.Group());
  readonly data: ParksData;
  private copies: { when: Kind['when']; copies: Copies }[] = [];
  private plots: Plot[] = [];
  private at = { x: Infinity, z: Infinity, distance: 0, bathing: false };
  private month = 7;
  /** In line for the rides. */
  private folk = new People(dressed(7), 40);
  private uniforms = { time: { value: 0 }, night: { value: 0 } };
  private water = waterMaterial(this.uniforms);
  private waters: THREE.Object3D[] = [];
  private paving = new THREE.MeshStandardMaterial({ map: tiles(), vertexColors: true, roughness: 0.85 });
  private trains: { line: THREE.Vector3[]; mesh: THREE.InstancedMesh; gap: number; go(time: number): number[] }[] = [];

  constructor(data: ParksData) {
    this.data = data;
    this.water.color.set('#22b3c6');
    this.water.opacity = 0.82;
    this.group.add(this.folk.group);
    for (const prop of PROPS) {
      const list = data.props[prop];
      if (!list || prop === 'person') continue;
      const kind = KINDS[prop];
      for (const p of kind.parts) {
        const copies = new Copies(kind, p, list);
        this.copies.push({ when: p.when ?? kind.when, copies });
        this.group.add(copies.group);
      }
    }
    const squares = new Map<string, Pool[]>();
    for (const pool of data.pools) {
      const key = [0, 1].map(i => Math.floor(pool.p[i] / 10 / TILE)).join();
      squares.set(key, [...(squares.get(key) ?? []), pool]);
    }
    for (const pools of squares.values()) this.plots.push({ x: pools[0].p[0] / 10, z: pools[0].p[1] / 10, far: 900, make: () => this.bathe(pools) });
    for (let i = 0; i < data.towers.length; i += 3) {
      const [x, z, h] = data.towers.slice(i, i + 3).map(v => v / 10);
      const slides = data.slides.filter(s => Math.hypot(s.p[0] / 10 - x, s.p[2] / 10 - z) < 9);
      this.plots.push({ x, z, far: 1500, make: () => solid(mergeGeometries([...tower(x, z, h), ...slides.flatMap(slideGeometry)])) });
    }
    for (const track of data.coasters) {
      const line = points3(track);
      this.plots.push({ x: line[0].x, z: line[0].z, far: 1600, make: () => this.coaster(line) });
    }
    for (const rail of data.rails) this.plots.push({ x: rail[0] / 10, z: rail[1] / 10, far: 1200, make: () => this.railway(rail) });
    const gates = data.props.gate ?? [];
    data.signs.forEach((name, i) => {
      const [x, z, degrees] = gates.slice(i * 4, i * 4 + 3);
      this.plots.push({ x: x / 10, z: z / 10, far: 350, make: () => sign(name, x / 10, z / 10, degrees) });
    });
  }

  /** Month 1-12, night 0-1. */
  setMoment(month: number, night: number) {
    this.month = month;
    this.folk.names = dressed(month);
    this.uniforms.night.value = night;
    glow.value = night * 0.55;
    for (const m of textured) m.emissiveIntensity = glow.value;
    this.water.emissive.set('#1fa9c0').multiplyScalar(night * 0.35);
    this.at.x = Infinity;
  }

  /** Those in line for the rides get their faces anew. */
  forget() {
    this.folk.forget();
  }

  /** True when the picture has changed. */
  update(now: number, view: View) {
    const time = now / 1000;
    this.uniforms.time.value = time;
    const summer = this.month >= 4 && this.month <= 10;
    const day = view.hour >= 9 && view.hour < 23;
    const bathing = this.month >= 5 && this.month <= 9;
    const open = bathing && view.hour >= 9 && view.hour < 21;
    let moving = false;
    const { at } = this;
    const step = Math.max(15, view.distance * 0.08);
    if (Math.hypot(view.x - at.x, view.z - at.z) > step || Math.abs(view.distance - at.distance) > step || at.bathing !== open) {
      Object.assign(at, { x: view.x, z: view.z, distance: view.distance, bathing: open });
      for (const { when, copies } of this.copies) copies.choose(view, when === 'summer' ? summer : when === 'bathing' ? open : true);
      for (const plot of this.plots) {
        const near = Math.hypot(plot.x - view.x, plot.z - view.z) < plot.far && view.distance < plot.far * 1.5;
        if (near && !plot.built) this.group.add((plot.built = plot.make()));
        if (plot.built) plot.built.visible = near;
      }
      for (const w of this.waters) w.visible = bathing;
      moving = true;
    }
    for (const { copies } of this.copies) {
      moving = copies.move(time) || moving;
      copies.shadows(view.distance < 260);
    }
    this.folk.group.visible = day && view.distance < 350;
    if (this.folk.group.visible) {
      this.folk.begin(now);
      const line = this.data.props.person ?? [];
      for (let i = 0; i < line.length; i += 4) {
        const [x, z] = [line[i] / 10, line[i + 1] / 10];
        if (Math.hypot(x - view.x, z - view.z) < 160) this.folk.put(i / 4, x, 0, z, (line[i + 2] * Math.PI) / 180);
      }
      this.folk.end();
      this.folk.castShadow = view.distance < 260;
    }
    for (const train of this.trains) {
      if (!train.mesh.parent!.visible) continue;
      train.go(time).forEach((s, i) => train.mesh.setMatrixAt(i, onTrack(train.line, s)));
      train.mesh.instanceMatrix.needsUpdate = true;
      moving = true;
    }
    return moving || this.plots.some(p => p.far === 900 && p.built?.visible && bathing);
  }

  private bathe(pools: Pool[]) {
    const [ox, oz] = [pools[0].p[0] / 10, pools[0].p[1] / 10];
    const group = new THREE.Group();
    group.position.set(ox, 0, oz);
    const ground: number[] = [];
    const shades: number[] = [];
    const rims: THREE.BufferGeometry[] = [];
    const sheets: THREE.BufferGeometry[] = [];
    const face = (y: number, css: string, ...p: [number, number][]) => {
      colour.set(css);
      for (const [x, z] of p) {
        ground.push(x, y, z);
        shades.push(colour.r, colour.g, colour.b);
      }
    };
    for (const pool of pools) {
      const ring = Array.from({ length: pool.p.length / 2 }, (_, i): [number, number] => [pool.p[i * 2] / 10 - ox, pool.p[i * 2 + 1] / 10 - oz]);
      if (THREE.ShapeUtils.area(ring.map(p => new THREE.Vector2(...p))) > 0) ring.reverse();
      const css = pool.sand ? '#e3cf9d' : '#ddd6c8';
      // Every edge gets its own paving, they overlap in one plane.
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [nx, nz] = [(-(b[1] - a[1]) / l) * pool.m, ((b[0] - a[0]) / l) * pool.m];
        const [c, d]: [number, number][] = [[b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]];
        for (const t of [[a, b, c], [a, c, d]] as [number, number][][]) face(0.07, css, ...upward(t));
        for (let k = 0; k < 12; k++) face(0.07, css, ...upward([a, ...[k, k + 1].map((j): [number, number] => [a[0] + Math.cos((j / 6) * Math.PI) * pool.m, a[1] + Math.sin((j / 6) * Math.PI) * pool.m])]));
        if (!pool.sand) rims.push(part(new THREE.BoxGeometry(l + 0.35, 0.3, 0.45).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, 0.15, (a[1] + b[1]) / 2), '#f3f1ea'));
      });
      const faces = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)), []);
      for (const f of faces) face(0.1, pool.sand ? '#9fc4b4' : '#7fd0dc', ...upward(f.map(i => ring[i])));
      const surface = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(faces.flatMap(f => upward(f.map(i => ring[i])).flatMap(([x, z]) => [x, 0.2, z]))), 3));
      surface.computeVertexNormals();
      sheets.push(surface.setAttribute('hue', new THREE.BufferAttribute(new Float32Array(faces.length * 3).fill(-1), 1)));
    }
    const floor = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(ground), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(shades), 3));
    floor.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((ground.length / 3) * 2).map((_, i) => (i % 2 ? ground[(i >> 1) * 3 + 2] + oz : ground[(i >> 1) * 3] + ox) / 2), 2));
    floor.computeVertexNormals();
    group.add(new THREE.Mesh(floor, this.paving), ...(rims.length ? [new THREE.Mesh(mergeGeometries(rims), painted)] : []));
    for (const m of group.children) m.receiveShadow = true;
    const water = new THREE.Mesh(mergeGeometries(sheets), this.water);
    water.renderOrder = 1;
    water.visible = this.month >= 5 && this.month <= 9;
    this.waters.push(water);
    group.add(water);
    return group;
  }

  private coaster(track: THREE.Vector3[]) {
    const curve = new THREE.CatmullRomCurve3(track, true);
    const line = curve.getSpacedPoints(240);
    const pieces: THREE.BufferGeometry[] = [];
    const side = (i: number) => new THREE.Vector3().subVectors(line[(i + 1) % 240], line[(i + 239) % 240]).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0));
    for (const k of [-0.55, 0.55]) {
      const rail = new THREE.CatmullRomCurve3(line.slice(0, 240).map((p, i) => p.clone().addScaledVector(side(i), k)), true);
      pieces.push(part(new THREE.TubeGeometry(rail, 360, 0.09, 5, true), '#d8352f'));
    }
    for (let i = 0; i < 240; i++) {
      const p = line[i];
      const s = side(i).multiplyScalar(0.6);
      pieces.push(part(bar(p.clone().add(s).toArray(), p.clone().sub(s).toArray(), 0.05, 4), '#e8ecee'));
      if (i % 8) continue;
      pieces.push(part(bar([p.x, 0, p.z], [p.x, p.y - 0.1, p.z], 0.16), '#f0f2f2'));
      if (p.y > 5) for (const k of [-3, 3]) pieces.push(part(bar([p.x + s.x * k, 0, p.z + s.z * k], [p.x, p.y * 0.75, p.z], 0.1), '#f0f2f2'));
    }
    const group = solid(mergeGeometries(pieces), lit);
    // Time at which the train passes every point: a slow chain up, then as fast as the height allows.
    const top = Math.max(...line.map(p => p.y));
    const peak = line.findIndex(p => p.y === top);
    const steps = [0];
    for (let i = 1; i <= 240; i++) steps.push(steps[i - 1] + line[i].distanceTo(line[i - 1]) / (i <= peak ? 2.6 : i > 232 ? 3 : Math.sqrt(2 * 9.8 * Math.max(0, top - line[i].y) * 0.8 + 9)));
    const lap = steps[240] + 12;
    const car = part(box(1.5, 0.5, 1.1, 0, 0.42), '#2c86c9');
    const mesh = this.train(group, mergeGeometries([car, part(box(0.12, 0.6, 1, -0.5, 0.9), '#f4e04a'), ...[-0.27, 0.27].flatMap(z => [part(new THREE.CapsuleGeometry(0.15, 0.3, 2, 6).translate(0, 0.95, z), '#c8372d'), part(new THREE.SphereGeometry(0.12, 7, 6).translate(0, 1.38, z), '#c99a78')])]), 5);
    this.trains.push({
      line, mesh, gap: 1.8,
      go: time => {
        const t = Math.min(time % lap, steps[240]);
        const i = Math.max(1, steps.findIndex(s => s >= t));
        const at = i - 1 + (t - steps[i - 1]) / (steps[i] - steps[i - 1]);
        const spacing = curve.getLength() / 240;
        return [0, 1, 2, 3, 4].map(k => (at - (k * 1.8) / spacing + 240) % 240);
      },
    });
    return group;
  }

  private railway(rail: Points) {
    const flat = points3(rail.flatMap((v, i) => (i % 2 ? [v] : [v, 1.2])));
    const closed = flat[0].distanceTo(flat.at(-1)!) < 1;
    const curve = new THREE.CatmullRomCurve3(closed ? flat.slice(0, -1) : flat, closed, 'centripetal');
    const total = curve.getLength();
    const n = Math.round(total);
    const line = curve.getSpacedPoints(n);
    const pieces: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const way = line[i + 1].clone().sub(line[i]);
      const s = new THREE.Vector3(-way.z, 0, way.x).normalize();
      for (const k of [-0.375, 0.375]) pieces.push(part(bar(line[i].clone().addScaledVector(s, k).toArray(), line[i + 1].clone().addScaledVector(s, k).toArray(), 0.035, 4), '#8d8f90'));
      pieces.push(part(new THREE.BoxGeometry(0.18, 0.08, 1.3).rotateY(-Math.atan2(way.z, way.x)).translate(line[i].x, 0.06, line[i].z), '#5d4a38'));
    }
    const group = solid(mergeGeometries(pieces));
    const wagon = [part(box(3.4, 0.5, 1.3, 0, 0.55), '#ffffff', 1), part(box(3.4, 0.08, 1.4, 0, 2), '#f4e04a'), ...[-1.6, -0.5, 0.5, 1.6].flatMap(x => [-0.6, 0.6].map(z => part(box(0.07, 1.3, 0.07, x, 1.35, z), '#f3f1ea')))];
    const mesh = this.train(group, mergeGeometries(wagon), 4);
    this.trains.push({
      line, mesh, gap: 3.8,
      go: time => {
        const s = time * 2.4;
        // Round and round, or there and back.
        return [0, 1, 2, 3].map(k => (closed ? (((s - k * 3.8) % total) + total) % total : Math.min(total, Math.max(0, 14 + (total - 16) * (0.5 - 0.5 * Math.cos((s / total) * Math.PI)) - k * 3.8)))).map(d => (d / total) * n);
      },
    });
    return group;
  }
  private train(group: THREE.Object3D, geometry: THREE.BufferGeometry, cars: number) {
    const mesh = new THREE.InstancedMesh(geometry, painted, cars);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }
}

/** Matrix of a car at point number `s` of an evenly divided line. */
function onTrack(line: THREE.Vector3[], s: number) {
  const i = Math.min(line.length - 2, Math.floor(s));
  const [a, b] = [line[i], line[i + 1]];
  const way = b.clone().sub(a).normalize();
  const side = way.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  return new THREE.Matrix4().makeBasis(way, side.clone().cross(way), side).setPosition(a.clone().lerp(b, s - i));
}
const points3 = (p: number[]) => Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[i * 3] / 10, p[i * 3 + 1] / 10, p[i * 3 + 2] / 10));
/** Turns a triangle on the ground so that it faces up. */
function upward(t: [number, number][]) {
  const [a, b, c] = t;
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, c, b] : t;
}
function solid(geometry: THREE.BufferGeometry, material: THREE.Material = painted): THREE.Object3D {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return new THREE.Group().add(mesh);
}

const SLIDES = ['#e8b13a', '#2c86c9', '#d8352f', '#3da65a', '#e8762c', '#7a4aa8', '#28b0b8'];
/** A pipe or a trough along the middle line, with water in it and props under it. */
export function slideGeometry({ p, t, c }: Slide): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3(points3(p), false, 'centripetal');
  const n = Math.max(16, Math.round(curve.getLength() / 0.6));
  const line = curve.getSpacedPoints(n);
  const css = SLIDES[c % SLIDES.length];
  // Cross-section: across, up.
  const arc = (r: number, from: number, to: number, k: number) => Array.from({ length: k + 1 }, (_, i) => [Math.cos(from + ((to - from) * i) / k) * r, Math.sin(from + ((to - from) * i) / k) * r + r]);
  const section = t === 'tube' ? arc(0.65, 0, Math.PI * 2, 14) : t === 'flume' ? arc(0.6, -Math.PI - 0.25, 0.25, 10) : [[-1.5, 0.45], [-1.5, 0], [-0.5, 0], [-0.5, 0.3], [-0.5, 0], [0.5, 0], [0.5, 0.3], [0.5, 0], [1.5, 0], [1.5, 0.45]];
  const sides = line.map((_, i) => new THREE.Vector3().subVectors(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)]).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0)));
  const sweep = (shape: number[][], lift: number, from = 0) => {
    const position: number[] = [];
    const put = (i: number, k: number) => position.push(line[i].x + sides[i].x * shape[k][0], line[i].y + shape[k][1] + lift, line[i].z + sides[i].z * shape[k][0]);
    for (let i = from; i < n; i++) for (let k = 0; k + 1 < shape.length; k++) for (const [a, b] of [[i, k], [i + 1, k], [i, k + 1], [i, k + 1], [i + 1, k], [i + 1, k + 1]]) put(a, b);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
    g.computeVertexNormals();
    return g;
  };
  const lanes = t === 'wide' ? [-1, 0, 1] : [0];
  const pieces = [part(sweep(section, 0), css), ...lanes.map(x => part(sweep([[x - 0.3, 0.06], [x + 0.3, 0.06]], 0), '#bfe9f2'))];
  for (let i = 5; i < n - 3; i += 7) if (line[i].y > 1) pieces.push(part(bar([line[i].x, 0, line[i].z], [line[i].x, line[i].y, line[i].z], 0.1), '#e8ecee'));
  return pieces;
}
/** Platform with a roof and stairs that wind around it. */
export function tower(x: number, z: number, h: number): THREE.BufferGeometry[] {
  const steps = Math.ceil(h / 0.2);
  return [
    ...[-1.7, 1.7].flatMap(a => [-1.7, 1.7].map(b => part(box(0.2, h + 2.6, 0.2, a, (h + 2.6) / 2, b), '#e8ecee'))),
    part(box(3.8, 0.16, 3.8, 0, h - 0.02), '#b9a07a'),
    ...[-1.8, 1.8].map(b => part(box(3.6, 0.07, 0.07, 0, h + 1, b), '#2c86c9')),
    part(new THREE.ConeGeometry(3.1, 1.3, 4).rotateY(Math.PI / 4).translate(0, h + 3.2, 0), '#2c86c9'),
    ...Array.from({ length: steps }, (_, i) => part(box(0.62, 0.07, 1.1, 2.7, (i + 1) * (h / steps)).rotateY(-i * 0.21), '#c9ced0')),
    ...Array.from({ length: Math.floor(steps / 4) }, (_, i) => part(box(0.06, (i * 4 + 1) * (h / steps) + 0.9, 0.06, 3.2, ((i * 4 + 1) * (h / steps) + 0.9) / 2).rotateY(-i * 4 * 0.21), '#2c86c9')),
  ].map(g => g.translate(x, 0, z));
}

/** The name over a gate, readable from both sides. */
function sign(name: string, x: number, z: number, degrees: number) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [768, 96];
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#17616b';
  c.fillRect(0, 0, 768, 96);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '600 58px system-ui, sans-serif';
  c.fillText(name, 384, 50, 730);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  handOverPictures(map);
  const group = new THREE.Group();
  const look = new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.12 });
  for (const s of [1, -1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.82), look);
    plate.position.set(s * 0.48, 5.5, 0);
    plate.rotation.y = (s * Math.PI) / 2;
    group.add(plate);
  }
  group.position.set(x, 0, z);
  group.rotation.y = (-degrees * Math.PI) / 180;
  return group;
}
/** Two metres of square slabs. */
function tiles() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    const v = 232 + Math.floor(chance(i * 7 + k + 1) * 20);
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(i * 32, k * 32, 32, 32);
    c.strokeStyle = '#c4c4c4';
    c.strokeRect(i * 32, k * 32, 32, 32);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
