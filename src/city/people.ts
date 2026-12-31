import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { firstView } from './assets.ts';

/** Files in public/models/people; a name stands twice when one meets such people more often. */
export const TOWNSFOLK = [
  'm02', 'f02', 'm08', 'f01', 'b06', 'f06', 'm14', 'f05', 'm03', 'f11', 'm11', 'g02', 'm17', 'f08', 'b01', 'bf3',
  'm10', 'f15', 'k01', 'f14', 'm05', 'm08', 'g01', 'f06', 'm02', 'f11', 'm15', 'f05', 'b06',
] as const;
/** Bare arms or a thin shirt: not for the cold months. */
const SUMMERY: readonly string[] = ['m08', 'm11', 'm14', 'm15', 'b06', 'f01', 'f02', 'f08', 'f11', 'g01'];
export const dressed = (month: number) => (month > 3 && month < 11 ? TOWNSFOLK : TOWNSFOLK.filter(name => !SUMMERY.includes(name)));
export const BUILDERS = ['w06', 'w07', 'w08'] as const;
type Name = (typeof TOWNSFOLK)[number] | (typeof BUILDERS)[number];

/** Pale, because they are multiplied by the colours of the clothes in the photograph. */
const TINTS = ['#ffffff', '#ffffff', '#dbe4f2', '#f3d8cc', '#cdd9ca', '#b4bcca', '#ecdfc2', '#a6abb3', '#e2c9d8'].map(c => new THREE.Color(c));
const PLAIN = new THREE.Color('#ffffff');

/** Stays with a person for life, 0..1. */
const chance = (id: number, salt: number) => {
  const v = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Gait { x: number; z: number; metres: number; moving: number }
/** Which of the names they look like, and when they were last about, milliseconds. */
interface Walker extends Gait { face: number; seen: number }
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
  mat3x4 posture() { return between(step.x, 0) * step.z + between(step.y, int(frames)) * (1.0 - step.z); }`.replaceAll('step', 'gait');

function pose(material: THREE.Material, poses: THREE.DataTexture, frames: number, lit: boolean) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { poses: { value: poses }, frames: { value: frames } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${POSE}`).replace('#include <begin_vertex>', `${lit ? '' : 'mat3x4 posed = posture();'}\nvec3 transformed = vec4(position, 1.0) * posed;`);
    if (lit) shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'mat3x4 posed = posture();\nvec3 objectNormal = normalize(vec4(normal, 0.0) * posed);')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(mix(vec3(1.0), vec3(0.88, 0.77, 0.68), gait.w), vColor.rgb, _cloth.x);');
  };
}

/** Copies of one person. */
class Look {
  mesh: THREE.InstancedMesh | null = null;
  stride = 1.4;
  frames = 24;
  /** Seconds in one round of standing about. */
  idle = 10;
  constructor(name: Name, capacity: number, group: THREE.Group) {
    firstView.then(() => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/people/${name}.glb`)).then(
      ({ scene }) => {
        const source = scene.getObjectByName('p') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        const { bones, poses, ...rest } = source.userData as { bones: number; poses: string; stride: number; frames: number; idle: number };
        Object.assign(this, rest);
        const numbers = new Uint16Array(Uint8Array.from(atob(poses), c => c.charCodeAt(0)).buffer);
        const texture = new THREE.DataTexture(numbers, bones * 3, rest.frames * 2, THREE.RGBAFormat, THREE.HalfFloatType);
        texture.needsUpdate = true;
        const { material, geometry } = source;
        if (material.map) material.map.anisotropy = 4;
        geometry.setAttribute('gait', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
        pose(material, texture, rest.frames, true);
        const shadow = new THREE.MeshDepthMaterial({ map: material.map, alphaTest: 0.5, side: THREE.DoubleSide });
        pose(shadow, texture, rest.frames, false);
        const mesh = new THREE.InstancedMesh(geometry, material, capacity);
        mesh.customDepthMaterial = shadow;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.setColorAt(0, PLAIN);
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.count = 0;
        group.add(mesh);
        this.mesh = mesh;
      },
      error => console.error(`${name}: this person stays at home`, error),
    );
  }
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const turn = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const size = new THREE.Vector3();

/**
 * People drawn from real rigged models. Every id keeps its face, clothes and height.
 * Give each one a place every frame between begin and end: whether they walk or stand follows from that.
 */
export class People {
  group = new THREE.Group();
  private looks = new Map<Name, Look>();
  private gaits = new Map<number, Walker>();
  /** Who is about; may change with the season. */
  names: readonly Name[];
  private capacity: number;
  private now = 0;
  private dt = 0;
  constructor(names: readonly Name[], capacity: number) {
    this.names = names;
    this.capacity = capacity;
  }
  /** `now` in milliseconds. */
  begin(now: number) {
    this.dt = Math.min(0.1, (now - this.now) / 1000);
    this.now = now;
    for (const { mesh } of this.looks.values()) if (mesh) mesh.count = 0;
  }
  /** A face nobody around wears: twins side by side spoil the street. */
  private unlike(id: number, x: number, z: number) {
    const taken = new Set<number>();
    for (const [other, g] of this.gaits) if (other !== id && this.now - g.seen < 500 && Math.hypot(g.x - x, g.z - z) < 40) taken.add(g.face % this.names.length);
    for (let k = 0; k < this.names.length; k++) if (!taken.has((id + k) % this.names.length)) return id + k;
    return id;
  }
  put(id: number, x: number, y: number, z: number, heading: number) {
    let gait = this.gaits.get(id);
    // Somebody new, or gone from one place and come in another.
    if (!gait || Math.hypot(x - gait.x, z - gait.z) > 5) this.gaits.set(id, (gait = { x, z, metres: chance(id, 1) * 3, moving: 0, face: this.unlike(id, x, z), seen: this.now }));
    gait.seen = this.now;
    const name = this.names[gait.face % this.names.length];
    let look = this.looks.get(name);
    // Loaded when first met.
    if (!look) this.looks.set(name, (look = new Look(name, this.capacity, this.group)));
    pace(gait, x, z, this.dt);
    const { mesh, frames } = look;
    if (!mesh || mesh.count >= this.capacity) return;
    const i = mesh.count++;
    const tall = 0.93 + chance(id, 2) * 0.1;
    mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), turn.setFromAxisAngle(up, -heading), size.setScalar(tall)));
    mesh.setColorAt(i, this.names === BUILDERS ? PLAIN : TINTS[Math.floor(chance(id, 3) * TINTS.length)]);
    const round = (part: number) => (part % 1) * frames * 0.9999;
    mesh.geometry.getAttribute('gait').setXYZW(i, round(gait.metres / (look.stride * tall)), round(this.now / 1000 / look.idle + chance(id, 4)), gait.moving, chance(id, 5));
  }
  end() {
    for (const { mesh } of this.looks.values()) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = mesh.geometry.getAttribute('gait').needsUpdate = true;
    }
  }
  set castShadow(on: boolean) {
    for (const { mesh } of this.looks.values()) if (mesh) mesh.castShadow = on;
  }
}

/** Those who wait at a bus stop: metres towards the road and along it from the middle of the shelter. */
export const waiting = (stop: number) =>
  Array.from({ length: Math.floor(chance(stop, 6) * 5) }, (_, i) => ({ ahead: 0.1 + chance(stop + i, 7) * 1.1, aside: -1.5 + i * 0.9 + chance(stop + i, 8) * 0.4, turn: (chance(stop + i, 9) - 0.5) * 1.4 }));
