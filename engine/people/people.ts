import * as THREE from 'three';
import { counted, firstView, loadGltf } from '../models/assets.ts';
import { Many } from '../models/many.ts';
import { once } from '../once.ts';
import { astride, bake, BONES, bytes, type Clips, FEET, hailing, MADE, type Motion, MOTIONS, MOVES, ON_MAT, readClips, type Rig, RIGHT_HAND, seated, skeleton } from './motions.ts';
import { bowl, china } from '../tea/china.ts';
import { stationary } from '../ground/stationary.ts';

/** Files in frontend/public/models/people; a name stands twice when one meets such people more often. */
export const TOWNSFOLK = [
  'm02', 'f02', 'm08', 'f01', 'b06', 'f06', 'm14', 'f05', 'm03', 'f11', 'm11', 'g02', 'm17', 'f08', 'b01', 'bf3',
  'm10', 'f15', 'k01', 'f14', 'm05', 'm08', 'g01', 'f06', 'm02', 'f11', 'm15', 'f05', 'b06',
] as const;
/** Bare arms or a thin shirt: not for the cold months. */
const SUMMERY: readonly string[] = ['m08', 'm11', 'm14', 'm15', 'b06', 'f01', 'f02', 'f08', 'f11', 'g01'];
export const dressed = (month: number) => (month > 3 && month < 11 ? TOWNSFOLK : TOWNSFOLK.filter(name => !SUMMERY.includes(name)));
export const BUILDERS = ['w06', 'w07', 'w08'] as const;
/** In a light shirt and dark trousers. */
export const WAITERS: readonly Name[] = ['m08', 'm02'];
export type Name = (typeof TOWNSFOLK)[number] | (typeof BUILDERS)[number];

/** Pale, because they are multiplied by the colours of the clothes in the photograph. */
const TINTS = ['#ffffff', '#ffffff', '#dbe4f2', '#f3d8cc', '#cdd9ca', '#b4bcca', '#ecdfc2', '#a6abb3', '#e2c9d8'].map(c => new THREE.Color(c));
const PLAIN = new THREE.Color('#ffffff');

/** Stays with a person for life, 0..1. */
const chance = (id: number, salt: number) => {
  const v = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const height = (id: number) => 0.93 + chance(id, 2) * 0.1;
const tint = (id: number) => TINTS[Math.floor(chance(id, 3) * TINTS.length)];
const TAN = new THREE.Color(0.88, 0.77, 0.68);

interface Gait { x: number; z: number; metres: number; moving: number }
/** Whom they look like, and when they were last about, milliseconds. */
interface Walker extends Gait { name: Name; seen: number }
/** Steps follow the ground really covered, so feet do not slide and whoever stands does not mark time. */
export function pace(gait: Gait, x: number, z: number, dt: number) {
  const moved = Math.hypot(x - gait.x, z - gait.z);
  [gait.x, gait.z] = [x, z];
  if (dt <= 0) return;
  // A jump is somebody else's place taken over, not a stride.
  const speed = moved > 1.5 ? 1.2 : moved / dt;
  if (moved <= 1.5) gait.metres += moved;
  gait.moving += (Math.min(1, speed / 0.5) - gait.moving) * Math.min(1, dt * 6);
}

const POSE = `
  attribute vec4 skinIndex, skinWeight, _cloth, step;
  uniform highp sampler2D poses;
  uniform float frames;
  uniform vec3 neck;
  mat3x4 bone(float index, int frame) {
    int x = int(index + 0.5) * 3;
    return mat3x4(texelFetch(poses, ivec2(x, frame), 0), texelFetch(poses, ivec2(x + 1, frame), 0), texelFetch(poses, ivec2(x + 2, frame), 0));
  }
  mat3x4 body(int frame) {
    return bone(skinIndex.x, frame) * skinWeight.x + bone(skinIndex.y, frame) * skinWeight.y + bone(skinIndex.z, frame) * skinWeight.z + bone(skinIndex.w, frame) * skinWeight.w;
  }
  mat3x4 between(float at, int first) {
    float whole = floor(at);
    float part = at - whole;
    return body(first + int(whole)) * (1.0 - part) + body(first + int(mod(whole + 1.0, frames))) * part;
  }
  mat3x4 posture() {
    // The whole part of y / frames says which movement: first standing, then those of MOVES.
    float clip = floor(step.y / frames), moving = max(step.z, 0.0);
    return between(max(step.x, 0.0), 0) * moving + between(step.y - clip * frames, int(frames) * (1 + int(clip))) * (1.0 - moving);
  }
  // Whoever sits in a car, z is below nought for them, turns the head by x to the right.
  vec3 glance(vec3 v, vec3 about) {
    if (step.z >= 0.0) return v;
    float by = step.x * dot(skinWeight, vec4(lessThan(abs(skinIndex - 5.0), vec4(0.5))));
    v -= about;
    return vec3(v.x * cos(by) - v.z * sin(by), v.y, v.z * cos(by) + v.x * sin(by)) + about;
  }`.replaceAll('step', 'gait');

function pose(material: THREE.Material, poses: { value: THREE.DataTexture }, frames: number, neck: THREE.Vector3, lit: boolean) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { poses, frames: { value: frames }, neck: { value: neck } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${POSE}`).replace('#include <begin_vertex>', `${lit ? '' : 'mat3x4 posed = posture();'}\nvec3 transformed = glance(vec4(position, 1.0) * posed, neck);`);
    if (lit) shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'mat3x4 posed = posture();\nvec3 objectNormal = glance(normalize(vec4(normal, 0.0) * posed), vec3(0.0));')
      .replace('#include <color_vertex>', `#include <color_vertex>\nvColor.rgb = mix(mix(vec3(1.0), vec3(${TAN.toArray()}), gait.w), vColor.rgb, _cloth.x);${SOCKS}\nif (gait.z < 0.0) vColor.rgb *= -gait.z;`);
  };
}

/** Nobody sits on a mat in shoes: the feet of those who do are in dark socks. The two bones of each foot are one after the other. */
const SOCKS = `
  if (${ON_MAT.map(m => `abs(floor(gait.y / frames) - ${MOTIONS.indexOf(m as (typeof MOTIONS)[number]) + 1}.0) < 0.5`).join(' || ')})
    if (${FEET.map(b => `abs(skinIndex.x - ${b + 0.5}) < 0.75`).join(' || ')}) vColor.rgb = vec3(0.07, 0.07, 0.08);`;

/** Sitting, drinking tea and the like come when somebody first does it. */
const learnt = once((): Promise<Clips> => counted(fetch(`${import.meta.env.BASE_URL}models/people/motions.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`motions.json: HTTP ${res.status}`)))).then(readClips)));

const table = (numbers: Uint16Array<ArrayBuffer>, bones: number) => {
  const texture = new THREE.DataTexture(numbers, bones * 3, numbers.length / (bones * 12), THREE.RGBAFormat, THREE.HalfFloatType);
  texture.needsUpdate = true;
  return texture;
};

/** Copies of one person. */
class Look {
  mesh: Many | null = null;
  /** Was anybody drawn with it last time? */
  about = false;
  stride = 1.4;
  frames = 24;
  /** Seconds in one round of standing about. */
  idle = 10;
  /** Seconds in one round of every movement, once they are learnt. */
  rounds: number[] | null = null;
  /** Where the bowl of tea is in every frame: x, y, z. */
  grip = new Float32Array(0);
  private poses: { value: THREE.DataTexture } | null = null;
  /** About what the head turns when they sit in a car. */
  private neck = new THREE.Vector3();
  /** Where the head begins on a scooter, from the hips: a helmet sits over it. */
  readonly crown = new THREE.Vector3();
  private rig: Rig & { sex: 'm' | 'f'; lift: Record<string, number> } | null = null;
  private asked = false;
  constructor(name: Name, capacity: number, group: THREE.Group, load: typeof loadGltf) {
    firstView.then(() => load(`${import.meta.env.BASE_URL}models/people/${name}.glb`)).then(
      ({ scene }) => {
        const source = scene.getObjectByName('p') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        const { bones, poses, rig, scale, sex, lift, stride, frames, idle } = source.userData as { bones: number; poses: string; rig: string; scale: number; sex: 'm' | 'f'; lift: Record<string, number>; stride: number; frames: number; idle: number };
        Object.assign(this, { stride, frames, idle });
        this.rig = { sex, lift, scale, bones: Array.from(new Uint16Array(bytes(rig)), THREE.DataUtils.fromHalfFloat) };
        const texture = (this.poses = { value: table(new Uint16Array(bytes(poses)), bones) });
        const { material, geometry } = source;
        pose(material, texture, frames, this.neck, true);
        const shadow = new THREE.MeshDepthMaterial({ map: material.map, alphaTest: 0.5, side: THREE.DoubleSide });
        pose(shadow, texture, frames, this.neck, false);
        const mesh = new Many([{ geometry, material, depth: shadow }], capacity);
        mesh.extras.gait = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
        mesh.receiveShadow = true;
        mesh.count = 0;
        group.add(mesh);
        this.mesh = mesh;
      },
      error => console.error(`${name}: this person stays at home`, error),
    );
  }
  /** Adds the movements to the table of poses. */
  learn() {
    if (this.asked || !this.rig || !this.poses) return;
    this.asked = true;
    const { rig, poses, frames } = this;
    learnt().then(clips => {
      const known = poses.value.image.data as unknown as Uint16Array;
      const size = frames * BONES * 12;
      const all = new Uint16Array(size * (2 + MOVES.length)), learn = (i: number, clip: Clips['sit']['m'], lift: number) => all.set(bake(rig, clip, frames, lift, new Float32Array(size)).map(THREE.DataUtils.toHalfFloat), size * (2 + i));
      all.set(known);
      MOTIONS.forEach((name, i) => learn(i, clips[name][rig.sex], rig.lift[name]));
      // In a car the hips are at the origin.
      const sit = clips.sit[rig.sex], [drives, rides] = [true, false].map(steers => seated(rig, sit, frames, steers)), lift = -skeleton(rig, drives, 0)[0][7];
      learn(MOVES.indexOf('drive'), drives, lift);
      learn(MOVES.indexOf('ride'), rides, lift);
      const courier = astride(rig, sit, frames), low = -skeleton(rig, courier, 0)[0][7], top = skeleton(rig, courier, 0)[5];
      learn(MOVES.indexOf('moto'), courier, low);
      learn(MOVES.indexOf('stop'), astride(rig, sit, frames, true), low);
      this.crown.set(top[3], top[7] + low, top[11]);
      learn(MOVES.indexOf('hail'), hailing(rig, clips.wave[rig.sex], frames), rig.lift.wave);
      const head = skeleton(rig, drives, frames >> 1)[5];
      this.neck.set(head[3], head[7] + lift, head[11]);
      this.grip = new Float32Array(frames * 3);
      for (let f = 0; f < frames; f++) {
        const hand = skeleton(rig, clips.tea[rig.sex], f)[RIGHT_HAND];
        // From the wrist to the fingertips, where a bowl is held.
        const reach = [0, 4, 8].map(row => hand[row] * 100);
        this.grip.set([hand[3] + reach[0] * 0.11, hand[7] + reach[1] * 0.11 + rig.lift.tea, hand[11] + reach[2] * 0.11], f * 3);
      }
      poses.value.dispose();
      poses.value = table(all, BONES);
      this.rounds = MOVES.map(name => clips[name in MADE ? MADE[name as keyof typeof MADE] : (name as (typeof MOTIONS)[number])][rig.sex].seconds);
    }).catch(error => {
      console.error('people cannot sit down', error);
      setTimeout(() => { this.asked = false; }, 5000);
    });
  }
}

const matrix = new THREE.Matrix4();
const hold = new THREE.Matrix4();
const position = new THREE.Vector3();
const turn = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const size = new THREE.Vector3();

/**
 * People drawn from real rigged models. Every id keeps its face, clothes and height.
 * Give each one a place every frame between begin and end: whether they walk or stand follows from that.
 */
export class People {
  group = stationary(new THREE.Group());
  private looks = new Map<Name, Look>();
  private gaits = new Map<number, Walker>();
  /** Who is about; may change with the season. */
  names: readonly Name[];
  private capacity: number;
  private now = 0;
  private dt = 0;
  private bowls: THREE.InstancedMesh | null = null;
  private load: typeof loadGltf;
  /** `load`: readGltf for people who are drawn by another renderer than the city's. */
  constructor(names: readonly Name[], capacity: number, load = loadGltf) {
    this.names = names;
    this.capacity = capacity;
    this.load = load;
  }
  private serve(look: Look, frame: number, person: THREE.Matrix4) {
    if (!this.bowls) {
      this.bowls = new THREE.InstancedMesh(bowl(24, true), china(), 60);
      this.bowls.frustumCulled = false;
      this.bowls.count = 0;
      this.group.add(this.bowls);
    }
    if (this.bowls.count >= 60) return;
    const [a, part] = [Math.floor(frame), frame % 1];
    const b = (a + 1) % look.frames;
    const at = (k: number) => look.grip[a * 3 + k] * (1 - part) + look.grip[b * 3 + k] * part;
    // Tipped a little at the lips.
    const tip = THREE.MathUtils.smoothstep(at(1), 0.45, 0.7) * 0.5;
    this.bowls.setMatrixAt(this.bowls.count++, hold.makeRotationZ(tip).setPosition(at(0), at(1), at(2)).premultiply(person));
  }
  /** Nobody has been seen yet: the next ones get their faces anew. */
  forget() {
    this.gaits.clear();
    this.now = 0;
  }
  /** `now` in milliseconds. */
  begin(now: number) {
    this.dt = Math.min(0.1, (now - this.now) / 1000);
    this.now = now;
    for (const { mesh } of this.looks.values()) if (mesh) mesh.count = 0;
    if (this.bowls) this.bowls.count = 0;
  }
  /** A face nobody around wears: twins side by side spoil the street. */
  private unlike(id: number, x: number, z: number, names: readonly Name[]) {
    const taken = new Set<Name>();
    for (const [other, g] of this.gaits) if (other !== id && this.now - g.seen < 500 && Math.hypot(g.x - x, g.z - z) < 40) taken.add(g.name);
    for (let k = 0; k < names.length; k++) if (!taken.has(names[(id + k) % names.length])) return names[(id + k) % names.length];
    return names[id % names.length];
  }
  /**
   * Whoever sits has the hips at x, z: on a bench y is the ground under the feet, on a mat its top.
   * Everybody else stands there. `names`: whom this one may look like, if not anybody.
   */
  put(id: number, x: number, y: number, z: number, heading: number, motion: Motion = 'stand', names: readonly Name[] = this.names) {
    let gait = this.gaits.get(id);
    // Somebody new, or gone from one place and come in another, or dressed for another season.
    if (!gait || Math.hypot(x - gait.x, z - gait.z) > 5 || !names.includes(gait.name)) this.gaits.set(id, (gait = { x, z, metres: chance(id, 1) * 3, moving: 0, name: this.unlike(id, x, z, names), seen: this.now }));
    gait.seen = this.now;
    const { name } = gait;
    let look = this.looks.get(name);
    // Loaded when first met.
    if (!look) this.looks.set(name, (look = new Look(name, this.capacity, this.group, this.load)));
    pace(gait, x, z, this.dt);
    const { mesh, frames } = look;
    if (!mesh || mesh.count >= this.capacity || !mesh.sees(x, y, z)) return;
    const i = mesh.count++;
    const tall = height(id);
    mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), turn.setFromAxisAngle(up, -heading), size.setScalar(tall)));
    mesh.setColorAt(i, names === BUILDERS || names === WAITERS ? PLAIN : tint(id));
    const round = (part: number) => (part % 1) * frames * 0.9999;
    const n = motion === 'stand' ? -1 : MOVES.indexOf(motion);
    if (n >= 0) look.learn();
    const doing = n >= 0 && look.rounds ? n + 1 : 0;
    const frame = round(this.now / 1000 / (doing ? look.rounds![n] : look.idle) + chance(id, 4));
    mesh.extras.gait.setXYZW(i, round(gait.metres / (look.stride * tall)), doing * frames + frame, gait.moving, chance(id, 5));
    if (doing && motion === 'tea') this.serve(look, frame, matrix);
  }
  /**
   * Somebody in a car. `seat`: where the hips are, turned as the car is. `steer`: how far the wheel is turned, -1 to 1; null for whoever only rides along.
   * `glance`: how far to the right the head is turned, radians. `light`: what part of it comes in through the glass.
   */
  ride(id: number, seat: THREE.Matrix4, steer: number | null, glance: number, light: number, names: readonly Name[] = this.names, astride?: 'moto' | 'stop') {
    const [x, y, z] = seat.elements.slice(12);
    let gait = this.gaits.get(id);
    if (!gait || !names.includes(gait.name)) this.gaits.set(id, (gait = { x, z, metres: 0, moving: 0, name: this.unlike(id, x, z, names), seen: this.now }));
    Object.assign(gait, { x, z, seen: this.now });
    let look = this.looks.get(gait.name);
    if (!look) this.looks.set(gait.name, (look = new Look(gait.name, this.capacity, this.group, this.load)));
    look.learn();
    const { mesh, frames, rounds } = look;
    if (!rounds || !mesh || mesh.count >= this.capacity || !mesh.sees(x, y, z)) return;
    const i = mesh.count++, n = MOVES.indexOf(astride ?? (steer === null ? 'ride' : 'drive'));
    mesh.setMatrixAt(i, matrix.copy(seat).scale(size.setScalar(height(id))));
    mesh.setColorAt(i, tint(id));
    const frame = steer === null ? ((this.now / 1000 / rounds[n] + chance(id, 4)) % 1) * frames * 0.9999 : ((Math.max(-1, Math.min(1, steer)) + 1) / 2) * (frames - 1);
    mesh.extras.gait.setXYZW(i, glance, (n + 1) * frames + frame, -light, chance(id, 5));
  }
  /** The place for the helmet of whoever sits astride as `seat` stands; null until they can. */
  helmet(id: number, seat: THREE.Matrix4) {
    const look = this.looks.get(this.face(id)!), tall = height(id);
    return look?.rounds ? new THREE.Matrix4().makeTranslation(look.crown.x * tall + 0.02, look.crown.y * tall + 0.1, look.crown.z * tall).premultiply(seat) : null;
  }
  /** Everything one would know somebody by, for whoever draws them from close by. */
  like(id: number) {
    const name = this.face(id);
    return name && { name, tall: height(id), clothes: tint(id), skin: PLAIN.clone().lerp(TAN, chance(id, 5)) };
  }
  /** Whom somebody looks like, while they are about. */
  face = (id: number) => this.gaits.get(id)?.name;
  end() {
    for (const [id, g] of this.gaits) if (this.now - g.seen > 5000) this.gaits.delete(id);
    for (const look of this.looks.values()) {
      // Of whom nobody is left there is nothing to do, once the last have been taken away.
      if (look.mesh && (look.mesh.count || look.about)) look.mesh.spread();
      look.about = !!look.mesh?.count;
    }
    if (this.bowls) this.bowls.instanceMatrix.needsUpdate = true;
  }
  set castShadow(on: boolean) {
    for (const { mesh } of this.looks.values()) mesh?.cast(on);
  }
}

/** Those who wait at a bus stop: metres towards the road and along it from the middle of the shelter. */
export const waiting = (stop: number) =>
  Array.from({ length: Math.floor(chance(stop, 6) * 5) }, (_, i) => ({ ahead: 0.1 + chance(stop + i, 7) * 1.1, aside: -1.5 + i * 0.9 + chance(stop + i, 8) * 0.4, turn: (chance(stop + i, 9) - 0.5) * 1.4 }));
