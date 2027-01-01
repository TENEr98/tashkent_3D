import * as THREE from 'three';
import { carOf } from '../traffic/cars.ts';

/** A place on a car: shares of its length and width from the middle, forward and to the right. */
export interface Spot { ahead: number; aside: number; size: number; turn: number; look: 0 | 1 | 2 | 3 }
/** A point of a surface and which way it faces, in the axes of the car. */
export interface Hit { y: number; nx: number; ny: number; nz: number }
export interface Parked { number: number; x: number; z: number; heading: number; under?: boolean }
/** A bird on the wing that may drop something: where it is and which way it flies. */
export interface Dropper { x: number; y: number; z: number; heading: number; /** Of its mark, see Species.drops. */ size: number }
export interface Around {
  x: number;
  z: number;
  cars: Parked[];
  light: boolean;
  /** The car of the visitor, while they drive it. */
  own: { x: number; y?: number; z: number; heading: number; climb?: number } | null;
  birds: Dropper[];
  /** Millimetres of rain now. */
  rain: number;
  /** Seconds by the clock of the city. */
  clock: number;
  /** The top of the real model, null until it has loaded. */
  surface(model: string, x: number, z: number): Hit | null;
}

const REACH = 60;
const BIRD_REACH = 45;
const CEILING = 40;
const LIVE = 40;
const FALL = 9.8;
/** Above the surface: the depth buffer is logarithmic, so polygonOffset does nothing here. */
const LIFT = 0.006;
/** The visitor drives this one, see actors.ts. */
const OWN: [number, number, number] = [4.48, 1.39, 1.66];

function random(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same car in the same place, whatever the launch. */
export const seedOf = (x: number, z: number) => Math.round(x * 10) * 10007 + Math.round(z * 10);

/** Which of the parked cars (x, z, degrees) have a trunk within five metres; both lists in decimetres. */
export function underTrees(parked: number[], trees: number[]) {
  return Array.from({ length: parked.length / 3 }, (_, i) => {
    for (let t = 0; t < trees.length; t += 2) if (Math.hypot(trees[t] - parked[i * 3], trees[t + 1] - parked[i * 3 + 1]) < 50) return true;
    return false;
  });
}

/** Where on a car birds hit: bonnet, windscreen, roof, tail. */
const ZONES = [[0.28, 0.42], [0.1, 0.22], [-0.2, 0.04], [-0.46, -0.38]];
function spot(next: () => number, grow = 1): Spot {
  const [from, to] = ZONES[Math.floor(next() * ZONES.length)];
  return { ahead: from + next() * (to - from), aside: (next() - 0.5) * 0.52, size: (0.03 + next() * 0.06) * grow, turn: next() * Math.PI * 2, look: Math.floor(next() * 4) as Spot['look'] };
}

/** The marks on a parked car. */
export function spotsOf(seed: number, underTree: boolean): Spot[] {
  const next = random(seed);
  if (next() >= (underTree ? 0.42 : 0.085)) return [];
  return Array.from({ length: underTree ? 3 + Math.floor(next() * 5) : 1 + Math.floor(next() * 2) }, () => spot(next));
}

/** Height along a car as a share of its height, from 0.5 (front) to -0.5, read off the models. */
const SEDAN = [[0.5, 0.49], [0.45, 0.547], [0.4, 0.6], [0.35, 0.635], [0.3, 0.657], [0.25, 0.678], [0.2, 0.722], [0.15, 0.813], [0.1, 0.906], [0.05, 0.986], [0, 1], [-0.1, 1.014], [-0.15, 1.007], [-0.2, 0.993], [-0.25, 0.942], [-0.3, 0.856], [-0.35, 0.78], [-0.4, 0.745], [-0.5, 0.735]];
const TALL = [[0.5, 0.48], [0.45, 0.54], [0.4, 0.57], [0.3, 0.62], [0.25, 0.63], [0.2, 0.7], [0.15, 0.77], [0.1, 0.83], [0.05, 0.87], [0, 0.89], [-0.15, 0.9], [-0.4, 0.87], [-0.5, 0.7]];
const VAN = [[0.5, 0.45], [0.45, 0.555], [0.4, 0.645], [0.35, 0.755], [0.3, 0.845], [0.25, 0.915], [0.2, 0.96], [0.15, 0.98], [0.1, 0.995], [0, 1.01], [-0.4, 1], [-0.45, 0.825], [-0.5, 0.7]];

/** Height and slope of the top of a car, for when there is no model to measure. size: length, height, width. */
export function topOf(size: [number, number, number], ahead: number, aside: number): { y: number; pitch: number } {
  const [length, height, width] = size;
  const tall = height / length;
  // The roof of an off-roader is flat and reaches the full height; the sedan table is the lower one.
  const table = tall > 0.44 ? VAN : tall > 0.36 ? TALL : SEDAN;
  const scale = table === TALL ? height / 0.9 : height;
  // The taller a sedan is for its length, the further forward its glass stands.
  const shift = table === SEDAN ? Math.max(0, tall - 0.31) * 0.8 : 0;
  const a = Math.max(-0.5, Math.min(0.5, ahead - shift));
  const i = Math.max(1, table.findIndex(([at]) => at <= a));
  const [[x0, y0], [x1, y1]] = [table[i - 1], table[i]];
  // Roofs and bonnets fall away a little towards the sides.
  const y = (y0 + ((a - x0) / (x1 - x0)) * (y1 - y0)) * scale - (aside * width) ** 2 * 0.06;
  return { y, pitch: Math.atan(((y1 - y0) * scale) / ((x1 - x0) * length)) };
}

/** The highest point of a soup of triangles straight above (x, z), and the face it lies on. */
export function surfaceAt(p: ArrayLike<number>, x: number, z: number): Hit | null {
  let best: number | null = null;
  let face = 0;
  for (let i = 0; i < p.length; i += 9) {
    const d = (p[i + 5] - p[i + 8]) * (p[i] - p[i + 6]) + (p[i + 6] - p[i + 3]) * (p[i + 2] - p[i + 8]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((p[i + 5] - p[i + 8]) * (x - p[i + 6]) + (p[i + 6] - p[i + 3]) * (z - p[i + 8])) / d;
    if (u < 0 || u > 1) continue;
    const v = ((p[i + 8] - p[i + 2]) * (x - p[i + 6]) + (p[i] - p[i + 6]) * (z - p[i + 8])) / d;
    if (v < 0 || u + v > 1) continue;
    const y = u * p[i + 1] + v * p[i + 4] + (1 - u - v) * p[i + 7];
    if (best === null || y > best) [best, face] = [y, i];
  }
  if (best === null) return null;
  const [ax, ay, az, bx, by, bz] = [0, 1, 2, 0, 1, 2].map((k, j) => p[face + (j < 3 ? 3 : 6) + k] - p[face + k]);
  let [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const n = Math.hypot(nx, ny, nz) * Math.sign(ny || 1);
  return { y: best, nx: nx / n, ny: ny / n, nz: nz / n };
}

/** Four splashes in one small picture: white, a grey-green middle, drops thrown about. */
function atlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  const next = random(293);
  const dot = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  /** A blot with a ragged edge. */
  const blot = (next: () => number, x: number, y: number, r: number, ragged: number) => {
    c.beginPath();
    for (let i = 0; i <= 18; i++) {
      const [a, d] = [(i / 18) * Math.PI * 2, r * (1 + (next() - 0.5) * ragged)];
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.fill();
  };
  for (let look = 0; look < 4; look++) {
    const [x, y] = [(look % 2) * 128 + 64, Math.floor(look / 2) * 128 + 64];
    // Longer than wide: it arrives at an angle.
    c.save();
    c.translate(x, y);
    c.scale([0.8, 0.62, 0.95, 0.7][look], 1);
    // The greyish rim shows it on a white car too.
    for (const [colour, grow] of [['#a9a89a', 1.12], ['#efeee6', 1]] as const) {
      c.fillStyle = c.strokeStyle = colour;
      const same = random(look);
      blot(same, 0, -4, [42, 36, 38, 30][look] * grow, [0.5, 0.7, 0.4, 0.6][look]);
      // Looks 1 and 3 have run down in a streak.
      if (look % 2) { blot(same, 4, 20, 19 * grow, 0.5); blot(same, 7, 38, 11 * grow, 0.4); dot(8, 52, 7 * grow); }
      for (let i = 0; i < 6 + look * 3; i++) {
        const [a, d] = [same() * Math.PI * 2, 46 + same() * 14];
        dot(Math.cos(a) * d, Math.sin(a) * d, (2.5 + same() * 4) * grow);
        if (i % 3) continue;
        c.lineWidth = 5 * grow;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * d * 0.9, Math.sin(a) * d * 0.9); c.stroke();
      }
    }
    // Off the middle and in pieces, or it looks like a fried egg.
    for (const [colour, r] of [['#a3a78c', 24], ['#747a5a', 15], ['#4b4d3b', 7]] as const) {
      c.fillStyle = colour;
      blot(next, -12 + next() * 16, -16 + next() * 20, r, 1.1);
      blot(next, -10 + next() * 20, -4 + next() * 30, r * 0.5, 0.9);
    }
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

interface Mark extends Spot {
  /** The car it sits on: its seed, or 'own'; without it, the asphalt at x, z. */
  car?: number | 'own';
  x: number;
  z: number;
  washed: number;
}

const up = new THREE.Vector3(0, 1, 0);
const one = new THREE.Vector3(1, 1, 1);
const [car, local, matrix] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const [at, size, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [tilt, turn, euler] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler()];

export class Droppings {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private looks: THREE.InstancedBufferAttribute;
  private marks: Mark[] = [];
  private hits = new Map<string, Hit>();
  private drop: { x: number; y: number; z: number; start: number; seconds: number; to: THREE.Vector3; mark: Mark } | null = null;
  private due = 0;
  private washed = 0;
  private clock = 0;
  private wet = false;
  private ownHit = false;
  private shown = '';

  constructor() {
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.looks = new THREE.InstancedBufferAttribute(new Float32Array(600), 1);
    geometry.setAttribute('look', this.looks);
    const material = new THREE.MeshLambertMaterial({ map: typeof document === 'undefined' ? null : atlas(), alphaTest: 0.5, side: THREE.DoubleSide });
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float look;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * 0.5 + vec2(mod(look, 2.0), floor(look / 2.0)) * 0.5;\n#endif');
    };
    this.mesh = new THREE.InstancedMesh(geometry, material, this.looks.count);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    this.group.add(this.mesh);
  }

  /** Redraws the marks around the viewer. True when there are more or fewer to see than before. */
  update(now: number, view: Around, camera: THREE.Camera) {
    this.wash(view);
    if (!view.own) {
      this.ownHit = false;
      this.marks = this.marks.filter(m => m.car !== 'own');
      if (this.drop?.mark.car === 'own') this.drop = null;
    }
    const low = camera.position.y <= CEILING;
    if (low) this.happen(now, view);
    let count = 0;
    const fade = Math.max(0, 1 - this.washed);
    const put = (mark: Spot, scale: number) => {
      if (count >= this.looks.count) return;
      this.looks.array[count] = mark.look;
      this.mesh.setMatrixAt(count++, matrix.scale(size.setScalar(mark.size * scale)));
    };
    if (low) {
      const near = (x: number, z: number) => Math.hypot(x - view.x, z - view.z) < REACH;
      const seen = new Map<number, Parked>();
      for (const c of view.cars) {
        if (!near(c.x, c.z)) continue;
        const seed = seedOf(c.x, c.z);
        seen.set(seed, c);
        if (fade) spotsOf(seed, !!c.under).forEach(s => { this.onCar(view, c, s); put(s, fade); });
      }
      for (const m of this.marks) {
        const c = m.car === 'own' ? view.own : m.car === undefined ? undefined : seen.get(m.car);
        if (m.car === undefined) {
          if (!near(m.x, m.z)) continue;
          matrix.compose(at.set(m.x, 0.03, m.z), turn.setFromAxisAngle(up, m.turn), one);
        } else if (c) this.onCar(view, c, m);
        else continue;
        put(m, 1 - m.washed);
      }
      if (this.drop) {
        const { x, y, z, start, seconds, to } = this.drop;
        const t = Math.min(1, (now - start) / 1000 / seconds);
        // A short streak facing the viewer: a drop of true size would not be seen.
        matrix.compose(at.set(x + (to.x - x) * t, y - (y - to.y) * t * t, z + (to.z - z) * t), camera.quaternion, one);
        matrix.multiply(local.makeRotationX(Math.PI / 2)).multiply(local.makeScale(0.45, 1, 1));
        put({ ...this.drop.mark, look: 2 }, 0.22 / this.drop.mark.size);
      }
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.looks.needsUpdate = true;
    const shown = `${count} ${Math.round(fade * 50)}`;
    const changed = shown !== this.shown;
    this.shown = shown;
    return changed;
  }

  /** An hour of rain by the clock of the city takes everything off. */
  private wash({ rain, clock }: Around) {
    const passed = clock - this.clock;
    const wet = rain > 0.05;
    let step = 0;
    if (wet && this.wet && passed > 0) step = passed / 3600;
    else if (!wet) {
      // Another moment chosen is another city; otherwise the birds take six hours to catch up.
      if (passed < 0 || passed > 600) this.washed = 0;
      else this.washed = Math.max(0, this.washed - passed / 21_600);
    }
    this.clock = clock;
    this.wet = wet;
    if (!step) return;
    this.washed = Math.min(1, this.washed + step);
    for (const m of this.marks) m.washed += step;
    this.marks = this.marks.filter(m => m.washed < 1);
  }

  /** Leaves in `matrix` the place of a mark on a parked car or on that of the visitor. */
  private onCar(view: Around, c: Parked | NonNullable<Around['own']>, s: Spot) {
    const parked = 'number' in c ? c : null;
    const kind = parked && carOf(parked.number, view.light);
    const [model, dimensions] = kind ? [kind.model, kind.size] : ['nexia', OWN];
    const [x, z] = [s.ahead * dimensions[0], s.aside * dimensions[2]];
    const key = `${model} ${s.ahead} ${s.aside}`;
    let hit = this.hits.get(key);
    if (!hit) {
      const real = view.surface(model, x, z);
      if (real) {
        if (this.hits.size > 4000) this.hits.clear();
        this.hits.set(key, (hit = real));
      } else {
        const { y, pitch } = topOf(dimensions, s.ahead, s.aside);
        hit = { y, nx: -Math.sin(pitch), ny: Math.cos(pitch), nz: 0 };
      }
    }
    const own = parked ? null : (c as NonNullable<Around['own']>);
    car.compose(at.set(c.x, own?.y ?? 0, c.z), turn.setFromEuler(euler.set(0, -c.heading, Math.atan(own?.climb ?? 0))), one);
    normal.set(hit.nx, hit.ny, hit.nz);
    tilt.setFromUnitVectors(up, normal).multiply(turn.setFromAxisAngle(up, s.turn));
    matrix.multiplyMatrices(car, local.compose(at.set(x, hit.y, z).addScaledVector(normal, LIFT), tilt, one));
  }

  /** Once in a minute or two one of the birds near the viewer lets go. */
  private happen(now: number, view: Around) {
    if (this.drop) {
      const { start, seconds, mark, to } = this.drop;
      if (mark.car === 'own' && view.own) {
        this.onCar(view, view.own, mark);
        to.setFromMatrixPosition(matrix);
      }
      if (now - start < seconds * 1000) return;
      this.marks.push(mark);
      if (this.marks.length > LIVE) this.marks.shift();
      this.drop = null;
    }
    if (!this.due) this.due = now + 60_000 + Math.random() * 60_000;
    if (now < this.due) return;
    const birds = view.birds.filter(b => Math.hypot(b.x - view.x, b.z - view.z) < BIRD_REACH);
    if (!birds.length) return;
    const fall = (b: Dropper) => {
      const seconds = Math.sqrt((2 * b.y) / FALL);
      // It keeps the speed of the bird, less what the air takes.
      return { seconds, x: b.x + Math.cos(b.heading) * 3 * seconds, z: b.z + Math.sin(b.heading) * 3 * seconds };
    };
    const under = (b: Dropper) => {
      const { x, z } = fall(b);
      for (const c of view.cars) {
        const [length, , width] = carOf(c.number, view.light).size;
        const [dx, dz, cos, sin] = [x - c.x, z - c.z, Math.cos(c.heading), Math.sin(c.heading)];
        const [ahead, aside] = [(dx * cos + dz * sin) / length, (dz * cos - dx * sin) / width];
        if (Math.abs(ahead) < 0.46 && Math.abs(aside) < 0.3) return { c, ahead, aside };
      }
      return null;
    };
    const mine = !!view.own && !this.ownHit && Math.random() < 0.5;
    const over = mine ? undefined : birds.find(b => under(b));
    // Ten seconds of patience for a bird that is just above a car.
    if (!mine && !over && now < this.due + 10_000) return;
    const bird = over ?? birds[Math.floor(Math.random() * birds.length)];
    const hit = mine ? null : under(bird);
    const { x, z, seconds } = fall(bird);
    const mark: Mark = { ...spot(Math.random, bird.size), x, z, washed: 0 };
    const to = new THREE.Vector3(x, 0.03, z);
    if (mine) {
      this.ownHit = true;
      mark.car = 'own';
      this.onCar(view, view.own!, mark);
      to.setFromMatrixPosition(matrix);
    } else if (hit) {
      Object.assign(mark, { car: seedOf(hit.c.x, hit.c.z), ahead: hit.ahead, aside: hit.aside });
      this.onCar(view, hit.c, mark);
      to.setFromMatrixPosition(matrix);
    }
    this.drop = { x: bird.x, y: bird.y, z: bird.z, start: now, seconds, to, mark };
    this.due = now + 60_000 + Math.random() * 60_000;
  }
}
