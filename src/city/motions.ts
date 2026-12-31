/** What people do besides walking and standing. The same movements serve everybody: only the turns of the bones are stored, once for men and once for women. */
export const MOTIONS = ['sit', 'chat', 'tea', 'teachat', 'talk', 'phone', 'clap', 'wave'] as const;
export type Motion = 'stand' | (typeof MOTIONS)[number];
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
