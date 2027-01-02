import type * as THREE from 'three';
import type { Landmark } from '../../../engine/ground/landmark.ts';
import { arch, dome, facing, Model, pishtaq, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';
import { PARKING } from './parking.ts';
import { balustrade, carved, column, fountain, lamp, moved, onRoof, opening, parked, rowsClear, tree } from './yard.ts';

// Wedding halls, toʻyxona. Bahor and Yakkasaroy are built after photographs. Of the others no description of the front was found:
// their names, places, outlines and floors are from the map, the fronts are of five typical kinds, and neighbours differ.

const GRANITE: Look = 'stone#6f4038', PAVING: Look = 'stone#b9b2a6', WARM: Look = 'glow#ffe2ae', WOOD: Look = '#7d4c2a', IRON: Look = '#23262a', BALL: Look = 'glow#fff0cf';

interface Hall {
  name: string;
  /** On the front, in capitals. */
  sign: string;
  /** The smallest box round the outline: its middle, the way its front looks, width along the front and depth. */
  at: XZ;
  face: XZ;
  w: number;
  d: number;
  floors: number;
  kind: 'classic' | 'portal' | 'glass' | 'domes' | 'long';
  wall: Look;
  trim: Look;
  light?: Look;
  /** The outline in the city where it is no plain box, and its front in the axes of the box: middle, distance from the middle of the box, width. */
  ring?: XZ[];
  front?: [x: number, z: number, w: number];
  /** Metres from the front to the edge of the street. */
  room?: number;
  /** Metres round its middle in which only its own house on the map has its middle. */
  own?: number;
  about?: string;
}
interface Front { w: number; h: number; floors: number; wall: Look; trim: Look; light: Look; sign: string; room: number }

/** Rows of windows by floors: height of the sill, height of the window; the last row belongs to the great hall and is arched. */
const rows = (floors: number): [y: number, h: number, great: boolean][] => Array.from({ length: floors }, (_, f) => [1.1 + f * 4, f === floors - 1 ? 3.4 : 2.1, f === floors - 1]);
const height = (floors: number) => floors * 4 + 1.6;

const merlons = (m: Model, look: Look, x0: number, x1: number, y: number, z: number) => {
  const n = Math.max(1, Math.round((x1 - x0) / 1.25));
  for (let i = 0; i < n; i++) m.panel(look, [[-0.44, 0], [0.44, 0], [0.44, 0.55], [0, 1.05], [-0.44, 0.55]], 0.24, x0 + ((i + 0.5) * (x1 - x0)) / n, y, z);
};
/** An arch of flowers in which the newly-weds are photographed. */
const flowers = (m: Model, y: number, z: number, r = 1.8) => {
  const at = (i: number, n: number): [number, number, number] => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, y + 1.5 + Math.sin(a) * r * 0.9, z]; };
  for (const s of [-1, 1]) m.bar('leaf#5f7f4a', [s * r, y, z], [s * r, y + 1.5, z], 0.2, 0.2, 6);
  for (let i = 0; i < 10; i++) m.bar('leaf#5f7f4a', at(i, 10), at(i + 1, 10), 0.2, 0.2, 6);
  m.fine(() => { for (let i = 0; i < 46; i++) { const [x, h, d] = i < 26 ? at(i, 25) : [(i % 2 ? 1 : -1) * r, y + 0.1 + ((i - 26) >> 1) * 0.15, z]; m.turned((['#f6eef0', '#e7a3b4', '#f2d3da', '#c9506a'] as Look[])[(i * 7) % 4], [[0.12, 0], [0.21, 0.13], [0, 0.26]], x + Math.sin(i * 2.4) * 0.16, h, d + Math.cos(i * 1.7) * 0.18, 6); } });
};
/** Wide steps with a red carpet up the middle; the landing is 0.9 m high. */
const stairs = (m: Model, w: number, deep: number, look: Look = PAVING) => {
  steps(m, look, w, deep, 5, 0, deep / 2);
  for (let i = 0; i < 5; i++) m.box('#a3202c', 2.4, 0.05, 0.44, 0, 0.18 + i * 0.18, deep + (4.5 - i) * 0.4);
  m.box('#a3202c', 2.4, 0.05, deep, 0, 0.9, deep / 2);
  hosts(m, deep * 0.55, 1.9, 0.9);
};
const doors = (m: Model, trim: Look, span: number, y: number, high: number, round: boolean, z = 0.05) => {
  for (const s of [-1, 0, 1]) opening(m, 'lobby', trim, s ? 1.9 : 2.6, s ? high * 0.86 : high, s * span, y, round, z);
};
const chandeliers = (m: Model, xs: number[], y: number, z: number) => xs.forEach(x => m.turned(WARM, [[0, 0], [0.5, 0.25], [0.34, 0.5], [0.12, 0.62], [0.04, 1]], x, y, z, 10));

const LINES: XZ[] = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

const FRONTS: Record<Hall['kind'], (m: Model, f: Front) => void> = {
  /** White palace: a portico of tall columns with a pediment over wide steps, balustrades on the roof. */
  classic(m, { w, h, floors, wall, trim, sign, room }) {
    const deep = Math.max(2.4, Math.min(4.6, room - 2.6));
    const pw = Math.min(w * 0.58, 22);
    const [up, tall] = [0.9, h - 2.5];
    stairs(m, pw + 1.2, deep);
    const pairs = pw > 15 ? [0.47, 0.47 - 1.5 / pw, 0.17, 0.17 + 1.5 / pw] : [0.46, 0.18];
    for (const k of pairs) for (const s of [-1, 1]) column(m, trim, s * k * pw, up, deep - 0.6, tall, Math.min(0.55, pw / 26));
    m.box(trim, pw + 1.4, 1.5, deep + 0.4, 0, up + tall, deep / 2 - 0.1);
    m.box(trim, pw + 2.2, 0.35, deep + 0.8, 0, up + tall + 1.5, deep / 2);
    m.box(WARM, pw + 0.4, 0.06, deep - 0.6, 0, up + tall - 0.05, deep / 2);
    const [base, peak] = [up + tall + 1.85, pw * 0.13 + 0.6];
    m.panel(wall, [[-pw / 2 - 0.9, 0], [pw / 2 + 0.9, 0], [0, peak]], deep, 0, base, 0);
    for (const s of [-1, 1]) m.bar(trim, [s * (pw / 2 + 1.1), base, deep + 0.1], [0, base + peak + 0.1, deep + 0.1], 0.24, 0.24, 4);
    m.fine(() => { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; m.bar('#d8ae4a', [Math.cos(a) * 0.35, base + peak * 0.4 + Math.sin(a) * 0.35, deep + 0.06], [Math.cos(a) * 0.95, base + peak * 0.4 + Math.sin(a) * 0.7, deep + 0.06], 0.07, 0.03, 4); } });
    m.box('#5a2430', Math.min(pw * 0.84, sign.length * 1.3 + 1), 1.24, 0.1, 0, up + tall + 0.13, deep + 0.1);
    m.sign(sign, Math.min(pw * 0.78, sign.length * 1.2), 1.1, 0, up + tall + 0.76, deep + 0.17, '#ffe3a3');
    doors(m, trim, pw * 0.27, up, Math.min(4.6, tall - 1.2), true);
    chandeliers(m, [-pw * 0.27, 0, pw * 0.27], up + tall - 1.3, deep / 2);
    if (tall > 7) for (const s of [-1, 0, 1]) opening(m, 'lobby', trim, 1.9, 2.8, s * pw * 0.27, up + 5.4);
    const free = (w - pw) / 2 - 0.6;
    const n = Math.max(1, Math.round(free / 3.9));
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const x = s * (pw / 2 + 0.6 + ((i + 0.5) * free) / n);
        for (const [y, high, great] of rows(floors)) great ? opening(m, 'lobby', trim, 1.9, high, x, y) : m.pane('salon', 1.6, high, x, y, 0.06, 1, 1);
        m.box(trim, 0.7, h - 1.2, 0.34, s * (pw / 2 + 0.6 + ((i + 1) * free) / n - 0.35), 0.8, 0.1);
      }
      balustrade(m, trim, Math.min(s * (pw / 2 + 1), (s * w) / 2), Math.max(s * (pw / 2 + 1), (s * w) / 2), h + 0.3, 0.1);
    }
    // Guests pass between the steps and the fountain.
    const foot = deep + 2, r = Math.min(2.4, (room - foot - 1.9) / 2);
    if (r > 1) fountain(m, 0, foot + Math.max(1.5 + r, Math.min(room - foot, 9) / 2), r);
  },
  /** Tall portal with a deep pointed niche between walls of latticed arches. */
  portal(m, { w, h, floors, wall, trim, sign, room }) {
    const pw = Math.min(15, w * 0.42);
    const ph = h + 4.2;
    const deep = Math.max(1.6, Math.min(3.4, room - 4));
    pishtaq(m, pw, ph, deep + 2, 0, deep, { wall, glazed: false, door: false });
    const [span, tip, back] = [pw * 0.56, ph * 0.74, deep - (deep + 2) * 0.62];
    for (const s of [-1, 1]) m.box('tile', pw * 0.085, ph * 0.88, 0.12, s * pw * 0.394, ph * 0.03, deep + 0.05);
    m.panel('tile', [[-span * 0.56, tip * 0.6], [span * 0.56, tip * 0.6], [span * 0.56, tip + 0.5], [-span * 0.56, tip + 0.5]], 0.12, 0, 0, deep, [arch(span * 1.001, tip).map(([a, b]): XZ => [a, Math.max(b, tip * 0.6 + 0.01)])]);
    m.box(WOOD, 2.8, 3.4, 0.2, 0, 0.36, back + 0.1);
    m.pierced('lobby', moved(arch(span * 0.62, tip * 0.4), 0, 4.1), [], back + 0.06, 0);
    m.pierced('lattice', moved(arch(span * 0.62, tip * 0.4), 0, 4.1), [], back + 0.16, 0);
    for (const s of [-1, 1]) {
      const x = s * (pw / 2 + 0.7);
      m.cylinder(trim, 0.62, 0.7, ph - 0.6, x, 0, deep - 0.5, 14);
      dome(m, '#3f86a6', 0.78, x, deep - 0.5, ph - 0.6, 0.7, { wall: trim });
      const free = w / 2 - pw / 2 - 1.4;
      if (free < 2) continue;
      const n = Math.max(1, Math.round(free / 3.6));
      for (let i = 0; i < n; i++) for (const [y, high] of rows(floors)) {
        const at = s * (pw / 2 + 1.4 + ((i + 0.5) * free) / n);
        opening(m, 'lobby', 'tile', 2.1, high + 0.3, at, y - 0.1, false);
        m.pierced('lattice', moved(arch(2.1, high + 0.3, high + 0.3 - 2.1 * 0.62), at, y - 0.07), [], 0.12, 0);
      }
      m.box('tile', free, 1, 0.12, s * (pw / 2 + 1.4 + free / 2), h - 1.25, 0.05);
      merlons(m, trim, s < 0 ? -w / 2 : pw / 2 + 1.3, s < 0 ? -pw / 2 - 1.3 : w / 2, h, -0.1);
      if (room > 9) tree(m, s * (pw / 2 + 3.4), deep + 2, 3);
    }
    m.box('#173a6b', pw * 0.62, 1.3, 0.2, 0, ph * 0.86, deep + 0.05);
    m.sign(sign, Math.min(pw * 0.58, sign.length * 0.95), 1, 0, ph * 0.86 + 0.65, deep + 0.17, '#ffe9b0');
    steps(m, PAVING, pw - 2, 1, 2, 0, deep + 0.4);
    m.box('#a3202c', 2.4, 0.04, deep + 2.4, 0, 0.36, deep / 2);
    chandeliers(m, [0], 5, deep - 1.6);
    flowers(m, 0.36, deep - 0.6, 1.9);
    if (room > 12) fountain(m, 0, deep + 2.2 + Math.min(room - deep - 2, 11) / 2, 2.8);
  },
  /** Modern: a sheet of glass in a frame, a star of light over the doors, thin canopy. */
  glass(m, { w, h, floors, trim, light, sign, room }) {
    const n = Math.max(3, Math.round(w / 2.5));
    m.pane('lobby', w - 1.6, h - 1.9, 0, 0.7, 0.3, n, floors);
    for (const s of [-1, 1]) m.box(trim, 1.1, h + 1, 1.7, s * (w / 2 - 0.55), 0, 0.5);
    m.box(trim, w, 1.7, 1.7, 0, h - 0.7, 0.5);
    m.box(light, w - 2.4, 0.12, 0.1, 0, h - 0.86, 1.3);
    for (let i = 1; i < n; i++) if (i % 2 === 0) { const x = -w / 2 + 0.8 + (i * (w - 1.6)) / n; m.box('#cfd6da', 0.16, h - 1.7, 0.6, x, 0.6, 0.55); m.box(light, 0.08, h - 1.7, 0.08, x, 0.6, 0.88); }
    for (let f = 1; f < floors; f++) m.box(trim, w - 2, 0.4, 0.3, 0, 0.5 + (f * (h - 1.9)) / floors, 0.42);
    // Two squares and an octagon: the star of old tiles, drawn with light.
    const r = Math.min(2.7, (h - 5.6) / 2 + 0.6);
    const y = h - 1.2 - r;
    m.within(0, 1, 0, () => { for (const [k, step] of [[1, 2], [1, 3], [0.62, 1]] as const) LINES.forEach(([x, up], i) => { const [bx, by] = LINES[(i + step) % 8]; m.bar(light, [x * r * k, y + up * r * k, 0], [bx * r * k, y + by * r * k, 0], 0.07, 0.07, 4); }); });
    const out = Math.max(2.6, Math.min(6, room - 2.5));
    const pw = Math.min(12, w * 0.5);
    m.box(trim, pw, 0.42, out, 0, 4.1, out / 2 + 0.3);
    m.box(WARM, pw - 0.8, 0.05, out - 0.8, 0, 4.06, out / 2 + 0.3);
    for (const s of [-1, 1]) m.bar('#cfd6da', [s * (pw / 2 - 0.7), 0, out - 0.3], [s * (pw / 2 - 0.7), 4.1, out - 0.3], 0.13, 0.13, 10);
    m.box(PAVING, pw + 1, 0.18, out + 0.6, 0, 0, out / 2 + 0.3);
    m.box('#a3202c', 2.4, 0.04, out + 0.6, 0, 0.18, out / 2 + 0.3);
    flowers(m, 0.18, out - 0.7, 1.7);
    // Letters stand on the roof on posts.
    const long = Math.min(w * 0.7, sign.length * 1.9);
    for (const s of [-1, 0, 1]) m.box('#8b9296', 0.12, 1.6, 0.12, s * long * 0.42, h + 0.9, 0.9);
    m.sign(sign, long, 2.1, 0, h + 2.4, 1.05, '#ffffff', true);
    for (const s of [-1, 1]) if (room > 5) tree(m, s * (pw / 2 + 2), 2.4, 2.8);
    if (room > 11) fountain(m, 0, out + 1.6 + Math.min(room - out - 2, 10) / 2, 2.8);
  },
  /** Eastern: an aivan on carved pillars between two corner towers with ribbed domes. */
  domes(m, { w, h, floors, wall, trim, sign, room }) {
    const deep = Math.max(2, Math.min(4, room - 2.2));
    const tw = Math.min(5.4, w * 0.2);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - tw / 2);
      m.box(wall, tw, h + 1.6, tw, x, 0, deep - tw / 2 + 0.3);
      m.within(x, deep + 0.3, 0, () => {
        for (const [y, high] of rows(floors)) opening(m, 'lobby', 'tile', tw * 0.42, high, 0, y, false);
        m.box('tile', tw * 0.86, 0.8, 0.1, 0, h + 0.3, 0.02);
      });
      m.box(trim, tw + 0.5, 0.35, tw + 0.5, x, h + 1.5, deep - tw / 2 + 0.3);
      dome(m, '#4fa3a6', tw * 0.44, x, deep - tw / 2 + 0.3, h + 1.8, 1.2, { ribs: 9, wall: 'tile' });
    }
    const aw = w - tw * 2;
    steps(m, PAVING, aw - 1, deep, 3, 0, deep / 2);
    m.box('#a3202c', 2.4, 0.04, deep + 0.8, 0, 0.54, deep / 2 + 0.1);
    const n = Math.max(3, Math.round(aw / 3.4));
    const tall = h - 1.7;
    for (let i = 0; i <= n; i++) if (n % 2 || i !== n / 2) carved(m, -aw / 2 + 0.6 + (i * (aw - 1.2)) / n, 0.54, deep - 0.4, tall - 0.54);
    m.box(WOOD, aw, 0.55, 0.5, 0, tall, deep - 0.4);
    m.box('tile', aw, 1, 0.3, 0, tall + 0.55, deep - 0.3);
    m.box(trim, aw, 0.4, deep + 0.9, 0, tall + 1.55, deep / 2 + 0.1);
    m.box('#2f6f8a', aw, 0.1, deep, 0, tall + 0.3, deep / 2 - 0.2);
    m.fine(() => { for (let i = 0; i < aw / 0.8; i++) m.box('#a8703f', 0.16, 0.16, deep, -aw / 2 + 0.4 + i * 0.8, tall + 0.14, deep / 2 - 0.2); });
    merlons(m, trim, -aw / 2, aw / 2, tall + 1.95, deep - 0.2);
    m.box(WOOD, 2.6, 3.4, 0.16, 0, 0.54, 0.08);
    m.fine(() => { for (const x of [-0.64, 0.64]) for (let i = 0; i < 4; i++) m.box('#9a6236', 1, 0.62, 0.08, x, 0.72 + i * 0.8, 0.18); });
    for (let i = 0, k = Math.max(1, Math.round((aw / 2 - 2) / 3)); i < k; i++) for (const s of [-1, 1]) for (const [y, high] of rows(floors)) opening(m, 'lobby', trim, 1.6, high * 0.9, s * (2 + ((i + 0.5) * (aw / 2 - 2)) / k), y + 0.2, false);
    chandeliers(m, [-aw / 4, 0, aw / 4], tall - 0.9, deep / 2);
    m.box('#173a6b', Math.min(aw * 0.72, sign.length * 0.95 + 1), 1.5, 0.3, 0, tall + 2, deep + 0.1);
    m.sign(sign, Math.min(aw * 0.64, sign.length * 0.95), 1.05, 0, tall + 2.76, deep + 0.28, '#ffdf94');
    if (room > 9) for (const s of [-1, 1]) { tree(m, s * (aw / 2 - 1), deep + 2.6, 3.2); lamp(m, s * 4, deep + 2.6); }
    if (room > 12) fountain(m, 0, deep + 2.4 + Math.min(room - deep - 2, 10) / 2, 2.8);
  },
  /** Long hall with great arched windows; cars bring the guests under a wide canopy. */
  long(m, { w, h, floors, wall, trim, sign, room }) {
    const out = Math.max(3.4, Math.min(11, room - 2));
    const cw = Math.min(16, w * 0.42);
    const n = Math.max(1, Math.round((w - cw) / 2 / 4.4));
    const step = (w - cw) / 2 / n;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const x = s * (cw / 2 + (i + 0.5) * step);
      for (const [y, high, great] of rows(floors)) great ? opening(m, 'lobby', trim, Math.min(2.6, step * 0.6), high, x, y) : m.pane('salon', Math.min(2.4, step * 0.55), high, x, y, 0.06, 2, 1);
      for (const k of [-0.42, 0.42]) m.box(trim, 0.36, h - 1.3, 0.3, x + k * step, 0.8, 0.1);
      m.box('#d8ae4a', step * 0.5, 0.14, 0.1, x, h - 1.1, 0.12);
    }
    // Canopy with rounded corners on round posts.
    const plan: XZ[] = [[-cw / 2, 0], ...Array.from({ length: 7 }, (_, i): XZ => { const a = Math.PI - (i / 12) * Math.PI; return [-cw / 2 + 2 + Math.cos(a) * 2, out - 2 + Math.sin(a) * 2]; }), ...Array.from({ length: 7 }, (_, i): XZ => { const a = Math.PI / 2 - (i / 12) * Math.PI; return [cw / 2 - 2 + Math.cos(a) * 2, out - 2 + Math.sin(a) * 2]; }), [cw / 2, 0]];
    m.slab(trim, plan, 4.8, 1.5);
    m.slab('#d8ae4a', plan.map(([x, z]): XZ => [x * 1.012, z * 1.012]), 4.8, 0.16);
    m.slab(WARM, plan.map(([x, z]): XZ => [x * 0.9, z * 0.92]), 4.74, 0.05);
    for (const s of [-1, 1]) for (const z of out > 7 ? [1.4, out - 1.6] : [out - 1.2]) column(m, trim, s * (cw / 2 - 1.2), 0, z, 4.8, 0.36);
    if (cw > 11) for (const s of [-1, 1]) column(m, trim, s * 2.6, 0, out - 0.9, 4.8, 0.3);
    m.box('#a3202c', 2.4, 0.06, out - 0.6, 0, 0, out / 2);
    m.box(wall, cw, h - 6.4, 0.3, 0, 6.3, 0.1);
    doors(m, trim, cw * 0.28, 0.1, 3.9, true);
    if (h > 9) for (const s of [-1, 0, 1]) opening(m, 'lobby', trim, 2, Math.min(3, h - 7.4), s * cw * 0.28, 6.7, true, 0.3);
    m.sign(sign, Math.min(cw * 0.8, sign.length * 1.05), 1.05, 0, 5.6, out + 0.03, '#b0302f');
    for (const s of [-1, 1]) { if (room > 5) tree(m, s * (cw / 2 + 1.6), 1.6, 3); if (w - cw > 22 && room > 8) fountain(m, s * (cw / 2 + (w - cw) / 4), Math.min(room - 3.4, 6), 2.6); }
  },
};

/** The walls guests do not come to, a flat roof, and the front of the hall's kind. */
const titled = (name: string) => (name.startsWith('Банкет') ? name : `Тойхона ${name}`);
function hall({ name, at, face, w, d, floors, kind, wall, trim, light = 'glow#ffc46b', ring, front = [0, d / 2, w], room = 8, sign }: Hall): THREE.Group {
  const m = new Model(...at, facing(...face));
  const h = height(floors);
  const body = ring?.map(p => m.local(p)) ?? ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as XZ[]);
  m.slab(GRANITE, body, 0, 0.8);
  m.slab(wall, body, 0.8, h - 0.8);
  m.slab('#a8a49b', body, h, 0.12);
  onRoof(m, w * 0.8, d * 0.8, h + 0.12);
  const [fx, fz, fw] = front;
  const round = kind === 'classic' || kind === 'long';
  walls(m, body, (length, side) => {
    const [a, b] = [body[side], body[(side + 1) % body.length]];
    const first = Math.abs(a[1] - fz) < 1.6 && Math.abs(b[1] - fz) < 1.6 && Math.abs((a[0] + b[0]) / 2 - fx) < fw / 2;
    m.box(trim, length + 0.7, 0.5, 0.9, 0, h - 0.3, 0);
    m.box(trim, length + 0.2, 0.3, 0.4, 0, h - 1, 0);
    if (first || length < 3) return;
    const n = Math.max(1, Math.round(length / 5));
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * length) / n;
      if (kind === 'glass') { m.pane('blueGlazing', (length / n) * 0.82, h - 3, x, 1.2, 0.06, 2, floors); continue; }
      for (const [y, high, great] of rows(floors)) great ? opening(m, 'salon', trim, 1.7, high, x, y, round) : m.pane('salon', 1.5, high, x, y, 0.06, 1, 1);
      if (i) m.box(trim, 0.5, h - 1.6, 0.24, x - length / n / 2, 0.8, 0.06);
    }
  });
  // Outlines drawn by hand are a little askew: a straight front stands before them.
  const out = ring ? 0.45 : 0;
  m.within(fx, fz + out, 0, () => {
    if (out) { m.box(wall, fw, h - 0.8, 1.6, 0, 0.8, -0.8); m.box(trim, fw + 0.7, 0.5, 0.9, 0, h - 0.3, 0); }
    FRONTS[kind](m, { w: fw, h, floors, wall, trim, light, sign, room });
    if (kind !== 'classic') hosts(m, Math.max(1.2, Math.min(room - 1.4, 6.2)));
    for (const s of [-1, 1]) m.shine(s * 4, Math.min(room - 1, 5));
  });
  parked(m, PARKING[titled(name)]);
  return m.build();
}

// ---------- after photographs ----------

/** Foliage in plaster: a belt of curls along x, `h` high. */
const relief = (m: Model, look: Look, length: number, y: number, h: number, z: number) => m.fine(() => {
  const n = Math.max(1, Math.round(length / (h * 1.5)));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (length / n), s = i % 2 ? 1 : -1;
    for (let k = 0; k < 6; k++) { const [a, b] = [k, k + 1].map(j => (j / 6) * Math.PI * 1.5); const at = (t: number): [number, number, number] => [x + Math.cos(t) * h * (0.42 - t * 0.05), y + h / 2 + s * Math.sin(t) * h * (0.42 - t * 0.05), z]; m.bar(look, at(a), at(b), h * 0.07, h * 0.05, 4); }
  }
});
/** Hangings of laurel under a cornice. */
const swags = (m: Model, look: Look, length: number, y: number, z: number, step = 2.2) => m.fine(() => {
  const n = Math.max(1, Math.round(length / step));
  for (let i = 0; i < n; i++) { const x = (i - n / 2) * (length / n), w = length / n; for (let k = 0; k < 5; k++) { const at = (t: number): [number, number, number] => [x + t * w, y - Math.sin(t * Math.PI) * 0.34, z]; m.bar(look, at(k / 5), at((k + 1) / 5), 0.07 + 0.05 * Math.sin(((k + 0.5) / 5) * Math.PI), 0.1, 5); } m.turned(look, [[0.05, -0.34], [0.13, 0], [0.05, 0.1]], x, y, z, 6); }
});
const five = (i: number) => (i * Math.PI * 2) / 5;
/** Lantern with five lights on a cast pole. */
const lantern = (m: Model, x: number, z: number, h = 4.4) => {
  m.turned('#3b3027', [[0.34, 0], [0.34, 0.24], [0.2, 0.5], [0.24, 0.9], [0.1, 1.2], [0.07, h * 0.72], [0.15, h * 0.76], [0.05, h]], x, 0, z, 10);
  const light = (px: number, y: number, pz: number) => { m.turned('glow#fff0cf', [[0.1, 0], [0.19, 0.36]], px, y, pz, 6); m.turned('#3b3027', [[0.24, 0.36], [0.05, 0.6], [0, 0.74]], px, y, pz, 6); };
  light(x, h, z);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.4, [dx, dz] = [Math.cos(a) * 0.62, Math.sin(a) * 0.62]; m.bar('#3b3027', [x, h * 0.72, z], [x + dx, h * 0.8, z + dz], 0.035, 0.035, 5); light(x + dx, h * 0.8, z + dz); }
  m.shine(x, z);
};
/** Lamp of five white balls. */
const balls = (m: Model, x: number, z: number) => {
  m.turned('#8f8266', [[0.26, 0], [0.26, 0.5], [0.12, 0.8], [0.07, 1.2], [0.06, 3.2]], x, 0, z, 10);
  for (let i = 0; i < 5; i++) { const [dx, y, dz] = i ? [Math.cos(five(i)) * 0.5, 3.1, Math.sin(five(i)) * 0.5] : [0, 3.45, 0]; m.bar('#8f8266', [x, 2.9, z], [x + dx, y, z + dz], 0.03, 0.03, 4); m.turned('glow#ffffff', [[0.08, 0], [0.2, 0.12], [0.22, 0.24], [0.14, 0.4], [0, 0.44]], x + dx, y, z + dz, 10); }
  m.shine(x, z);
};
/** Urn with flowers round a clipped bush. */
const urn = (m: Model, x: number, z: number, look: Look = '#e9dcba') => {
  m.turned(look, [[0.42, 0], [0.42, 0.12], [0.2, 0.3], [0.26, 0.42], [0.66, 0.8], [0.74, 1.02], [0.62, 1.02]], x, 0, z, 16);
  m.turned('leaf#5b8f2e', [[0.4, 0.95], [0.42, 1.3], [0.24, 1.8], [0, 2.05]], x, 0, z, 10);
  m.fine(() => { for (let i = 0; i < 16; i++) { const a = i * 2.4; m.turned((['#d9432f', '#f0b52f', '#e4683f', '#f3e3ea'] as Look[])[i % 4], [[0.04, 0], [0.1, 0.07], [0, 0.14]], x + Math.cos(a) * 0.56, 1.02 + (i % 3) * 0.04, z + Math.sin(a) * 0.56, 5); } });
};
/** A bunch of flowers on a stand wrapped in white cloth, as along the carpet of a wedding. */
const bouquet = (m: Model, x: number, y: number, z: number) => m.fine(() => {
  m.turned('#f6f3ec', [[0.34, 0], [0.1, 0.5], [0.12, 0.9], [0.05, 1.1]], x, y, z, 10);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.28 * Math.sqrt((i + 1) / 12); m.turned((['#fbf7ef', '#f2d9a8', '#e9b9c2', 'leaf#7d9a5a'] as Look[])[i % 4], [[0.05, 0], [0.13, 0.09], [0, 0.18]], x + Math.cos(a) * r, y + 1.1 + (1 - r) * 0.16, z + Math.sin(a) * r, 6); }
});
/** Carpet from the door over the steps to the cars, with flowers on both sides. */
const carpet = (m: Model, from: number, to: number, w = 3) => {
  m.box('#8c1f2a', w, 0.03, to - from, 0, 0.02, (from + to) / 2);
  for (const s of [-1, 1]) { m.box('#d9b876', 0.16, 0.035, to - from, s * (w / 2 - 0.3), 0.02, (from + to) / 2); for (let z = from + 0.8; z < to; z += 2.3) bouquet(m, s * (w / 2 + 0.5), 0, z); }
};
/** Those of the house who meet the guests, hands on hearts, while a feast is on. */
const hosts = (m: Model, z: number, gap = 1.9, y = 0) => { for (const [x, d, motion] of [[-gap, 0, 'talk'], [-gap - 0.8, 0.4, 'clap'], [gap, 0, 'wave'], [gap + 0.8, 0.4, 'talk']] as const) m.post(x, z + d, motion, x > 0 ? 28 : -28, true, y); };
const half = (r1: number, r0: number, n = 20): XZ[] => [...Array.from({ length: n + 1 }, (_, i): XZ => [Math.cos((i / n) * Math.PI) * r1, Math.sin((i / n) * Math.PI) * r1]), ...Array.from({ length: n + 1 }, (_, i): XZ => [Math.cos(Math.PI - (i / n) * Math.PI) * r0, Math.sin(Math.PI - (i / n) * Math.PI) * r0])];

/** Palace of grey and brown stone: a deep vault on coupled columns before a bronze window as high as the house. */
export function versal() {
  const m = new Model(-4591.5, -1881.1, facing(0.6, -0.8));
  const wall: Look = '#a06f60', grey: Look = 'stone#b3bcb7', pale: Look = '#c3cac5', base: Look = 'stone#85564b', gilt: Look = 'shine#dbb663';
  const h = 8.8;
  const ring = ([[-4646.9, -1845.5], [-4610, -1817.9], [-4573.1, -1867.2], [-4609.9, -1894.9], [-4617.7, -1884.5], [-4640, -1854.7]] as XZ[]).map(p => m.local(p));
  m.slab(base, ring, 0, 1.2);
  m.slab(wall, ring, 1.2, h - 1.2);
  m.slab('#8f8c86', ring, h + 0.4, 0.2);
  walls(m, ring, (length, side) => {
    m.box(grey, length + 0.5, 1.3, 0.5, 0, h - 1.5, 0.05);
    m.box(pale, length + 1.3, 0.4, 1.3, 0, h - 0.1, 0.1);
    m.box(pale, length + 0.7, 0.22, 0.8, 0, h - 1.6, 0.1);
    m.within(0, 0.34, 0, () => swags(m, pale, length, h - 0.5, 0, 2.3));
    if (side === 2) return;
    for (let i = 0, n = Math.round(length / 5.1); i < n; i++) { const x = (i - (n - 1) / 2) * (length / n); opening(m, 'salon', grey, 2, 4.4, x, 1.9); if (i) m.box(grey, 0.8, h - 2.8, 0.34, x - length / n / 2, 1.2, 0.1); }
  });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s * (11.1 + i * 4.6);
    opening(m, 'drapes', grey, 2.3, 5.1, x, 1.7);
    m.fine(() => { for (const k of [-0.38, 0.38]) m.box('#2c3430', 0.08, 4, 0.06, x + k, 1.75, 0.1); m.box('#2c3430', 2.2, 0.08, 0.06, x, 4.9, 0.1); });
    for (const k of [-2.3, 2.3]) { m.box(grey, 0.95, h - 2.8, 0.5, x + k, 1.2, 0.15); m.box(pale, 1.3, 0.4, 0.8, x + k, h - 2, 0.15); m.box(pale, 1.2, 0.34, 0.7, x + k, 1.2, 0.15); }
  }
  // Landing and steps, coupled columns under their own piece of beam.
  steps(m, base, 17.4, 6.4, 6, 0, 3.2, 0.2, 0.42);
  for (const s of [-1, 1]) {
    for (const [x, z] of [[4.3, 5.4], [7.5, 5.4], [4.3, 1.4], [7.5, 1.4]]) column(m, grey, s * x, 1.2, z, 6.9, 0.5);
    m.box(pale, 5, 0.34, 5.7, s * 5.9, 8.1, 3.2);
    m.box(wall, 4.6, 1.1, 5.3, s * 5.9, 8.4, 3.2);
    m.within(s * 5.9, 5.9, 0, () => swags(m, pale, 4.4, 9.2, 0.06, 1.5));
    m.box(pale, 5.9, 0.5, 6.6, s * 5.9, 9.5, 3.2);
    // Blind doorways with gilt foliage.
    opening(m, '#8a4f45', grey, 1.9, 4.9, s * 5.9, 1.3);
    m.within(s * 5.9, 0, 0, () => { relief(m, gilt, 1.5, 4, 1, 0.14); relief(m, gilt, 1.5, 1.9, 0.8, 0.14); });
  }
  m.panel(wall, half(5.5, 3.5), 5.6, 0, 8.5, 0.2);
  m.panel(pale, half(6.9, 5.4), 6, 0, 8.5, 0);
  m.panel(grey, half(7.2, 6.6), 0.5, 0, 8.5, 5.7);
  m.panel(pale, half(3.75, 3.45), 0.3, 0, 8.5, 5.75);
  m.panel(wall, half(6.8, 0.02), 1, 0, 8.5, -1);
  m.panel('#8f8c86', half(6.9, 6.5), 14, 0, 8.5, -14.9);
  m.panel('#8f8c86', half(6.6, 0.02), 0.4, 0, 8.5, -14.9);
  m.fine(() => { for (let k = 0; k < 4; k++) for (let i = 1; i < 10; i++) { const a = (i / 10) * Math.PI; m.within(0, 1 + k * 1.3, 0, () => m.bar('#b98a7a', [Math.cos(a) * 3.48, 8.5 + Math.sin(a) * 3.48, 0], [Math.cos(a) * 3.48, 8.5 + Math.sin(a) * 3.48, 0.5], 0.16, 0.16, 4)); } });
  // The window behind it, bronze from the door to the top of the vault.
  m.box(wall, 8.6, 7.4, 0.3, 0, 1.2, 0);
  opening(m, 'bronzeHall', '#3a2a22', 6.2, 10.2, 0, 1.25, true, 0.2);
  m.fine(() => { for (let i = -2; i <= 2; i++) m.box('#3a2a22', 0.14, 9 - Math.abs(i) * 0.9, 0.12, i * 1.04, 1.3, 0.3); for (const y of [4.2, 6, 7.8, 9.4]) m.box('#3a2a22', 6, 0.14, 0.12, 0, y, 0.3); });
  m.pane('lobby', 4.1, 2.8, 0, 1.25, 0.36, 4, 1);
  for (const r of [0.9, 0.55]) m.turned(WARM, [[r, 0], [r + 0.06, 0.12], [r, 0.24]], 0, 7 + (0.9 - r) * 1.6, 2.6, 16);
  m.bar('#d9b25e', [0, 7, 2.6], [0, 11.9, 2.6], 0.03, 0.03, 4);
  [...'VERSAL'].forEach((letter, i) => { const a = ((150 - i * 24) * Math.PI) / 180; m.sign(letter, 1.5, 1.36, Math.cos(a) * 4.55, 8.5 + Math.sin(a) * 4.55, 5.9, '#edc873', false, a - Math.PI / 2); });
  for (let i = 0; i < 6; i++) m.box('#8c1f2a', 3, 0.05, 0.46, 0, 0.2 + i * 0.2, 6.4 + (5.5 - i) * 0.42);
  m.box('#8c1f2a', 3, 0.05, 6.2, 0, 1.2, 3.2);
  flowers(m, 1.2, 5.6, 1.5);
  carpet(m, 9, 20);
  m.box('stone#a9a198', 44, 0.06, 12, 0, 0, 14.6);
  for (const s of [-1, 1]) for (const [x, z] of [[9.6, 9.8], [20, 9.8], [14.8, 20.5]]) lantern(m, s * x, z);
  hosts(m, 9.4, 2.6);
  parked(m, PARKING['Тойхона Versal']);
  return m.build();
}

/** Two storeys of pale stone, and on the corner a round porch: one ring of columns over another, a belt of foliage above. */
export function behruz() {
  const m = new Model(4007.3, 43.1, facing(-0.534, -0.845));
  const stone: Look = '#eee0c2', trim: Look = '#f7efdd', rich: Look = '#c9b48c', base: Look = 'stone#7c4f43';
  const ring = ([[3994.5, 51.2], [4020.1, 35], [4022.8, 38.8], [4027.7, 35.6], [4053.5, 77.8], [4049.3, 80.2], [4053, 85.6], [4026.7, 93.2], [4023.4, 86.1], [4011.7, 67.2], [4006.8, 70.3]] as XZ[]).map(p => m.local(p));
  const h = 10.4;
  m.slab(base, ring, 0, 1);
  m.slab(stone, ring, 1, h - 1);
  m.slab('#a8a49b', ring, h, 0.14);
  const crown = (length: number) => { m.box(trim, length + 0.5, 0.3, 0.5, 0, h - 1.9, 0.05); m.box(stone, length + 0.3, 1.2, 0.3, 0, h - 1.6, 0.05); relief(m, rich, length, h - 1.45, 0.86, 0.26); m.box(trim, length + 1.1, 0.34, 1.1, 0, h - 0.4, 0.05); m.box(trim, length + 0.6, 0.5, 0.6, 0, h - 0.1, 0); };
  walls(m, ring, (length, side) => {
    crown(length);
    if (length < 5) return;
    // The front is the first side; its right end is taken by the porch.
    const [from, n] = side ? [0, Math.round(length / 4.8)] : [-5.3, 4], step = side ? length / n : 4.7;
    for (let i = 0; i < n; i++) {
      const x = from + (i - (n - 1) / 2) * step;
      m.box(trim, 2.5, 3.3, 0.14, x, 1.3, 0.02);
      m.pane('sash', 2, 2.9, x, 1.5, 0.12, 2, 2);
      opening(m, 'sash', trim, 1.9, 2.5, x, 5.4);
      m.within(x, 0.12, 0, () => relief(m, rich, 1.8, 4.66, 0.6, 0.06));
      for (const s of [-1, 1]) m.box(trim, 0.34, h - 3, 0.2, x + (s * step) / 2 - s * 0.3, 1, 0.06);
      m.within(x + step / 2, 0.14, 0, () => { relief(m, rich, 0.5, 7, 0.9, 0.06); relief(m, rich, 0.5, 1.6, 0.9, 0.06); });
    }
  });
  const x0 = ring[0][0];
  // Shields with the name: over the roof, and one that reads from below.
  m.within(-4.6, 0.3, 0, () => {
    m.panel('#b99f82', [[-3.3, 0], [3.3, 0], [3.3, 0.8], [2, 1.2], [1, 1.9], [-1, 1.9], [-2, 1.2], [-3.3, 0.8]], 0.5, 0, h + 0.3, -0.3);
    m.sign('Behruz', 3.9, 1, 0, h + 1.1, 0.26, '#6f5238', 'hand');
  });
  m.within(5.1, 0.1, 0, () => { m.panel('#b99f82', [[-0.7, 0.4], [0, 0], [0.7, 0.4], [0.7, 5.4], [0, 5.9], [-0.7, 5.4]], 0.16, 0, 1.9, 0); m.sign('Restoran', 4.2, 0.86, 0, 4.85, 0.2, '#6f5238', 'hand', Math.PI / 2); });
  const cx = x0 > 0 ? x0 - 4.6 : x0 + 4.6, cz = -2, r = 5.6;
  const disc = (look: Look, out: number, y: number, high: number) => m.cylinder(look, out, out, high, cx, y, cz, 40);
  for (let i = 0; i < 6; i++) disc(base, r + 2.5 - i * 0.36, i * 0.17, 0.17);
  disc(stone, r - 1.9, 1, h - 1);
  for (let i = -2; i <= 3; i++) m.within(cx, cz, i * 24, () => { m.pane('lobby', 1.6, 3.2, 0, 1.06, r - 1.86, 2, 2); m.pane('sash', 1.6, 3, 0, 6.1, r - 1.86, 2, 2); });
  for (let i = 0; i < 8; i++) { const a = ((118 - i * 27) * Math.PI) / 180, [x, z] = [cx + Math.cos(a) * (r - 0.3), cz + Math.sin(a) * (r - 0.3)]; column(m, trim, x, 1.02, z, 4.1, 0.34); column(m, trim, x, 6.05, z, 4.1, 0.32); }
  disc(trim, r + 0.3, 5.1, 0.95);
  disc(trim, r + 0.5, 5.9, 0.16);
  disc(trim, r + 0.3, 10.1, 0.5);
  disc(stone, r + 0.1, 10.6, 1.3);
  disc(trim, r + 0.7, 11.9, 0.4);
  disc('#a8a49b', r + 0.2, 12.3, 0.1);
  for (let i = 0; i < 18; i++) m.within(cx, cz, i * 20, () => { relief(m, rich, 1.9, 10.75, 1, r + 0.16); relief(m, rich, 1.9, 5.3, 0.5, r + 0.34); });
  m.fine(() => { for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 1.25 - 0.5; m.box('#7d6a45', 0.04, 1, 0.04, cx + Math.cos(a) * (r - 0.1), 6.06, cz + Math.sin(a) * (r - 0.1)); } });
  m.box(WARM, 6, 0.05, 0.3, cx, 5.05, cz + 4.6);
  for (const s of [-1, 1]) m.shine(cx + s * 3, cz + 6);
  // Red paving with urns and lamps of white balls.
  m.box('stone#bd705a', 30, 0.05, 5.8, 0, 0, 2.9);
  for (const x of [-13.6, -9.4, -5.2, -1]) urn(m, x, 4.6);
  for (const x of [-11.5, -3.2]) balls(m, x, 3);
  m.within(cx, cz + 7.6, 0, () => hosts(m, 0, 1.4));
  parked(m, PARKING['Тойхона Behruz']);
  return m.build();
}

/** Two low roofs on carved brackets, arches with blue lattices, and before the door a fountain: a copper jug as tall as a house. */
export function obiHayot() {
  const m = new Model(3325, 4856.6, facing(-0.39, -0.92));
  const brick: Look = 'bricks#d9a45f', wood: Look = '#6b4128', pale: Look = '#ded6c4', slate: Look = '#4b5054', copper: Look = 'shine#7a4a35', gilt: Look = 'shine#d5b265';
  const ring = ([[3365.2, 4901.3], [3324.4, 4918.8], [3310.2, 4885.8], [3315.7, 4883.5], [3307.4, 4864.1], [3342.6, 4849]] as XZ[]).map(p => m.local(p));
  const grow = (k: number) => { const c = ring.reduce((a, p): XZ => [a[0] + p[0] / 6, a[1] + p[1] / 6], [0, 0] as XZ); return ring.map(([x, z]): XZ => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]); };
  const storey = (k: number, y: number, high: number, lights: boolean) => {
    m.slab(brick, grow(k), y, high);
    m.slab(slate, grow(k * 1.09), y + high + 0.1, 0.36);
    m.slab('#8b8f90', grow(k * 1.05), y + high + 0.46, 0.3);
    walls(m, grow(k), length => {
      if (length < 5) return;
      const n = Math.round(length / 4.4), step = length / n;
      for (let i = 0; i <= n; i++) carved(m, (i - n / 2) * step, y, 0.42, high);
      m.box(wood, length, 0.34, 0.4, 0, y + high - 0.1, 0.42);
      m.box(WARM, length - 1, 0.05, 0.2, 0, y + high - 0.3, 0.1);
      m.fine(() => { for (let i = 0; i < length / 0.95; i++) { const x = -length / 2 + 0.5 + i * 0.95; m.box(pale, 0.24, 0.3, 1.5, x, y + high - 0.06, 0.7); m.box(pale, 0.2, 0.22, 0.9, x, y + high - 0.3, 0.45); } });
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * step;
        opening(m, 'lobby', wood, step * 0.54, high * 0.7, x, y + (lights ? 0.1 : 0.5), false);
        if (!lights) { const q = moved(arch(step * 0.5, high * 0.34, 0.02), x, y + 0.5 + high * 0.34); m.pierced('tile', q, [], 0.16, 0); m.fine(() => m.pierced('lattice', q, [], 0.2, 0)); }
      }
    });
  };
  storey(1, 0.5, 4.6, true);
  m.slab('stone#a99c8a', grow(1.03), 0, 0.5);
  storey(0.72, 5.7, 3.7, false);
  // The way in under a canopy of wood.
  m.within(-6, 0, 0, () => {
    steps(m, 'stone#a99c8a', 9, 4, 3, 0, 2, 0.16, 0.44);
    m.box(wood, 10, 0.3, 5, 0, 4.7, 2.4);
    for (const x of [-4.4, 4.4]) carved(m, x, 0.48, 4.3, 4.2);
    m.box(WARM, 8.6, 0.05, 3.6, 0, 4.66, 2.4);
    m.sign('OBI HAYOT', 6, 0.9, 0, 5.5, 4.95, '#ffe0a0');
    m.box(wood, 7, 1.2, 0.2, 0, 4.9, 4.8);
    hosts(m, 6.6);
  });
  // The jug on the lawn at the corner: water runs from its spout into the basin, two bowls glow in the evening.
  m.within(28, -0.5, 0, () => {
    m.turned('stone#b6a890', [[6.2, 0], [6.2, 0.7], [5.6, 0.7], [5.6, 0.35]], 0, 0, 0, 40);
    m.cylinder('#5fa3b8', 5.6, 5.6, 0.06, 0, 0.5, 0, 40);
    m.turned(copper, [[1.5, 0.3], [2.2, 0.8], [2.5, 1.6], [2.3, 2.5], [1.6, 3.5], [0.95, 4.3], [0.8, 4.6], [0.72, 5.2], [0.98, 6.6], [1.06, 6.8], [0.9, 7], [0.5, 7.5], [0.16, 8], [0.26, 8.2], [0, 8.5]], 0, 0, 0, 36);
    for (const [y, r, k] of [[4.4, 0.92, 0.2], [6.72, 1.1, 0.2], [0.78, 2.24, 0.16]]) m.turned(gilt, [[r, 0], [r + 0.06, k / 2], [r, k]], 0, y, 0, 30);
    const tube = (points: [number, number][], r: number) => points.slice(1).forEach(([x, y], i) => m.bar(copper, [points[i][0], points[i][1], 0], [x, y, 0], r * (1 - i / points.length / 2), r * (1 - (i + 1) / points.length / 2), 10));
    tube([[2.1, 1.4], [2.9, 2], [3.1, 3.2], [3, 4.6], [3, 5.9], [3.3, 6.3], [3.8, 6.3], [4, 5.9]], 0.5);
    tube([[-0.9, 6.1], [-1.5, 6.5], [-2, 6.2], [-2.05, 5.2], [-2.1, 3.9], [-2.3, 2.8], [-2.1, 2.3]], 0.26);
    m.fine(() => { m.bar('#cfe9f2', [4, 5.8, 0], [4.25, 0.5, 0], 0.05, 0.1, 5); for (let i = 0; i < 9; i++) m.within(0, 0, i * 40, () => { m.within(0, 2.36, 0, () => relief(m, gilt, 1.5, 1.5, 1.1, 0.08)); }); });
    for (const a of [55, 125]) { const [x, z] = [Math.cos((a * Math.PI) / 180) * 4.1, Math.sin((a * Math.PI) / 180) * 4.1]; m.turned(copper, [[0.4, 0.5], [0.5, 0.7], [1.2, 1.3], [1.25, 1.44], [1.1, 1.44]], x, 0, z, 20); m.cylinder('glow#b56bff', 1.1, 1.1, 0.05, x, 1.34, z, 20); m.fine(() => { for (let i = 0; i < 5; i++) m.bar('#dbe9f5', [x + Math.cos(five(i)) * 0.3, 1.36, z + Math.sin(five(i)) * 0.3], [x + Math.cos(five(i)) * 0.36, 2.2 + (i % 2) * 0.3, z + Math.sin(five(i)) * 0.36], 0.05, 0.02, 4); }); }
    for (const s of [-1, 1]) m.shine(s * 4, 3);
  });
  for (const x of [-12, 0, 20]) lamp(m, x, 9);
  for (const x of [-16, -13, 3, 21]) tree(m, x, 5.2, 2.8);
  parked(m, PARKING['Ресторан Obi Hayot']);
  return m.build();
}

/** Tall house of beige stone with dormers in the roof, a porch with steps, and beside it a wrought gate into the garden with a fountain. */
export function nurafshon() {
  const m = new Model(-2290.1, -3973.1, facing(-0.996, -0.086));
  const stone: Look = 'stone#dac6a0', trim: Look = '#eadbbd', brown: Look = '#6b4a36';
  const [w, d, h] = [26.4, 40.6, 11];
  m.box(stone, w, h, d, 0, 0, -d / 2);
  m.box('stone#b99a78', w + 0.3, 1.1, d + 0.3, 0, 0, -d / 2);
  m.box('#7d6a5c', w - 1, 2.2, d - 1, 0, h, -d / 2);
  walls(m, [[-w / 2, -d], [w / 2, -d], [w / 2, 0], [-w / 2, 0]], (length, side) => {
    for (const y of [4.6, 8, h - 0.3]) m.box(trim, length + (y > 9 ? 1.2 : 0.4), y > 9 ? 0.5 : 0.24, y > 9 ? 1.2 : 0.4, 0, y, 0.05);
    const n = Math.round(length / 4.4);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (length / n);
      for (const y of side === 2 ? [5.5, 8.7] : [1.6, 5.5, 8.7]) { m.box(trim, 2, 2.2, 0.12, x, y - 0.2, 0.02); m.pane('sash', 1.5, 1.8, x, y, 0.1, 2, 1); m.box(trim, 2.3, 0.2, 0.3, x, y + 2, 0.1); }
      // Dormers with round heads stand in the slope.
      m.box(stone, 2.5, 2.5, 1.4, x, h + 0.2, -0.6);
      opening(m, 'sash', trim, 1.5, 2, x, h + 0.4, true, 0.12);
      m.panel(brown, half(1.5, 1.25, 10), 1.8, x, h + 2.1, -1.5);
    }
  });
  // Porch on posts under a balcony with a swollen rail.
  m.within(-4, 0, 0, () => {
    steps(m, 'stone#8a6a5a', 11.6, 3.6, 6, 0, 1.8, 0.17, 0.4);
    for (const x of [-5.4, -1.9, 1.9, 5.4]) { m.box(stone, 0.7, 3.4, 0.7, x, 1, 3.1); m.box(trim, 1, 0.3, 1, x, 4.1, 3.1); }
    m.box(brown, 12.2, 0.6, 4, 0, 4.4, 1.9);
    m.box(WARM, 10.6, 0.05, 2.8, 0, 4.36, 1.9);
    m.sign('NURAFSHON', 5.2, 0.44, -2.6, 4.72, 3.95, '#f0d9a6', true);
    m.sign('MILLIY TAOMLAR', 4.4, 0.36, 3, 4.72, 3.95, '#f0d9a6', true);
    for (const x of [-3.7, 0, 3.7]) m.pane('lobby', 2.9, 3.1, x, 1.05, 0.1, 3, 1);
    m.fine(() => { for (let i = 0; i < 40; i++) { const x = -5.9 + i * 0.302; m.bar(IRON, [x, 5, 3.9], [x, 5.35, 4.16], 0.02, 0.02, 4); m.bar(IRON, [x, 5.35, 4.16], [x, 6, 3.84], 0.02, 0.02, 4); } });
    m.box(IRON, 12, 0.06, 0.08, 0, 6, 3.84);
    hosts(m, 5.9);
  });
  // Gate between two pylons, the garden behind it.
  m.within(w / 2 + 5.4, 1, 0, () => {
    for (const s of [-1, 1]) { m.box('stone#8a6a5a', 1.5, 0.9, 1.5, s * 3, 0, 0); m.box(stone, 1.15, 3.5, 1.15, s * 3, 0.9, 0); m.box(trim, 1.7, 0.3, 1.7, s * 3, 4.4, 0); m.turned(trim, [[0.3, 0], [0.16, 0.24], [0.36, 0.6], [0, 1.15]], s * 3, 4.7, 0, 12); m.turned('glow#ffe3ae', [[0.08, 0], [0.16, 0.2], [0.1, 0.44]], s * 3, 2.7, 0.7, 6); m.shine(s * 3, 1.4); }
    m.fine(() => { for (let i = 0; i < 24; i++) { const x = -2.2 + i * 0.192, y = 3.3 + Math.sqrt(1 - (x / 2.5) ** 2) * 0.8; m.bar(IRON, [x, 0.2, 0], [x, y, 0], 0.022, 0.022, 4); } });
    for (const y of [0.25, 1.1]) m.box(IRON, 4.6, 0.07, 0.07, 0, y, 0);
    for (let i = 0; i < 10; i++) { const at = (k: number, r: number): [number, number, number] => { const a = (k / 10) * Math.PI; return [Math.cos(a) * r, 4 + Math.sin(a) * r * 0.42, 0]; }; for (const r of [2.45, 3]) m.bar(IRON, at(i, r), at(i + 1, r), 0.04, 0.04, 5); }
    m.panel('#4a2f22', [[-2, 0], [2, 0], [2.1, 0.45], [1.2, 0.75], [0, 0.86], [-1.2, 0.75], [-2.1, 0.45]], 0.1, 0, 4.85, 0);
    m.sign('Nurafshon', 3.3, 0.6, 0, 5.24, 0.13, '#f4d98f');
    for (const s of [1]) for (let i = 0; i < 22; i++) m.box(IRON, 0.04, 1.7, 0.04, s * (3.8 + i * 0.3), 0.3, 0);
    m.box(IRON, 6.8, 0.06, 0.06, 7.1, 1.9, 0);
    m.box('stone#a4564a', 7.6, 0.07, 9, 0, 0, -3);
    fountain(m, 0.4, -10, 2.6);
    for (const [x, z] of [[-3.4, -6], [4, -6.4], [-3, -13], [5, -13]]) tree(m, x, z, 2.6);
  });
  parked(m, PARKING['Ресторан Nurafshon']);
  return m.build();
}

/** White house with horseshoe windows in green frames, pierced parapets and a clock; a round corner with columns, the name by hand along the roof. */
export function sultanSuleyman() {
  const m = new Model(5686.9, -1378.8, facing(-0.862, -0.507));
  const white: Look = '#f5f3ec', green: Look = '#2f6b57', cream: Look = '#e9dfc4', stripe: Look = '#a9b3ae';
  const [w, d, h] = [29, 17.6, 10.6];
  const x1 = w / 2;
  m.slab(white, [[-x1, -d], [x1, -d], [x1, -4.4], ...Array.from({ length: 7 }, (_, i): XZ => { const a = (i / 6) * (Math.PI / 2); return [x1 - 4.4 + Math.cos(a) * 4.4, -4.4 + Math.sin(a) * 4.4]; }), [-x1, 0]], 0, h);
  m.slab('#b9b7b0', [[-x1 + 0.5, -d + 0.5], [x1 - 1, -d + 0.5], [x1 - 1, -4], [x1 - 4, -1], [-x1 + 0.5, -1]], h, 0.16);
  /** Horseshoe arch: a little more than a half circle over a narrower foot. */
  const shoe = (b: number, high: number): XZ[] => { const r = b / 2; return [[r * 0.8, 0], [r * 0.8, high - r * 1.9], ...Array.from({ length: 15 }, (_, i): XZ => { const a = -0.55 + (i / 14) * (Math.PI + 1.1); return [Math.cos(a) * r, high - r + Math.sin(a) * r * (a > 0 && a < Math.PI ? 1.06 : 1)]; }), [-r * 0.8, high - r * 1.9], [-r * 0.8, 0]]; };
  const windowAt = (x: number, y: number, b = 1.5, high = 3) => {
    m.pierced('sash', moved(shoe(b, high), x, y), [], 0.06, 0);
    m.pierced(green, moved(shoe(b + 0.5, high + 0.28), x, y - 0.02), [moved(shoe(b, high), x, y)], 0.16, 0.14);
    m.pierced('#ffffff', moved(shoe(b + 0.95, high + 0.5), x, y - 0.03), [moved(shoe(b + 0.5, high + 0.28), x, y)], 0.1, 0.1);
    m.box(white, b + 0.5, 1.2, 0.2, x, y - 0.3, 0.12);
    m.fine(() => m.pierced('lattice', [[x - b / 2 - 0.2, y - 0.25], [x + b / 2 + 0.2, y - 0.25], [x + b / 2 + 0.2, y + 0.85], [x - b / 2 - 0.2, y + 0.85]], [], 0.24, 0));
  };
  const belts = (length: number) => {
    m.box(white, length + 0.3, 0.4, 0.4, 0, 4.8, 0);
    m.fine(() => { for (let i = 0; i < 7; i++) m.box(stripe, length, 0.12, 0.05, 0, 5.5 + i * 0.5, 0); });
    m.pierced('whiteTile', [[-length / 2, h - 1.7], [length / 2, h - 1.7], [length / 2, h - 0.8], [-length / 2, h - 0.8]], [], 0.1, 0);
    for (const [y, out] of [[h - 0.8, 0.7], [h - 0.45, 1.2], [h - 0.1, 1.7]]) m.box(cream, length + out, 0.36, out, 0, y, 0);
  };
  m.within(-1.6, 0, 0, () => belts(w - 5));
  for (let i = 0; i < 6; i++) windowAt(-4.4 + i * 2.35, 6);
  for (let i = 0; i < 3; i++) { const x = -5 + i * 4.9; m.pane('lobby', 3.1, 3.4, x, 0.5, 0.08, 2, 1); m.within(x + 2.45, 0, 0, () => { m.pierced(stripe, shoe(1.3, 3).map(([a, b]): XZ => [a, b + 0.7]), [], 0.08, 0); m.turned(BALL, [[0.04, 0], [0.12, 0.1], [0.08, 0.34]], 0, 2.5, 0.24, 6); m.shine(0, 2); }); }
  // A closed balcony, and the turret with the clock.
  m.within(-8.6, 0, 0, () => { m.box(white, 3.6, 5.4, 1.3, 0, 5, 0.6); m.box(cream, 4.3, 0.5, 2, 0, 10.2, 0.6); m.box(green, 2, 2.7, 0.1, 0, 5.9, 1.24); m.pane('sash', 1.7, 2.4, 0, 6.05, 1.32, 2, 2); m.pierced('lattice', [[-1.2, 8.9], [1.2, 8.9], [1.2, 10], [-1.2, 10]], [], 1.3, 0); m.panel(white, [[-1.8, 0], [1.8, 0], [1.2, -0.7], [-1.2, -0.7]], 1.1, 0, 5, 0); });
  m.within(-12.4, -1.6, 0, () => { m.box(white, 3.6, 13, 3.6, 0, 0, 0); m.box(cream, 4.5, 0.6, 4.5, 0, 13, 0); m.gable(cream, 4.2, 0.8, 4.2, 0, 13.6, 0); for (const turn of [0, 90]) m.within(0, 0, turn, () => { m.bar('#ffffff', [0, 11.6, 1.8], [0, 11.6, 1.9], 0.95, 0.95, 24); m.pierced(green, shoe(1.2, 7).map(([a, b]): XZ => [a, b + 3]), [shoe(0.9, 6.7).map(([a, b]): XZ => [a, b + 3.1])], 1.86, 0.05); m.fine(() => { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; m.bar('#2b2b2b', [Math.cos(a) * 0.72, 11.6 + Math.sin(a) * 0.72, 1.92], [Math.cos(a) * 0.84, 11.6 + Math.sin(a) * 0.84, 1.92], 0.03, 0.03, 4); } m.bar('#2b2b2b', [0, 11.6, 1.94], [0.4, 11.85, 1.94], 0.04, 0.03, 4); m.bar('#2b2b2b', [0, 11.6, 1.94], [-0.2, 12.25, 1.94], 0.035, 0.02, 4); }); }); });
  // The round corner: columns over a canopy, windows all round.
  const [cx, cz, r] = [x1 - 4.4, -4.4, 4.4];
  for (const a of [20, 45, 70]) { m.within(cx, cz, -a + 90 - 90, () => m.within(0, r - 0.05, 0, () => { m.pane('lobby', 1.9, 3.3, 0, 0.5, 0.1, 2, 1); m.pane('sash', 1.5, 3, 0, 6, 0.1, 2, 2); })); }
  for (const a of [5, 32, 58, 85]) { const t = (a * Math.PI) / 180; column(m, white, cx + Math.cos(t) * (r + 0.7), 5.2, cz + Math.sin(t) * (r + 0.7), 4.6, 0.26); }
  m.cylinder(white, r + 1.1, r + 1.1, 0.7, cx, 4.5, cz, 40);
  m.cylinder(cream, r + 1.5, r + 1.2, 0.9, cx, h - 0.8, cz, 40);
  m.cylinder('whiteTile', r + 1, r + 1, 0.8, cx, h - 1.6, cz, 40);
  m.sign('SULTAN', 3, 0.9, -1.6, h + 2.1, 0.5, '#4f6bff', true);
  m.sign('Suleyman', 9, 2.2, 3.2, h + 1.4, 0.56, '#58a6ff', 'hand');
  for (let i = 0; i < 6; i++) m.bar('#8a8a86', [-2.6 + i * 2.1, h, 0.2], [-2.6 + i * 2.1, h + 1.6, 0.4], 0.05, 0.05, 4);
  m.box('stone#a9a49c', w, 0.05, 9.6, 0, 0, 4.8);
  for (let i = 0; i < 9; i++) { m.box('#eeeae0', 0.1, 0.02, 4.8, -12.6 + i * 2.7, 0.05, 7.4); if (i < 8) m.bay(-11.25 + i * 2.7, 7.4, 180); }
  for (const x of [-13.6, -6.6, 1, 8.4]) m.turned('leaf#3f6b35', [[0.24, 0], [0.5, 0.6], [0.4, 2.2], [0, 3.6]], x, 0, 1.7, 9);
  parked(m, PARKING['Ресторан Sultan Suleyman']);
  return m.build();
}

/** Nine pointed windows over a porch with a balcony, white pilasters on cream walls. */
export function bahor() {
  const m = new Model(233.8, 402.4, facing(0.8, -0.6));
  const cream: Look = '#efdcaa', white: Look = '#f7f4ec', h = 12.4;
  const plan = ([[227.2, 374.5], [229.4, 372.9], [234.6, 379.9], [238, 377.3], [259.5, 405.9], [255.6, 408.9], [261.3, 416.4], [259.2, 418], [263.7, 424], [240.3, 441.6], [204.2, 393.7], [197.9, 385.4], [221.8, 367.4]] as XZ[]).map(p => m.local(p));
  const cornice = (length: number, y: number) => { m.box(white, length + 0.5, 0.5, 0.7, 0, y - 0.5, 0); m.box(white, length + 1.1, 0.3, 1.2, 0, y, 0); };
  m.slab(GRANITE, plan, 0, 1.1);
  m.slab(cream, plan, 1.1, 8.2);
  m.slab('#a8a49b', plan, 9.3, 0.12);
  walls(m, plan, (length, side) => {
    // The third side is the front, which is drawn below.
    if (side === 3) return;
    cornice(length, 9);
    if (length < 4) return;
    for (let i = 0, n = Math.round(length / 3.6); i < n; i++) { const x = ((i - (n - 1) / 2) * length) / n; m.pane('salon', 1.4, 2.2, x, 2, 0.06, 1, 1); opening(m, 'salon', white, 1.5, 3, x, 5.2, false); }
  });
  m.box(cream, 35.8, h - 1, 26, -0.3, 1, 5.4);
  m.box('#a8a49b', 35, 0.2, 25.4, -0.3, h, 5.4);
  for (const [x, z, turn, length] of [[-0.3, 18.4, 0, 35.8], [-0.3, -7.6, 180, 35.8], [-18.2, 5.4, 90, 26], [17.6, 5.4, -90, 26]]) m.within(x, z, turn, () => cornice(length, h));
  m.within(-0.3, 18.45, 0, () => {
    const bay = 3.5;
    for (let i = -4; i <= 4; i++) {
      const x = i * bay;
      opening(m, 'salon', white, 1.75, 3.8, x, 6.7, false);
      m.fine(() => {
        // A second arch round each window, and its bars.
        m.pierced(white, moved(arch(3, 5.3, 3.2), x, 6.4), [moved(arch(2.66, 5, 3.2), x, 6.42)], 0.12, 0.12);
        m.box('#3a4148', 0.08, 3.3, 0.06, x, 6.7, 0.1);
        for (const y of [7.8, 9]) m.box('#3a4148', 1.7, 0.08, 0.06, x, y, 0.1);
      });
      if (Math.abs(i) > 1) { m.box(white, 1.9, 3.1, 0.14, x, 1.7, 0.02); m.pane('salon', 1.4, 2.6, x, 1.95, 0.12, 1, 1); }
    }
    for (const s of [-1, 1]) for (const k of [2.5, 3.5, 4.5]) { m.box(white, 0.85, h - 2.6, 0.45, s * k * bay, 1.1, 0.1); m.panel(white, [[-0.8, 0], [0.8, 0], [0.43, 1.5], [-0.43, 1.5]], 0.45, s * k * bay, 1.1, 0); m.box(white, 1.15, 0.4, 0.6, s * k * bay, h - 1.9, 0.1); }
    // Balcony on the roof of the porch, the name along its edge.
    m.box(white, 17.6, 0.45, 4.4, 0, 5.1, 2.2);
    m.box(WARM, 15.4, 0.05, 3.8, 0, 5.06, 2.1);
    m.box('stone#22443a', 17.6, 1.15, 0.3, 0, 5.3, 4.4);
    m.sign('BAHOR', 5.6, 1.1, 0, 5.9, 4.57, '#e6fff2', true);
    for (const [text, x] of [['RESTAURANT', -5.6], ['RESTORANI', 5.6]] as const) m.sign(text, 5, 0.62, x, 5.86, 4.57, '#e6fff2', true);
    m.box(IRON, 17.4, 0.07, 0.07, 0, 7.55, 4.3);
    m.fine(() => { for (let i = 0; i <= 58; i++) m.box(IRON, 0.05, 1.1, 0.05, -8.7 + i * 0.3, 6.45, 4.3); });
    for (const s of [-1, 1]) {
      m.box(IRON, 0.07, 0.07, 4.2, s * 8.7, 7.55, 2.2);
      m.box(GRANITE, 0.8, 1, 0.8, s * 7, 1.1, 3.8);
      m.box(white, 0.5, 3.1, 0.5, s * 7, 2.1, 3.8);
      for (const x of [1.75, 5.25]) { m.cylinder(white, 0.5, 0.56, 4, s * x, 1.1, 0.5, 16); m.box(white, 1.3, 0.3, 1.2, s * x, 4.8, 0.5); }
      m.panel('stone#b6a89c', [[0, 0], [0, 1.15], [0.6, 1.15], [2.2, 0]].map(([a, b]): XZ => [a, b]), 1.2, 0, 0, 0);
    }
    for (const i of [-1, 0, 1]) m.pane('lobby', 2, 3.7, i * bay, 1.12, 0.12, 2, 1);
    chandeliers(m, [-4.6, 0, 4.6], 4, 2.4);
    steps(m, PAVING, 14, 4.4, 6, 0, 2.2);
    for (let i = 0; i < 6; i++) m.box('#a3202c', 2.4, 0.05, 0.44, 0, 0.18 + i * 0.18, 4.4 + (5.5 - i) * 0.4);
    m.box('#a3202c', 2.4, 0.05, 4.3, 0, 1.08, 2.2);
    m.box(PAVING, 34, 0.14, 4.6, 0, 0, 9.6);
    for (const s of [-1, 1]) { tree(m, s * 11, 6.6, 2.8); tree(m, s * 15.4, 6.6, 2.8); lamp(m, s * 13.2, 10.6); }
  });
  parked(m, PARKING['Ресторан Bahor']);
  return m.build();
}

/** Sandstone front with a portico: clusters of columns, a stepped cornice, a curved gable with the name. */
export function yakkasaroy() {
  const m = new Model(-1614.4, 3561.2, facing(0.94, -0.33));
  const sand: Look = 'stone#dcc59d', pale: Look = '#ead9b6', brown: Look = '#c9ab7c', h = 9.4;
  const plan = ([[-1689, 3537.7], [-1598.3, 3506.2], [-1583.6, 3548.4], [-1576.1, 3545.6], [-1568.7, 3564.7], [-1575.9, 3567.5], [-1571.2, 3579], [-1565.3, 3576.7], [-1566.6, 3573], [-1562.6, 3568.9], [-1557.4, 3566.9], [-1553.1, 3567.3], [-1551.5, 3571.4], [-1545.3, 3569], [-1542.6, 3576.6], [-1570.1, 3587.1], [-1567.7, 3594.3], [-1658.3, 3625.8]] as XZ[]).map(p => m.local(p));
  // The portico is open, so the walls run behind it.
  const body = plan.filter(([x, z]) => !(x > -19 && x < 3 && z > 40));
  const crown = (length: number, out = 0) => { for (const [y, high, deep, look] of [[h - 2, 0.35, 0.7, brown], [h - 1.65, 1.1, 0.3, pale], [h - 0.55, 0.3, 0.9, brown], [h - 0.25, 0.25, 1.3, pale]] as const) m.box(look, length + deep, high, deep, 0, y, out); };
  m.slab(GRANITE, body, 0, 1);
  m.slab(sand, body, 1, h - 1);
  m.slab('#a8a49b', body, h, 0.12);
  const bay = (x: number, rich: boolean) => {
    opening(m, rich ? 'lobby' : 'salon', pale, 2.1, 4.3, x, 1.3);
    if (rich) m.fine(() => {
      for (const k of [-0.35, 0.35]) m.box('#6b4027', 0.09, 3.4, 0.08, x + k, 1.3, 0.1);
      for (const y of [2.6, 3.9]) m.box('#6b4027', 2.05, 0.09, 0.08, x, y, 0.1);
      m.within(x, 0.1, 0, () => m.pierced(brown, moved(arch(1.5, 1.5, 0.75, true), 0, 6), [moved(arch(0.9, 0.9, 0.45, true), 0, 6.3)], 0.1, 0.1));
      for (const s of [-1, 1]) m.box(brown, 0.5, 0.9, 0.3, x + s * 1.55, 5, 0.1);
    });
  };
  walls(m, body, (length, side) => {
    crown(length);
    if (length < 3.6) return;
    const rich = body[side][1] > 30 && body[(side + 1) % body.length][1] > 30;
    const n = Math.max(1, Math.round(length / 4.6));
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * length) / n;
      bay(x, rich);
      if (i) { m.box(pale, 0.8, h - 3.4, 0.3, x - length / n / 2, 1, 0.1); m.box(brown, 1.1, 0.7, 0.5, x - length / n / 2, h - 2.7, 0.12); }
    }
  });
  m.within(-8.2, 33.4, 0, () => {
    const [w, deep, tall] = [20.4, 8.2, h - 2.9];
    m.box(PAVING, w + 1, 0.3, deep + 1.4, 0, 0, deep / 2 + 0.5);
    for (const s of [-1, 1]) for (const [x, out] of [[8.9, 0], [3.7, 0.5]]) {
      m.box(GRANITE, 3, 1, 2.6, s * x, 0.3, deep - 1 + out);
      m.box(sand, 1.6, tall - 1, 1.6, s * x, 1.3, deep - 1.6 + out);
      for (const k of [-0.75, 0.75]) column(m, pale, s * x + k, 1.3, deep - 0.25 + out, tall - 1, 0.42);
      m.within(s * x, deep + out, 0, () => crown(2.6, -0.4));
      m.box(pale, 3.2, 1.9, 1.7, s * x, h - 2, deep - 1 + out);
    }
    m.box(pale, w, 1.9, deep, 0, h - 2, deep / 2);
    m.box(WARM, w - 1.4, 0.05, deep - 2.4, 0, h - 2.06, deep / 2 - 0.4);
    m.within(0, deep, 0, () => crown(w));
    // Curved gable over the middle.
    const rise = Array.from({ length: 13 }, (_, i): XZ => { const t = 1 - (i / 12) * 2; return [t * 5, 2.1 * Math.sqrt(1 - t * t * 0.86) - 0.76]; });
    m.panel(pale, [[-5, 0], [5, 0], ...rise], 1.2, 0, h - 0.1, deep - 0.7);
    rise.slice(1).forEach(([x, y], i) => m.bar(brown, [rise[i][0], h + rise[i][1], deep + 0.6], [x, h + y, deep + 0.6], 0.17, 0.17, 4));
    m.sign('Yakkasaroy', 6.4, 1.3, 0, h - 1.05, deep + 0.62, '#8a5f33');
    m.fine(() => { for (let i = 0; i < 22; i++) { const a = i * 1.13, x = (i / 21 - 0.5) * 7; m.bar('#a9803f', [x, h + 0.35, deep + 0.56], [x + Math.cos(a) * 0.5, h + 0.45 + Math.abs(Math.sin(a)) * 0.6 * (1 - Math.abs(x) / 4.6), deep + 0.62], 0.09, 0.03, 5); } });
    chandeliers(m, [-6.3, 0, 6.3], h - 3.2, deep / 2);
    flowers(m, 0.3, 1.2, 1.9);
    m.box('#a3202c', 2.6, 0.05, deep + 5, 0, 0.3, deep / 2 + 1);
    for (const x of [-12, -4, 4, 12, 20, 28, 36]) lamp(m, x + 6, 16);
    for (let i = 0; i < 8; i++) tree(m, 13.5 + i * 4.8, 1.4, 2.6);
  });
  parked(m, PARKING['Тойхона Yakkasaroy']);
  return m.build();
}

const GOLD: Look = 'glow#ffc46b', VIOLET: Look = 'glow#c884ff', AQUA: Look = 'glow#7fd6ff';
const HALLS: Hall[] = [
  // Banquets of April 2025: https://weproject.media/articles/detail/gde-provesti-torzhestvo-v-tashkente-10-luchshikh-banketnykh-zalov-goroda/
  { name: 'Mumtoz', sign: 'MUMTOZ', at: [-4581.1, -953.7], face: [0.61, -0.79], w: 54, d: 33.6, floors: 3, kind: 'portal', wall: 'stone#dcc59a', trim: '#e9d9b6', room: 14, own: 10.8, front: [10.8, 16.7, 17.8], ring: [[-4590.1, -974.2], [-4586.4, -978.9], [-4572.4, -968.1], [-4576, -963.4], [-4553.1, -945.8], [-4570, -923.9], [-4612.8, -956.8], [-4601.6, -971.2], [-4598.4, -968.8], [-4592.7, -976.2]] },
  // Lists of August 2024: https://weproject.media/articles/detail/luchshaya-toykhona-v-tashkente-10-mest-dlya-provedeniya-svadby-v-stolitse-uzbekistana/
  { name: 'Asr', sign: 'ASR', at: [-5908.5, -3376.4], face: [0.79, 0.61], w: 37.6, d: 45.6, floors: 3, kind: 'glass', wall: '#e9e7e2', trim: 'stone#f1efe9', light: GOLD, room: 14, own: 12.8 },
  { name: 'Koʻkcha koshonasi', sign: 'KO‘KCHA KOSHONASI', at: [-6754.7, -1800.2], face: [-0.62, 0.79], w: 23, d: 19.4, floors: 2, kind: 'domes', wall: 'stone#d2ab7c', trim: '#e8d3ae', room: 7 },
  { name: 'Afruz', sign: 'AFRUZ', at: [-7071.7, 2154.7], face: [-0.549, -0.836], w: 102, d: 36.4, floors: 3, kind: 'long', wall: '#f1e3c4', trim: '#fbf6ea', room: 5.0, own: 15.6, front: [1.8, 17, 44.7], ring: [[-7098.5, 2196.9], [-7102.2, 2190.2], [-7107, 2193], [-7114.1, 2182.7], [-7108.4, 2179.3], [-7114.5, 2170], [-7113.9, 2165.1], [-7102.5, 2157.7], [-7101.3, 2153.8], [-7063.9, 2129.2], [-7062.5, 2131.3], [-7037.3, 2115.3], [-7029.4, 2128], [-7056.1, 2142.6], [-7054.8, 2150], [-7084.2, 2171.2], [-7091, 2191.4]] },
  // By the map only
  { name: 'Oq Saroy', sign: 'OQ SAROY', at: [-4187.2, 3292.5], face: [-0.76, -0.64], w: 40, d: 25.7, floors: 3, kind: 'classic', wall: '#fbfaf6', trim: '#f0e6cf', room: 8 },
  { name: 'Al-Avlod', sign: 'AL-AVLOD', at: [5987.6, 4155.5], face: [0.09, 1], w: 73.5, d: 59.1, floors: 2, kind: 'portal', wall: 'stone#e6d8bd', trim: '#f3ead6', room: 18, own: 6, front: [-1.2, 11.25, 54.6], ring: [[6012.8, 4142], [6011.1, 4123.6], [6021.4, 4122.7], [6027, 4181.5], [6016.3, 4182.5], [6014.6, 4164.2], [5960.1, 4169.4], [5961.7, 4186.3], [5953.8, 4187], [5948.3, 4130], [5956.8, 4129.2], [5958.6, 4147.5], [5989.6, 4144.5], [5988.1, 4128.4], [6005.4, 4126.8], [6006.9, 4142.5]] },
  { name: 'Yangiobod', sign: 'YANGIOBOD', at: [6239.7, 5126], face: [0.51, 0.86], w: 56.2, d: 53.7, floors: 2, kind: 'glass', wall: '#ece8df', trim: 'stone#2f3440', light: AQUA, room: 18, front: [-8.85, -6.35, 38.4], ring: [[6201.9, 5117.4], [6212.3, 5134.9], [6245.4, 5115.2], [6262.3, 5143.8], [6277.5, 5134.8], [6250.2, 5088.6]] },
  { name: 'Asl Saroy', sign: 'ASL SAROY', at: [3276, 5956.4], face: [0.92, -0.39], w: 37, d: 33.8, floors: 2, kind: 'classic', wall: '#f1d9b4', trim: '#fdf8ee', room: 8 },
  { name: 'Uch chinor', sign: 'UCH CHINOR', at: [-5305.2, 663.1], face: [-0.72, -0.69], w: 31.1, d: 9.5, floors: 1, kind: 'domes', wall: 'stone#e2c79c', trim: '#f0e2c4', room: 4.6 },
  { name: 'Turkiston', sign: 'TURKISTON', at: [2098.4, -8039.1], face: [0.01, -1], w: 45.5, d: 22.8, floors: 2, kind: 'portal', wall: 'stone#cfa877', trim: '#e6cfa6', room: 16, own: 7.2 },
  { name: 'Sarbon', sign: 'SARBON', at: [7262.3, -3943.2], face: [-0.744, -0.668], w: 55.8, d: 54.4, floors: 3, kind: 'classic', wall: '#efe9dc', trim: '#ffffff', room: 14, front: [0, 22.95, 55.7], ring: [[7226.4, -3937.9], [7240.1, -3953.1], [7264, -3979.1], [7291.9, -3954.1], [7283.2, -3944.5], [7292.5, -3936.2], [7285.1, -3927.9], [7281.1, -3931.5], [7278.4, -3928.5], [7274.3, -3932.2], [7271.6, -3929.1], [7253.8, -3945.1], [7238, -3927.5]] },
  { name: 'Joziba', sign: 'JOZIBA', at: [-4151.4, -3697.2], face: [-0.94, 0.35], w: 34, d: 40.1, floors: 2, kind: 'domes', wall: 'stone#e9dfc9', trim: '#f6f0e2', room: 13 },
  { name: 'Tarannum', sign: 'TARANNUM', at: [7504.7, -4875.4], face: [-1, -0.05], w: 32.7, d: 38.5, floors: 2, kind: 'domes', wall: 'stone#c98f63', trim: '#ecd3a8', room: 12.0, own: 6 },
  { name: 'Dunyo', sign: 'DUNYO', at: [7599.5, -2654.2], face: [0.78, 0.63], w: 33.7, d: 35.3, floors: 3, kind: 'glass', wall: '#f0eee8', trim: 'stone#e2ded4', light: VIOLET, room: 16, front: [0, 17.6, 33.7], ring: [[7596.3, -2678.4], [7623.8, -2656.3], [7602.7, -2630], [7583.7, -2645.3], [7595.7, -2660.2], [7587.1, -2667]] },
  { name: 'Turkiston, Qoraqamish', sign: 'TURKISTON', at: [-6285.8, -6543.4], face: [0.99, 0.12], w: 26.5, d: 30.8, floors: 2, kind: 'portal', wall: 'stone#ead9b8', trim: '#f7efdd', room: 7 },
  { name: 'Nur', sign: 'NUR', at: [1124.2, -440.8], face: [-0.96, 0.27], w: 44.1, d: 30.8, floors: 4, kind: 'glass', wall: '#e8e4da', trim: 'stone#f4f2ec', light: GOLD, room: 14, own: 5.4, front: [-2.65, 15.4, 14.1], ring: [[1129.9, -452.6], [1136.3, -454.5], [1145, -423.8], [1139.4, -422.3], [1136.4, -432.9], [1134.6, -432.4], [1133.3, -437.2], [1117.4, -432.7], [1117, -434.2], [1110.6, -432.4], [1106.7, -446], [1113.1, -447.8], [1112.1, -451.4], [1109.9, -450.8], [1107.6, -459], [1126.5, -464.4]] },
  { name: 'Oqsaroy koshonasi', sign: 'OQSAROY KOSHONASI', at: [-921.7, -3338.2], face: [-0.6, 0.8], w: 32.3, d: 31.4, floors: 2, kind: 'domes', wall: 'stone#f0ebe0', trim: '#fbf8f0', room: 6.0, own: 11.8, front: [3.3, 14.6, 25.6], ring: [[-936.8, -3340.4], [-934.2, -3344], [-933.1, -3343.2], [-929.1, -3348.8], [-928.2, -3348.1], [-924.8, -3352.7], [-923.7, -3351.8], [-920, -3356.5], [-900.7, -3339.3], [-917.4, -3316.8], [-938.1, -3331.7]] },
  { name: 'Mustaqim ota', sign: 'MUSTAQIM OTA', at: [6445.8, -5427.5], face: [0.05, -1], w: 37.4, d: 24.9, floors: 2, kind: 'long', wall: '#e8d3a8', trim: '#fbf5e6', room: 11 },
  { name: 'Mevazor koshonasi', sign: 'MEVAZOR', at: [-7090.5, 5165.6], face: [-1, -0.01], w: 50, d: 30, floors: 2, kind: 'portal', wall: 'stone#d9b98c', trim: '#efdcb8', room: 6 },
  { name: 'Navroʻz', sign: 'NAVRO‘Z', at: [-4911.3, 5174.6], face: [-0.64, 0.77], w: 24.1, d: 40.6, floors: 2, kind: 'glass', wall: '#ebe7dd', trim: 'stone#7a2f3c', light: GOLD, room: 14 },
  { name: 'Shuxrat', sign: 'SHUXRAT', at: [-4562.5, 2455.2], face: [-0.75, -0.66], w: 40.2, d: 19.7, floors: 2, kind: 'long', wall: '#dcc9a0', trim: '#f8f1e0', room: 6.4 },
  { name: 'Nurxayot', sign: 'NURXAYOT', at: [-11449.7, 7526.9], face: [0.73, 0.69], w: 32.4, d: 33.2, floors: 3, kind: 'domes', wall: 'stone#e5d2ab', trim: '#f5ebd3', room: 6 },
  { name: 'Baxor, Yunusobod', sign: 'BAXOR', at: [2201.5, -7024.8], face: [-1, -0.01], w: 43.9, d: 22, floors: 3, kind: 'classic', wall: '#f6ecd2', trim: '#ffffff', room: 9 },
  { name: 'Orzu', sign: 'ORZU', at: [4243.2, -6081.7], face: [-0.63, 0.78], w: 28.4, d: 15.5, floors: 2, kind: 'glass', wall: '#efece4', trim: 'stone#f2efe8', light: VIOLET, room: 20 },
  { name: 'Shams', sign: 'SHAMS', at: [856.5, 7524], face: [0.006, -1], w: 33.6, d: 22.8, floors: 2, kind: 'long', wall: '#f3dfb6', trim: '#fcf6e8', room: 12, front: [-1.2, 3.95, 32.4], ring: [[841.3, 7520.1], [836.6, 7523.9], [851.7, 7540.5], [875.1, 7525.7], [873.8, 7519.9]] },
  { name: 'Parvoz', sign: 'PARVOZ', at: [4888.4, 2384.7], face: [0.94, 0.33], w: 49.5, d: 42.3, floors: 2, kind: 'domes', wall: 'stone#dbb583', trim: '#f1dfbb', room: 18, front: [-7.8, 20.8, 31], ring: [[4862.3, 2394.9], [4867.9, 2396.5], [4866.3, 2403.1], [4900.5, 2413.8], [4905.3, 2398.5], [4910.9, 2384.3], [4891.8, 2376.8], [4896.4, 2361.3], [4882.6, 2356.4], [4875, 2380.1], [4868.9, 2377.7]] },
  { name: 'Beruniy', sign: 'BERUNIY', at: [-7240.4, -5189.1], face: [0.8, 0.6], w: 51.6, d: 28.1, floors: 3, kind: 'classic', wall: '#eee3cb', trim: '#fdfaf2', room: 16, own: 6, front: [0.3, 14.05, 50], ring: [[-7213.7, -5201.2], [-7244.3, -5160.7], [-7250.4, -5165.2], [-7262.7, -5173.6], [-7255.1, -5185], [-7254.9, -5192.1], [-7251.8, -5197.1], [-7247.9, -5202.5], [-7243.1, -5204.2], [-7233.7, -5215.1]] },
  { name: 'Банкетный зал, Авиасозлар 9', sign: 'BANKET ZALI', at: [5458.9, 1672.3], face: [-0.31, 0.95], w: 56.2, d: 45, floors: 2, kind: 'long', wall: '#efdfbd', trim: '#fcf7ea', room: 14 },
  { name: 'Shohruh', sign: 'SHOHRUH', at: [8171.5, 8793.8], face: [-0.7, -0.72], w: 20.8, d: 27.1, floors: 2, kind: 'classic', wall: '#f7f3e9', trim: '#e9d8b0', room: 12 },
];
/** The house itself, and the steps before its front. */
const hex = (look: Look) => `#${look.split('#')[1]}`;
/** From afar the house of the map stands there in the colours of ours. */
const typical = (h: Hall): Landmark => {
  const { name, at: [x, z], face: [fx, fz], w, d, front = [0, d / 2, w], room = 8, own = 5 } = h;
  const out = Math.min(room, 12) / 2, [mx, mz] = [x + fx * (front[1] + out) + fz * front[0], z + fz * (front[1] + out) - fx * front[0]];
  return {
    name: titled(name),
    face: [fx, fz],
    page: false,
    checked: undefined,
    about: h.about ?? 'Тойхона, дом для свадеб и праздников. Имя, место и этажи с карты, фасад в модели условный.',
    clear: [[x, z, own]],
    open: [-0.3, 0, 0.3].map(k => [mx - fz * k * front[2], mz + fx * k * front[2], Math.max(out + 1, front[2] * 0.17)]),
    close: { within: 800, c: hex(h.wall), rc: '#a8a49b', h: Math.round(height(h.floors) * 10) },
    build: () => hall(h),
  };
};
const near = (c: string, h?: number): Landmark['close'] => ({ within: 1000, c, rc: '#a8a49b', h });
const RITE = 'Гостей у дверей встречают хозяева торжества.';

// Sources stand in docs/venues.md: where it is, how it looks, and what is known of it today.
export const WEDDING_HALLS: Landmark[] = ([
  { name: 'Ресторан Bahor', face: [0.8, -0.6], about: `Один из первых банкетных залов Ташкента, построен в 1958 году по проекту архитектора В. Д. Романова. ${RITE}`, sources: ['https://tashkent.uz/en/city/interesting-places/67', 'https://www.afisha.uz/ru/places/bahor'], clear: [[233.8, 402.4, 20], [244, 416, 20], [222, 388, 20]], build: bahor },
  { name: 'Тойхона Yakkasaroy', face: [0.4, -0.92], about: `Большой дом для свадеб на улице Абдуллы Каххара: портик из светлого камня, арочные окна и несколько залов. ${RITE}`, sources: ['https://www.afisha.uz/ru/places/yakkasaroy', 'https://www.goldenpages.uz/company/?Id=71085'], clear: [[-1573, 3555, 16], [-1590, 3553, 34], [-1614.4, 3561.2, 44], [-1655, 3560, 38], [-1625, 3595, 34], [-1560, 3576, 18]], build: yakkasaroy },
  { name: 'Тойхона Versal', face: [0.6, -0.8], about: `Дом торжеств у проспекта Беруни: серый камень, глубокая арка на парных колоннах и бронзовое окно во всю её высоту. ${RITE}`, sources: ['https://www.afisha.uz/ru/places/versal'], clear: [[-4610.8, -1866.4, 5]], open: [[-4582, -1893, 13], [-4592, -1886, 12], [-4573, -1880, 11], [-4602, -1900, 11]], close: near('#a06f60', 92), build: versal },
  { name: 'Тойхона Behruz', face: [-0.534, -0.845], about: `Дом торжеств на улице Олтинтепа: светлый камень и круглый портик в два яруса колонн на углу. ${RITE}`, sources: ['https://www.afisha.uz/ru/places/behruz'], clear: [[4021, 64, 6]], open: [[4004, 40, 8], [3992, 47, 9], [4014, 33, 7]], close: near('#eee0c2', 105), build: behruz },
  { name: 'Ресторан Obi Hayot', face: [-0.39, -0.92], about: `Ресторан с залом для торжеств на Джаркурганской. Перед домом фонтан в виде медного кувшина, из носика льётся вода. ${RITE}`, sources: ['https://www.afisha.uz/ru/places/obi-hayot'], clear: [[3333, 4884, 9]], open: [[3321, 4845, 12], [3313, 4850, 10], [3336, 4842, 10], [3299, 4868, 9]], close: near('#d9a45f', 68), build: obiHayot },
  { name: 'Ресторан Nurafshon', face: [-0.996, -0.086], about: `Дом из бежевого камня на Северном Алмазаре: внизу зал торжеств, сбоку кованые ворота в сад с фонтаном. ${RITE}`, sources: ['https://www.afisha.uz/ru/places/nurafshon-restaurant'], clear: [[-2269, -3971, 7]], open: [[-2295, -3974, 7], [-2296, -3964, 7], [-2291, -3953, 9], [-2281, -3950, 9]], close: near('#dac6a0', 124), build: nurafshon },
  { name: 'Ресторан Sultan Suleyman', face: [-0.862, -0.507], about: 'Ресторан восточной кухни на улице Олтинтепа: белый дом с подковообразными окнами, башенкой с часами и синей неоновой надписью.', sources: ['https://www.afisha.uz/ru/places/sultan-suleyman'], clear: [[5695, -1374, 5]], open: [[5680, -1382, 8], [5686, -1390, 7], [5677, -1373, 7]], close: near('#f5f3ec', 106), build: sultanSuleyman },
  ...HALLS.map(typical),
] satisfies Landmark[] as Landmark[]).map(l => ({ ...l, open: [...(l.open ?? []), ...rowsClear(PARKING[l.name])] }));
