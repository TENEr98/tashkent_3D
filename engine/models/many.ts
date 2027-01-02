import * as THREE from 'three';
import { counted, firstView } from './assets.ts';
import type { Lighter, Numbers, Shape } from './lighten.ts';

/** How far the surface of each lighter copy of a shape may stray from the true one, metres. The first is the shape as it is. */
export const ERRORS = [0, 0.01, 0.03, 0.1, 0.3, 1];
/** An error smaller than this, in points of the screen or of a map of shadows, is not seen. */
const UNSEEN = 0.7;
/** One more command to draw takes the computer as long as so many triangles. */
const COMMAND = 2000;
/** What moves is drawn as far as this outside of the picture: its shadow and the light of its lamps reach into it. */
const AROUND = 30;
/** What stands still is looked at again when the viewer has turned by so many radians, or moved by so many metres or by such a share of the way to the nearest. */
const [TURN, STEP] = [0.05, 0.5];
/** Side of the squares in which still things are kept, metres. */
const SQUARE = 1500;

/** Where the viewer of this scene is, which way they look, and how many metres of error a metre away are not seen. In scenes of which nothing is known everything is drawn as it is. */
const eye = { scene: null as THREE.Object3D | null, at: new THREE.Vector3(), ahead: new THREE.Vector3(), slack: 0, zoom: 1, view: new THREE.Frustum(), frame: '', frames: 0, strict: false };
const matrix = new THREE.Matrix4();
const spot = new THREE.Vector3();
const ball = new THREE.Sphere();
/** To be told before every frame. `height` of the picture in its points. `strict`: a picture may depend on nothing but the view, so every step counts. */
export function lookFrom(scene: THREE.Scene, camera: THREE.PerspectiveCamera, height: number, strict = false) {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  camera.getWorldDirection(eye.ahead);
  eye.at.setFromMatrixPosition(camera.matrixWorld);
  const { elements } = camera.projectionMatrix;
  eye.slack = (UNSEEN * 2) / (elements[5] * height);
  eye.zoom = elements[5] * Math.tan(Math.PI / 8);
  // The lens, the window, and what of the picture is under a sheet on a phone.
  const frame = [elements[0], elements[5], elements[8], elements[9], height].join();
  if (frame !== eye.frame) eye.frames++;
  eye.frame = frame;
  eye.view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  Object.assign(eye, { scene, strict });
}
/** How many times further the real models are worth bringing out. Only a long lens counts: one that shows things more than twice as large as visitors see them, 45 degrees from top to bottom. */
export const closer = () => Math.max(1, eye.zoom / 2);
/** Whether anything within `reach` of a place is between the four sides of a picture. Nothing is cut off near or far. */
function within({ planes }: THREE.Frustum, place: THREE.Vector3, reach: number) {
  for (let i = 0; i < 4; i++) if (planes[i].distanceToPoint(place) < -reach) return false;
  return true;
}
/** The same for the viewer, and so that it stays true until the next look. */
const inView = (place: THREE.Vector3, reach: number) => within(eye.view, place, reach + STEP + place.distanceTo(eye.at) * TURN * 2);
/** From how far an error of so many metres is not seen. For those who keep to the same rule but are too many to be looked at one by one. */
export const unseenFrom = (error: number) => (eye.slack ? error / eye.slack : Infinity);
/** Whether something within `reach` of a place may be in the picture before the next look. */
export const mayBeSeen = (place: THREE.Vector3, reach: number) => inView(place, reach);
/** The lightest copy whose error is not seen from so far away. `size`: how many times the thing is larger than its shape. */
export function copyFor(distance: number, slack: number, size = 1) {
  let copy = 0;
  while (copy + 1 < ERRORS.length && ERRORS[copy + 1] * size <= slack * distance) copy++;
  return copy;
}

let worker: Worker | null | undefined, rest: ReturnType<typeof setTimeout> | undefined;
const asked: ((answer: Lighter | null) => void)[] = [];
/** Shapes are lightened one after another in a thread of its own, so no frame waits for it. Null when this cannot be done. */
function ask(shape: Shape) {
  clearTimeout(rest);
  if (worker === undefined) {
    worker = new Worker(new URL('./lighten.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      asked.shift()?.(data);
      // It goes home when there is nothing more to do: the room it has taken for the largest shape, a hundred and fifty megabytes, is given back only so.
      if (!asked.length) rest = setTimeout(() => {
        worker?.terminate();
        worker = undefined;
      }, 5000);
    };
    worker.onerror = error => {
      console.error('everything is drawn as it is', error);
      worker = null;
      for (const done of asked.splice(0)) done(null);
    };
  }
  if (!worker) return Promise.resolve(null);
  worker.postMessage(shape);
  return new Promise<Lighter | null>(done => asked.push(done));
}
const numbersOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Numbers =>
  a instanceof THREE.InterleavedBufferAttribute ? { array: a.data.array, size: a.itemSize, stride: a.data.stride, offset: a.offset } : { array: a.array, size: a.itemSize, stride: a.itemSize, offset: 0 };
type Stretch = [number, number, number];
const AS_IS: Stretch = [1, 1, 1];
/** What lighten() has to know of a shape. */
export function shapeOf(geometry: THREE.BufferGeometry, stretch = AS_IS): Shape {
  const { position, normal, uv, ...others } = geometry.attributes as Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  return { points: position.count, place: numbersOf(position), normal: normal && numbersOf(normal), uv: uv && numbersOf(uv), others: Object.values(others).map(numbersOf), index: geometry.index?.array ?? null, stretch, errors: ERRORS };
}
/** From now on the shape knows its lighter copies. */
export function learn(geometry: THREE.BufferGeometry, { index, starts }: Lighter) {
  geometry.setIndex(new THREE.BufferAttribute(index, 1)).setDrawRange(0, starts[1]);
  geometry.userData.starts = starts;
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
  /** Lamps: always drawn as they are too, and they throw no shadow. */
  shines?: boolean;
  /** How long, high and wide the largest of such things is next to the shape: what is modelled one unit high may stand ten metres high, and a mast is stretched upwards only. */
  stretch?: Stretch;
}
/** Things that are drawn together, a mesh for every part of the model. */
interface Rank { count: number; meshes: THREE.InstancedMesh[]; lists: { from: THREE.InstancedBufferAttribute; to: THREE.InstancedBufferAttribute }[] }
/** The first `count` of them are on their way to the video card. */
function send(numbers: THREE.InstancedBufferAttribute, count: number) {
  numbers.clearUpdateRanges();
  numbers.addUpdateRange(0, count * numbers.itemSize);
  numbers.needsUpdate = true;
}
function enlist(rank: Rank, i: number) {
  for (const { from: { array: theirs, itemSize }, to: { array: own } } of rank.lists) for (let k = 0; k < itemSize; k++) own[rank.count * itemSize + k] = theirs[i * itemSize + k];
  rank.count++;
}
function march({ count, lists, meshes }: Rank) {
  for (const { to } of lists) send(to, count);
  for (const mesh of meshes) mesh.count = count;
}
/** A piece of the list. Of things that stand still it is one square of the city, and there is a ball around them. */
interface Run { first: number; end: number; x: number; z: number; ball: THREE.Sphere | null }

/** Math.hypot takes ten times as long, and there are thousands of them. */
const long = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const EVERYWHERE = new THREE.Sphere();
const NOT_SEEN = 255;
let wanted = new Uint8Array(0);
/** What the lights look through that throw shadows. */
const suns = new Set<THREE.Frustum>();

/**
 * Many things of one model. The same as THREE.InstancedMesh, but each of them is drawn no finer than can be seen from where the viewer is;
 * what is out of sight, or smaller than a point of the screen, is not drawn at all. Into a map of shadows goes only what throws its shadow there.
 */
export class Many extends THREE.Object3D {
  count: number;
  instanceMatrix: THREE.InstancedBufferAttribute;
  instanceColor: THREE.InstancedBufferAttribute | null = null;
  /** Other numbers of each thing, for the shaders. */
  extras: Record<string, THREE.InstancedBufferAttribute> = {};
  /** Squares further than this from the middle of the view are passed over, metres: only for things that stand still. */
  far = Infinity;
  private model: Part[] = [];
  private radius = 0;
  /** The largest of them next to the one for which the copies were made. */
  private largest = 1;
  /** Triangles of the whole model in each copy; of one only, until the lighter ones are ready. */
  private weights = [0];
  private counts = new Array<number>(ERRORS.length);
  private joins = new Array<number>(ERRORS.length);
  /** For each copy, those who are drawn with it. */
  private ranks: (Rank | undefined)[] = [];
  /** Those whose shadows are being drawn. */
  private shade: Rank | null = null;
  private runs: Run[] = [];
  /** Same precision as getMaxScaleOnAxis. Rebuilt with the bounds of stationary runs. */
  private shadowRadii = new Float64Array(0);
  /** Those of them that are not too far. */
  private near: Run[] = [];
  /** How it was when they were last looked at. */
  private last = { at: new THREE.Vector3(), ahead: new THREE.Vector3(), frames: 0, nearest: 0, version: -1 };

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
    this.weights = [0];
    this.radius = 0;
    for (const { geometry, whole, shines, stretch } of parts) {
      // Later the numbers may be gone, see lighten() in scene.ts.
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { center, radius } = geometry.boundingSphere!;
      this.radius = Math.max(this.radius, center.length() + radius);
      if (whole || shines || geometry.userData.asked) continue;
      geometry.userData.asked = true;
      // Counted among what is being loaded only from the first view on: that one waits for nothing but the city.
      void firstView.then(() => counted(ask(shapeOf(geometry, stretch)))).then(lighter => lighter && learn(geometry, lighter));
    }
  }
  private get ready() {
    return this.weights.length > 1 || (this.model.length > 0 && this.model.every(p => p.shines || p.geometry.userData.starts));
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
  /** Whether it is known from where they are looked at: a metro station, say, is another scene. */
  private get watched() {
    let top: THREE.Object3D = this;
    while (top.parent) top = top.parent;
    return top === eye.scene;
  }
  /** Whether a thing that moves there, or its shadow, may be in the picture. */
  sees(x: number, y: number, z: number) {
    return !this.watched || within(eye.view, spot.set(x, y, z), this.radius + AROUND);
  }
  /** Whether they throw shadows: from the very next picture on, without waiting for spread(). */
  cast(on: boolean) {
    this.castShadow = on;
    if (on && this.model.length) this.shade ??= this.muster();
    for (const mesh of this.shade?.meshes ?? []) mesh.visible = mesh.castShadow = on;
  }

  /** Gives every thing the copy it is to be drawn with. To be called when they have moved. Those who are in no scene only lend their places to lamps. */
  spread() {
    send(this.instanceMatrix, this.count);
    if (!this.parent) return;
    this.near = this.runs = [{ first: 0, end: this.count, x: 0, z: 0, ball: null }];
    this.choose(this.near);
  }

  /** The same for things that stand still: nothing is done until they have changed or the viewer has moved or turned noticeably. `middle` of the view: for those who are not looked for from `far`. */
  settle(middle?: { x: number; z: number }) {
    const { last } = this;
    const version = this.instanceMatrix.version + (this.instanceColor?.version ?? 0) + (this.ready ? 0.5 : 0);
    const [turn, step] = eye.strict ? [0, 0] : [TURN, Math.max(STEP, last.nearest * TURN)];
    if (version === last.version && eye.frames === last.frames && eye.ahead.distanceTo(last.ahead) <= turn && eye.at.distanceTo(last.at) <= step) return;
    if (version !== last.version) this.survey();
    this.updateWorldMatrix(true, false);
    this.near = middle ? this.runs.filter(({ x, z }) => Math.hypot(x - middle.x, z - middle.z) < this.far + SQUARE * 0.8) : this.runs;
    // Who is out of sight now may come into it, so the nearest of them counts as well.
    let nearest = SQUARE * 0.1;
    this.choose(this.near.filter(run => {
      ball.copy(run.ball!).applyMatrix4(this.matrixWorld);
      if (!this.watched || inView(ball.center, ball.radius)) return true;
      nearest = Math.min(nearest, Math.max(0, ball.distanceToPoint(eye.at)));
      return false;
    }));
    Object.assign(last, { version, frames: eye.frames, nearest: Math.min(nearest, last.nearest) });
    last.at.copy(eye.at);
    last.ahead.copy(eye.ahead);
  }
  /** Finds the squares in the list. */
  private survey() {
    this.runs = [];
    if (this.shadowRadii.length < this.count) this.shadowRadii = new Float64Array(this.count);
    for (let i = 0; i < this.count; i++) {
      this.getMatrixAt(i, matrix);
      spot.setFromMatrixPosition(matrix);
      const [x, z] = [spot.x, spot.z].map(v => (Math.floor(v / SQUARE) + 0.5) * SQUARE);
      let run = this.runs.at(-1);
      if (run?.x !== x || run.z !== z) this.runs.push((run = { first: i, end: i, x, z, ball: new THREE.Sphere().makeEmpty() }));
      run.end = i + 1;
      this.shadowRadii[i] = this.radius * matrix.getMaxScaleOnAxis();
      run.ball!.union(ball.set(spot, this.shadowRadii[i]));
    }
  }

  private choose(runs: Run[]) {
    const { count, model, radius, instanceMatrix: { array: at }, last } = this;
    // The worker supplies the ranges once. Only replacing the model changes their costs.
    if (this.weights.length === 1 && this.ready) {
      this.dispose();
      this.weights = ERRORS.map((_, r) => model.reduce((sum, { geometry: { userData: { starts } } }) => sum + (starts ? (starts[r + 1] - starts[r]) / 3 : 0), 0));
    }
    const { weights, counts: many, joins } = this;
    for (let r = 0; r < weights.length; r++) {
      many[r] = 0;
      joins[r] = r;
    }
    if (wanted.length < count) wanted = new Uint8Array(count * 2);
    const [sx, sy, sz] = model[0]?.stretch ?? AS_IS;
    this.updateWorldMatrix(true, false);
    const slack = this.watched ? eye.slack : 0;
    last.nearest = Infinity;
    this.largest = 0;
    for (const { first, end, ball } of runs) for (let i = first, k = first * 16; i < end; i++, k += 16) {
      const x = long(at[k], at[k + 1], at[k + 2]), y = long(at[k + 4], at[k + 5], at[k + 6]), z = long(at[k + 8], at[k + 9], at[k + 10]);
      const reach = radius * Math.max(x, y, z);
      const away = Math.max(0, spot.set(at[k + 12], at[k + 13], at[k + 14]).applyMatrix4(this.matrixWorld).distanceTo(eye.at) - reach);
      last.nearest = Math.min(last.nearest, away);
      // Next to the largest, for which the copies were made.
      const size = Math.max(x / sx, y / sy, z / sz);
      this.largest = Math.max(this.largest, size);
      wanted[i] = !reach || reach * 2 < (slack / UNSEEN) * away || (slack && ball && !inView(spot, reach)) ? NOT_SEEN : weights.length > 1 ? copyFor(away, slack, size) : 0;
      if (wanted[i] !== NOT_SEEN) many[wanted[i]]++;
    }
    // A copy for a few things only is not worth a command of its own: they join those who are drawn finer.
    for (let r = weights.length - 1; r > 0; r--) {
      let finer = r - 1;
      while (finer >= 0 && !many[finer]) finer--;
      if (finer < 0 || !many[r] || many[r] * (weights[finer] - weights[r]) >= COMMAND * model.length) continue;
      many[finer] += many[r];
      joins[r] = finer;
    }
    for (const rank of this.ranks) if (rank) rank.count = 0;
    for (const { first, end } of runs) for (let i = first; i < end; i++) {
      if (wanted[i] === NOT_SEEN) continue;
      let r = wanted[i];
      while (joins[r] !== r) r = joins[r];
      enlist((this.ranks[r] ??= this.muster(r)), i);
    }
    for (const rank of this.ranks) if (rank) {
      march(rank);
      for (const mesh of rank.meshes) mesh.visible = rank.count > 0;
    }
    if (this.castShadow) this.cast(true);
  }

  /** Those whose shadows fall into the map that is about to be drawn; says whether there are any. */
  private darken(view: THREE.Frustum) {
    const { shade, radius, instanceMatrix: { array: at }, matrixWorld } = this;
    // three.js sends the places of a mesh to the video card once a frame. Only the very first frame draws two maps, and then everybody goes into both.
    const all = suns.size < 2;
    suns.add(view);
    shade!.count = 0;
    for (const { first, end, ball } of this.near) {
      let inside = all;
      if (ball && !all) {
        spot.copy(ball.center).applyMatrix4(matrixWorld);
        if (!within(view, spot, ball.radius)) continue;
        // Only runs crossing the border need individual plane tests. A negative
        // reach in within() moves each boundary *inwards* by the world radius.
        inside = within(view, spot, -ball.radius * matrixWorld.getMaxScaleOnAxis());
      }
      for (let i = first; i < end; i++) {
        const reach = ball ? this.shadowRadii[i] : radius * matrix.fromArray(at, i * 16).getMaxScaleOnAxis();
        if (!reach) continue; // a parked car replaced by its detailed model
        if (inside || within(view, spot.fromArray(at, i * 16 + 12).applyMatrix4(matrixWorld), reach)) enlist(shade!, i);
      }
    }
    march(shade!);
    return shade!.count > 0;
  }

  /** Meshes for those who are drawn with one copy or, without it, for shadows. */
  private muster(copy?: number): Rank {
    const list = (from: THREE.InstancedBufferAttribute) => ({ from, to: new THREE.InstancedBufferAttribute(new Float32Array(from.array.length), from.itemSize).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute });
    const places = list(this.instanceMatrix);
    const colours = copy !== undefined && this.instanceColor && list(this.instanceColor);
    const extras = Object.entries(this.extras).map(([name, from]) => [name, list(from)] as const);
    const meshes = this.model.flatMap(({ geometry, material, depth, plain, shines }, i) => {
      const { userData: { starts }, attributes, index, boundingBox, boundingSphere } = geometry;
      if (copy === undefined ? shines : copy && starts && starts[copy] === starts[copy + 1]) return [];
      const shape = Object.assign(new THREE.BufferGeometry(), { attributes: { ...attributes }, index, boundingBox, boundingSphere });
      for (const [name, { to }] of extras) shape.setAttribute(name, to);
      const draw = (r: number) => starts && shape.setDrawRange(starts[r], starts[r + 1] - starts[r]);
      draw(copy ?? 0);
      const mesh = new THREE.InstancedMesh(shape, material, 0);
      // The ball is only asked for its middle, by which three.js sorts what it draws.
      Object.assign(mesh, { instanceMatrix: places.to, instanceColor: plain || !colours ? null : colours.to, customDepthMaterial: depth, receiveShadow: this.receiveShadow, renderOrder: this.renderOrder, boundingSphere: EVERYWHERE });
      if (copy !== undefined) mesh.frustumCulled = false;
      else {
        // A light looks through a box and the viewer through a pyramid: only a box has parallel sides.
        mesh.intersectsFrustum = view => (view as THREE.Frustum).planes[0].normal.dot((view as THREE.Frustum).planes[1].normal) < -0.99 && (i ? this.shade!.count > 0 : this.darken(view as THREE.Frustum));
        mesh.onBeforeShadow = (renderer, _scene, _camera, light) => {
          const { left, right } = light as THREE.OrthographicCamera;
          draw(copyFor(1, ((right - left) / renderer.getRenderTarget()!.width) * UNSEEN, this.largest || 1));
        };
      }
      this.add(mesh);
      return [mesh];
    });
    return { count: 0, meshes, lists: [places, ...(colours ? [colours] : []), ...extras.map(([, e]) => e)] };
  }

  /** Copies have places of their own. All of them together hardly ever move, and three.js need not ask each part of the model about it. */
  override updateMatrixWorld(force?: boolean) {
    const { position: p, quaternion: q, scale: s, children: { length } } = this, here = !p.x && !p.y && !p.z && q.w === 1 && s.x === 1 && s.y === 1 && s.z === 1;
    if (here && this.settled === length && !force && !this.matrixWorldNeedsUpdate) return;
    super.updateMatrixWorld(force);
    this.settled = here ? length : -1;
  }
  private settled = -1;

  /** Lets the video card forget everything but the points of the shapes, which others may be using. */
  dispose() {
    for (const mesh of [...this.children] as THREE.InstancedMesh[]) {
      mesh.removeFromParent();
      mesh.dispose();
      for (const { geometry } of this.model) for (const name in geometry.attributes) mesh.geometry.deleteAttribute(name);
      mesh.geometry.index = null;
      mesh.geometry.dispose();
    }
    this.ranks = [];
    this.shade = null;
    this.last.version = -1;
  }
}

/** Things that stand about the city for good: neighbours come one after another, so that whole squares are passed over at once. */
export function standing(parts: Part[], places: THREE.Matrix4[], far = Infinity) {
  const square = ({ elements: { 12: x, 14: z } }: THREE.Matrix4) => Math.floor(x / SQUARE) * 1000 + Math.floor(z / SQUARE);
  const stretch = [0, 4, 8].map(k => places.reduce((most, { elements }) => Math.max(most, Math.hypot(elements[k], elements[k + 1], elements[k + 2])), 0) || 1) as Stretch;
  const things = new Many(parts.map(part => ({ ...part, stretch })), places.length);
  places.sort((a, b) => square(a) - square(b)).forEach((place, i) => things.setMatrixAt(i, place));
  return Object.assign(things, { far, castShadow: true, receiveShadow: true });
}
