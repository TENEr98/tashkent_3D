import * as THREE from 'three';
import { city } from '../city.ts';
import { type Model, onModel } from '../models/assets.ts';
import { carOf } from '../traffic/cars.ts';
import { jitter, times } from './kit.ts';

/** A mark: at which of the PLACES it is, metres across, how it is turned, and which of the four splashes. */
export interface Spot { place: number; size: number; turn: number; look: number }
/** A point of a surface and which way it faces, in the axes of the car. */
export interface Hit { x: number; y: number; z: number; nx: number; ny: number; nz: number }
export interface Parked { number: number; x: number; z: number; heading: number }
/** A bird on the wing that may drop something: where it is and which way it flies. */
export interface Dropper { x: number; y: number; z: number; heading: number; /** Of its mark, see Species.drops. */ size: number }
export interface Around {
  x: number;
  z: number;
  cars: Parked[];
  /** Phones have fewer kinds of cars. */
  light: boolean;
  /** The car of the visitor, while they drive it. */
  own: { x: number; y?: number; z: number; heading: number; climb?: number } | null;
  birds: Dropper[];
  /** Millimetres of rain now. */
  rain: number;
  /** Seconds by the clock of the city. */
  clock: number;
  /** Is there the trunk of a tree within five metres? */
  shaded(x: number, z: number): boolean;
}

/** From how far a mark of a few centimetres is still seen, metres. */
const REACH = 40;
const BIRD_REACH = 45;
const CEILING = 40;
const LIVE = 40;
const FALL = 9.8;
/** The visitor drives this one, see actors.ts. */
const OWN: { model: string; size: [number, number, number] } = { model: 'nexia', size: [4.48, 1.39, 1.66] };

/**
 * Where on a car birds hit: shares of its length and width from the middle, forward and to the right; bonnet, windscreen, roof, tail.
 * Always the same few, so the shape of a model is asked only once, when it comes: later it may have left the memory.
 */
export const PLACES = ([[9, 0.28, 0.42], [6, 0.1, 0.22], [10, -0.2, 0.04], [7, -0.46, -0.38]] as const)
  .flatMap(([count, from, to], zone) => times(count, i => [from + ((i + jitter(i + zone * 9)) / count) * (to - from), (jitter(i * 5 + zone) - 0.5) * 0.56] as const));
/** Half of a pigeon's mark of the larger kind. */
const HALF = 0.035;
/** How far a mark may be from the surface under its edge. */
const FLAT = 0.007;

/** The tops of a model at the PLACES, null where it is too steep or bent for a mark to lie flat. `size`: length, height, width. */
export function topsOf(parts: Pick<Model[number], 'geometry' | 'material'>[], [length, height, width]: [number, number, number]): (Hit | null)[] {
  // Of every place the middle and the four corners of a mark.
  const probes = PLACES.map(([ahead, aside]) => {
    const [x, z] = [ahead * length, aside * width];
    return [[x, z], [x + HALF, z + HALF], [x - HALF, z + HALF], [x + HALF, z - HALF], [x - HALF, z - HALF]].map(([x, z]): Hit => ({ x, y: 0, z, nx: 0, ny: 0, nz: 0 }));
  });
  const middles = probes.flatMap(([{ x, z }]) => [x, z]);
  for (const { geometry: { index, attributes: { position } }, material } of parts) {
    // Racks and visors are fitted to some cars only, see variety.ts.
    if (/^(Rack|Visors|Shades)$/.test(material.name)) continue;
    const p = position.array, low = height * 0.3, count = (index ?? position).count;
    for (let i = 0; i < count; i += 3) {
      const a = (index ? index.getX(i) : i) * 3, b = (index ? index.getX(i + 1) : i + 1) * 3, c = (index ? index.getX(i + 2) : i + 2) * 3;
      const ay = p[a + 1], by = p[b + 1], cy = p[c + 1];
      if (ay < low && by < low && cy < low) continue;
      const ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], cx = p[c], cz = p[c + 2];
      const ux = bx - ax, uz = bz - az, vx = cx - ax, vz = cz - az, up = uz * vx - ux * vz;
      if (up < 1e-9 && up > -1e-9) continue;
      const x0 = (ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx) - HALF, x1 = (ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx) + HALF;
      const z0 = (az < bz ? (az < cz ? az : cz) : bz < cz ? bz : cz) - HALF, z1 = (az > bz ? (az > cz ? az : cz) : bz > cz ? bz : cz) + HALF;
      for (let k = 0; k < middles.length; k += 2) {
        if (x0 > middles[k] || x1 < middles[k] || z0 > middles[k + 1] || z1 < middles[k + 1]) continue;
        for (const hit of probes[k / 2]) {
          const dx = hit.x - ax, dz = hit.z - az, s = (dz * vx - dx * vz) / up, t = (uz * dx - ux * dz) / up;
          if (s < 0 || t < 0 || s + t > 1) continue;
          const uy = by - ay, vy = cy - ay, y = ay + s * uy + t * vy;
          if (y <= hit.y) continue;
          const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, n = Math.hypot(nx, up, nz) * Math.sign(up);
          Object.assign(hit, { y, nx: nx / n, ny: up / n, nz: nz / n });
        }
      }
    }
  }
  return probes.map(([hit, ...edge]) => (hit.ny > 0.45 && edge.every(e => Math.abs(hit.y - (hit.nx * (e.x - hit.x) + hit.nz * (e.z - hit.z)) / hit.ny - e.y) * hit.ny < FLAT) ? hit : null));
}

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

const spot = (next: () => number, place = Math.floor(next() * PLACES.length)): Spot => ({ place, size: 0.03 + next() * 0.06, turn: next() * Math.PI * 2, look: Math.floor(next() * 4) });

/** The marks on a parked car. */
export function spotsOf(seed: number, underTree: boolean): Spot[] {
  const next = random(seed);
  if (next() >= (underTree ? 0.42 : 0.085)) return [];
  return times(underTree ? 3 + Math.floor(next() * 5) : 1 + Math.floor(next() * 2), () => spot(next));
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

/** What pigeons leave on cars: seen on those that stand near, now and then dropped before one's eyes, washed off by rain. */
export class Droppings {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private looks: THREE.InstancedBufferAttribute;
  /** Of every kind of car that has come. */
  private tops = new Map<string, (Hit | null)[]>();
  /** Marks that were there before, by car. */
  private old = new Map<number, Spot[]>();
  /** And those that have fallen since. */
  private marks: Mark[] = [];
  private drop: { x: number; y: number; z: number; start: number; seconds: number; to: THREE.Vector3; mark: Mark } | null = null;
  private due = 0;
  private washed = 0;
  private clock = 0;
  private wet = false;
  private ownHit = false;
  private shown = '';
  private luck: () => number;

  constructor(luck = Math.random) {
    this.luck = luck;
    onModel.add((name, parts) => this.learn(name, parts));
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

  /** A model has come: if it is a car, where marks lie on it is found out now. */
  learn(name: string, parts: Pick<Model[number], 'geometry' | 'material'>[]) {
    const kind = city.cars?.find(c => c.model === name);
    if (kind) this.tops.set(name, topsOf(parts, kind.size));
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
        let spots = this.old.get(seed);
        if (!spots) this.old.set(seed, (spots = spotsOf(seed, view.shaded(c.x, c.z))));
        if (fade) for (const s of spots) if (this.onCar(view, c, s, camera)) put(s, fade);
      }
      for (const m of this.marks) {
        const c = m.car === 'own' ? view.own : m.car === undefined ? undefined : seen.get(m.car);
        if (m.car === undefined) {
          if (!near(m.x, m.z)) continue;
          matrix.compose(at.set(m.x, 0.03, m.z), turn.setFromAxisAngle(up, m.turn), one);
        } else if (!c || !this.onCar(view, c, m, camera)) continue;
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
      if (this.old.size > 2000) this.old.clear();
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

  /** Leaves in `matrix` the place of a mark on a parked car or on that of the visitor; false when it cannot lie there. */
  private onCar(view: Around, c: Parked | NonNullable<Around['own']>, { place, turn: aside }: Spot, camera: THREE.Camera) {
    const own = 'number' in c ? null : c;
    const { model } = own ? OWN : carOf((c as Parked).number, view.light);
    const hit = this.tops.get(model)?.[place];
    if (!hit) return false;
    car.compose(at.set(c.x, own?.y ?? 0, c.z), turn.setFromEuler(euler.set(0, -c.heading, Math.atan(own?.climb ?? 0))), one);
    normal.set(hit.nx, hit.ny, hit.nz);
    tilt.setFromUnitVectors(up, normal).multiply(turn.setFromAxisAngle(up, aside));
    // The depth buffer is logarithmic, so polygonOffset does nothing here. From afar the car itself is drawn less exactly, a point of the screen off.
    const lift = 0.005 + camera.position.distanceTo(at) * 0.0011;
    matrix.multiplyMatrices(car, local.compose(at.set(hit.x, hit.y, hit.z).addScaledVector(normal, lift), tilt, one));
    return true;
  }

  /** Once in a minute or two one of the birds near the viewer lets go. */
  private happen(now: number, view: Around) {
    const { luck } = this;
    if (this.drop) {
      const { start, seconds, mark } = this.drop;
      if (now - start < seconds * 1000) return;
      this.marks.push(mark);
      if (this.marks.length > LIVE) this.marks.shift();
      this.drop = null;
    }
    if (!this.due) this.due = now + 60_000 + luck() * 60_000;
    if (now < this.due) return;
    const birds = view.birds.filter(b => Math.hypot(b.x - view.x, b.z - view.z) < BIRD_REACH);
    if (!birds.length) return;
    const fall = (b: Dropper) => {
      const seconds = Math.sqrt((2 * b.y) / FALL);
      // It keeps the speed of the bird, less what the air takes.
      return { seconds, x: b.x + Math.cos(b.heading) * 3 * seconds, z: b.z + Math.sin(b.heading) * 3 * seconds };
    };
    /** Where it falls on a car: the nearest place of it that can be hit. */
    const onto = (c: Parked | NonNullable<Around['own']>, x: number, z: number) => {
      const { model, size: [length, , width] } = 'number' in c ? carOf(c.number, view.light) : OWN;
      const [dx, dz, cos, sin] = [x - c.x, z - c.z, Math.cos(c.heading), Math.sin(c.heading)];
      const [ahead, aside] = [dx * cos + dz * sin, dz * cos - dx * sin];
      const tops = this.tops.get(model);
      if (!tops || Math.abs(ahead) > length * 0.48 || Math.abs(aside) > width * 0.4) return null;
      let [best, least] = [null as (Hit & { place: number }) | null, Infinity];
      tops.forEach((hit, place) => {
        const away = hit ? Math.hypot(hit.x - ahead, hit.z - aside) : Infinity;
        if (away < least) [best, least] = [{ ...hit!, place }, away];
      });
      return best as (Hit & { place: number }) | null;
    };
    const landing = (b: Dropper) => {
      const { x, z } = fall(b);
      for (const c of view.cars) {
        const hit = onto(c, x, z);
        if (hit) return { c, hit };
      }
      return null;
    };
    const mine = !!view.own && !this.ownHit && luck() < 0.5;
    const over = mine ? undefined : birds.find(landing);
    // Ten seconds of patience for a bird that is just above a car.
    if (!mine && !over && now < this.due + 10_000) return;
    const bird = over ?? birds[Math.floor(luck() * birds.length)];
    const { x, z, seconds } = fall(bird);
    const found = mine ? { c: view.own!, hit: onto(view.own!, view.own!.x, view.own!.z) } : landing(bird);
    const mark: Mark = { ...spot(luck, found?.hit?.place ?? 0), x, z, washed: 0 }, to = new THREE.Vector3(x, 0.03, z);
    mark.size *= bird.size;
    if (found?.hit) {
      const { c, hit } = found;
      mark.car = 'number' in c ? seedOf(c.x, c.z) : 'own';
      if (mark.car === 'own') this.ownHit = true;
      to.set(c.x + Math.cos(c.heading) * hit.x - Math.sin(c.heading) * hit.z, hit.y, c.z + Math.sin(c.heading) * hit.x + Math.cos(c.heading) * hit.z);
    }
    this.drop = { x: bird.x, y: bird.y, z: bird.z, start: now, seconds, to, mark };
    this.due = now + 60_000 + luck() * 60_000;
  }
}
