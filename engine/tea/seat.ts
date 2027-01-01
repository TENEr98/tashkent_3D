import * as THREE from 'three';

/** A topchan and where its open side looks, radians. */
export interface Table { x: number; z: number; angle: number; name?: string }

/** The seat of honour is the one furthest from the way in; metres towards the open side, the top of its mat, and the eyes of somebody sitting there. */
const SEAT = -0.54;
export const MAT = 0.73;
const EYES = 1.58;
/** How far a sitting person turns the head, radians. */
const SIDE = 1.9;
const UP = 0.55;
const DOWN = -0.95;
/** The top of the tablecloth. */
export const CLOTH = 0.868;
/** Where the guest's bowl and the teapot stand: towards the open side, to the right of who looks out. */
export const BOWL = [0.02, -0.02] as const;
export const POT = [0.24, -0.1] as const;
/** Whoever sits here pours: the right hand is on the guest's side. Ahead, to the right, and where one looks from the open side, quarter turns. */
export const HOST = [0.52, -0.77, 1] as const;

export function placed({ x, z, angle }: Table, ahead: number, aside: number): [x: number, z: number] {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  return [x + dx * ahead - dz * aside, z + dz * ahead + dx * aside];
}
export function eyes(table: Table): [x: number, y: number, z: number] {
  const [x, z] = placed(table, SEAT, 0);
  return [x, EYES, z];
}
/** The visitor's bowl on the table. */
export function bowlAt(table: Table): [x: number, y: number, z: number] {
  const [x, z] = placed(table, ...BOWL);
  return [x, CLOTH, z];
}
/** Where one stands after getting up: before the open side. */
export const outside = (table: Table) => placed(table, 2.3, 0);

/** The bowl of whoever sits `ahead` and `aside` stands before them, clear of the bread and the nuts. */
export function bowlOf(ahead: number, aside: number): [ahead: number, aside: number] {
  if (ahead < -0.3) return [-0.03, Math.sign(aside) * 0.2];
  return ahead < 0.3 ? [-0.02, Math.sign(aside) * 0.4] : [0.51, Math.sign(aside) * 0.37];
}

/** Shoes are left on the ground before the open side, in a row: the pair of number `n` of `all`, and where its toes point. */
export function shoesOf(table: Table, n: number, all: number): [x: number, z: number, heading: number] {
  const stray = Math.sin((table.x * 7 + table.z * 3 + n) * 12.9898);
  return [...placed(table, 1.24 + stray * 0.05, (n - (all - 1) / 2) * 0.36 + stray * 0.05), table.angle + Math.PI + stray * 0.3];
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** The nearest direction a sitting person can look in. */
export function look(table: Table, heading: number, pitch: number) {
  const turn = Math.atan2(Math.sin(heading - table.angle), Math.cos(heading - table.angle));
  return { heading: table.angle + clamp(turn, -SIDE, SIDE), pitch: clamp(pitch, DOWN, UP) };
}
/** The topchan one stands beside, if any. */
export function beside(tables: Table[], x: number, z: number, reach = 3.4) {
  let best: Table | null = null;
  for (const t of tables) {
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < reach) [best, reach] = [t, d];
  }
  return best;
}

/** Tea is poured to the half: the host shows that the guest is welcome to stay. A bowl lasts for three sips. */
export const FULL = 0.5;

const { smoothstep } = THREE.MathUtils;
/** Rises from `a` to `b` seconds and falls from `c` to `d`. */
const wave = (t: number, a: number, b: number, c: number, d: number) => smoothstep(t, a, b) * (1 - smoothstep(t, c, d));

/** A sip second by second: the hand on its way to the bowl, how firmly it holds, the bowl on its way to the lips, how far it is tipped, how much is drunk. */
export const SIP = 5.4;
export const sipping = (t: number) => ({
  arm: wave(t, 0, 0.95, 4.4, SIP), hold: wave(t, 0.7, 1.05, 4.15, 4.5), lift: wave(t, 1.05, 2.2, 3.05, 4.15), tip: wave(t, 2.05, 2.5, 2.8, 3.2), drunk: smoothstep(t, 2.25, 2.95),
});
/** Pouring: the right hand on the teapot, the teapot over the bowl, how far it is tipped, how much has run, and then the left hand on the heart. */
export const POUR = 9;
export const pouring = (t: number) => ({
  arm: wave(t, 0, 1.1, 6.3, 7.3), hold: wave(t, 0.8, 1.2, 6, 6.4), over: wave(t, 1.3, 2.6, 4.9, 6), tip: wave(t, 2.5, 3.1, 4.4, 4.9), runs: t > 3 && t < 4.55, filled: smoothstep(t, 3.05, 4.5), heart: wave(t, 5, 6, 7.8, POUR),
});
/** Meeting a guest: a hand on the heart and a bow. */
export const GREET = 3.8;
export const greeting = (t: number) => ({ heart: wave(t, 0, 0.9, 2.7, GREET), bow: wave(t, 0.7, 1.4, 1.6, 2.4) });
