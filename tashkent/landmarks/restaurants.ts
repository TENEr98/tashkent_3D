import type * as THREE from 'three';
import type { Landmark } from '../../engine/ground/landmark.ts';
import { arch, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';
import { garland, parasol, table, tree } from './yard.ts';
import { carved, fountain, lamp, moved, opening } from './weddingHalls.ts';

// Restaurants. The known ones are built after photographs or descriptions, those on the ground floor of another house get a shop front.
// The rest take name, place, outline and floors from the map and one of five typical looks; neighbours differ.

const WOOD: Look = '#7d4c2a', DARK_WOOD: Look = '#4a2f1f', WARM: Look = 'glow#ffe2ae', BULB: Look = 'glow#ffd287', IRON: Look = '#23262a', LEAF: Look = '#4f7238', PAVING: Look = 'stone#b9b2a6';

/** Wooden seat of a tea house with cushions round a low table. */
const tapchan = (m: Model, x: number, z: number, turn = 0) => m.within(x, z, turn, () => {
  m.box(WOOD, 2.5, 0.14, 2.3, 0, 0.42);
  for (const [px, pz] of [[-1.18, -1.08], [1.18, -1.08], [-1.18, 1.08], [1.18, 1.08]]) m.box(WOOD, 0.12, pz < 0 ? 1.05 : 0.8, 0.12, px, 0, pz);
  for (const [w, d, px, pz] of [[2.5, 0.08, 0, -1.08], [0.08, 2.2, -1.18, 0], [0.08, 2.2, 1.18, 0]]) m.box(WOOD, w, 0.08, d, px, 0.86, pz);
  m.box('#a8323a', 2.2, 0.14, 0.6, 0, 0.56, -0.75);
  for (const s of [-1, 1]) m.box('#c4573f', 0.6, 0.14, 1.4, s * 0.8, 0.56, 0.25);
  m.box(DARK_WOOD, 0.8, 0.26, 0.9, 0, 0.56, 0.2);
  m.turned('#3f74a8', [[0.07, 0], [0.11, 0.08], [0.05, 0.18]], 0.1, 0.82, 0.2, 7);
});
/** Cauldron of rice on a brick stove. */
const kazan = (m: Model, x: number, z: number, r = 0.9) => {
  m.cylinder('#b06f4a', r * 1.18, r * 1.24, 0.82, x, 0, z, 16);
  m.turned('#26272a', [[r * 0.7, 0.72], [r, 0.95], [r * 1.06, 1.16], [r * 0.94, 1.16], [r * 0.86, 1]], x, 0, z, 18);
  m.cylinder('#dfae52', r * 0.9, r * 0.9, 0.05, x, 1.04, z, 16);
  m.box('#1a1412', r * 0.7, 0.4, 0.1, x, 0.14, z + r * 1.2);
};
/** Beams on posts overgrown with vine. */
const pergola = (m: Model, w: number, d: number, x: number, z: number, h = 3) => {
  const n = Math.max(1, Math.round(w / 3.4));
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) m.box(WOOD, 0.18, h, 0.18, x - w / 2 + (i * w) / n, 0, z + (s * d) / 2);
  for (const s of [-1, 1]) m.box(WOOD, w + 0.6, 0.2, 0.16, x, h, z + (s * d) / 2);
  for (let i = 0; i <= w / 0.9; i++) m.box(WOOD, 0.1, 0.16, d + 0.8, x - w / 2 + i * 0.9, h + 0.2, z);
  for (let i = 0; i < w * d * 0.45; i++) {
    const [a, b, t] = [((i * 0.618) % 1) - 0.5, ((i * 0.37) % 1) - 0.5, i * 1.9];
    const [px, pz, k] = [x + a * w, z + b * d, 0.5 + (i % 3) * 0.16];
    m.plate(i % 3 ? LEAF : '#6d8f47', [[px - k, h + 0.4, pz - k], [px + k, h + 0.4 + Math.sin(t) * 0.24, pz - k * 0.8], [px + k * 0.9, h + 0.36, pz + k], [px - k * 0.8, h + 0.4 + Math.cos(t) * 0.24, pz + k * 0.9]]);
  }
  // Shoots hang down at the edge.
  m.fine(() => { for (let i = 0; i < w * 1.6; i++) { const px = x - w / 2 + i / 1.6, l = 0.4 + ((i * 7) % 5) * 0.16; m.plate(i % 2 ? LEAF : '#6d8f47', [[px, h + 0.3, z + d / 2 + 0.2], [px + 0.42, h + 0.3, z + d / 2 + 0.24], [px + 0.3, h + 0.3 - l, z + d / 2 + 0.24], [px + 0.1, h + 0.3 - l, z + d / 2 + 0.2]]); } });
};
/** Striped cloth over a window. */
const awning = (m: Model, x: number, y: number, z: number, w: number, look: Look, out = 1.2) => {
  const n = Math.max(3, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    const [a, b] = [x - w / 2 + (i * w) / n, x - w / 2 + ((i + 1) * w) / n];
    m.plate(i % 2 ? '#f6f1e6' : look, [[a, y, z], [b, y, z], [b, y - 0.62, z + out], [a, y - 0.62, z + out]]);
    m.plate(i % 2 ? '#f6f1e6' : look, [[a, y - 0.62, z + out], [b, y - 0.62, z + out], [b, y - 0.86, z + out], [a, y - 0.86, z + out]]);
  }
};
const board = (m: Model, text: string, w: number, h: number, x: number, y: number, z: number, back: Look, color: string, plain = false) => {
  m.box(back, w + h * 0.9, h * 1.5, 0.14, x, y - h * 0.75, z);
  m.sign(text, w, h, x, y, z + 0.09, color, plain);
};
const green = (m: Model, w: number, x: number, z: number) => { m.box('#6a5444', w, 0.5, 0.5, x, 0, z); m.fine(() => { for (let i = 0; i < w / 0.45; i++) m.turned(i % 3 ? LEAF : '#7f9c4c', [[0.1, 0], [0.27, 0.24], [0.16, 0.5], [0, 0.64]], x - w / 2 + 0.24 + i * 0.45, 0.45, z, 6); }); };

// ---------- five typical looks ----------

interface Front { w: number; d: number; h: number; floors: number; room: number; sign: string; tone: number }
const wallsOf = (m: Model, { w, d, h, floors }: Front, wall: Look, trim: Look, glass: Look, arched = false) => {
  m.box(wall, w, h, d, 0, 0, -d / 2);
  m.box('#a19c92', w - 0.4, 0.14, d - 0.4, 0, h, -d / 2);
  walls(m, [[-w / 2, -d], [w / 2, -d], [w / 2, 0], [-w / 2, 0]], (length, side) => {
    m.box(trim, length + 0.5, 0.4, 0.6, 0, h - 0.3, 0);
    if (side === 2) return;
    const n = Math.max(1, Math.round(length / 4.4));
    for (let i = 0; i < n; i++) for (let f = 0; f < floors; f++) {
      const [x, y] = [((i - (n - 1) / 2) * length) / n, 1 + f * 3.5];
      arched ? opening(m, glass, trim, 1.4, 2, x, y, false) : m.pane(glass, 1.6, 1.7, x, y, 0.05, 1, 1);
    }
  });
};

const LOOKS: Record<Eatery['kind'], (m: Model, f: Front) => void> = {
  /** National: an aivan on carved pillars, pointed windows, seats of a tea house by the door. */
  carved(m, f) {
    const { w, h, room, sign, tone } = f;
    const wall = (['#dcbd8e', '#e8d9b8', '#c99a6b'] as Look[])[tone % 3];
    const deep = Math.min(3, room - 0.6);
    wallsOf(m, f, wall, '#f0e2c4', 'glazing', true);
    const n = Math.max(2, Math.round(w / 3.6));
    const tall = Math.min(h - 0.6, 6.4);
    m.box(PAVING, w, 0.3, deep + 0.4, 0, 0, deep / 2);
    for (let i = 0; i <= n; i++) if (n % 2 || i !== n / 2) carved(m, -w / 2 + 0.4 + (i * (w - 0.8)) / n, 0.3, deep - 0.3, tall - 0.3);
    m.box(WOOD, w, 0.4, 0.34, 0, tall, deep - 0.3);
    m.box('#8f5a34', w + 0.6, 0.24, deep + 0.9, 0, tall + 0.4, deep / 2);
    m.box(WARM, w - 1, 0.04, 0.3, 0, tall - 0.02, deep - 0.62);
    m.fine(() => { for (let i = 0; i < w / 0.7; i++) m.box(DARK_WOOD, 0.14, 0.16, deep + 1.3, -w / 2 + 0.35 + i * 0.7, tall + 0.24, deep / 2 + 0.1); });
    for (const s of [-1, 1]) for (let i = 0, k = Math.max(1, Math.floor((w / 2 - 1.8) / 2.9)); i < k; i++) for (let l = 0; l < f.floors; l++) {
      const x = s * (3.1 + i * 2.9);
      opening(m, 'lobby', WOOD, 1.7, 2.3, x, 0.9 + l * 3.5, false);
      m.fine(() => m.pierced('lattice', moved(arch(1.7, 1.2, 0.4), x, 1.98 + l * 3.5), [], 0.14, 0));
    }
    m.box(DARK_WOOD, 2.6, 3, 0.16, 0, 0.3, 0.06);
    m.fine(() => { for (const x of [-0.62, 0.62]) for (let i = 0; i < 3; i++) m.box('#9a6236', 0.96, 0.74, 0.08, x, 0.5 + i * 0.92, 0.17); });
    board(m, sign, Math.min(w * 0.6, sign.length * 0.62), 0.8, 0, tall + 1.35, deep + 0.3, DARK_WOOD, '#f0c667');
    if (room > 6) { for (const s of [-1, 1]) if (w > 15) tapchan(m, s * (w / 2 - 2.4), deep + 2.4); kazan(m, w > 15 ? w / 2 - 5.6 : w / 2 - 1.4, deep + 2.2, 0.75); lamp(m, -2.6, deep + 2); lamp(m, 2.6, deep + 2); }
  },
  /** Modern: glass from floor to roof in dark frames, a band of slats with the name, parasols on the terrace. */
  glass(m, f) {
    const { w, h, floors, room, sign, tone } = f;
    const [frame, slat] = ([['#2a2c2f', '#9a6b43'], ['#383330', '#c7b79c'], ['#2d3a38', '#6e7f73']] as [Look, Look][])[tone % 3];
    wallsOf(m, f, frame, '#1f2123', 'glazing');
    m.pane('lobby', w - 0.8, h - 1.6, 0, 0.2, 0.12, Math.round(w / 1.7), floors);
    for (const s of [-1, 1]) m.box(frame, 0.5, h, 0.7, s * (w / 2 - 0.25), 0, 0.2);
    for (let f1 = 1; f1 < floors; f1++) m.box(frame, w - 0.8, 0.3, 0.3, 0, 0.1 + (f1 * (h - 1.6)) / floors, 0.18);
    m.box(slat, w + 0.4, 1.5, 0.5, 0, h - 1.4, 0.4);
    m.fine(() => { for (let i = 0; i < w / 0.4; i++) m.box(frame, 0.1, 1.5, 0.08, -w / 2 + 0.2 + i * 0.4, h - 1.4, 0.68); });
    const out = Math.min(2.4, room - 0.3);
    m.box(frame, w * 0.5, 0.2, out, 0, 3, out / 2);
    m.box(WARM, w * 0.5 - 0.3, 0.04, out - 0.3, 0, 2.97, out / 2);
    m.box(IRON, Math.min(w * 0.8, sign.length * 0.85) + 0.8, 1.2, 0.1, 0, h - 1.25, 0.72);
    m.sign(sign, Math.min(w * 0.8, sign.length * 0.85), 1.05, 0, h - 0.66, 0.79, '#ffffff', true);
    if (room < 4.5) { for (const s of [-1, 1]) tree(m, s * w * 0.36, 0.9, 1.9); return; }
    const rows = room > 8 ? [2.4, 5.4] : [2.6];
    const last = rows[rows.length - 1] + 1.9;
    m.box('#a98a68', w * 0.94, 0.14, last, 0, 0, last / 2);
    for (const s of [-1, 1]) for (let i = 0, k = Math.max(1, Math.floor((w * 0.47 - 1.6) / 3)); i < k; i++) for (const z of rows) { const x = s * (3 + i * 3); table(m, x, z, 0.14); parasol(m, x, z, (['#e9e2d2', '#c9563f', '#3f6f63'] as Look[])[tone % 3], 0.14); }
    for (const s of [-1, 1]) green(m, w * 0.47 - 1.4, s * (w * 0.235 + 0.7), last);
  },
  /** Summer garden: a small house behind a pergola with vine, lamps on strings, a fountain. */
  garden(m, f) {
    const { w, h, room, sign, tone } = f;
    const wall = (['#f0e5cc', '#e3c9a2', '#dfe3d2'] as Look[])[tone % 3];
    wallsOf(m, f, wall, '#fbf6ea', 'sash');
    m.gable((['#9c4f38', '#7a6a5a', '#4f6b52'] as Look[])[tone % 3], w + 1, Math.min(3, f.d * 0.16), f.d + 1.2, 0, h, -f.d / 2);
    const n = Math.max(2, Math.round(w / 3.8));
    for (let i = 0; i < n; i++) for (let l = 0; l < f.floors; l++) {
      const x = ((i - (n - 1) / 2) * w) / n;
      m.pane(l ? 'sash' : 'lobby', 1.8, 2.1, x, 0.9 + l * 3.5, 0.06, 2, 1);
      m.fine(() => { for (const s of [-1, 1]) m.box('#4d6b50', 0.5, 2.2, 0.07, x + s * 1.18, 0.85 + l * 3.5, 0.05); m.box('#6a5444', 1.9, 0.24, 0.3, x, 0.62 + l * 3.5, 0.16); });
    }
    const deep = Math.min(room - 0.8, 7);
    if (deep > 2.4) {
      pergola(m, w * 0.92, deep, 0, deep / 2 + 0.5);
      for (let i = 0, k = Math.floor((w * 0.86) / 3.2); i < k; i++) { const x = (i - (k - 1) / 2) * 3.2; for (const z of deep > 5.6 ? [2, 5] : [deep / 2 + 0.6]) (i + (z > 3 ? 1 : 0)) % 3 === 2 && deep > 4 ? tapchan(m, x, z) : Math.abs(x) > 1 || z < 3 ? table(m, x, z, 0, '#e9d9bf') : null; }
      for (const z of [0.7, deep + 0.4]) garland(m, [-w * 0.46, 2.9, z], [w * 0.46, 2.9, z], Math.round(w * 0.8), 0.3);
      garland(m, [-w * 0.46, 2.9, 0.7], [w * 0.46, 2.9, deep + 0.4], Math.round(w * 0.8), 0.3);
    } else awning(m, 0, 3.6, 0.1, w * 0.8, '#4d7a55', Math.max(0.8, room - 1));
    const z = Math.max(deep, 1.4) + 0.9;
    for (const s of [-1, 1]) m.box(DARK_WOOD, 0.24, 4, 0.24, s * 2.2, 0, z);
    board(m, sign, Math.min(5.4, sign.length * 0.55), 0.72, 0, 4.1, z, DARK_WOOD, '#f3d58d');
    if (room > 9.5) for (const s of [-1, 1]) if (w > 14) fountain(m, s * w * 0.3, deep + 2.5, 1.5);
  },
  /** With a terrace on the roof: parasols, a bar and strings of lamps above the street. */
  roof(m, f) {
    const { w, d, h, floors, room, sign, tone } = f;
    const [wall, trim] = ([['#e7dfd0', '#5a4a3e'], ['#b9a58b', '#f1e9da'], ['#8f9aa0', '#e9ecee']] as [Look, Look][])[tone % 3];
    wallsOf(m, f, wall, trim, 'glazing');
    const n = Math.max(2, Math.round(w / 3.6));
    for (let i = 0; i < n; i++) for (let l = 0; l < floors; l++) {
      const x = ((i - (n - 1) / 2) * w) / n;
      m.pane(l ? 'glazing' : 'lobby', (w / n) * 0.74, l ? 2.3 : 2.8, x, l ? 0.9 + l * 3.5 : 0.3, 0.08, 2, 1);
      m.fine(() => m.box(trim, (w / n) * 0.8, 0.14, 0.3, x, l ? 0.76 + l * 3.5 : 3.14, 0.12));
    }
    for (let i = 1; i < n; i++) m.box(trim, 0.3, h, 0.24, -w / 2 + (i * w) / n, 0, 0.08);
    const deep = Math.min(d - 1, 15);
    const y = h + 0.15;
    m.box('#a98a68', w - 0.6, 0.12, deep, 0, y, -deep / 2 - 0.2);
    for (const [bw, bd, x, z] of [[w - 0.5, 0.07, 0, -0.25], [0.07, deep, -w / 2 + 0.28, -deep / 2 - 0.2], [0.07, deep, w / 2 - 0.28, -deep / 2 - 0.2]]) { m.box('#a9c4cc', bw, 0.95, bd, x, y + 0.1, z); m.box(IRON, bw + 0.04, 0.07, bd + 0.05, x, y + 1.05, z); }
    const shade: Look = (['#e8e0cf', '#b8463c', '#2f5f6b'] as Look[])[tone % 3];
    for (let i = 0, k = Math.floor((w - 2) / 3.6); i < k; i++) { const x = (i - (k - 1) / 2) * 3.6; table(m, x, -2.4, y + 0.12); i % 2 ? table(m, x, -5.8, y + 0.12) : parasol(m, x, -2.4, shade, y + 0.12); }
    // Bar under a light roof at the back.
    m.box(DARK_WOOD, w * 0.5, 2.8, 2.6, 0, y, -deep + 1);
    m.pane('lobby', w * 0.46, 1.4, 0, y + 1.1, -deep + 2.36, 6, 1);
    m.box(trim, w * 0.5 + 1.4, 0.2, 5, 0, y + 2.8, -deep + 2);
    for (const s of [-1, 1]) { m.box(IRON, 0.1, 3.3, 0.1, s * (w / 2 - 0.4), y, -0.4); m.box(IRON, 0.1, 3.3, 0.1, s * (w / 2 - 0.4), y, -deep); garland(m, [s * (w / 2 - 0.4), y + 3.2, -0.4], [s * (w / 2 - 0.4), y + 3.2, -deep], 9, 0.5); garland(m, [s * (w / 2 - 0.4), y + 3.2, -0.4], [-s * (w / 2 - 0.4), y + 3.2, -deep], 12, 0.6); }
    garland(m, [-w / 2 + 0.4, y + 3.2, -0.4], [w / 2 - 0.4, y + 3.2, -0.4], Math.round(w * 0.7), 0.5);
    board(m, sign, Math.min(w * 0.7, sign.length * 0.8), 1, 0, h - 0.5, 0.32, IRON, '#ffe3a6', true);
    const out = Math.min(2, room - 0.4);
    m.box(trim, 4.4, 0.24, out, 0, 3.2, out / 2);
    m.box(WARM, 4, 0.04, out - 0.3, 0, 3.17, out / 2);
    for (const s of [-1, 1]) tree(m, s * 3.2, 1, 2.2);
  },
  /** For families: a tiled roof, striped awnings, flowers under the windows, a chimney. */
  family(m, f) {
    const { w, d, h, floors, room, sign, tone } = f;
    const [wall, cloth, tiles] = ([['#f3e3c0', '#c03f36', '#a5523c'], ['#e9c9a4', '#3f7a56', '#8c4434'], ['#f1ede2', '#2f62a0', '#5d6a73']] as [Look, Look, Look][])[tone % 3];
    wallsOf(m, f, wall, '#ffffff', 'sash');
    m.gable(tiles, w + 1.2, Math.min(3.6, d * 0.2), d + 1.4, 0, h, -d / 2);
    m.box('#9c5a42', 1, 3, 1, w * 0.3, h + 0.6, -d * 0.42);
    const n = Math.max(3, Math.round(w / 3.9)) | 1;
    const step = w / n;
    for (let i = 0; i < n; i++) for (let l = 0; l < floors; l++) {
      const x = (i - (n - 1) / 2) * step;
      const door = !l && i === (n - 1) / 2;
      m.box('#ffffff', door ? 1.8 : 2.1, door ? 2.9 : 1.9, 0.12, x, door ? 0.2 : 0.94 + l * 3.5, 0);
      m.pane(l ? 'sash' : 'lobby', door ? 1.5 : 1.8, door ? 2.6 : 1.6, x, door ? 0.22 : 1.1 + l * 3.5, 0.1, door ? 1 : 2, 1);
      if (!l && !door) awning(m, x, 3.36, 0.06, Math.min(2.6, step * 0.8), cloth, Math.min(1.2, room - 1));
      if (!door) { m.box('#7a4a30', 1.9, 0.26, 0.34, x, 0.64 + l * 3.5, 0.18); m.fine(() => { for (let k = 0; k < 6; k++) m.turned((['#d9485a', '#f0c23f', '#e88fb0', LEAF] as Look[])[(k + i) % 4], [[0.08, 0], [0.17, 0.14], [0, 0.32]], x - 0.76 + k * 0.3, 0.86 + l * 3.5, 0.2, 6); }); }
    }
    steps(m, PAVING, 2.4, 1, 1, 0, 0.6, 0.2);
    m.box(cloth, 3.4, 0.16, 1.4, 0, 3.3, 0.7);
    board(m, sign, Math.min(w * 0.5, sign.length * 0.66), 0.8, 0, Math.min(h - 0.7, 4.1), 0.2, cloth, '#ffffff', true);
    for (const s of [-1, 1]) { m.box(BULB, 0.2, 0.34, 0.2, s * 1.3, 2.5, 0.2); if (room > 5) for (let i = 0; i < (w - 6) / 6; i++) { table(m, s * (3 + i * 3), 3, 0, '#ffffff', '#8a5a3a'); if (i % 2 === 0) parasol(m, s * (3 + i * 3), 3, cloth); } }
  },
};

interface Eatery { name: string; sign: string; kind: 'carved' | 'glass' | 'garden' | 'roof' | 'family'; at: XZ; face: XZ; w: number; d: number; floors: number; room: number }
/** The origin is in the middle of the front. */
const eatery = ({ kind, at: [x, z], face: [fx, fz], w, d, floors, room, sign }: Eatery, tone: number): THREE.Group => {
  const m = new Model(x + (fx * d) / 2, z + (fz * d) / 2, facing(fx, fz));
  LOOKS[kind](m, { w, d, h: floors * 3.5 + 0.9, floors, room, sign, tone });
  return m.build();
};

// ---------- the known ones ----------

/** The edge of a roof bends inwards between its corners. The outline runs so that the inside is on the left of +x. */
const scallops = (ring: XZ[], step = 3.1, bend = 0.8): XZ[] => ring.flatMap(([ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  const l = Math.hypot(bx - ax, bz - az);
  const k = Math.max(1, Math.round(l / step)) * 5;
  return Array.from({ length: k }, (_, j): XZ => { const [t, s] = [j / k, (Math.sin(((j % 5) / 5) * Math.PI) * bend) / l]; return [ax + (bx - ax) * t - (bz - az) * s, az + (bz - az) * t + (bx - ax) * s]; });
});
const block = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Cafe of 1970 as it was before the works of 2026: twelve domes, white scalloped roofs on tapering posts, a pool with painted lilies. */
export function blueDomes() {
  const m = new Model(-1064.7, 506.9, facing(0.96, 0.28));
  const white: Look = '#f5f3ed', slate: Look = 'stone#596068', mint: Look = '#c6dbd2', rock: Look = 'stone#7d766b', tile: Look = '#eceae1';
  m.slab(rock, block(-19, -9.6, 9, 17.4), 0, 1.05);
  m.slab(rock, block(-10.2, -15.4, 18.6, 8.2), 0, 1.04);
  // The hall on the left stands higher, all glass over a dark sill; the right one is closed by white tiles.
  const roofs: [XZ[], number, number][] = [[block(-18.8, -9.4, -3.6, 15.4), 5, 1.2], [block(-10.4, -15.4, 18.8, 8.8), 4.1, 1.05], [block(-3.9, 8.2, 4.6, 15.4), 4.1, 1.05]];
  for (const [ring, y, high] of roofs) {
    m.slab(white, scallops(ring), y, high);
    m.fine(() => ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % 4];
      const n = Math.round(Math.hypot(bx - ax, bz - az) / 3.1);
      for (let k = 0; k < n; k++) m.box('#2d3237', 0.2, high - 0.35, 0.2, ax + ((bx - ax) * k) / n, y + 0.16, az + ((bz - az) * k) / n);
    }));
  }
  const glazed = (ring: XZ[], y: number) => {
    m.slab(slate, ring, 1.05, 0.95);
    m.slab('#1b2024', ring.map(([x, z]): XZ => [x * 0.99, z * 0.99]), 2, y - 2);
    walls(m, ring, length => { m.box(mint, length + 0.5, 0.28, 0.75, 0, 1.98, 0.12); m.pane('lobby', length, y - 2.26, 0, 2.26, 0.12, Math.round(length / 1.15), 1); });
  };
  glazed(block(-17.2, -8.2, -5, 13.7), 5);
  glazed(block(-5, -4, 5.4, 7), 4.1);
  m.slab(tile, block(5.4, -4, 17.4, 5.4), 1, 2.7);
  m.slab(tile, block(-9.2, -14, 17.4, -4), 1, 2.7);
  walls(m, block(-9.2, -14, 17.4, 5.4), length => {
    m.pane('glazing', length, 0.5, 0, 3.65, -0.2, Math.round(length / 2), 1);
    m.fine(() => {
      for (const y of [1.6, 2.3, 3]) m.box('#cfccc0', length, 0.05, 0.05, 0, y, 0.01);
      for (let i = -1; i <= 1; i++) { const [x, y, r] = [i * length * 0.28, i ? 1.75 : 2.3, i ? 0.4 : 0.78]; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; m.bar('#ffffff', [x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, 0.03], [x + Math.cos(a + 0.4) * r, y + Math.sin(a + 0.4) * r, 0.03], 0.05, 0.07, 4); } }
    });
  });
  // Round white walls on both sides of the door, wide steps up to it.
  for (const x of [8, 15.4]) m.cylinder(tile, 2.3, 2.3, 3.1, x, 1, 5.4, 24);
  m.box('#15191c', 3.4, 3, 0.4, 11.7, 1, 5.5);
  m.pane('lobby', 3, 2.7, 11.7, 1.02, 5.74, 3, 1);
  for (let i = 0; i < 5; i++) m.box(PAVING, 6.4, 1 - i * 0.2, 1.5, 11.7, 0, 8.9 + i * 1.5);
  for (const z of [14.6, 7.4, 0.4, -6.4]) for (const x of z === 14.6 ? [-17.9, -11.1, -4.4, 3.6] : [-17.9]) m.cylinder('#d3dbd5', 0.25, 0.44, 4, x, 1.05, z, 14);
  for (const [x, z] of [[5.8, 7.9], [17.9, 7.9], [17.9, 1], [17.9, -6], [17.9, -13]]) m.cylinder('#d3dbd5', 0.22, 0.38, 3.2, x, 1, z, 14);
  const cap = (x: number, z: number, y: number, r: number, h: number, top: Look) => {
    const at = (t: number): XZ => [r * Math.cos((t * Math.PI) / 2), h * Math.sin((t * Math.PI) / 2)];
    m.cylinder(white, r * 1.04, r * 1.04, 0.35, x, y - 0.1, z, 28);
    m.turned('whiteTile', [0, 0.12, 0.25, 0.38].map(at), x, y + 0.25, z, 28);
    m.turned(top, [0.38, 0.5, 0.63, 0.76, 0.88, 1].map(at), x, y + 0.25, z, 28);
  };
  for (const x of [-14.5, -7.8]) for (const z of [11, 3.4, -4.2]) cap(x, z, 6.2, 2.95, 1.75, '#3f9db0');
  for (const x of [0.4, 7.4, 14.2]) cap(x, 3, 5.1, 2.1, 1.1, '#58afc0');
  for (const [x, z] of [[0.4, -5.6], [4.2, -9], [8, -5.6]]) { m.cylinder(white, 0.72, 0.8, 1.9, x, 5.1, z, 16); m.turned('#3b7fa6', [[1.05, 0], [0.96, 0.34], [0.6, 0.66], [0, 0.8]], x, 7.2, z, 16); m.cylinder('#27506b', 0.5, 0.5, 0.3, x, 6.95, z, 12); }
  // White trough with the year, on it a wicker tea pot one can sit in.
  m.box('#f1efe6', 10.4, 1.3, 3, 2.6, 0, 17);
  m.sign('1970', 1.2, 0.46, 6.4, 0.72, 18.53, '#33383c', true);
  m.turned('lattice', [[1.5, 0], [1.95, 0.8], [2.1, 1.7], [1.95, 2.6], [1.5, 3.3], [0.8, 3.7], [0.7, 4]], 1.6, 1.3, 16.9, 20);
  m.bar('lattice', [3.4, 3.2, 16.9], [4.5, 4.9, 16.9], 0.36, 0.3, 8);
  for (const turn of [0, 100, -100]) m.within(1.6, 16.9, turn, () => { const p = moved(arch(1.9, 2.7, 1.75, true), 0, 1.35); p.slice(1).forEach(([x, y], i) => m.bar(BULB, [p[i][0], p[i][1], 2.02 - y * 0.03], [x, y, 2.02 - y * 0.03], 0.05, 0.05, 4)); });
  // The pool is dry; orange lilies are laid on its bottom.
  m.box(rock, 13, 0.4, 0.4, -10.4, 0, 21.4);
  for (const x of [-16.9, -3.9]) m.box(rock, 0.4, 0.4, 4, x, 0, 19.4);
  m.box('#efece2', 12.6, 0.1, 3.8, -10.4, 0, 19.4);
  for (const x of [-14, -10.2, -6.4]) for (let i = 0; i < 6; i++) { const a = i * 1.047 + x; const [c, s] = [Math.cos(a), Math.sin(a)]; m.plate('#d4602f', [[x, 0.13, 19.4], [x + c * 0.8 - s * 0.24, 0.13, 19.4 + s * 0.8 + c * 0.24], [x + c * 1.5, 0.13, 19.4 + s * 1.5], [x + c * 0.8 + s * 0.24, 0.13, 19.4 + s * 0.8 - c * 0.24]]); }
  for (const [x, z] of [[-2.4, 10], [0.6, 12.6], [2.8, 9.8], [-2.4, 13.2]]) table(m, x, z, 1.05, '#ece2c6', '#d8c69d');
  m.fine(() => { for (let i = 0; i < 26; i++) m.box('#1e3b33', 0.05, 0.95, 0.05, -4 + i * 0.32, 1.05, 14.9); m.box('#1e3b33', 8.3, 0.06, 0.06, 0.1, 2, 14.9); });
  return m.build();
}

/** Brick gate with a latticed arch, a cauldron over the entrance and ivy; along the canal carved pillars of an aivan. */
export function plovMuseum() {
  const m = new Model(2726.2, -2241.8, facing(-0.27, -0.96));
  const [w, d, h] = [28.7, 34.4, 7.2];
  const beam: Look = '#93522b', roof: Look = '#3d4245', trim: Look = '#e0c596';
  m.box('brick', w, h, d);
  m.box(roof, w + 1.4, 0.2, d + 1.4, 0, h + 0.3);
  walls(m, block(-w / 2, -d / 2, w / 2, d / 2), (length, side) => {
    m.box(beam, length + 1.2, 0.34, 0.7, 0, h - 0.04, 0.3);
    m.fine(() => { for (let i = 0; i < length / 0.8; i++) m.box(beam, 0.2, 0.3, 0.9, -length / 2 + 0.4 + i * 0.8, h - 0.34, 0.3); });
    const n = Math.round(length / 4.4);
    for (let i = 0; i < n; i++) { const x = ((i - (n - 1) / 2) * length) / n; if (side === 2 && Math.abs(x) < 6.6) continue; for (const y of [0.9, 4.1]) opening(m, side === 3 ? 'lobby' : 'glazing', WOOD, 1.4, 2.2, x, y); }
  });
  m.within(0, d / 2 + 1.3, 0, () => {
    const brackets = (x: number, y: number, wide: number) => { m.box(beam, wide, 0.3, 2.2, x, y, -0.5); m.box(roof, wide + 0.3, 0.16, 2.5, x, y + 0.3, -0.5); m.fine(() => { for (let i = 0; i < wide / 0.6; i++) m.box(beam, 0.2, 0.34, 2.5, x - wide / 2 + 0.3 + i * 0.6, y - 0.32, -0.45); }); };
    m.pierced('brick', block(-2.9, 0, 2.9, 8.2), [arch(3.8, 5.3, 3.4, true)], 0, 1.3);
    m.pierced(trim, arch(4.6, 5.75, 3.4, true), [moved(arch(3.8, 5.3, 3.4, true), 0, 0.02)], 0.06, 0.1);
    for (const s of [-1, 1]) m.box('brick', 0.1, 8.2, 1.3, s * 2.85, 0, -0.65);
    m.box('brick', 5.8, 0.3, 1.3, 0, 7.9, -0.65);
    m.box('#17130f', 4, 5.3, 0.1, 0, 0, -1.25);
    m.pierced('lattice', moved(arch(3.7, 1.9, 0.02, true), 0, 3.36), [], -0.35, 0);
    m.box(beam, 4.2, 0.36, 0.7, 0, 3.05, -0.2);
    m.turned('#4a2f25', [[0, 0], [0.5, 0.12], [0.72, 0.5], [0.66, 0.9], [0.74, 1]], 0, 3.45, 0, 16);
    m.cylinder('#c9b48a', 0.62, 0.62, 0.05, 0, 4.4, 0, 16);
    for (const s of [-1, 1]) {
      m.bar('#b9a27a', [s * 0.5, 4.3, 0.05], [s * 1.2, 5, -0.2], 0.04, 0.04, 5);
      m.turned('#a8763f', [[0.34, 0], [0.38, 0.05], [0, 0.12]], s * 1.35, 3.45, -0.1, 12);
      m.within(s * 1.75, -0.5, s * -66, () => { m.box(DARK_WOOD, 1.6, 2.95, 0.1, s * -0.8, 0.05); m.fine(() => { for (const y of [0.4, 1.6]) m.box('#6f4527', 1.2, 1, 0.14, s * -0.8, y); }); });
      // Lower wings: slots, a small roof, a door between carved posts.
      const x = s * 4.4;
      m.box('brick', 3, 6.2, 1.3, x, 0, -0.65);
      brackets(x, 6.2, 3.6);
      for (let i = 0; i < 4; i++) m.box('#1c1713', 0.2, 1.1, 0.1, x - 0.75 + i * 0.5, 4.6, -0.02);
      m.box('#7d6a58', 2.4, 0.2, 0.9, x, 3.9, 0.3);
      m.box(DARK_WOOD, 1.3, 2.9, 0.14, x, 0.2, 0.02);
      for (const k of [-0.95, 0.95]) carved(m, x + k, 0.1, 0.36, 3.8);
      for (let i = 0; i < 44; i++) { const [a, y] = [((i * 0.618) % 1) - 0.5, 0.3 + (i / 44) * 5.6]; const k = 0.3 + (i % 3) * 0.08; m.plate(i % 3 ? '#44702f' : '#6b9a3f', [[s * 2.4 + a * 1.1 - k, y, 0.12], [s * 2.4 + a * 1.1 + k, y + 0.1, 0.2], [s * 2.4 + a * 1.1 + k * 0.8, y + 0.62, 0.16], [s * 2.4 + a * 1.1 - k * 0.7, y + 0.5, 0.22]]); }
      for (const [px, pot] of [[1.75, '#6a4430'], [3.5, '#a3262c'], [5.2, '#a3262c']] as const) { m.turned(pot, [[0.3, 0], [0.42, 0.6], [0.36, 0.6]], s * px, 0, 2.6, 12); m.turned('#5e8c34', [[0.2, 0.55], [0.5, 0.9], [0.52, 1.3], [0.28, 1.75], [0, 1.95]], s * px, 0, 2.6, 10); }
      m.turned('#8ba19c', [[0.3, 0], [1, 0.5], [0.7, 2.6], [0, 5.2]], s * 7, 0, 1.4, 10);
    }
    brackets(0, 8.1, 7);
    const plate: XZ[] = [[1.7, 0.2], [1.9, 0.4], [1.9, 0.9], [1.7, 1.1], [-1.7, 1.1], [-1.9, 0.9], [-1.9, 0.4], [-1.7, 0.2]];
    m.panel('#2d3b35', plate, 0.12, 0, 6.05, 0.02);
    m.sign('Palove Muzeyi', 3.2, 0.62, 0, 6.72, 0.16, '#ecd195');
    m.box(PAVING, 15, 0.08, 5, 0, 0, 2.6);
  });
  // Gallery of old pillars over the water.
  m.within(-w / 2, 0, 90, () => {
    m.box(PAVING, d, 0.4, 3.6, 0, 0, 1.8);
    for (let i = 0; i < 9; i++) carved(m, -d / 2 + 0.8 + i * 4.1, 0.4, 3.2, 5.6);
    m.box(beam, d, 0.4, 0.4, 0, 6, 3.2);
    m.box('#2f6f8a', d, 0.1, 3.4, 0, 6.3, 1.7);
    m.fine(() => { for (let i = 0; i < d / 0.9; i++) m.box(i % 2 ? '#b0432f' : '#d2a040', 0.24, 0.14, 3.3, -d / 2 + 0.45 + i * 0.9, 6.18, 1.7); });
    m.box(roof, d + 0.8, 0.18, 4.6, 0, 6.42, 2);
    for (let i = 0; i < 8; i++) table(m, -d / 2 + 2.8 + i * 4.1, 1.9, 0.4, '#e6d2ae');
    garland(m, [-d / 2, 5.9, 3.3], [d / 2, 5.9, 3.3], 30, 0.2);
  });
  return m.build();
}

/** Hall of the plov centre: five great cauldrons under a canopy before tall blue-framed windows. */
export function beshQozon() {
  const m = new Model(439.7, -4007.3, facing(-0.01, -1));
  const [w, d, h] = [66.7, 66.6, 10.4];
  const wall: Look = 'stone#e9dfc8', trim: Look = '#faf6ea', wood: Look = '#8a5a3a';
  m.box(wall, w, h, d);
  m.box('#a8a49b', w - 1, 0.3, d - 1, 0, h);
  walls(m, block(-w / 2, -d / 2, w / 2, d / 2), (length, side) => {
    const n = 13;
    const step = length / n;
    for (let i = 0; i < n; i++) {
      const x = (i - 6) * step;
      opening(m, side === 2 ? 'lobby' : 'glazing', side === 2 ? 'tile' : trim, 2.9, 6, x, 1.1, false);
      if (i) m.box(trim, 0.6, h - 1.4, 0.3, x - step / 2, 0, 0.1);
    }
    m.box('tile', length, 1, 0.14, 0, h - 1.9, 0.05);
    m.box(trim, length + 1, 0.5, 1, 0, h - 0.5, 0);
  });
  m.within(0, d / 2, 0, () => {
    m.box('#23364f', 25, 3.4, 0.6, 0, h - 0.4, 0.3);
    m.sign('BESH QOZON', 16, 1.9, 0, h + 1.9, 0.62, '#ffd98a', true);
    m.sign('MARKAZIY OSIYO OSH MARKAZI', 18, 0.75, 0, h + 0.4, 0.62, '#ffffff', true);
    const deep = 9;
    m.box(PAVING, 58, 0.12, deep, 0, 0, deep / 2);
    m.box(wood, 58, 0.24, deep, 0, 4.6, deep / 2);
    m.box(WARM, 56, 0.04, 0.4, 0, 4.57, deep / 2);
    m.fine(() => { for (let i = 0; i < 58; i++) m.box('#6f4527', 0.16, 0.2, deep + 0.6, -28.5 + i, 4.4, deep / 2); });
    for (let i = 0; i <= 8; i++) for (const z of [0.8, deep - 0.5]) m.box(wood, 0.26, 4.6, 0.26, -28 + i * 7, 0, z);
    for (let i = -2; i <= 2; i++) { kazan(m, i * 3.6, 5.6, 1.35); m.bar('#5b5e60', [i * 3.6, 0.8, 3.9], [i * 3.6, 6.4, 3.9], 0.16, 0.16, 8); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (const z of [3, 6.6]) table(m, s * (12.6 + i * 3.4), z, 0.12, '#ffffff');
    garland(m, [-28, 4.3, deep], [28, 4.3, deep], 44, 0.1);
    for (const s of [-1, 1]) green(m, 16, s * 20, deep + 0.4);
  });
  return m.build();
}

/** Old clay house round a court with vine, a pond and seats; the gate looks at the lane. */
export function caravan() {
  const m = new Model(-1850.5, 2923.6, facing(0.78, 0.63));
  const clay: Look = '#cba97b', light: Look = '#dcc096';
  const house = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    const [w, d] = [x1 - x0, z1 - z0];
    m.box(clay, w, h, d, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    m.box('#a98c66', w - 0.9, 0.1, d - 0.9, (x0 + x1) / 2, h, (z0 + z1) / 2);
    m.within((x0 + x1) / 2, (z0 + z1) / 2, 0, () => walls(m, block(-w / 2, -d / 2, w / 2, d / 2), length => {
      m.box(light, length + 0.1, 0.5, 0.45, 0, h, -0.2);
      m.fine(() => { for (let i = 0; i < length / 1.1; i++) m.bar(WOOD, [-length / 2 + 0.5 + i * 1.1, h - 0.45, -0.1], [-length / 2 + 0.5 + i * 1.1, h - 0.45, 0.5], 0.09, 0.09, 6); });
      const n = Math.round(length / 4.6);
      for (let i = 0; i < n; i++) opening(m, 'lobby', WOOD, 1.1, 1.7, ((i - (n - 1) / 2) * length) / n, h > 5 ? 1 : 1.2, false);
      if (h > 5) for (let i = 0; i < n; i++) opening(m, 'glazing', WOOD, 1, 1.4, ((i - (n - 1) / 2) * length) / n, 3.6, false);
    }));
  };
  house(5.8, -15.3, 15.3, 15.3, 6);
  house(-15.3, -15.4, 5.8, -6.1, 4.2);
  house(-15.3, -6.1, -10, 15.3, 4.2);
  m.box('#b5855c', 15.8, 0.1, 21.4, -2.1, 0, 4.6);
  // Wall to the lane with a carved gate under a small roof.
  for (const [x, w] of [[-7.6, 4.8], [3.4, 4.8]]) m.box(clay, w, 3.4, 0.6, x, 0, 15);
  m.within(-2.1, 15.2, 0, () => {
    m.box(DARK_WOOD, 3.4, 3.3, 0.2);
    m.fine(() => { for (const x of [-0.85, 0.85]) for (let i = 0; i < 3; i++) m.box('#7d4c2a', 1.3, 0.8, 0.1, x, 0.2 + i * 1, 0.14); });
    for (const s of [-1, 1]) carved(m, s * 2.6, 0, 1.6, 3.9);
    m.box(WOOD, 6.4, 0.3, 2.6, 0, 3.9, 0.9);
    m.box(clay, 6.8, 0.36, 3, 0, 4.2, 0.9);
    board(m, 'CARAVAN', 3.8, 0.75, 0, 5.3, 1.9, DARK_WOOD, '#f0c667');
    for (const s of [-1, 1]) { m.turned('#b0633f', [[0.24, 0], [0.5, 0.5], [0.46, 0.95], [0.2, 1.25], [0.28, 1.4]], s * 3.6, 0, 1.4, 12); lamp(m, s * 5, 2); }
  });
  pergola(m, 9, 8, -4.4, 9.4, 3);
  for (const [x, z] of [[-7.4, 7.6], [-4.4, 7.6], [-1.4, 7.6], [-7.4, 11.4], [-4.4, 11.4]]) table(m, x, z, 0.1, '#e2cda6');
  for (const [x, z, t] of [[3.6, 11.4, -90], [3.6, 7.6, -90], [-7.8, -3.6, 180]]) tapchan(m, x, z, t);
  m.box('stone#a08a6c', 5, 0.5, 3.6, 1.2, 0, -2);
  m.box('#5e98a4', 4.3, 0.06, 2.9, 1.2, 0.5, -2);
  m.bar('#6a5038', [-3.6, 0, 1.6], [-3.2, 4.4, 1.4], 0.34, 0.2, 8);
  for (let i = 0; i < 9; i++) m.turned(i % 2 ? '#4c7236' : '#5f8743', [[0.3, 0], [1.5, 0.7], [1.3, 1.5], [0, 2.1]], -3.3 + Math.cos(i * 2.4) * 1.9, 3.9 + (i % 3) * 0.7, 1.4 + Math.sin(i * 2.4) * 1.7, 8);
  for (const [a, b] of [[[-10, 14.6], [5.8, -6]], [[-10, -6], [5.8, 14.6]], [[-10, 4], [5.8, 4]]] as [XZ, XZ][]) garland(m, [a[0], 4, a[1]], [b[0], 4, b[1]], 18, 0.7);
  return m.build();
}

/** Glass pavilion with round corners under a dark ribbed band; carts with lamps at the door. */
export function syrovarnya() {
  const m = new Model(491.6, -62.7, facing(-0.7, 0.7));
  const metal: Look = 'shine#3a302b';
  const plan = ([[472.9, -74.9], [477.1, -56.2], [479, -47.7], [480, -45.8], [481.3, -44.4], [483, -43.6], [485.5, -43.1], [509.5, -42.2], [509.9, -52], [509, -53.6], [502.1, -59.7], [499.2, -60.8], [497.4, -60.8], [492.7, -59.7], [495.4, -61.7], [497, -64.1], [497.7, -67], [496.5, -72.7], [494.7, -74.6], [484.9, -83.2], [483, -84.3], [480.6, -84.6], [478, -84.1], [475.6, -82.6], [474.2, -80.9], [473.2, -78.4]] as XZ[]).map(p => m.local(p));
  m.slab('#1d1a19', plan, 0, 7.8);
  m.slab('#8a8279', plan, 7.8, 0.12);
  walls(m, plan, length => {
    m.pane('lobby', length, 4, 0, 0.2, 0.07, Math.max(1, Math.round(length / 1.5)), 2);
    m.box(metal, length + 0.24, 3, 0.5, 0, 4.4, 0.16);
    m.box('#6b5a4e', length + 0.4, 0.16, 0.9, 0, 4.28, 0.3);
    m.box(BULB, length, 0.05, 0.08, 0, 4.22, 0.66);
    m.box(metal, length + 0.3, 0.3, 0.8, 0, 7.5, 0.16);
    m.fine(() => { for (let i = 0; i < length / 0.5; i++) m.box('#211b18', 0.07, 3, 0.07, -length / 2 + 0.25 + i * 0.5, 4.4, 0.44); });
  });
  const [cx, cz] = m.local([480.6, -45.4]);
  m.within(cx, cz, 0, () => {
    m.box(metal, 9.6, 2.3, 0.3, 0, 4.7, 0.9);
    m.sign('СЫРОВАРНЯ', 8.6, 1.35, 0, 6.1, 1.08, '#ffffff', true);
    m.sign('РЕСТОРАН • СЫРНАЯ ЛАВКА', 7.2, 0.44, 0, 5.1, 1.08, '#ffffff', true);
    m.box('#0f0e0d', 3, 3.6, 0.3, 0, 0.1, 0.8);
    m.pane('lobby', 2.6, 3.3, 0, 0.2, 0.98, 2, 1);
    for (const [x, turn] of [[-5, 14], [5, -14]]) m.within(x, 2.6, turn, () => {
      m.box('#a8743f', 2.4, 0.16, 1.2, 0, 0.62);
      for (const s of [-1, 1]) { m.box('#a8743f', 2.4, 0.4, 0.1, 0, 0.78, s * 0.55); for (const k of [-0.8, 0.8]) m.bar('#7d4c2a', [k, 0.42, s * 0.66], [k, 0.42, s * 0.74], 0.42, 0.42, 12); }
      for (let i = 0; i < 9; i++) m.turned(i % 3 ? '#d98a2f' : '#c9cbc7', i % 3 ? [[0.1, 0], [0.26, 0.12], [0.2, 0.3], [0, 0.34]] : [[0.2, 0], [0.2, 0.44], [0.12, 0.52], [0.14, 0.6]], -0.95 + (i % 5) * 0.47, 0.8 + (i > 4 ? 0.22 : 0), i > 4 ? 0.1 : -0.24, 8);
      for (let i = 0; i < 10; i++) m.turned(BULB, [[0.03, 0], [0.06, 0.05], [0, 0.11]], -1.1 + i * 0.24, 1.16 + Math.sin(i * 1.7) * 0.12, 0.34 * Math.cos(i * 2.3), 5);
    });
  });
  // Terrace among plants along the west side.
  const [ax, az] = m.local([474, -66]);
  m.within(ax, az, facing(-0.98, 0.22) - facing(-0.7, 0.7), () => {
    m.box('#a98a68', 22, 0.14, 5, 0, 0, 2.7);
    for (let i = 0; i < 6; i++) { table(m, -8.6 + i * 3.4, 1.9, 0.14, '#b98a5c', '#e3d9c4'); if (i % 2) parasol(m, -8.6 + i * 3.4, 1.9, '#e9e2d2', 0.14); }
    green(m, 21, 0, 4.9);
    for (const z of [0.9, 4.6]) garland(m, [-11, 3.4, z], [11, 3.4, z], 24, 0.3);
    for (const s of [-1, 1]) m.box(IRON, 0.1, 3.5, 0.1, s * 11, 0, 4.6);
  });
  return m.build();
}

/** House in the manner of old Tbilisi: patterned brick, a closed balcony on slanting props, an open gallery beside it. */
export function georgianYard() {
  const m = new Model(-1745, 3006.7, facing(-0.85, 0.53));
  const [w, d] = [23.7, 16.4];
  const floor = 3.5;
  m.box('brick', w, 7, d);
  walls(m, block(-w / 2, -d / 2, w / 2, d / 2), (length, side) => {
    if (side === 2) return;
    for (let i = 0, n = Math.round(length / 4); i < n; i++) for (const y of [1, 4.5]) opening(m, 'sash', DARK_WOOD, 1.2, 1.9, ((i - (n - 1) / 2) * length) / n, y);
  });
  // Low roof of red tiles.
  const [a, b] = [w / 2 + 1, d / 2 + 1.6];
  for (const s of [-1, 1]) m.plate('#a14f38', [[-a, 6.9, s * b], [a, 6.9, s * b], [a - 5, 9.6, 0], [5 - a, 9.6, 0]]);
  for (const s of [-1, 1]) m.plate('#a14f38', [[s * a, 6.9, -b], [s * a, 6.9, b], [s * (a - 5), 9.6, 0], [s * (a - 5), 9.6, 0]]);
  m.within(0, d / 2, 0, () => {
    m.fine(() => { for (let r = 0; r < 26; r++) for (let i = 0; i < 38; i++) if ((r % 4 < 2) === ((i + (r >> 2)) % 3 === 0)) m.box('#d3ae7c', 0.42, 0.09, 0.1, -w / 2 + 0.4 + i * 0.62, 0.5 + r * 0.12, 0.04); });
    for (const x of [-9.8, -6.6, -3.4]) opening(m, 'lobby', IRON, 1.2, 2.3, x, 0.6);
    m.box(DARK_WOOD, 1.7, 2.9, 0.2, 1.2, 0, 0.06);
    m.pane('lobby', 1.3, 2.4, 1.2, 0.3, 0.18, 2, 2);
    // Open gallery on the left.
    m.box(WOOD, 13.4, 0.24, 2.2, -5.1, floor, 1);
    m.box('#e7c795', 13.4, 0.08, 2.2, -5.1, 6.7, 1);
    m.pane('lobby', 12.6, 2.4, -5.1, floor + 0.3, 0.08, 9, 1);
    for (let i = 0; i < 6; i++) { m.box(WOOD, 0.16, 3.2, 0.16, -11.6 + i * 2.6, floor + 0.2, 2); m.bar(WOOD, [-11.6 + i * 2.6, floor - 1, 0.1], [-11.6 + i * 2.6, floor, 1.6], 0.07, 0.07, 5); }
    m.box(WOOD, 13.4, 0.1, 0.12, -5.1, floor + 1.15, 2.02);
    m.fine(() => { for (let i = 0; i < 52; i++) m.box(WOOD, 0.07, 0.86, 0.07, -11.7 + i * 0.26, floor + 0.28, 2.02); });
    for (let i = 0; i < 5; i++) m.turned(WARM, [[0.05, 0], [0.16, 0.1], [0.05, 0.22]], -10.4 + i * 2.6, 6.4, 1.2, 8);
    // Closed balcony on the right with two arched windows.
    m.box(DARK_WOOD, 6, 3.4, 2.8, 6, floor, 1.4);
    m.box('#5d3b27', 6.4, 0.24, 3.1, 6, floor - 0.1, 1.45);
    m.box('#5d3b27', 6.4, 0.2, 3.1, 6, 6.8, 1.45);
    for (const x of [4.6, 7.4]) opening(m, 'lobby', '#6f4a31', 2, 2.3, x, floor + 0.8, true, 2.84);
    for (let i = 0; i < 3; i++) m.bar('#c98f3e', [3.6 + i * 2.4, 0, 0.4], [3.4 + i * 2.6, floor, 2.6], 0.1, 0.1, 6);
    // Red creeper over the edge of the gallery.
    for (let i = 0; i < 70; i++) { const x = -11.4 + ((i * 0.618) % 1) * 12.4, l = 0.5 + ((i * 7) % 5) * 0.2, z = 2.1 + (i % 3) * 0.05; m.plate((['#a23b2a', '#7f3324', '#b9602f'] as Look[])[i % 3], [[x, floor + 0.2, z], [x + 0.4, floor + 0.2, z], [x + 0.28, floor + 0.2 - l, z + 0.05], [x + 0.08, floor + 0.2 - l, z]]); }
    board(m, 'ГРУЗИНСКИЙ ДВОРИК', 6.4, 0.62, -5.1, 6.15, 2.16, '#23405f', '#f3dfae');
    for (let i = 0; i < 6; i++) table(m, -10 + i * 3.6, 4, 0, '#7d4c2a', DARK_WOOD);
    garland(m, [-11.6, 6.4, 2.2], [4, 3.2, 6], 16, 0.6);
    garland(m, [9, 6.4, 2.9], [-6, 3.2, 6], 16, 0.6);
    for (const x of [-6, 4]) m.box(WOOD, 0.14, 3.2, 0.14, x, 0, 6);
    for (const x of [8.8, 10.4]) { m.bar('#8a5a33', [x, 0.5, 2.6], [x, 0.5, 3.5], 0.42, 0.42, 12); for (const z of [2.75, 3.35]) m.bar('#3a3a3a', [x, 0.5, z], [x, 0.5, z + 0.06], 0.44, 0.44, 12); }
  });
  return m.build();
}

// ---------- shop fronts of those on the ground floor of a house that stays as it is ----------

/** Glass, a door in the middle and a wall for the name over them. */
const shop = (m: Model, w: number, h: number, wall: Look, frame: Look, bays: number) => {
  m.box(wall, w, h, 0.4, 0, 0, 0.2);
  for (let i = 0; i < bays; i++) {
    const [x, step] = [((i - (bays - 1) / 2) * w) / bays, w / bays];
    const door = i === bays >> 1;
    m.box(frame, step * 0.86, h - 1.3, 0.14, x, 0.06, 0.4);
    m.pane('lobby', step * 0.8, h - 1.46, x, 0.12, 0.49, door ? 2 : 1, door ? 1 : 2);
  }
  m.box(PAVING, w + 0.6, 0.08, 1.8, 0, 0, 1.2);
};
export function pelmennaya() {
  const m = new Model(-960.4, 785.5, facing(-0.28, 0.96));
  shop(m, 13, 4, '#e9e6dc', '#f7f5ee', 5);
  m.box('#b8322c', 13.1, 0.16, 0.5, 0, 2.74, 0.3);
  board(m, 'ПЕЛЬМЕННАЯ', 7.4, 0.86, 0, 3.4, 0.5, '#f4f1e6', '#c02d27', true);
  m.box('#f4f1e6', 3, 0.14, 1.3, 0, 2.9, 1);
  for (const s of [-1, 1]) { table(m, s * 4, 2.6, 0, '#e8e4d8', '#6d7276'); m.box(BULB, 0.24, 0.24, 0.24, s * 5.6, 3.3, 0.6); }
  return m.build();
}
/** Signboard with running lamps, as before the cinemas of the sixties. */
export function ogniTashkenta() {
  const m = new Model(-598.1, 168.5, facing(-0.303, 0.953));
  shop(m, 14, 4.6, '#5b1f28', '#c9a35a', 5);
  m.box('#3a1219', 12, 1.5, 0.5, 0, 3.3, 0.8);
  m.sign('ОГНИ ТАШКЕНТА', 9.6, 1, 0, 4.05, 1.07, '#ffd873', true);
  for (let i = 0; i < 27; i++) for (const y of [3.38, 4.7]) m.box(BULB, 0.12, 0.12, 0.1, -5.85 + i * 0.45, y, 1.08);
  m.box('#c9a35a', 5, 0.2, 2.2, 0, 3, 1.6);
  m.box(WARM, 4.6, 0.05, 1.9, 0, 2.96, 1.6);
  for (const s of [-1, 1]) { m.cylinder('#c9a35a', 0.12, 0.12, 3, s * 2.2, 0, 2.5, 10); tree(m, s * 3.6, 1.6, 1.9); lamp(m, s * 6.2, 2.4); }
  return m.build();
}
/** Black rusticated stone, a white arch with carved doors, clay jugs. */
export function afsona() {
  const m = new Model(-200.2, 1280, facing(0.741, -0.672));
  const stone: Look = 'stone#33363a';
  m.box(stone, 15, 4.5, 0.6, 0, 0, 0.3);
  m.fine(() => { for (let y = 0; y < 8; y++) for (let i = 0; i < 12; i++) { const x = -7.1 + i * 1.29 + (y % 2) * 0.3; if (Math.abs(x) > 2.2 && Math.abs(x) < 7.2) m.box('stone#3d4146', 1.1, 0.44, 0.1, x, 0.1 + y * 0.52, 0.62); } });
  m.box(IRON, 5.4, 0.3, 2.4, 0, 4.2, 1.4);
  for (let i = 0; i < 6; i++) m.box('#ffffff', 0.12, 0.04, 0.12, -2 + i * 0.8, 4.17, 1.8);
  m.box(WARM, 4.8, 0.04, 0.2, 0, 4.17, 0.9);
  m.pierced('#f2efe8', [[-1.9, 0], [1.9, 0], [1.9, 3], [1.3, 3.5], [0, 3.8], [-1.3, 3.5], [-1.9, 3]], [[[-1.35, 0.02], [1.35, 0.02], [1.35, 2.9], [0.8, 3.25], [0, 3.4], [-0.8, 3.25], [-1.35, 2.9]]], 0.75, 0.3);
  m.box('#7a3f24', 2.7, 2.9, 0.14, 0, 0, 0.6);
  m.fine(() => { for (const x of [-0.68, 0.68]) for (const [y, h] of [[0.2, 1], [1.4, 1.3]]) m.box('#945030', 1, h, 0.08, x, y, 0.68); });
  for (const s of [-1, 1]) {
    m.turned('#b5573c', [[0.26, 0], [0.56, 0.5], [0.52, 0.95], [0.26, 1.2], [0.36, 1.32]], s * 2.5, 0, 1.3, 14);
    m.pane('lobby', 2.9, 2.6, s * 5, 0.7, 0.72, 3, 2);
    m.pierced('lattice', block(s * 5 - 1.45, 0.7, s * 5 + 1.45, 3.3), [], 0.8, 0);
    for (const x of [4, 6.6]) table(m, s * x, 2.6, 0, '#efe6d6', DARK_WOOD);
  }
  board(m, 'AFSONA', 3.2, 0.62, 5, 3.92, 0.62, '#8e2b38', '#ffffff', true);
  return m.build();
}
export function navvat() {
  const m = new Model(-375.3, -43, facing(0.941, 0.338));
  m.box('#8c2f45', 16, 4.6, 0.3, 0, 0, 0.15);
  for (let i = -2; i <= 2; i++) {
    opening(m, 'lobby', WOOD, 2.3, 3.2, i * 3.15, 0.1, false, 0.34);
    if (i < 2) carved(m, i * 3.15 + 1.57, 0, 1.7, 4);
    m.turned(WARM, [[0.05, 0], [0.2, 0.16], [0.05, 0.36]], i * 3.15, 3.3, 1.2, 8);
  }
  for (const s of [-1, 1]) carved(m, s * 7.8, 0, 1.7, 4);
  m.box(WOOD, 16.4, 0.36, 2.4, 0, 4, 0.9);
  board(m, 'NAVVAT', 4.6, 0.86, 0, 4.98, 1.9, DARK_WOOD, '#f3c95c');
  for (const x of [-6.2, 6.2]) tapchan(m, x, 3.8);
  for (const x of [-2.6, 2.6]) table(m, x, 3.6, 0, '#a8323a', DARK_WOOD);
  return m.build();
}
/** Arcade of pale stone, a brown band with the name, straw and dry reeds. */
export function tandiriy() {
  const m = new Model(-2876, -533.9, facing(0.996, 0.089));
  const stone: Look = '#efe4c8', straw: Look = '#d9bd7e';
  const [bays, step] = [5, 3.1];
  m.box('#1b1a18', bays * step, 6.6, 0.3, 0, 0, 0.1);
  const holes = Array.from({ length: bays }, (_, i) => moved(arch(2.3, 5.9, 4.75, true), (i - 2) * step, 0.02));
  m.pierced(stone, block((-bays * step) / 2 - 0.4, 0, (bays * step) / 2 + 0.4, 6.9), holes, 1.5, 1.2);
  m.box(stone, bays * step + 1.4, 0.4, 1.9, 0, 6.9, 0.8);
  for (let i = 0; i <= bays; i++) for (const y of [0, 4.4]) m.box(stone, 1.05, y ? 0.36 : 0.5, 0.3, (i - bays / 2) * step, y, 1.55);
  for (let i = 0; i < bays; i++) {
    const x = (i - 2) * step;
    m.pane('lobby', 2.6, 3.1, x, 0.1, 0.32, i === 2 ? 2 : 1, 1);
    m.box('#4a2420', 2.7, 1.1, 0.4, x, 3.3, 0.5);
    for (let k = 0; k < 9; k++) m.turned(straw, [[0.03, 0.4], [0.05, 0.24], [0.13, 0]], x - 1.1 + k * 0.275, 2.92, 0.62, 5);
    m.fine(() => { for (let k = 0; k < 18; k++) { const px = x - 1.2 + k * 0.14; m.plate(straw, [[px, 4.4, 0.6], [px + 0.04, 4.4, 0.6], [px + 0.07 + Math.sin(k * 2.1) * 0.1, 5 + (k % 3) * 0.12, 0.66], [px + Math.sin(k * 2.1) * 0.1, 5 + (k % 3) * 0.12, 0.6]]); } });
  }
  m.sign('TANDIRIY', 2.5, 0.62, 0, 3.86, 0.73, '#f7ecd0', true);
  m.sign('SOMSA', 1.7, 0.5, -step, 3.86, 0.73, '#f7ecd0', true);
  for (const s of [-1, 1]) {
    m.turned('#cdb088', [[0.3, 0], [0.5, 0.3], [0.44, 0.7], [0.26, 0.86], [0.32, 0.94]], s * 1.5, 0, 2.1, 12);
    for (let k = 0; k < 14; k++) { const a = k * 2.4; m.bar('#e8d6b2', [s * 1.5, 0.9, 2.1], [s * 1.5 + Math.cos(a) * 0.62, 2.1 + (k % 4) * 0.16, 2.1 + Math.sin(a) * 0.55], 0.02, 0.1, 5); }
    for (const x of [4, 6.6]) table(m, s * x, 2.7, 0, '#d8b98a', '#c79f63');
  }
  return m.build();
}
/** Two-storeyed veranda by the theatre. */
export function actor() {
  const m = new Model(-2865, -1204.6, facing(0.43, 0.9));
  m.box(PAVING, 12, 0.3, 5.4);
  for (const y of [0.3, 3.5]) { m.box('#2a2422', 11, 2.9, 4, 0, y, -0.4); m.pane('lobby', 10.8, 2.6, 0, y + 0.1, 1.64, 7, 1); for (const s of [-1, 1]) m.within(s * 5.52, -0.4, s * -90, () => m.pane('lobby', 3.8, 2.6, 0, y + 0.1, 0, 3, 1)); }
  m.box(WOOD, 12, 0.3, 5.4, 0, 3.2);
  m.box(WOOD, 12.4, 0.34, 5.8, 0, 6.4);
  for (let i = 0; i < 5; i++) m.box(WOOD, 0.2, 6.2, 0.2, -5.8 + i * 2.9, 0.3, 2.5);
  m.box(DARK_WOOD, 11.8, 0.1, 0.1, 0, 4.4, 2.5);
  m.fine(() => { for (let i = 0; i < 46; i++) m.box(DARK_WOOD, 0.06, 0.9, 0.06, -5.7 + i * 0.254, 3.5, 2.5); });
  board(m, 'АКТЁР', 3, 0.7, 0, 6.05, 2.72, '#5b1f28', '#ffe0a0', true);
  garland(m, [-5.8, 6.1, 2.6], [5.8, 6.1, 2.6], 14, 0.3);
  return m.build();
}

const EATERIES: Eatery[] = [
  { name: 'VOHHA Brasserie', sign: 'VOHHA', kind: 'glass', at: [-613.1, 1227.5], face: [-0.772, 0.636], w: 18.3, d: 17.7, floors: 2, room: 3.2 },
  { name: 'SIN-XAN-KUK-GAN', sign: 'SIN-XAN-KUK-GAN', kind: 'roof', at: [519.6, 1694.2], face: [-0.648, -0.761], w: 22.1, d: 19.2, floors: 2, room: 12 },
  { name: 'Ели Пели', sign: 'ЕЛИ ПЕЛИ', kind: 'family', at: [922.1, 903.2], face: [-0.642, 0.767], w: 15.3, d: 37.7, floors: 2, room: 7.1 },
  { name: 'Efendi', sign: 'EFENDI', kind: 'garden', at: [673.8, 992.2], face: [0.802, -0.597], w: 27.4, d: 29.8, floors: 2, room: 10.8 },
  { name: 'Registan Art Cafe', sign: 'REGISTAN ART CAFE', kind: 'carved', at: [-1052.7, 603], face: [-0.951, -0.308], w: 44.1, d: 33.5, floors: 1, room: 12 },
  { name: 'Credo', sign: 'CREDO', kind: 'roof', at: [-134.7, -169.5], face: [0.358, -0.934], w: 31.6, d: 25.5, floors: 3, room: 4.9 },
  { name: 'Uzbekona', sign: 'UZBEKONA', kind: 'carved', at: [-298.5, -51.1], face: [0.369, -0.93], w: 19.3, d: 17.9, floors: 2, room: 12 },
  { name: 'Sofiya', sign: 'SOFIYA', kind: 'roof', at: [-1194.3, -1274.8], face: [-0.997, -0.071], w: 36.9, d: 14.7, floors: 3, room: 10.1 },
  { name: 'Семь пятниц', sign: 'СЕМЬ ПЯТНИЦ', kind: 'family', at: [399.5, -1223.7], face: [0.993, 0.119], w: 31.4, d: 12.4, floors: 2, room: 4 },
  { name: 'Otto', sign: 'OTTO', kind: 'carved', at: [442.9, -363.5], face: [0.745, -0.667], w: 29.8, d: 16.2, floors: 2, room: 12 },
  { name: 'DAR', sign: 'DAR', kind: 'garden', at: [1542, -334.3], face: [-0.505, -0.863], w: 20.5, d: 24.6, floors: 2, room: 2.5 },
  { name: 'Инцир', sign: 'ИНЦИР', kind: 'garden', at: [467.3, -753.9], face: [0.985, 0.175], w: 11.2, d: 31.7, floors: 2, room: 12 },
  { name: 'New Bukhara Premium', sign: 'NEW BUKHARA', kind: 'carved', at: [1028.2, -1797.4], face: [0.142, -0.99], w: 25.4, d: 14.5, floors: 2, room: 8 },
  { name: 'Yaponamama', sign: 'YAPONAMAMA', kind: 'glass', at: [2825.5, 39.7], face: [-0.908, -0.42], w: 23.3, d: 33.9, floors: 2, room: 9.9 },
  { name: 'Alis', sign: 'ALIS', kind: 'roof', at: [2791.1, -250.2], face: [-0.379, 0.925], w: 25.4, d: 58.6, floors: 2, room: 8.5 },
  { name: 'Вмясо', sign: 'ВМЯСО', kind: 'family', at: [4112.2, -455.9], face: [-1, 0.018], w: 22.6, d: 17.9, floors: 2, room: 12 },
  { name: 'У Бабушки', sign: 'У БАБУШКИ', kind: 'family', at: [3154.3, -799.9], face: [0.839, 0.545], w: 32.7, d: 34, floors: 2, room: 12 },
  { name: 'Franklin’s BBQ & Steakhouse', sign: 'FRANKLIN’S', kind: 'family', at: [5196.3, -1805], face: [-0.155, -0.988], w: 32.1, d: 14.9, floors: 1, room: 7.4 },
  { name: 'Taya', sign: 'TAYA', kind: 'garden', at: [-619.7, -2131.6], face: [0.984, 0.181], w: 31.6, d: 23.2, floors: 2, room: 2.5 },
  { name: 'Сарбон', sign: 'САРБОН', kind: 'carved', at: [481.5, -2797.3], face: [-0.143, 0.99], w: 20.3, d: 39.1, floors: 2, room: 6.5 },
  { name: 'Shirin', sign: 'SHIRIN', kind: 'roof', at: [1086.4, -2441.4], face: [-0.99, -0.142], w: 43, d: 31.7, floors: 2, room: 9.7 },
  { name: 'Xon Saroy', sign: 'XON SAROY', kind: 'carved', at: [1902.6, -3606.4], face: [0.414, 0.91], w: 28, d: 28.4, floors: 2, room: 2.5 },
  { name: 'XORROT', sign: 'XORROT', kind: 'glass', at: [2757.4, -2579.9], face: [-0.909, 0.416], w: 18.8, d: 29.9, floors: 2, room: 4.6 },
  { name: 'Asia Palace', sign: 'ASIA PALACE', kind: 'roof', at: [4669.8, -3117.5], face: [-0.786, -0.618], w: 23.5, d: 28.2, floors: 3, room: 12 },
  { name: 'Kamolon Osh', sign: 'KAMOLON OSH', kind: 'garden', at: [4375.3, -30.2], face: [0.712, 0.702], w: 24.9, d: 19.6, floors: 2, room: 3.1 },
  { name: 'Na Dubovoy', sign: 'NA DUBOVOY', kind: 'garden', at: [4631.1, 1728.9], face: [-0.738, -0.675], w: 37.9, d: 14.2, floors: 2, room: 6.5 },
  { name: 'РЫБINПАБ', sign: 'РЫБINПАБ', kind: 'glass', at: [6251.5, -405.6], face: [0.829, -0.56], w: 15.2, d: 32.7, floors: 2, room: 5.5 },
  { name: 'Xon Atlas', sign: 'XON ATLAS', kind: 'roof', at: [6074.2, -4310.1], face: [-0.234, -0.972], w: 14.6, d: 30.9, floors: 3, room: 12 },
  { name: 'ДЕНГИЗ', sign: 'ДЕНГИЗ', kind: 'glass', at: [6909.2, -4875.4], face: [-0.086, 0.996], w: 20.3, d: 22.1, floors: 2, room: 6.1 },
  { name: 'Ofarin', sign: 'OFARIN', kind: 'carved', at: [-7747.9, -5835.5], face: [-0.78, 0.626], w: 31.2, d: 31.4, floors: 2, room: 12 },
  { name: 'Rayhon, Qatortol', sign: 'RAYHON', kind: 'carved', at: [-6189.4, 2841.8], face: [0.639, -0.769], w: 20.9, d: 41.2, floors: 3, room: 12 },
  { name: 'Qalbinur', sign: 'QALBINUR', kind: 'garden', at: [-4357.1, 4366.2], face: [0.632, -0.775], w: 14.1, d: 29.3, floors: 2, room: 3.8 },
  { name: 'Amar', sign: 'AMAR', kind: 'roof', at: [-3912, 5456.7], face: [-0.551, -0.834], w: 47.7, d: 23.2, floors: 2, room: 7.5 },
  { name: 'Bahcivan', sign: 'BAHCIVAN', kind: 'garden', at: [-3151.1, 4408.1], face: [0.984, -0.176], w: 79.7, d: 16.6, floors: 3, room: 9.1 },
  { name: 'Мезон', sign: 'МЕЗОН', kind: 'glass', at: [-6029, 3092.5], face: [-0.765, -0.644], w: 26.4, d: 40, floors: 2, room: 2.5 },
  { name: 'ARNASOY', sign: 'ARNASOY', kind: 'carved', at: [-4305.8, 3423.3], face: [-0.778, -0.628], w: 36.1, d: 16.8, floors: 3, room: 3.9 },
  { name: 'Verona', sign: 'VERONA', kind: 'glass', at: [-4142.1, 3244], face: [-0.767, -0.642], w: 42.4, d: 36.1, floors: 2, room: 4.9 },
  { name: 'Qamish', sign: 'QAMISH', kind: 'carved', at: [-4993.8, 1861], face: [-0.616, 0.788], w: 30.4, d: 15.5, floors: 3, room: 12 },
  { name: 'Emir', sign: 'EMIR', kind: 'roof', at: [-3945.5, 3010], face: [-0.765, -0.644], w: 29.6, d: 17.7, floors: 3, room: 12 },
  { name: 'Dudek', sign: 'DUDEK', kind: 'family', at: [-3142.6, 3398.9], face: [-0.746, -0.666], w: 51.6, d: 20, floors: 3, room: 2.5 },
  { name: 'Чалагач', sign: 'ЧАЛАГАЧ', kind: 'garden', at: [-3300.4, 3656.1], face: [-0.776, -0.631], w: 24.3, d: 34.4, floors: 2, room: 10.8 },
  { name: 'Yuxiang', sign: 'YUXIANG', kind: 'glass', at: [-2877.2, 3135.9], face: [-0.658, 0.753], w: 22.7, d: 20.2, floors: 2, room: 4.9 },
  { name: 'Flamingo', sign: 'FLAMINGO', kind: 'carved', at: [-3870.2, 2920.4], face: [-0.77, -0.638], w: 20.5, d: 29.9, floors: 2, room: 8.7 },
  { name: 'Sato', sign: 'SATO', kind: 'glass', at: [-1873.3, 2904.1], face: [0.631, -0.776], w: 11.7, d: 29.8, floors: 1, room: 10.2 },
  { name: 'Bek Osiyo', sign: 'BEK OSIYO', kind: 'carved', at: [-1451, 3649.1], face: [-0.851, 0.525], w: 40.2, d: 19.3, floors: 2, room: 9.3 },
  { name: 'Besh Qozon, Glinka', sign: 'BESH QOZON', kind: 'carved', at: [-1274.5, 2947.8], face: [-0.684, 0.729], w: 27.8, d: 13.4, floors: 2, room: 6.8 },
  { name: 'Seoul', sign: 'SEOUL', kind: 'glass', at: [-1246.5, 2974.9], face: [-0.68, 0.733], w: 21.9, d: 13.1, floors: 1, room: 5.6 },
  { name: 'Ibroxim Bek', sign: 'IBROXIM BEK', kind: 'carved', at: [-3393.8, 3311.7], face: [0.761, 0.649], w: 16.2, d: 30.6, floors: 2, room: 4.1 },
  { name: 'Tandir', sign: 'TANDIR', kind: 'carved', at: [586.7, -6078], face: [-0.869, 0.495], w: 41.8, d: 26.8, floors: 2, room: 9.1 },
  { name: 'Sezam Garden', sign: 'SEZAM GARDEN', kind: 'garden', at: [247.9, -6219.6], face: [-0.513, 0.858], w: 23, d: 29.1, floors: 2, room: 8.6 },
  { name: 'Billur', sign: 'BILLUR', kind: 'roof', at: [67.5, -6329.9], face: [-0.852, -0.523], w: 30, d: 26.2, floors: 2, room: 7.3 },
  { name: 'Миллий Таомлар', sign: 'МИЛЛИЙ ТАОМЛАР', kind: 'carved', at: [-236.4, 4081.9], face: [-0.659, 0.752], w: 18.2, d: 36.4, floors: 2, room: 2.5 },
  { name: 'Imperial', sign: 'IMPERIAL', kind: 'glass', at: [2301.9, 6612.5], face: [-1, 0.004], w: 49.5, d: 24.7, floors: 2, room: 4.6 },
  { name: 'Файз', sign: 'ФАЙЗ', kind: 'garden', at: [2692.1, -7780.9], face: [0.082, 0.997], w: 35.2, d: 29.1, floors: 2, room: 12 },
  { name: 'Ugolok', sign: 'UGOLOK', kind: 'family', at: [-107.1, -159], face: [0.35, -0.94], w: 27.8, d: 25.8, floors: 3, room: 6 },
  { name: 'Shohsaroy', sign: 'SHOHSAROY', kind: 'roof', at: [-135.6, -5494.9], face: [-0.853, 0.522], w: 32.2, d: 42.1, floors: 3, room: 12 },
  { name: 'Humo', sign: 'HUMO', kind: 'carved', at: [6230.3, 1711.6], face: [-0.817, 0.577], w: 22.8, d: 43.8, floors: 2, room: 12 },
  { name: 'Jumanji', sign: 'JUMANJI', kind: 'garden', at: [-2051, 1752.4], face: [0.742, 0.67], w: 11.3, d: 12.7, floors: 1, room: 10 },
];

/** The first circle takes the house of the map away, the second the trees before the door. */
const cover = ({ at: [x, z], face: [fx, fz], w, d }: Eatery): Landmark['clear'] => [[x, z, Math.min(w, d) / 2 + 1], [x + fx * (d / 2 + 4), z + fz * (d / 2 + 4), 6]];
/** A front on a house that stays: its circle must not reach the middle of the house. */
const front = (name: string, about: string, x: number, z: number, face: XZ, build: () => THREE.Group): Landmark => ({ name, face, page: false, about, clear: [[x + face[0] * 3, z + face[1] * 3, 4.5]], build });

export const RESTAURANTS: Landmark[] = [
  // https://tashkent.uz/en/city/interesting-places/110, https://www.gazeta.uz/ru/2026/07/21/blue-domes/ ; looks: https://commons.wikimedia.org/wiki/Category:Blue_Domes_caf%C3%A9_(Tashkent)
  { name: 'Кафе «Голубые купола»', face: [0.96, 0.28], about: 'Открыто в 1970 году, архитектор Вили Муратов, художник Александр Кедрин. Здесь оно такое, каким было до работ 2026 года, когда с части куполов сняли мозаику.', clear: [[-1064.7, 506.9, 17], [-1050, 516, 13], [-1056, 494, 12]], build: blueDomes },
  // https://www.afisha.uz/ru/tourism/2026/11/12/tashkent-restaurants
  { name: 'Музей плова', face: [-0.27, -0.96], about: 'Ресторан и музей плова на берегу Салара. Над входом висит казан, вдоль воды айван на резных колоннах.', clear: [[2726.2, -2241.8, 17], [2720.6, -2261.6, 7]], build: plovMuseum },
  // https://www.travel-bliss.uz/blog/tashkent-restaurant-guide ; no photograph of the front was found
  { name: 'Центр плова Besh Qozon', face: [-0.01, -1], about: 'Самый известный плов города у подножия телебашни. Готовят на виду в больших казанах. Фасад в модели условный.', clear: [[439.7, -4007.3, 34], [420, -4044, 10], [440, -4045, 10], [460, -4044, 10]], build: beshQozon },
  // https://weproject.media/articles/detail/10-restoranov-tashkenta-kotorye-vybirayut-mestnye-zhiteli/, https://www.advantour.com/uzbekistan/tashkent/restaurants.htm ; clay walls and the court are from descriptions
  { name: 'Ресторан Caravan', face: [0.78, 0.63], about: 'Один из первых ресторанов узбекской кухни в городе: старый дом с внутренним двором. Облик по описаниям гостей.', clear: [[-1850.5, 2923.6, 16]], build: caravan },
  // https://www.afisha.uz/ru/places/sirovarnya
  { name: 'Ресторан «Сыроварня»', face: [-0.7, 0.7], about: 'Стеклянный павильон со своим сырным цехом на улице Шахрисабз.', clear: [[487, -60, 18], [504, -48, 8]], since: 2016, build: syrovarnya },
  // https://www.afisha.uz/ru/places/gruzinskiy-dvorik
  { name: 'Ресторан «Грузинский дворик»', face: [-0.85, 0.53], about: 'Один из старейших грузинских ресторанов города: узорный кирпич, балкон на подпорках и столики у стены.', clear: [[-1745, 3006.7, 10], [-1755, 3013, 7]], build: georgianYard },
  // Fronts after photographs: https://www.afisha.uz/uz/places/afsona, https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/tandiriy.htm
  front('Ресторан Afsona', 'Современная узбекская кухня на улице Тараса Шевченко. Вход из чёрного камня с резной дверью.', -200.2, 1280, [0.741, -0.672], afsona),
  front('Ресторан Tandiriy', 'Блюда из тандыра на улице Укчи. Арки светлого камня, солома и сухой тростник над входом.', -2876, -533.9, [0.996, 0.089], tandiriy),
  // https://weproject.media/articles/detail/kafe-i-restorany-tashkenta-kotorye-pomnyat-sovetskiy-tashkent/
  front('Пельменная', 'Пельменная советских времён, работает с 1969 года. Вход в модели условный.', -960.4, 785.5, [-0.28, 0.96], pelmennaya),
  front('Ресторан «Огни Ташкента»', 'Ресторан в духе шестидесятых на улице Бухоро. Вход в модели условный.', -598.1, 168.5, [-0.303, 0.953], ogniTashkenta),
  front('Чайхана Navvat', 'Чайхана в национальном стиле у Бродвея. Вход в модели условный.', -375.3, -43, [0.941, 0.338], navvat),
  front('Ресторан «Актёр»', 'Веранда в два этажа у театра драмы. Место по карте, облик условный.', -2865, -1204.6, [0.43, 0.9], actor),
  ...EATERIES.map((e, i): Landmark => ({ name: /^(Кафе|Ресторан)/.test(e.name) ? e.name : `Ресторан ${e.name}`, face: e.face, page: false, about: e.name === 'Ugolok' ? 'Кафе на ташкентском Бродвее с 1964 года, известно цыплятами табака. Фасад в модели условный.' : 'Имя, место и этажи с карты, фасад в модели условный.', clear: cover(e), build: () => eatery(e, i) })),
];
