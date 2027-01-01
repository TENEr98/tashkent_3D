import type * as THREE from 'three';
import type { Landmark } from '../../engine/ground/landmark.ts';
import { arch, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';
import { awning, board, carved, fountain, garland, green, kazan, lamp, moved, onRoof, opening, pergola, table, tree } from './yard.ts';

// Restaurants of which no photograph of the front was found: name, place, outline and floors are from the map,
// the front is one of five typical looks, and neighbours differ. Their list is at the end.

const WOOD: Look = '#7d4c2a', DARK_WOOD: Look = '#4a2f1f', WARM: Look = 'glow#ffe2ae', BULB: Look = 'glow#ffd287', IRON: Look = '#23262a', LEAF: Look = 'leaf#4f7238', PAVING: Look = 'stone#b9b2a6';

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
    onRoof(m, w, f.d, h + 0.14, -f.d / 2);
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
    for (const s of [-1, 1]) m.shine(s * w * 0.28, deep - 0.4);
    if (deep > 2.2) m.under(() => { for (const s of [-1, 1]) for (let i = 0; i < (w / 2 - 3.4) / 2.7; i++) table(m, s * (3.1 + i * 2.7), 1.55, 0.3, '#a8323a', '#5a3a26', { seats: 2, top: 'cloth' }); });
    if (room > 6) { for (const s of [-1, 1]) if (w > 15) m.topchan(s * (w / 2 - 2.4), deep + 2.4); kazan(m, w > 15 ? w / 2 - 5.6 : w / 2 - 1.4, deep + 2.2, 0.75); lamp(m, -2.6, deep + 2); lamp(m, 2.6, deep + 2); }
  },
  /** Modern: glass from floor to roof in dark frames, a band of slats with the name, parasols on the terrace. */
  glass(m, f) {
    const { w, h, floors, room, sign, tone } = f;
    const [frame, slat] = ([['#2a2c2f', '#9a6b43'], ['#383330', '#c7b79c'], ['#2d3a38', '#6e7f73']] as [Look, Look][])[tone % 3];
    wallsOf(m, f, frame, '#1f2123', 'glazing');
    onRoof(m, w, f.d, h + 0.14, -f.d / 2);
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
    for (const s of [-1, 1]) for (let i = 0, k = Math.max(1, Math.floor((w * 0.47 - 1.6) / 3)); i < k; i++) for (const z of rows) table(m, s * (3 + i * 3), z, 0.14, ['#d8c8ac', '#3a3633', '#efece4'][tone % 3], ['#2b2c2e', '#e8e4da', '#3f6f63'][tone % 3], { chair: tone % 2 ? 'wicker' : 'iron', parasol: ['#e9e2d2', '#c9563f', '#3f6f63'][tone % 3] });
    for (const s of [-1, 1]) m.shine(s * w * 0.3, 2.6);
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
      m.under(() => { for (let i = 0, k = Math.floor((w * 0.86) / 3.2); i < k; i++) { const x = (i - (k - 1) / 2) * 3.2; for (const z of deep > 5.6 ? [2, 5] : [deep / 2 + 0.6]) (i + (z > 3 ? 1 : 0)) % 3 === 2 && deep > 4 ? m.topchan(x, z) : Math.abs(x) > 1 || z < 3 ? table(m, x, z, 0, ['#e9d9bf', '#7d4c2a', '#f2efe6'][tone % 3], ['#7d4c2a', '#4a2f1f', '#4d6b50'][tone % 3], { top: tone % 3 ? 'square' : 'cloth' }) : null; } });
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
    const shade = ['#e8e0cf', '#b8463c', '#2f5f6b'][tone % 3];
    m.door = [0, -deep + 2.6];
    for (let i = 0, k = Math.floor((w - 2) / 3.6); i < k; i++) { const x = (i - (k - 1) / 2) * 3.6; for (const [row, z] of [-2.4, -5.8].entries()) table(m, x, z, y + 0.12, '#3b352f', ['#e8e0cf', '#4a4642', '#dfe3e2'][tone % 3], { chair: 'wicker', top: 'round', parasol: (i + row) % 2 ? undefined : shade }); }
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
    const [wall, cloth, tiles] = ([['#f3e3c0', '#c03f36', '#a5523c'], ['#e9c9a4', '#3f7a56', '#8c4434'], ['#f1ede2', '#2f62a0', '#5d6a73']] as [Look, `#${string}`, Look][])[tone % 3];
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
    for (const s of [-1, 1]) { m.box(BULB, 0.2, 0.34, 0.2, s * 1.3, 2.5, 0.2); m.shine(s * 2.4, 1.6); if (room > 5) for (let i = 0; i < (w - 6) / 6; i++) table(m, s * (3 + i * 3), 3, 0, '#ffffff', '#8a5a3a', { top: 'cloth', parasol: i % 2 ? undefined : cloth }); }
  },
};

interface Eatery { name: string; sign: string; kind: 'carved' | 'glass' | 'garden' | 'roof' | 'family'; at: XZ; face: XZ; w: number; d: number; floors: number; /** Metres from the front to the street or to the next house. */ room: number; /** Metres round its middle in which only its own house on the map has its middle. */ own?: number }
/** The origin is in the middle of the front. */
const eatery = ({ kind, at: [x, z], face: [fx, fz], w, d, floors, room, sign }: Eatery, tone: number): THREE.Group => {
  const m = new Model(x + (fx * d) / 2, z + (fz * d) / 2, facing(fx, fz));
  m.door = [0, 0.75];
  LOOKS[kind](m, { w, d, h: floors * 3.5 + 0.9, floors, room, sign, tone });
  return m.build();
};

const EATERIES: Eatery[] = [
  { name: 'VOHHA Brasserie', sign: 'VOHHA', kind: 'glass', at: [-612.1, 1226.4], face: [-0.772, 0.636], w: 17.8, d: 14.7, floors: 2, room: 6 },
  { name: 'SIN-XAN-KUK-GAN', sign: 'SIN-XAN-KUK-GAN', kind: 'roof', at: [519.6, 1694.2], face: [-0.648, -0.761], w: 22.1, d: 19.2, floors: 2, room: 12 },
  { name: 'Ели Пели', sign: 'ЕЛИ ПЕЛИ', kind: 'family', at: [922.1, 903.2], face: [-0.642, 0.767], w: 15.3, d: 37.7, floors: 2, room: 7.5 },
  { name: 'Efendi', sign: 'EFENDI', kind: 'garden', at: [673.8, 992.2], face: [0.802, -0.597], w: 27.4, d: 29.8, floors: 2, room: 9.0, own: 6.6 },
  { name: 'Registan Art Cafe', sign: 'REGISTAN ART CAFE', kind: 'carved', at: [-1052.7, 603], face: [-0.951, -0.308], w: 44.1, d: 33.5, floors: 1, room: 5 },
  { name: 'Credo', sign: 'CREDO', kind: 'roof', at: [-135.6, -168.5], face: [0.358, -0.934], w: 30.6, d: 23, floors: 3, room: 6 },
  { name: 'Uzbekona', sign: 'UZBEKONA', kind: 'carved', at: [-298.5, -51.1], face: [0.369, -0.93], w: 19.3, d: 17.9, floors: 2, room: 12 },
  { name: 'Sofiya', sign: 'SOFIYA', kind: 'roof', at: [-1192.8, -1275.2], face: [-0.997, -0.071], w: 34.9, d: 11.7, floors: 3, room: 3 },
  { name: 'Семь пятниц', sign: 'СЕМЬ ПЯТНИЦ', kind: 'family', at: [398.5, -1223.8], face: [0.993, 0.119], w: 31.4, d: 10.4, floors: 2, room: 5.5 },
  { name: 'Otto', sign: 'OTTO', kind: 'carved', at: [443.6, -362.8], face: [0.745, -0.667], w: 27.8, d: 16.2, floors: 2, room: 12 },
  { name: 'DAR', sign: 'DAR', kind: 'garden', at: [1542.8, -333], face: [-0.505, -0.863], w: 20.5, d: 21.6, floors: 2, room: 4.5 },
  { name: 'Инцир', sign: 'ИНЦИР', kind: 'garden', at: [467.3, -753.9], face: [0.985, 0.175], w: 11.2, d: 31.7, floors: 2, room: 7.5 },
  { name: 'New Bukhara Premium', sign: 'NEW BUKHARA', kind: 'carved', at: [1028.2, -1797.4], face: [0.142, -0.99], w: 25.4, d: 14.5, floors: 2, room: 8 },
  { name: 'Yaponamama', sign: 'YAPONAMAMA', kind: 'glass', at: [2825.5, 39.7], face: [-0.908, -0.42], w: 23.3, d: 33.9, floors: 2, room: 4.0 },
  { name: 'Alis', sign: 'ALIS', kind: 'roof', at: [2791.1, -250.2], face: [-0.379, 0.925], w: 25.4, d: 58.6, floors: 2, room: 6.5, own: 11.9 },
  { name: 'Вмясо', sign: 'ВМЯСО', kind: 'family', at: [4112.2, -455.9], face: [-1, 0.018], w: 22.6, d: 17.9, floors: 2, room: 12 },
  { name: 'У Бабушки', sign: 'У БАБУШКИ', kind: 'family', at: [3154.2, -799.7], face: [0.839, 0.545], w: 32.2, d: 34, floors: 2, room: 12 },
  { name: 'Franklin’s BBQ & Steakhouse', sign: 'FRANKLIN’S', kind: 'family', at: [5196.3, -1805], face: [-0.155, -0.988], w: 32.1, d: 14.9, floors: 1, room: 12 },
  { name: 'Taya', sign: 'TAYA', kind: 'garden', at: [-621.2, -2131.9], face: [0.984, 0.181], w: 31.6, d: 20.2, floors: 2, room: 5 },
  { name: 'Сарбон', sign: 'САРБОН', kind: 'carved', at: [481.3, -2797.3], face: [-0.143, 0.99], w: 19.8, d: 39.1, floors: 2, room: 6.5 },
  { name: 'Shirin', sign: 'SHIRIN', kind: 'roof', at: [1086.4, -2441.4], face: [-0.99, -0.142], w: 43, d: 31.7, floors: 2, room: 12, own: 5.8 },
  { name: 'Xon Saroy', sign: 'XON SAROY', kind: 'carved', at: [1902, -3607.8], face: [0.414, 0.91], w: 28, d: 25.4, floors: 2, room: 2.5 },
  { name: 'XORROT', sign: 'XORROT', kind: 'glass', at: [2758.8, -2580.5], face: [-0.909, 0.416], w: 18.8, d: 26.9, floors: 2, room: 6 },
  { name: 'Asia Palace', sign: 'ASIA PALACE', kind: 'roof', at: [4670.1, -3118.2], face: [-0.786, -0.618], w: 20, d: 27.7, floors: 3, room: 12 },
  { name: 'Kamolon Osh', sign: 'KAMOLON OSH', kind: 'garden', at: [4374.9, -32], face: [0.712, 0.702], w: 22.9, d: 16.6, floors: 2, room: 5.5 },
  { name: 'Na Dubovoy', sign: 'NA DUBOVOY', kind: 'garden', at: [4631.1, 1728.9], face: [-0.738, -0.675], w: 37.9, d: 14.2, floors: 2, room: 6.5 },
  { name: 'РЫБINПАБ', sign: 'РЫБINПАБ', kind: 'glass', at: [6250.3, -404.8], face: [0.829, -0.56], w: 15.2, d: 29.7, floors: 2, room: 5.5 },
  { name: 'Xon Atlas', sign: 'XON ATLAS', kind: 'roof', at: [6074.4, -4310.2], face: [-0.234, -0.972], w: 14.1, d: 30.9, floors: 3, room: 12, own: 5.7 },
  { name: 'ДЕНГИЗ', sign: 'ДЕНГИЗ', kind: 'glass', at: [6909.2, -4875.4], face: [-0.086, 0.996], w: 20.3, d: 22.1, floors: 2, room: 8.0 },
  { name: 'Ofarin', sign: 'OFARIN', kind: 'carved', at: [-7747.9, -5835.5], face: [-0.78, 0.626], w: 31.2, d: 31.4, floors: 2, room: 12 },
  { name: 'Rayhon, Qatortol', sign: 'RAYHON', kind: 'carved', at: [-6189.8, 2841.5], face: [0.639, -0.769], w: 19.9, d: 41.2, floors: 3, room: 12, own: 5.6 },
  { name: 'Qalbinur', sign: 'QALBINUR', kind: 'garden', at: [-4357.1, 4366.2], face: [0.632, -0.775], w: 14.1, d: 29.3, floors: 2, room: 3.0 },
  { name: 'Amar', sign: 'AMAR', kind: 'roof', at: [-3912, 5456.7], face: [-0.551, -0.834], w: 47.7, d: 23.2, floors: 2, room: 12 },
  { name: 'Bahcivan', sign: 'BAHCIVAN', kind: 'garden', at: [-3150.2, 4413], face: [0.984, -0.176], w: 69.7, d: 16.6, floors: 3, room: 8.5 },
  { name: 'Мезон', sign: 'МЕЗОН', kind: 'glass', at: [-6028.1, 3093], face: [-0.765, -0.644], w: 25.9, d: 36, floors: 2, room: 5.5, own: 5.4 },
  { name: 'ARNASOY', sign: 'ARNASOY', kind: 'carved', at: [-4306.7, 3423.2], face: [-0.778, -0.628], w: 35.1, d: 15.3, floors: 3, room: 2.0 },
  { name: 'Verona', sign: 'VERONA', kind: 'glass', at: [-4141.8, 3243.6], face: [-0.767, -0.642], w: 41.4, d: 36.1, floors: 2, room: 12, own: 6.3 },
  { name: 'Qamish', sign: 'QAMISH', kind: 'carved', at: [-4993.8, 1861], face: [-0.616, 0.788], w: 30.4, d: 15.5, floors: 3, room: 12 },
  { name: 'Emir', sign: 'EMIR', kind: 'roof', at: [-3945.5, 3010], face: [-0.765, -0.644], w: 29.6, d: 17.7, floors: 3, room: 12 },
  { name: 'Dudek', sign: 'DUDEK', kind: 'family', at: [-3141.5, 3399.9], face: [-0.746, -0.666], w: 51.6, d: 17, floors: 3, room: 4.5 },
  { name: 'Чалагач', sign: 'ЧАЛАГАЧ', kind: 'garden', at: [-3300.4, 3656.1], face: [-0.776, -0.631], w: 24.3, d: 34.4, floors: 2, room: 12 },
  { name: 'Yuxiang', sign: 'YUXIANG', kind: 'glass', at: [-2877.1, 3135], face: [-0.658, 0.753], w: 21.7, d: 18.7, floors: 2, room: 6 },
  { name: 'Flamingo', sign: 'FLAMINGO', kind: 'carved', at: [-3870.4, 2920.6], face: [-0.77, -0.638], w: 19, d: 29.9, floors: 2, room: 6.0, own: 5.8 },
  { name: 'Sato', sign: 'SATO', kind: 'glass', at: [-1873.3, 2904.1], face: [0.631, -0.776], w: 11.7, d: 29.8, floors: 1, room: 12 },
  { name: 'Bek Osiyo', sign: 'BEK OSIYO', kind: 'carved', at: [-1451, 3649.1], face: [-0.851, 0.525], w: 40.2, d: 19.3, floors: 2, room: 10 },
  { name: 'Besh Qozon, Glinka', sign: 'BESH QOZON', kind: 'carved', at: [-1274.5, 2947.8], face: [-0.684, 0.729], w: 27.8, d: 13.4, floors: 2, room: 6.0 },
  { name: 'Seoul', sign: 'SEOUL', kind: 'glass', at: [-1246.5, 2974.9], face: [-0.68, 0.733], w: 21.9, d: 13.1, floors: 1, room: 4.0 },
  { name: 'Ibroxim Bek', sign: 'IBROXIM BEK', kind: 'carved', at: [-3394.4, 3311.2], face: [0.761, 0.649], w: 16.2, d: 29.1, floors: 2, room: 6 },
  { name: 'Tandir', sign: 'TANDIR', kind: 'carved', at: [586.7, -6078], face: [-0.869, 0.495], w: 41.8, d: 26.8, floors: 2, room: 5 },
  { name: 'Sezam Garden', sign: 'SEZAM GARDEN', kind: 'garden', at: [247.9, -6219.6], face: [-0.513, 0.858], w: 23, d: 29.1, floors: 2, room: 9.5 },
  { name: 'Billur', sign: 'BILLUR', kind: 'roof', at: [67.5, -6329.9], face: [-0.852, -0.523], w: 30, d: 26.2, floors: 2, room: 6 },
  { name: 'Миллий Таомлар', sign: 'МИЛЛИЙ ТАОМЛАР', kind: 'carved', at: [-235.9, 4081.3], face: [-0.659, 0.752], w: 18.2, d: 34.9, floors: 2, room: 6 },
  { name: 'Imperial', sign: 'IMPERIAL', kind: 'glass', at: [2302.4, 6613], face: [-1, 0.004], w: 48.5, d: 23.7, floors: 2, room: 6, own: 6.1 },
  { name: 'Файз', sign: 'ФАЙЗ', kind: 'garden', at: [2691.7, -7782.4], face: [0.082, 0.997], w: 34.7, d: 26.1, floors: 2, room: 5.5 },
  { name: 'Shohsaroy', sign: 'SHOHSAROY', kind: 'roof', at: [-135.5, -5494.7], face: [-0.853, 0.522], w: 31.7, d: 42.1, floors: 3, room: 12 },
  { name: 'Humo', sign: 'HUMO', kind: 'carved', at: [6230.3, 1711.6], face: [-0.817, 0.577], w: 22.8, d: 43.8, floors: 2, room: 12 },
];

/** Walls and roof of each look by its tone: from afar the house of the map wears them. */
const PAINT: Record<Eatery['kind'], [wall: string, roof: string][]> = {
  carved: [['#dcbd8e', '#a19c92'], ['#e8d9b8', '#a19c92'], ['#c99a6b', '#a19c92']],
  glass: [['#4a5960', '#a19c92'], ['#5c5a55', '#a19c92'], ['#4f605e', '#a19c92']],
  garden: [['#f0e5cc', '#9c4f38'], ['#e3c9a2', '#7a6a5a'], ['#dfe3d2', '#4f6b52']],
  roof: [['#e7dfd0', '#a98a68'], ['#b9a58b', '#a98a68'], ['#8f9aa0', '#a98a68']],
  family: [['#f3e3c0', '#a5523c'], ['#e9c9a4', '#8c4434'], ['#f1ede2', '#5d6a73']],
};
export const CAFES: Landmark[] = EATERIES.map((e, i) => {
  const { name, at: [x, z], face: [fx, fz], w, d, floors, room, own = 5 } = e;
  const [c, rc] = PAINT[e.kind][i % 3], out = Math.min(room, 8) / 2;
  return {
    name: /^(Кафе|Ресторан)/.test(name) ? name : `Ресторан ${name}`,
    face: [fx, fz],
    page: false,
    checked: undefined,
    about: 'Имя, место и этажи с карты, фасад в модели условный.',
    clear: [[x, z, own]],
    // Trees before the door, as wide as the front.
    open: [-0.3, 0, 0.3].map(k => [x + fx * (d / 2 + out) - fz * k * w, z + fz * (d / 2 + out) + fx * k * w, Math.max(out + 1, w * 0.17)]),
    close: { within: 700, c, rc, h: floors * 35 + 9 },
    build: () => eatery(e, i),
  };
});
