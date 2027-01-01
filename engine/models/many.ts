import * as THREE from 'three';
import { counted, firstView } from './assets.ts';
import type { Lighter, Numbers, Shape } from './lighten.ts';

/** How far the surface of each lighter copy of a shape may stray from the true one, metres. The first is the shape as it is. */
export const ERRORS = [0, 0.01, 0.03, 0.1, 0.3, 1];
/** An error smaller than this, in points of the screen, is not seen. */
const UNSEEN = 0.7;
/** One more command to draw takes the computer as long as so many triangles. */
const COMMAND = 2000;
/** What moves is drawn as far as this outside of the picture: its shadow and the light of its lamps reach into it. */
const AROUND = 30;

/** Where the viewer looks from, and how many metres of error a metre away are not seen. Until that is known everything is drawn as it is. */
const eye = { at: new THREE.Vector3(), slack: 0, view: new THREE.Frustum() };
const matrix = new THREE.Matrix4();
const spot = new THREE.Vector3();
/** To be told before every frame. `height` of the picture in its points. */
export function lookFrom(camera: THREE.PerspectiveCamera, height: number) {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  eye.at.setFromMatrixPosition(camera.matrixWorld);
  eye.slack = (UNSEEN * 2) / (camera.projectionMatrix.elements[5] * height);
  eye.view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}
/** The lightest copy whose error is not seen from so far away. `size`: how many times the thing is larger than its shape. */
export function copyFor(distance: number, slack = eye.slack, size = 1) {
  let copy = 0;
  while (copy + 1 < ERRORS.length && ERRORS[copy + 1] * size <= slack * distance) copy++;
  return copy;
}

let worker: Worker | undefined;
const asked: ((answer: Lighter | null) => void)[] = [];
/** Shapes are lightened one after another in a thread of its own, so no frame waits for it. */
function ask(shape: Shape) {
  if (!worker) {
    worker = new Worker(new URL('./lighten.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => asked.shift()?.(data);
    worker.onerror = error => {
      console.error('everything is drawn as it is', error);
      for (const done of asked.splice(0)) done(null);
    };
  }
  worker.postMessage(shape);
  return new Promise<Lighter | null>(done => asked.push(done));
}
const numbersOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Numbers =>
  a instanceof THREE.InterleavedBufferAttribute ? { array: a.data.array, size: a.itemSize, stride: a.data.stride, offset: a.offset } : { array: a.array, size: a.itemSize, stride: a.itemSize, offset: 0 };
type Stretch = [number, number, number];
/** What lighten() has to know of a shape. */
export function shapeOf(geometry: THREE.BufferGeometry, stretch: Stretch): Shape {
  const { position, normal, uv, ...others } = geometry.attributes as Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  return { points: position.count, place: numbersOf(position), normal: normal && numbersOf(normal), uv: uv && numbersOf(uv), others: Object.values(others).map(numbersOf), index: geometry.index?.array ?? null, stretch, errors: ERRORS };
}
/** From now on the shape knows its lighter copies. */
export function learn(geometry: THREE.BufferGeometry, { index, starts }: Lighter, stretch: Stretch) {
  geometry.setIndex(new THREE.BufferAttribute(index, 1)).setDrawRange(0, starts[1]);
  Object.assign(geometry.userData, { starts, stretch });
}

/** One material of a model. */
export interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** What its shadow is drawn with. */
  depth?: THREE.Material;
  /** Keeps its own colour whatever the thing is painted. */
  plain?: boolean;
  /** Is always drawn as it is. */
  whole?: boolean;
}
interface Rank { count: number; meshes: THREE.InstancedMesh[]; lists: { from: THREE.InstancedBufferAttribute; to: THREE.InstancedBufferAttribute }[] }

const NOT_SEEN = 255;
let wanted = new Uint8Array(0);

/**
 * Many things of one model. The same as THREE.InstancedMesh, but each of them is drawn no finer than can be seen from where the viewer is,
 * and what is smaller than a point of the screen is not drawn at all.
 */
export class Many extends THREE.Object3D {
  count: number;
  instanceMatrix: THREE.InstancedBufferAttribute;
  instanceColor: THREE.InstancedBufferAttribute | null = null;
  /** Other numbers of each thing, for the shaders. */
  extras: Record<string, THREE.InstancedBufferAttribute> = {};
  private model: Part[] = [];
  private radius = 0;
  /** The largest of them next to the one for which the copies were made. */
  private largest = 1;
  /** Triangles of the whole model in each copy; of one only, until the lighter ones are ready. */
  private weights: number[] = [];
  /** The things that are drawn with the same copy. */
  private ranks: (Rank | undefined)[] = [];
  private seen = { from: new THREE.Vector3(Infinity), slack: 0, nearest: 0, version: -1 };

  constructor(parts: Part[], count: number) {
    super();
    this.count = count;
    this.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(count * 16), 16);
    this.parts = parts;
  }

  get parts() {
    return this.model;
  }
  set parts(parts: Part[]) {
    if (parts === this.model) return;
    this.dispose();
    this.model = parts;
    this.radius = 0;
    for (const { geometry, whole } of parts) {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const { center, radius } = geometry.boundingSphere!;
      this.radius = Math.max(this.radius, center.length() + radius);
      if (whole || geometry.userData.asked) continue;
      geometry.userData.asked = true;
      // The place of every thing in the queue is counted only now: before the first view nothing else would be loaded.
      void firstView.then(() => {
        const stretch = this.stretch();
        return counted(ask(shapeOf(geometry, stretch))).then(lighter => lighter && learn(geometry, lighter, stretch));
      });
    }
  }
  /** The largest of them next to their shape: what is modelled one unit high may stand ten metres high, and a mast is stretched upwards only. */
  private stretch() {
    const { instanceMatrix: { array: at }, count } = this;
    const most: Stretch = [0, 0, 0];
    for (let i = 0; i < count * 16; i += 16) for (let axis = 0; axis < 3; axis++) most[axis] = Math.max(most[axis], Math.hypot(at[i + axis * 4], at[i + axis * 4 + 1], at[i + axis * 4 + 2]));
    return most.map(s => s || 1) as Stretch;
  }

  setMatrixAt(i: number, place: THREE.Matrix4) {
    place.toArray(this.instanceMatrix.array, i * 16);
  }
  getMatrixAt(i: number, place: THREE.Matrix4) {
    place.fromArray(this.instanceMatrix.array, i * 16);
  }
  setColorAt(i: number, colour: THREE.Color) {
    this.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(this.instanceMatrix.count * 3).fill(1), 3);
    colour.toArray(this.instanceColor.array, i * 3);
  }
  /** Whether one may see anything of a thing that stands there. */
  sees(x: number, y: number, z: number) {
    if (!eye.slack) return true;
    spot.set(x, y, z);
    // The first four planes are the sides of the picture; nothing is cut off near or far.
    for (let i = 0; i < 4; i++) if (eye.view.planes[i].distanceToPoint(spot) < -this.radius - AROUND) return false;
    return true;
  }
  /** Shadows come and go at once, without waiting for the next spread(). */
  cast(on: boolean) {
    this.castShadow = on;
    for (const mesh of this.children) mesh.castShadow = on;
  }

  /** Gives every thing the copy it is to be drawn with. To be called when they have moved. */
  spread() {
    const { count, model, radius, instanceMatrix: { array: at }, seen } = this;
    const weights = model.every(p => p.geometry.userData.starts) ? ERRORS.map((_, r) => model.reduce((sum, { geometry: { userData: { starts } } }) => sum + (starts[r + 1] - starts[r]) / 3, 0)) : [0];
    if (weights.length !== this.weights.length) this.dispose();
    this.weights = weights;
    if (wanted.length < count) wanted = new Uint8Array(count * 2);
    const [sx, sy, sz] = (model[0]?.geometry.userData.stretch ?? [1, 1, 1]) as Stretch;
    const from = this.worldToLocal(spot.copy(eye.at));
    const many = weights.map(() => 0);
    seen.nearest = Infinity;
    this.largest = 0;
    for (let i = 0, k = 0; i < count; i++, k += 16) {
      const x = Math.hypot(at[k], at[k + 1], at[k + 2]), y = Math.hypot(at[k + 4], at[k + 5], at[k + 6]), z = Math.hypot(at[k + 8], at[k + 9], at[k + 10]);
      const reach = radius * Math.max(x, y, z);
      const away = Math.max(0, Math.hypot(at[k + 12] - from.x, at[k + 13] - from.y, at[k + 14] - from.z) - reach);
      // Next to the largest, for which the copies were made.
      const size = Math.max(x / sx, y / sy, z / sz);
      seen.nearest = Math.min(seen.nearest, away);
      this.largest = Math.max(this.largest, size);
      wanted[i] = !size || reach * 2 < (eye.slack / UNSEEN) * away ? NOT_SEEN : weights.length > 1 ? copyFor(away, eye.slack, size) : 0;
      if (wanted[i] !== NOT_SEEN) many[wanted[i]]++;
    }
    // A copy for a few things only is not worth a command of its own: they join those who are drawn finer.
    const joins = many.map((_, r) => r);
    for (let r = weights.length - 1; r > 0; r--) {
      let finer = r - 1;
      while (finer >= 0 && !many[finer]) finer--;
      if (finer < 0 || !many[r] || many[r] * (weights[finer] - weights[r]) >= COMMAND * model.length) continue;
      many[finer] += many[r];
      joins[r] = finer;
    }
    for (const rank of this.ranks) if (rank) rank.count = 0;
    for (let i = 0; i < count; i++) {
      if (wanted[i] === NOT_SEEN) continue;
      let r = wanted[i];
      while (joins[r] !== r) r = joins[r];
      const rank = (this.ranks[r] ??= this.muster(r));
      for (const { from: { array: theirs, itemSize }, to: { array: own } } of rank.lists) for (let k = 0; k < itemSize; k++) own[rank.count * itemSize + k] = theirs[i * itemSize + k];
      rank.count++;
    }
    for (const rank of this.ranks) if (rank) {
      for (const { to } of rank.lists) {
        to.clearUpdateRanges();
        to.addUpdateRange(0, rank.count * to.itemSize);
        to.needsUpdate = true;
      }
      for (const mesh of rank.meshes) Object.assign(mesh, { count: rank.count, visible: rank.count > 0 });
    }
  }

  /** The same for things that stand still: nothing is done until they have changed or the viewer has come noticeably nearer. */
  settle() {
    const { seen } = this;
    const version = this.instanceMatrix.version + (this.instanceColor?.version ?? 0) + (this.model.every(p => p.geometry.userData.starts) ? 0.5 : 0);
    if (version === seen.version && Math.abs(eye.slack / seen.slack - 1) < 0.05 && eye.at.distanceTo(seen.from) < Math.max(0.5, seen.nearest * 0.05)) return;
    this.spread();
    Object.assign(seen, { version, slack: eye.slack });
    seen.from.copy(eye.at);
    for (const mesh of this.children as THREE.InstancedMesh[]) {
      mesh.frustumCulled = true;
      if (mesh.visible) mesh.computeBoundingSphere();
    }
  }

  private muster(r: number): Rank {
    const list = (from: THREE.InstancedBufferAttribute) => ({ from, to: new THREE.InstancedBufferAttribute(new Float32Array(from.array.length), from.itemSize).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute });
    const places = list(this.instanceMatrix);
    const colours = this.instanceColor && list(this.instanceColor);
    const extras = Object.entries(this.extras).map(([name, from]) => [name, list(from)] as const);
    const meshes = this.model.flatMap(({ geometry, material, depth, plain }) => {
      const { userData: { starts }, attributes, index, boundingBox, boundingSphere } = geometry;
      if (starts && starts[r] === starts[r + 1]) return [];
      const shape = Object.assign(new THREE.BufferGeometry(), { attributes: { ...attributes }, index, boundingBox, boundingSphere });
      for (const [name, { to }] of extras) shape.setAttribute(name, to);
      const mesh = new THREE.InstancedMesh(shape, material, 0);
      Object.assign(mesh, { instanceMatrix: places.to, instanceColor: plain ? null : (colours?.to ?? null), frustumCulled: false, castShadow: this.castShadow, receiveShadow: this.receiveShadow, renderOrder: this.renderOrder, customDepthMaterial: depth });
      if (starts) {
        shape.setDrawRange(starts[r], starts[r + 1] - starts[r]);
        // A shadow needs no more than the squares of its map can show.
        mesh.onBeforeShadow = (renderer, _scene, _camera, sun) => {
          const { left, right } = sun as THREE.OrthographicCamera;
          const coarser = Math.max(r, copyFor(1, ((right - left) / renderer.getRenderTarget()!.width) * UNSEEN, this.largest));
          shape.setDrawRange(starts[coarser], starts[coarser + 1] - starts[coarser]);
        };
        mesh.onAfterShadow = () => shape.setDrawRange(starts[r], starts[r + 1] - starts[r]);
      }
      this.add(mesh);
      return [mesh];
    });
    return { count: 0, meshes, lists: [places, ...(colours ? [colours] : []), ...extras.map(([, e]) => e)] };
  }

  /** Lets the video card forget everything but the points of the shapes, which others may be using. */
  dispose() {
    for (const mesh of [...this.children] as THREE.InstancedMesh[]) {
      mesh.removeFromParent();
      mesh.dispose();
      for (const name in this.model[0].geometry.attributes) mesh.geometry.deleteAttribute(name);
      mesh.geometry.index = null;
      mesh.geometry.dispose();
    }
    this.ranks = [];
    this.seen.version = -1;
  }
}
