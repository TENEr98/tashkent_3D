import * as THREE from 'three';

/** What people do besides walking and standing. The same movements serve everybody: only the turns of the bones are stored, once for men and once for women. */
export const MOTIONS = ['sit', 'chat', 'tea', 'teachat', 'talk', 'phone', 'clap', 'wave'] as const;
/** Nobody was recorded in a car, at the wheel or beside it, or stopping one: or riding a scooter: their arms and legs are laid out by seated(), hailing() and astride(), and the rest is that of the movement named here. */
export const MADE = { drive: 'sit', ride: 'sit', hail: 'wave', moto: 'sit', stop: 'sit' } as const;
export const MOVES = [...MOTIONS, ...(Object.keys(MADE) as (keyof typeof MADE)[])] as const;
export type Motion = 'stand' | (typeof MOVES)[number];
/** Cross-legged on a mat; everybody else stands or sits on a seat with the feet on the ground. */
export const ON_MAT: readonly Motion[] = ['tea', 'teachat'];

/** Bones that move the skin; the root comes before them in a clip. */
export const BONES = 22;
/** Parent of each bone, -1 is the root. */
const PARENT = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 4, 10, 11, 12, 1, 14, 15, 16, 1, 18, 19, 20];
export const RIGHT_HAND = 13;
/** The first bone of each foot; the toes come next. */
export const FEET = [16, 20];

export interface Clip {
  /** Seconds of one round. */
  seconds: number;
  /** Position of the root in every frame, millimetres. */
  root: Int16Array;
  /** Quaternions of the root and the bones in every frame, 32767 is one. */
  turns: Int16Array;
}
export type Clips = Record<(typeof MOTIONS)[number], { m: Clip; f: Clip }>;

/** motions.json: numbers as base64. */
export function readClips(file: Record<string, Record<'m' | 'f', { seconds: number; root: string; turns: string }>>): Clips {
  const clip = (c: { seconds: number; root: string; turns: string }): Clip => ({ seconds: c.seconds, root: new Int16Array(bytes(c.root)), turns: new Int16Array(bytes(c.turns)) });
  return Object.fromEntries(Object.entries(file).map(([name, { m, f }]) => [name, { m: clip(m), f: clip(f) }])) as Clips;
}
export const bytes = (text: string) => Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer;

/** Of one person: how tall next to the one the movements were recorded with, where each bone starts from its parent (3 numbers, centimetres), and the way from the skin to the bone (12 numbers). */
export interface Rig { scale: number; bones: ArrayLike<number> }
const PER_BONE = 15;

type Affine = number[]; // three rows of four
const times = (a: Affine, b: ArrayLike<number>, from = 0): Affine => {
  const out = new Array<number>(12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    out[r * 4 + c] = a[r * 4] * b[from + c] + a[r * 4 + 1] * b[from + 4 + c] + a[r * 4 + 2] * b[from + 8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
  }
  return out;
};
const placed = (x: number, y: number, z: number, [qx, qy, qz, qw]: number[]): Affine => {
  const n = 2 / (qx * qx + qy * qy + qz * qz + qw * qw);
  return [
    1 - n * (qy * qy + qz * qz), n * (qx * qy - qz * qw), n * (qx * qz + qy * qw), x,
    n * (qx * qy + qz * qw), 1 - n * (qx * qx + qz * qz), n * (qy * qz - qx * qw), y,
    n * (qx * qz - qy * qw), n * (qy * qz + qx * qw), 1 - n * (qx * qx + qy * qy), z,
  ];
};
/** Recorded in centimetres and looking along z; here people are in metres and look along x. */
const TO_CITY: Affine = [0, 0, 0.01, 0, 0, 0.01, 0, 0, -0.01, 0, 0, 0];

/** Where the bones stand in one frame, in metres. */
export function skeleton({ scale, bones }: Rig, { root, turns }: Clip, frame: number): Affine[] {
  const turn = (bone: number) => Array.from(turns.subarray((frame * (BONES + 1) + bone + 1) * 4, (frame * (BONES + 1) + bone + 2) * 4));
  const base = times(TO_CITY, placed((root[frame * 3] / 10) * scale, (root[frame * 3 + 1] / 10) * scale, (root[frame * 3 + 2] / 10) * scale, turn(-1)));
  const world: Affine[] = [];
  for (let b = 0; b < BONES; b++) world.push(times(PARENT[b] < 0 ? base : world[PARENT[b]], placed(bones[b * PER_BONE], bones[b * PER_BONE + 1], bones[b * PER_BONE + 2], turn(b))));
  return world;
}

/** Rows of the table of poses for one clip: every frame, every bone, three rows of four. `lift` puts the lowest point on the ground. */
export function bake(rig: Rig, clip: Clip, frames: number, lift: number, out: Float32Array) {
  for (let f = 0; f < frames; f++) skeleton(rig, clip, f).forEach((bone, b) => {
    const row = times(bone, rig.bones, b * PER_BONE + 3);
    row[7] += lift;
    out.set(row, (f * BONES + b) * 12);
  });
  return out;
}

/** The middle of a steering wheel ahead of the hips of whoever holds it and above them, its radius, how far it leans forward from upright, and how far the hands go round with it to each side: metres and radians. */
export const HELM = { ahead: 0.34, up: 0.41, radius: 0.18, leans: 0.42, turns: 1.4 };
/** Where a place on the rim is from the middle of the wheel, `round` radians from its top to the right as the driver sees it. */
export const onRim = (round: number) => new THREE.Vector3(Math.sin(HELM.leans) * Math.cos(round), Math.cos(HELM.leans) * Math.cos(round), Math.sin(round)).multiplyScalar(HELM.radius);
/** Towards whoever sits behind the wheel. */
const TO_DRIVER = new THREE.Vector3(-Math.cos(HELM.leans), Math.sin(HELM.leans), 0);
/** Of each arm: the upper arm, the forearm and the hand, and which side it is on; of each leg the same down to the foot. */
const ARMS = [[7, 8, 9, -1], [11, 12, 13, 1]] as const, LEGS = [[14, 15, 16, -1], [18, 19, 20, 1]] as const;
/** From the hips to where the feet rest. */
const PEDALS = { ahead: 0.64, down: 0.16 };
/** How far the back leans against the seat, and how much of that the head makes up for, radians. */
const [LEANS, AHEAD] = [0.4, 0.34];

/** Three rows of four as a place and a turn. */
const joint = ([a, b, c, x, d, e, f, y, g, h, i, z]: Affine) => {
  const [at, turn] = [new THREE.Vector3(), new THREE.Quaternion()];
  new THREE.Matrix4().set(a, b, c, x, d, e, f, y, g, h, i, z, 0, 0, 0, 1).decompose(at, turn, new THREE.Vector3());
  return { at, turn };
};
type Joint = ReturnType<typeof joint>;
/** What one can do with the bones of somebody in one frame. */
interface Puppet {
  bones: Joint[];
  /** Turns a bone and all that hangs on it. */
  swing(bone: number, by: THREE.Quaternion): void;
  /** The same, so that what looks one way looks another. */
  point(bone: number, is: THREE.Vector3, to: THREE.Vector3): void;
  /** From a bone to a place. */
  way(bone: number, to: THREE.Vector3): THREE.Vector3;
  /** Bends two bones so that the third one comes to `goal`, with the joint between them towards `side`. */
  reach(a: number, b: number, c: number, goal: THREE.Vector3, side: THREE.Vector3): void;
}
/** A recorded movement with something changed in every frame; `from` says which recorded frame each is made of. */
function remade(rig: Rig, clip: Clip, frames: number, from: (frame: number) => number, change: (puppet: Puppet, frame: number) => void): Clip {
  const turns = new Int16Array(clip.turns.length), root = new Int16Array(clip.root.length), row = (BONES + 1) * 4;
  for (let f = 0; f < frames; f++) {
    const k = from(f), first = clip.turns.subarray(k * row, k * row + 4), bones = skeleton(rig, clip, k).map(joint);
    const swing: Puppet['swing'] = (bone, by) => {
      const about = bones[bone].at.clone(), moved = new Set([bone]);
      for (let b = bone; b < BONES; b++) if (b === bone || moved.has(PARENT[b])) {
        moved.add(b);
        bones[b].turn.premultiply(by);
        bones[b].at.sub(about).applyQuaternion(by).add(about);
      }
    };
    const point: Puppet['point'] = (bone, is, to) => swing(bone, new THREE.Quaternion().setFromUnitVectors(is.normalize(), to.normalize()));
    const way: Puppet['way'] = (a, to) => to.clone().sub(bones[a].at);
    const reach: Puppet['reach'] = (a, b, c, goal, side) => {
      const [upper, lower] = [bones[a].at.distanceTo(bones[b].at), bones[b].at.distanceTo(bones[c].at)], far = Math.min(way(a, goal).length(), (upper + lower) * 0.995);
      const ahead = way(a, goal).normalize(), out = side.clone().addScaledVector(ahead, -side.dot(ahead)).normalize(), along = (upper * upper + far * far - lower * lower) / (2 * upper * far);
      point(a, way(a, bones[b].at), ahead.multiplyScalar(along).addScaledVector(out, Math.sqrt(Math.max(0, 1 - along * along))));
      point(b, way(b, bones[c].at), way(b, goal));
    };
    change({ bones, swing, point, way, reach }, f);
    root.set(clip.root.subarray(k * 3, k * 3 + 3), f * 3);
    turns.set(first, f * row);
    const base = joint(times(TO_CITY, placed(0, 0, 0, Array.from(first)))).turn;
    bones.forEach(({ turn }, b) => turns.set((PARENT[b] < 0 ? base : bones[PARENT[b]].turn).clone().invert().multiply(turn).toArray().map(v => Math.round(v * 32767)), f * row + (b + 1) * 4));
  }
  return { seconds: clip.seconds, root, turns };
}
/** From the hips of whoever rides a scooter: the grips, and where the feet stand, to each side. */
export const SCOOTER = { grip: [0.47, 0.13, 0.29], foot: [0.43, -0.5, 0.1], /** The left one on the road while it stands. */ down: [0.14, -0.81, 0.3] } as const;
const [RIGHT, UP] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
/** Somebody in the seat of a car. At the wheel (`steers`) the frames go from the wheel turned all the way to the left to all the way to the right; a passenger moves as one who sits on a bench. */
export const seated = (rig: Rig, sit: Clip, frames: number, steers: boolean) => remade(rig, sit, frames, f => (steers ? 0 : f), ({ bones, swing, point, way, reach }, f) => {
  swing(2, new THREE.Quaternion().setFromAxisAngle(RIGHT, LEANS));
  swing(5, new THREE.Quaternion().setFromAxisAngle(RIGHT, -AHEAD));
  // On a bench one sits a little askew, at the wheel with both shoulders ahead.
  const shoulders = way(7, bones[11].at);
  if (steers) swing(2, new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(shoulders.x, shoulders.z)));
  const hips = bones[0].at;
  for (const [thigh, calf, foot, side] of LEGS) reach(thigh, calf, foot, new THREE.Vector3(hips.x + PEDALS.ahead, hips.y - PEDALS.down, hips.z + side * 0.13), UP);
  if (steers) for (const [shoulder, fore, hand, side] of ARMS) {
    const rim = onRim(side * 1.15 + ((f / (frames - 1)) * 2 - 1) * HELM.turns).add(hips).add(new THREE.Vector3(HELM.ahead, HELM.up, 0));
    reach(shoulder, fore, hand, rim.clone().addScaledVector(way(shoulder, rim).negate().normalize().multiplyScalar(0.7).add(TO_DRIVER).normalize(), 0.085), new THREE.Vector3(-0.2, -1, side * 0.45));
    // From the wrist to the fingertips.
    point(hand, new THREE.Vector3(1, 0, 0).applyQuaternion(bones[hand].turn), way(hand, rim));
  }
});
/**
 * Somebody who stops a car: the right arm is held out towards the road, a little below the shoulder, and the hand beats down twice, then rests.
 */
export const hailing = (rig: Rig, wave: Clip, frames: number) => remade(rig, wave, frames, f => f, ({ bones, point, way, reach }, f) => {
  const part = f / frames, beat = part < 0.6 ? Math.sin((part / 0.6) * 4 * Math.PI) : 0;
  for (const [shoulder, fore, hand, side] of ARMS) {
    const long = bones[shoulder].at.distanceTo(bones[fore].at) + bones[fore].at.distanceTo(bones[hand].at), to = side > 0 ? new THREE.Vector3(0.52, -0.2 + beat * 0.07, 0.8) : new THREE.Vector3(0.1, -0.97, -0.16);
    reach(shoulder, fore, hand, bones[shoulder].at.clone().addScaledVector(to, long * 0.97), new THREE.Vector3(-0.5, -1, 0));
    // The hand goes on where the arm points, and hangs a little lower with every beat.
    point(hand, new THREE.Vector3(1, 0, 0).applyQuaternion(bones[hand].turn), way(fore, bones[hand].at).normalize().add(new THREE.Vector3(0, side > 0 ? -0.15 - beat * 0.3 : 0, 0)));
  }
});
/** Somebody on a scooter: the back nearly upright, both hands on the grips, the feet before them on the board. They keep still, or the helmet would not stay on. `stands`: at a light, with one foot on the ground. */
export const astride = (rig: Rig, sit: Clip, frames: number, stands = false) => remade(rig, sit, frames, () => 0, ({ bones, swing, point, way, reach }) => {
  swing(2, new THREE.Quaternion().setFromAxisAngle(RIGHT, 0.06));
  const shoulders = way(7, bones[11].at), hips = bones[0].at;
  swing(2, new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(shoulders.x, shoulders.z)));
  for (const [thigh, calf, foot, side] of LEGS) {
    const [x, y, z] = stands && side < 0 ? SCOOTER.down : SCOOTER.foot;
    reach(thigh, calf, foot, new THREE.Vector3(hips.x + x, hips.y + y, hips.z + side * z), new THREE.Vector3(0.5, 1, side * 0.5));
  }
  for (const [shoulder, fore, hand, side] of ARMS) {
    const grip = new THREE.Vector3(hips.x + SCOOTER.grip[0], hips.y + SCOOTER.grip[1], hips.z + side * SCOOTER.grip[2]);
    reach(shoulder, fore, hand, grip.clone().add(new THREE.Vector3(-0.07, 0.03, 0)), new THREE.Vector3(-0.2, -1, side * 0.8));
    point(hand, new THREE.Vector3(1, 0, 0).applyQuaternion(bones[hand].turn), way(hand, grip));
  }
});
