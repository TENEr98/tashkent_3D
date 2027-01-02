import type { Landmark } from '../../engine/ground/landmark.ts';
import { arch, facing, Model, steps, walls, type XZ } from './kit.ts';
import { CAFES } from './eateries.ts';
import type { Look } from './looks.ts';
import { board, carved, garland, green, kazan, lamp, moved, onRoof, opening, pergola, table } from './yard.ts';

// Restaurants people know the city by, built after photographs. Where each stands and how it is known: docs/venues.md.
// Those on the ground floor of another house get a shop front, and the house stays as it is. All the others are in eateries.ts.

const WOOD: Look = '#7d4c2a', DARK_WOOD: Look = '#4a2f1f', WARM: Look = 'glow#ffe2ae', BULB: Look = 'glow#ffd287', IRON: Look = '#23262a', PAVING: Look = 'stone#b9b2a6';

// ---------- houses of their own ----------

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
    walls(m, ring, length => { m.box(mint, length + 0.5, 0.28, 0.75, 0, 1.98, 0.12); m.pane('drapes', length, y - 2.26, 0, 2.26, 0.12, Math.round(length / 1.15), 1); });
  };
  glazed(block(-17.2, -8.2, -5, 13.7), 5);
  glazed(block(-5, -4, 5.4, 7), 4.1);
  m.slab(tile, block(5.4, -4, 17.4, 5.4), 1, 2.7);
  m.slab(tile, block(-9.2, -14, 17.4, -4), 1, 2.7);
  walls(m, block(-9.2, -14, 17.4, 5.4), length => {
    m.pane('salon', length, 0.5, 0, 3.65, -0.2, Math.round(length / 2), 1);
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
    m.turned('skyTile', [0, 0.12, 0.25, 0.38].map(at), x, y + 0.25, z, 28);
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
  for (const x of [-17, -9, 0, 8, 15]) m.shine(x, 16.5);
  m.door = [6.6, 9];
  for (let i = 0; i < 4; i++) table(m, -17.8 + i * 0.02, -6 + i * 5.6, 1.05, '#ece2c6', '#d8c69d', { seats: 2, top: 'round' });
  m.fine(() => { for (let i = 0; i < 26; i++) m.box('#1e3b33', 0.05, 0.95, 0.05, -4 + i * 0.32, 1.05, 14.9); m.box('#1e3b33', 8.3, 0.06, 0.06, 0.1, 2, 14.9); });
  return m.build();
}

/** A flat arc over a span, closed below: the brow of a shell. */
const brow = (w: number, rise: number, n = 12): XZ[] => { const r = (w * w) / (8 * rise) + rise / 2, half = Math.asin(w / 2 / r); return Array.from({ length: n + 1 }, (_, i): XZ => { const a = half - (2 * half * i) / n; return [Math.sin(a) * r, Math.cos(a) * r - r + rise]; }); };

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
    for (let i = 0; i < n; i++) { const x = ((i - (n - 1) / 2) * length) / n; if (side === 2 && Math.abs(x) < 6.6) continue; for (const y of [0.9, 4.1]) opening(m, side === 3 ? 'lobby' : 'salon', WOOD, 1.4, 2.2, x, y); }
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
      // Ivy climbs the pillars.
      m.leaves('leaf#44702f', Array.from({ length: 150 }, (_, i) => [s * 2.4 + (((i * 0.618) % 1) - 0.5) * (1.3 - i / 300), 0.2 + (i / 150) * 6, 0.1 + (i % 5) * 0.04, 0, 0, 1]), 0.46);
      for (const [px, pot] of [[1.75, '#6a4430'], [3.5, '#a3262c'], [5.2, '#a3262c']] as const) { m.turned(pot, [[0.3, 0], [0.42, 0.6], [0.36, 0.6]], s * px, 0, 2.6, 12); m.turned('leaf#5e8c34', [[0.2, 0.55], [0.5, 0.9], [0.52, 1.3], [0.28, 1.75], [0, 1.95]], s * px, 0, 2.6, 10); }
      m.turned('leaf#8ba19c', [[0.3, 0], [1, 0.5], [0.7, 2.6], [0, 5.2]], s * 7, 0, 1.4, 10);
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
    m.door = [0, 0.5];
    m.under(() => { for (let i = 0; i < 8; i++) table(m, -d / 2 + 2.8 + i * 4.1, 1.9, 0.4, '#a3232c', '#5a3a26', { top: 'cloth' }); });
    garland(m, [-d / 2, 5.9, 3.3], [d / 2, 5.9, 3.3], 30, 0.2);
  });
  return m.build();
}

/**
 * Plov centre by the television tower. Its sign shows the house itself: equal bays all round, each with an arch between dark posts and a pale shell over it.
 * The pavilion of the cauldrons before it and the roofed terrace beside it are from the map.
 */
export function beshQozon() {
  const m = new Model(439.7, -4007.3, facing(-0.01, -1));
  const [w, d, h] = [63.6, 63.4, 8.4];
  const wall: Look = 'stone#e6dcc6', post: Look = '#6a4732', shell: Look = '#f5f1e6', gold: Look = 'shine#d6a640', tiled: Look = 'tile';
  m.box(wall, w - 1, h, d - 1);
  m.box('#b3aea3', w - 2, 0.2, d - 2, 0, h);
  m.cylinder(wall, 19, 19, 3.4, 0, h, 0, 40);
  for (let i = 0; i < 24; i++) m.within(0, 0, i * 15, () => m.pane('lobby', 4.4, 1.9, 0, h + 0.8, 19.02, 3, 1));
  m.turned(shell, [[20, 0], [20, 0.5], [14, 1.9], [7, 2.8], [0, 3.1]], 0, h + 3.4, 0, 40);
  m.cylinder(gold, 20.1, 20.1, 0.22, 0, h + 3.3, 0, 40);
  walls(m, block(-w / 2, -d / 2, w / 2, d / 2), (length, side) => {
    const n = 6, step = length / n;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step, hole = moved(arch(step - 2.2, 6.7, 2.6, true), x, 0.02);
      m.pierced('stone#8a6248', [[x - step / 2, 0], [x + step / 2, 0], [x + step / 2, h], [x - step / 2, h]], [hole], 1, 0.85);
      m.pane(side === 2 ? 'lobby' : 'salon', step - 2.2, 6.7, x, 0, 0.14, 6, 3);
      m.panel(shell, brow(step * 1.03, 2.5), 8, x, h - 1.3, -5.2);
      m.panel(gold, brow(step * 1.05, 2.66), 0.24, x, h - 1.3, 2.8, [brow(step * 0.99, 2.3)]);
      m.fine(() => { for (const k of [-0.3, -0.1, 0.1, 0.3]) m.bar(gold, [x + k * step, h - 1.2 + 2.4 * (1 - 3.2 * k * k), 2.82], [x + k * step * 0.5, h - 1 + 2.5, -3.6], 0.05, 0.05, 4); });
    }
    for (let i = 0; i <= n; i++) m.turned(post, [[1.15, 0], [0.8, 1.2], [0.62, h - 2.6], [1.1, h - 1.2], [1.5, h - 0.9]], (i - n / 2) * step, 0, 1.5, 12);
  });
  // The door is in the free half of the front.
  m.within(w / 4, d / 2 + 1, 0, () => {
    steps(m, PAVING, 8, 1.6, 2, 0, 0.9);
    m.box('#3a271c', 15, 2.9, 0.5, 0, h + 1, 1.9);
    m.sign('BESH QOZON', 13, 1.7, 0, h + 2.8, 2.2, '#ffd27a', true);
    m.sign('O‘RTA OSIYO OSH MARKAZI', 10.6, 0.62, 0, h + 1.5, 2.2, '#fff4dc', true);
    m.box('#3a271c', 5.4, 0.3, 2.8, 0, 3.5, 1.2);
    m.box(WARM, 5, 0.04, 2.4, 0, 3.47, 1.2);
    m.pane('lobby', 4.4, 3.3, 0, 0.1, 0.2, 4, 1);
    for (const s of [-1, 1]) { lamp(m, s * 6, 5); green(m, 7, s * 11, 3.4); }
    m.post(-3.4, 3, 'talk', 20);
  });
  // Seven great cauldrons over the fire in a pavilion of their own.
  const shed = ([[442.2, -4045.4], [491.7, -4056.5], [492.5, -4039], [442.4, -4039]] as XZ[]).map(p => m.local(p));
  const edge = (x: number) => shed[0][1] + ((x - shed[0][0]) / (shed[1][0] - shed[0][0])) * (shed[1][1] - shed[0][1]);
  m.slab('#5a3a26', shed.map(([x, z], i): XZ => [x, z + (i < 2 ? 1.2 : 0)]), 5.6, 0.5);
  m.slab('stone#b7a58c', shed, 0, 0.12);
  for (let i = 0; i <= 8; i++) { const x = shed[0][0] - 0.4 - i * 6.1; m.box(post, 0.5, 5.6, 0.5, x, 0, edge(x) - 0.5); m.box('#8a5a36', 0.36, 0.4, 2.4, x, 5.2, edge(x) - 0.2); }
  m.box(tiled, 46, 2.2, 0.16, shed[0][0] - 25, 0, shed[3][1] + 0.3);
  for (let i = 0; i < 7; i++) {
    const x = shed[0][0] - 5 - i * 6.6, z = (shed[3][1] + edge(x)) / 2 + 0.6;
    kazan(m, x, z, 1.35);
    m.cylinder(tiled, 1.62, 1.68, 0.5, x, 0.1, z, 20);
    m.cylinder('#8d9194', 0.24, 0.24, 7.6, x, 0.6, z - 2.3, 10);
    m.box(WARM, 1.6, 0.05, 0.3, x, 5.5, z + 0.6);
    m.shine(x, z + 2);
    if (i % 3 === 1) m.post(x + 1.9, z + 0.6, 'talk', -70);
  }
  // Roofed terrace to the east.
  const [ex, ez] = m.local([473, -4032.5]);
  m.within(ex, ez, 180, () => {
    m.door = [3, -1];
    for (const [x, z, tw, td] of [[34, 0.4, 43, 11.8], [8.8, 17.4, 17.2, 21.4]]) {
      m.box('#6f4a31', tw, 0.26, td, x, 3.7, z);
      m.box('#d8cdb9', tw, 0.1, td, x, 0, z);
      for (let i = 0; i <= Math.round(tw / 6); i++) for (const s of [-1, 1]) m.box(post, 0.24, 3.7, 0.24, x - tw / 2 + 0.3 + (i * (tw - 0.6)) / Math.round(tw / 6), 0, z + s * (td / 2 - 0.3));
      m.under(() => { for (let a = -tw / 2 + 2; a < tw / 2 - 1.2; a += 3.4) for (let b = -td / 2 + 2; b < td / 2 - 1.2; b += 3.8) table(m, x + a, z + b, 0.1, '#efece4', '#4a2f1f'); });
      for (let a = -tw / 2 + 4; a < tw / 2; a += 7) { m.box(WARM, 1.4, 0.05, 0.3, x + a, 3.66, z); m.shine(x + a, z); }
    }
  });
  return m.build();
}

/** Corner cafe of yellow brick: the roof reaches far out on round pillars, arched windows have green shades, a ramp climbs the wall. */
export function ugolok() {
  const m = new Model(-107.1, -159, facing(0.35, -0.94));
  const brick: Look = 'bricks#cba25f', dark: Look = 'bricks#a97f45', base: Look = '#4d2a26';
  const [x0, x1, z0, z1] = [-13.7, 13.6, -9.5, 12.85];
  m.slab(brick, [[x0 + 3.4, z0], [x1, z0], [x1, z1], [x0 + 3.4, z1]], 0, 4.4);
  m.slab(brick, block(x0, z0, x1, z1), 4.4, 4);
  // The roof with its round corner, a belt of brackets under it.
  const roof = (out: number): XZ[] => [[x1, z0], [x1, z1 + out], ...Array.from({ length: 9 }, (_, i): XZ => { const a = Math.PI / 2 + (i / 8) * (Math.PI / 2), r = 4; return [x0 - out + r + Math.cos(a) * r, z1 + out - r + Math.sin(a) * r]; }), [x0 - out, z0]];
  m.slab('#efe6d2', roof(2.3), 8.3, 0.12);
  m.slab(brick, roof(2.5), 8.42, 1.7);
  m.slab('#8d8a84', roof(2.7), 10.12, 0.16);
  onRoof(m, 22, 18, 10.28, 1);
  m.fine(() => walls(m, roof(2.5), (length, side) => { if (side === 0 || length < 1) return; for (let i = 0, n = Math.round(length / 0.86); i < n; i++) m.box(dark, 0.34, 1, 0.24, (i - (n - 1) / 2) * (length / n), 8.9, 0.1); }));
  for (const [x, z] of [[-15.2, 14.5], [-4.4, 14.6], [5.6, 14.6], [13, 14.6], [-15.4, 4], [-15.4, -6]]) {
    m.cylinder(base, 0.46, 0.48, 1.5, x, 0, z, 16);
    m.turned(brick, [[0.37, 1.5], [0.34, 6.6], [0.42, 6.8], [0.36, 7], [0.46, 7.3], [0.4, 7.5], [0.62, 8.3]], x, 0, z, 16);
  }
  const front = (xs: number[]) => xs.forEach(x => {
    opening(m, 'salon', dark, 1.25, 2.5, x, 5.1);
    m.fine(() => { m.pane('sash', 1.2, 0.5, x, 5.15, 0.08, 2, 1); for (let i = 0; i < 7; i++) { const a = [i, i + 1].map(k => ((k / 7) * Math.PI)); m.plate('#1f8a5a', [[x + Math.cos(a[0]) * 0.62, 6.95 + Math.sin(a[0]) * 0.62, 0.1], [x + Math.cos(a[1]) * 0.62, 6.95 + Math.sin(a[1]) * 0.62, 0.1], [x + Math.cos(a[1]) * 0.66, 6.6 + Math.sin(a[1]) * 0.3, 0.42], [x + Math.cos(a[0]) * 0.66, 6.6 + Math.sin(a[0]) * 0.3, 0.42]]); } });
  });
  m.within(0, z1, 0, () => {
    front([-10.9, -7.4, -3.9, -0.4, 3.1, 6.6, 10.1]);
    for (const y of [1.3, 4.35, 4.75]) m.box(dark, x1 - x0 - 3.4, 0.14, 0.16, 1.7, y, 0);
    for (let i = 0; i < 5; i++) m.box(dark, 2.7, 1.9, 0.08, -7 + i * 4.3, 1.9, 0);
    m.sign('kafe', 2.5, 0.72, -5, 4.05, 0.14, '#2c48c8', true);
    // Up to the door by a ramp with a rail.
    m.box(dark, 3.4, 1.1, 2, 11.9, 0, 1);
    m.plate(PAVING, [[10.2, 1.1, 0.1], [0.5, 0, 0.1], [0.5, 0, 1.9], [10.2, 1.1, 1.9]]);
    m.plate(dark, [[10.2, 0, 1.9], [0.5, 0, 1.9], [0.5, 0.02, 1.9], [10.2, 1.1, 1.9]]);
    for (const [y, r] of [[0.95, 0.035], [0.5, 0.02]]) { m.bar('shine#d5d9db', [0.6, y, 1.85], [10.2, 1.1 + y, 1.85], r, r, 6); m.bar('shine#d5d9db', [10.2, 1.1 + y, 1.85], [13.5, 1.1 + y, 1.85], r, r, 6); }
    for (let i = 0; i < 9; i++) { const x = 0.8 + i * 1.55, y = Math.min(1.1, ((x - 0.5) / 9.7) * 1.1); m.bar('shine#d5d9db', [x, y, 1.85], [x, y + 0.95, 1.85], 0.025, 0.025, 5); }
    m.box('#3a2a20', 1.7, 2.6, 0.12, 12, 1.1, 0.04);
    m.pane('lobby', 1.5, 2.4, 12, 1.14, 0.12, 2, 1);
    // A bed with a kerb of granite, thuja in it, and red urns along the pavement.
    m.turned(base, [[2.6, 0], [2.6, 0.5], [2.3, 0.5]], -4.6, 0, 1.2, 24);
    m.cylinder('leaf#58713a', 2.3, 2.3, 0.1, -4.6, 0.38, 1.2, 24);
    m.turned('leaf#3f6b2e', [[0.5, 0.4], [1.25, 1.2], [1.05, 2.3], [0.5, 3.1], [0, 3.5]], -4.6, 0, 1.2, 12);
    for (let i = 0; i < 6; i++) { const x = -13.4 + i * 4.3; m.turned('#b65a44', [[0.3, 0], [0.16, 0.2], [0.2, 0.3], [0.52, 0.62], [0.58, 0.78], [0.5, 0.78]], x, 0, 4.4, 16); m.turned('leaf#6d9a2e', [[0.36, 0.7], [0.44, 0.98], [0.3, 1.26], [0, 1.36]], x, 0, 4.4, 12); }
  });
  // Under the round corner: the cafe itself, and its tables before it.
  m.within(x0 + 3.4, 0, 90, () => { m.pane('lobby', 15, 3.9, 2, 0.2, 0.06, 9, 2); m.box(WARM, 15, 0.05, 0.3, 2, 4.33, 1.6); });
  m.within(x0, 1.6, 90, () => {
    front([-9, -5.4, -1.8, 1.8, 5.4, 9]);
    m.door = [2, -2.6];
    m.under(() => { for (let i = 0; i < 5; i++) table(m, -7.2 + i * 3.4, -0.6, 0, '#e9dcc0', '#8a5a33', { seats: 2, top: 'round' }); });
    for (const x of [-7, 0, 7]) m.shine(x, 0.5);
  });
  return m.build();
}

/** White corner house on broad steps: shops below, above them a row of great arched windows of bronze glass under a heavy cornice. */
export function zarafshan() {
  const m = new Model(-519, -100, facing(0.35, -0.937));
  const white: Look = '#f2f0ea', granite: Look = 'shine#6b3326';
  const ring = ([[-463.9, -130.2], [-481.1, -136.6], [-482.5, -132.6], [-505.3, -141.2], [-503.9, -145.1], [-536.9, -157.5], [-538.7, -152.8], [-543.1, -151.3], [-554.7, -120.2], [-548.7, -118], [-563.7, -77.8], [-566.5, -78.9], [-570.1, -69.3], [-496.8, -42]] as XZ[]).map(p => m.local(p));
  const grown = (k: number) => ring.map(([x, z]): XZ => [x * (1 + k / 42), z * (1 + k / 45)]);
  m.slab(white, ring, 1.4, 11);
  m.slab('#a9a59c', ring, 12.4, 0.2);
  onRoof(m, 62, 70, 12.6);
  // Nine steps round the corner that looks at the two streets.
  const [ex, nz] = [-41.1, 47.7];
  for (let i = 0; i < 9; i++) { const o = 7.4 - i * 0.42; m.slab('stone#a58f7c', [[ex - o, 6], [ex + 46, 6], [ex + 46, nz + o], [ex - o + 2, nz + o], [ex - o, nz + o - 2]], i * 0.156, 0.156); }
  m.slab('stone#a58f7c', grown(0.3), 0, 1.4);
  m.slab(white, grown(0.7), 5.5, 0.9);
  m.slab(white, grown(1.5), 12.5, 0.35);
  m.slab(white, grown(1.1), 12.85, 1);
  const names = ['OSH MARKAZI', 'KAFE', 'GULLAR', 'KIYIM', 'SHIRINLIKLAR', 'KITOBLAR', 'CHOY', 'SOVG‘ALAR'];
  const boards: Look[] = ['#1f1d1c', '#7c1f2a', '#274a3a', '#2a3a5c', '#8a5a1f'];
  walls(m, ring, (length, side) => {
    if (length < 5) return;
    const n = Math.max(1, Math.round(length / 5.6)), step = length / n;
    // The balcony in the middle of the front is open.
    const open = side === 2;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step;
      m.pane('lobby', step - 1.9, 3.3, x, 1.45, 0.08, 2, 1);
      if (!open) {
        opening(m, 'bronzeGlazing', white, 3.1, 4.8, x, 6.9);
        for (const s of [-1, 1]) m.box(granite, 0.34, 5.2, 0.34, x + s * (step / 2 - 0.55), 6.5, 0.2);
      } else m.pane('bronzeGlazing', step - 1.2, 4.6, x, 6.6, 0.08, 3, 2);
      for (const s of [-1, 1]) m.box(granite, 0.46, 4, 0.5, x + s * (step / 2 - 0.3), 1.4, 0.3);
      if (side === 0 || side === 4 || side === 13) m.fine(() => { const k = i + side * 3; m.box(boards[k % 5], step - 1.8, 0.72, 0.14, x, 4.72, 0.4); m.sign(names[k % 8], Math.min(step - 2.2, names[k % 8].length * 0.34), 0.44, x, 5.08, 0.49, '#fff3d8', true); });
    }
    m.fine(() => { for (let i = 0; i < length / 0.7; i++) m.box('#ffffff', 0.3, 0.4, 0.5, -length / 2 + 0.35 + i * 0.7, 12.1, 0.3); m.box('#e5dfd0', length, 0.12, 0.2, 0, 11.9, 0.1); });
  });
  const middle = (ring[1][0] + ring[4][0]) / 2, wide = ring[4][0] - ring[1][0];
  m.within(middle, nz, 0, () => {
    m.box(white, wide, 0.9, 1.6, 0, 5.5, -0.5);
    for (let i = 0; i < 4; i++) { const x = (i / 3 - 0.5) * (wide - 2); m.turned(granite, [[0.42, 0], [0.34, 0.3], [0.32, 3], [0.55, 3.9]], x, 1.4, 0.3, 16); m.turned(granite, [[0.4, 0], [0.33, 0.3], [0.31, 4.6], [0.6, 5.7]], x, 6.4, 0, 16); }
    m.fine(() => { for (let i = 0; i < wide / 0.3; i++) m.box(IRON, 0.05, 0.9, 0.05, -wide / 2 + 0.15 + i * 0.3, 6.5, 0.2); m.box(IRON, wide, 0.07, 0.1, 0, 7.4, 0.2); });
    m.box(WARM, wide - 2, 0.05, 0.3, 0, 12.3, -2);
  });
  m.within(0, nz, 0, () => {
    m.sign('ZARAFSHON SAVDO MARKAZI', 21, 1.15, -29.6, 13.36, 1.3, '#c3232b', false);
    m.door = [-26, 0.9];
    for (let i = 0; i < 9; i++) for (const z of i % 2 ? [2.6] : [2.6, 5]) if (Math.abs(-36 + i * 3.4 + 26) > 2) table(m, -36 + i * 3.4, z, 1.4, '#efe4cf', '#7a4f2f', { parasol: z > 3 || i % 2 ? '#e8dcc2' : undefined, chair: 'wicker' });
    for (let i = 0; i < 10; i++) m.shine(-38 + i * 7.6, 3);
  });
  m.within(ex, 24, 90, () => { for (let i = 0; i < 5; i++) m.shine(-18 + i * 9, 3); m.sign('ZARAFSHON RESTORANI', 13, 1, 0, 13.36, 1.3, '#c3232b', false); });
  return m.build();
}

/** Old clay house round a court with vine: plates, baskets and pans on the walls, red cloths, lanterns; the gate of old boards looks at the lane. */
export function caravan() {
  const m = new Model(-1850.5, 2923.6, facing(0.78, 0.63));
  const clay: Look = '#d8b196', light: Look = '#e6c8ae', foot: Look = '#2e2a28', stone: Look = 'stone#9b8f7c', old: Look = '#6b5138';
  const house = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    const [w, d] = [x1 - x0, z1 - z0];
    m.box(clay, w, h, d, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    m.box('#8d8a86', w + 0.7, 0.12, d + 0.7, (x0 + x1) / 2, h + 0.1, (z0 + z1) / 2);
    m.within((x0 + x1) / 2, (z0 + z1) / 2, 0, () => walls(m, block(-w / 2, -d / 2, w / 2, d / 2), length => {
      m.box(foot, length + 0.1, 0.5, 0.12, 0, 0, 0);
      m.fine(() => { for (let i = 0; i < length / 1.1; i++) m.bar(old, [-length / 2 + 0.5 + i * 1.1, h - 0.3, -0.1], [-length / 2 + 0.5 + i * 1.1, h - 0.06, 0.6], 0.07, 0.07, 6); });
      const n = Math.round(length / 4.8);
      for (let i = 0; i < n; i++) for (const y of h > 5 ? [1, 3.7] : [1.1]) { const x = ((i - (n - 1) / 2) * length) / n; m.box(old, 1.5, 1.9, 0.14, x, y - 0.1, 0.02); m.pane(y > 2 ? 'sash' : 'lobby', 1.24, 1.6, x, y + 0.05, 0.12, 2, 2); }
    }));
  };
  house(5.8, -15.3, 15.3, 15.3, 6.2);
  house(-15.3, -15.4, 5.8, -6.1, 4.2);
  house(-15.3, -6.1, -10, 15.3, 4.2);
  m.box(stone, 15.8, 0.06, 21.4, -2.1, 0, 4.6);
  /** Old pans, plates and baskets, as they hang there. */
  const hung = (length: number, y: number, seed: number) => m.fine(() => { for (let i = 0; i < length / 0.62; i++) { const r = 0.14 + ((i * 7 + seed) % 5) * 0.045; m.bar((['#8a6a44', '#b98d4f', '#3a3532', '#a3763f', '#77797a', '#c9a25c'] as Look[])[(i * 5 + seed) % 6], [-length / 2 + 0.4 + i * 0.62, y + ((i * 3 + seed) % 4) * 0.27, 0.03], [-length / 2 + 0.4 + i * 0.62, y + ((i * 3 + seed) % 4) * 0.27, 0.1], r, r * 0.84, 12); } });
  m.within(-2.1, -6.1, 0, () => { hung(13, 2.3, 1); m.box('#b0232c', 2.6, 2.1, 0.06, 4.6, 1.4, 0.06); m.fine(() => { for (let i = 0; i < 9; i++) for (const [r, css] of [[0.3, '#f0e6d2'], [0.22, '#c93a2e'], [0.1, '#26201e']] as [number, Look][]) m.cylinder(css, r, r, 0.02, 3.75 + (i % 3) * 0.85, 0, 0, 12); }); });
  m.within(-10, 4, -90, () => hung(16, 2.1, 3));
  m.within(5.8, 4, 90, () => hung(16, 2.2, 5));
  // The gate: a leaf of grey boards stands open, behind it a door with small panes.
  for (const [x, w] of [[-7.3, 5.4], [3.1, 5.4]]) { m.box(clay, w, 3.5, 0.6, x, 0, 15); m.box(light, w, 0.24, 0.8, x, 3.5, 15); m.box(foot, w, 0.5, 0.7, x, 0, 15); }
  m.within(-2.1, 15.2, 0, () => {
    m.box(old, 5.2, 0.34, 0.5, 0, 3.3, 0);
    m.box('#8f5a33', 1.7, 2.9, 0.12, 0.9, 0.05, -0.3);
    m.pane('lobby', 1.3, 2.3, 0.9, 0.5, -0.22, 3, 4);
    for (const x of [-2.3, -0.2, 2.2]) m.box(old, 0.24, 3.3, 0.3, x, 0, 0);
    m.within(-2.2, 0.2, 52, () => { for (let i = 0; i < 6; i++) m.box(i % 2 ? '#84796b' : '#75695b', 0.32, 3, 0.07, 0.2 + i * 0.33, 0.1); for (const y of [0.6, 1.8, 2.7]) m.box('#4a4038', 2, 0.14, 0.05, 1, y, 0.06); });
    m.sign('Caravan', 2, 0.62, 4, 2.75, 0.14, '#3a2418');
    m.fine(() => { for (let i = 0; i < 40; i++) m.bar('#4c4138', [-2.6 + i * 0.14, 3.64, 0.25 + (i % 3) * 0.08], [-2.62 + i * 0.14, 3.2 + (i % 5) * 0.05, 0.4], 0.012, 0.02, 4); });
    hung(3.4, 1.7, 2);
    // Cart wheels, jugs and a heap of pumpkins.
    for (const [x, turn] of [[-4.6, 12], [5.4, -9]]) m.within(x, 0.55, turn, () => { for (let i = 0; i < 20; i++) { const [a, b] = [i, i + 1].map(k => (k / 20) * Math.PI * 2); m.bar('#7a6144', [Math.cos(a) * 0.72, 0.76 + Math.sin(a) * 0.72, 0], [Math.cos(b) * 0.72, 0.76 + Math.sin(b) * 0.72, 0], 0.06, 0.06, 4); if (i % 2) m.bar('#8a7050', [0, 0.76, 0], [Math.cos(a) * 0.7, 0.76 + Math.sin(a) * 0.7, 0], 0.03, 0.03, 4); } m.bar('#5d4a35', [0, 0.76, -0.14], [0, 0.76, 0.16], 0.14, 0.12, 8); });
    for (let i = 0; i < 7; i++) m.turned((['#d98b3a', '#c9a45a', '#a9622f'] as Look[])[i % 3], [[0.05, 0], [0.19, 0.08], [0.2, 0.2], [0.05, 0.29]], 2.9 + (i % 4) * 0.36, i > 3 ? 0.26 : 0, 0.9 + (i % 2) * 0.24, 9);
    for (const x of [-3.5, 3.9]) { m.turned('#b0633f', [[0.24, 0], [0.5, 0.5], [0.46, 0.95], [0.2, 1.25], [0.28, 1.4]], x, 0, 1.3, 12); lamp(m, x * 1.6, 2.4); }
    m.post(0.2, 1.6, 'talk', -14);
  });
  m.door = [-4.4, -5.4];
  const cloth = '#a51f2b', seat = '#2c2420';
  pergola(m, 14.6, 9.6, -2.1, 8.8, 3.1);
  m.under(() => {
    for (const z of [5.9, 9, 12.1]) for (const x of [-7.4, -4, 0.2, 3.6]) if (x !== -4 || z > 6) table(m, x, z, 0.06, cloth, seat, { top: 'cloth', seats: x > 3 ? 2 : 4 });
    // The red tent at the far end.
    for (const x of [-7.6, -4.2]) table(m, x, -2.6, 0.06, '#f3ece0', '#7a2a22', { top: 'cloth' });
  });
  for (const s of [-1, 1]) m.plate('#b01f2a', [[-5.9, 4.1, -5.9], [-5.9, 4.1, 0.6], [-5.9 + s * 3.9, 2.9, 0.6], [-5.9 + s * 3.9, 2.9, -5.9]]);
  for (const x of [-9.6, -2.2]) for (const z of [0.5, -5.7]) m.bar(old, [x, 0, z], [x + 0.1, 3, z], 0.12, 0.09, 6);
  m.topchan(3.9, 0.6, -90);
  // A plane tree and stone trough.
  m.box('stone#a08a6c', 3.2, 0.5, 2.4, 0.2, 0, -3.4);
  m.box('#5e98a4', 2.7, 0.06, 1.9, 0.2, 0.5, -3.4);
  for (const [a, b] of [[[-9.6, 13.8], [5.2, 4.2]], [[-9.6, 4.2], [5.2, 13.8]], [[-9.6, 0.4], [5.2, 0.4]]] as [XZ, XZ][]) garland(m, [a[0], 3, a[1]], [b[0], 3, b[1]], 14, 0.5);
  m.fine(() => { for (let i = 0; i < 8; i++) m.turned('glow#ffcf7f', [[0.05, 0], [0.19, 0.12], [0.2, 0.26], [0.06, 0.4]], -8 + (i % 4) * 3.7, 2.4, i > 3 ? 11 : 7, 10); });
  return m.build();
}

/** Low house with a wall of wild stone: orange plaster with great dark letters, a slope of red tiles, a place for cars before it. */
export function jumanji() {
  const m = new Model(-2054.8, 1756.6, facing(-0.675, 0.738));
  const rock: Look = 'rock#6d5148', tiles: Look = '#a8453a', orange: Look = '#e08a5c';
  const [w, d] = [12.7, 11.2];
  m.box(orange, w, 3.3, d, 0, 0, -d / 2);
  m.box('#8f8a83', w - 0.6, 0.14, d - 1.6, 0, 3.5, -d / 2 - 0.8);
  walls(m, block(-w / 2, -d, w / 2, 0), (length, side) => {
    m.box(rock, length, side === 2 ? 3.4 : 1, 0.2, 0, 0, 0);
    if (side === 2) return;
    const n = Math.round(length / 3.4);
    for (let i = 0; i < n; i++) opening(m, 'lobby', '#5b2a22', 1.5, 1.6, (i - (n - 1) / 2) * (length / n), 1.3, false);
  });
  // The panel: its lower edge runs in waves.
  const wave = Array.from({ length: 17 }, (_, i): XZ => [-5.2 + (i / 16) * 7.9, 0.92 + Math.sin(i * 0.95) * 0.1 + (i < 3 ? 0.1 * (3 - i) : 0)]);
  m.panel(orange, [...wave, [2.7, 3.02], [-5.2, 3.02]], 0.1, 0, 0, 0.1);
  m.sign('JUMANJI', 5.9, 1.36, -1.25, 2.1, 0.26, '#3a1d14', true);
  m.sign('JUMANJI', 5.9, 1.36, -1.19, 2.07, 0.23, '#8a5a40', true);
  m.box('#1c5f6b', 2.5, 1.35, 0.12, 4.6, 1.15, 0.14);
  m.fine(() => { for (const [r, css] of [[0.56, '#eef0ec'], [0.46, '#f7f4ea'], [0.3, '#6f9a4c'], [0.16, '#d9843c']] as [number, Look][]) m.bar(css, [4.7, 1.82, 0.26], [4.7, 1.82, 0.29 + (0.6 - r) * 0.05], r, r, 18); });
  m.box('#2c5f9e', 0.8, 0.32, 0.05, 5.6, 2.72, 0.14);
  m.sign('BOG‘TEPA KO‘CHASI', 0.74, 0.12, 5.6, 2.88, 0.18, '#ffffff', true);
  const roof = (x0: number, x1: number, z: number) => {
    m.plate(tiles, [[x0, 3.1, z + 1], [x1, 3.1, z + 1], [x1, 4.5, z - 1.5], [x0, 4.5, z - 1.5]]);
    m.plate('#8c382f', [[x0, 3.1, z + 1], [x1, 3.1, z + 1], [x1, 2.94, z + 1], [x0, 2.94, z + 1]]);
    m.box('#5b2a22', x1 - x0, 0.1, 1, (x0 + x1) / 2, 2.92, z + 0.5);
    m.fine(() => { for (let i = 0, n = Math.round((x1 - x0) / 0.27); i < n; i++) m.bar(i % 4 ? '#b24c40' : '#9c3d33', [x0 + 0.13 + i * 0.27, 3.16, z + 1.02], [x0 + 0.13 + i * 0.27, 4.54, z - 1.48], 0.075, 0.075, 5); for (const t of [0.33, 0.66]) m.box('#8c382f', x1 - x0, 0.05, 0.1, (x0 + x1) / 2, 3.17 + t * 1.38, z + 1 - t * 2.5); });
  };
  roof(-w / 2 - 0.4, w / 2 + 0.6, 0);
  m.plate('#8c382f', [[-w / 2 - 0.4, 4.5, -1.5], [w / 2 + 0.6, 4.5, -1.5], [w / 2 + 0.6, 3.6, -2.4], [-w / 2 - 0.4, 3.6, -2.4]]);
  // The way in under a slope of its own, behind lattices, and the glass roof of the court.
  m.within(-w / 2 + 0.1, 1.5, -90, () => {
    m.box('#5b2a22', 3, 2.9, 0.16, 0, 0, 0);
    for (const x of [-1.05, 0, 1.05]) m.pane('lobby', 0.9, x ? 2 : 2.5, x, x ? 0.7 : 0.15, 0.1, 2, x ? 4 : 5);
    m.plate(tiles, [[-1.5, 2.9, 1], [1.5, 2.9, 1], [1.5, 3.7, -0.3], [-1.5, 3.7, -0.3]]);
  });
  m.box('#3d3532', 5.6, 0.5, 4.4, 1, 3.5, -6.4);
  m.gable('blueGlazing', 5.4, 1.2, 4.3, 1, 4, -6.4);
  m.box('stone#b5675c', w, 0.05, 4.7, 0, 0, 2.35);
  for (let i = 0; i < 4; i++) m.box('#e2b93b', 0.1, 0.02, 4.4, -2.4 + i * 2.8, 0.05, 2.5);
  for (let i = 0; i < 3; i++) m.bay(-1 + i * 2.8, 2.45, 180);
  for (let i = 0; i < 4; i++) { m.turned(BULB, [[0.04, 0], [0.11, 0.07], [0.04, 0.16]], -4 + i * 3, 2.76, 0.62, 8); m.shine(-4 + i * 3, 1.4); }
  return m.build();
}

/** House of split red-brown stone with a round tower under a pointed roof; a balcony with a carved board, green parasols before the door. */
export function irishPub() {
  const m = new Model(-212.95, 1265.7, facing(0.74, -0.673));
  const rock: Look = 'rock#a3685a', frame: Look = '#5d3a30', wood: Look = '#8b5a34', tile: Look = '#8f5346', brown: Look = '#7d685c', cream: Look = '#ecd2a4', green: Look = '#1d6a50';
  const [w, d] = [13.4, 13.6];
  m.box(cream, w, 7, d, 0, 0, -d / 2);
  for (const s of [-1, 1]) m.plate(brown, [[-w / 2 - 0.3, 7, s > 0 ? 0.2 : -d - 0.5], [w / 2 + 0.5, 7, s > 0 ? 0.2 : -d - 0.5], [w / 2 - 2, 10.4, -d / 2], [-w / 2 - 0.3, 10.4, -d / 2]]);
  m.plate(brown, [[w / 2 + 0.5, 7, 0.2], [w / 2 + 0.5, 7, -d - 0.5], [w / 2 - 2, 10.4, -d / 2], [w / 2 - 2, 10.4, -d / 2]]);
  m.within(w / 2, -d / 2, -90, () => { m.box('#f4efe4', d, 0.34, 0.5, 0, 6.8, 0.1); m.box(rock, d, 3.3, 0.14, 0, 0, 0); for (const x of [-3.6, 0, 3.6]) { opening(m, 'salon', frame, 1.4, 2.2, x, 0.9); opening(m, 'salon', '#f4efe4', 1.4, 2.2, x, 3.9); } });
  const [left, right] = [-w / 2, 1.8], mid = (left + right) / 2, wide = right - left;
  m.box(rock, wide, 3.5, 0.3, mid, 0, 0.1);
  m.box(frame, 2.8, 2.6, 0.2, left + 2.1, 0.5, 0.2);
  m.pane('lobby', 2.5, 2.3, left + 2.1, 0.65, 0.32, 3, 2);
  m.box(frame, 1.9, 2.9, 0.2, -1.5, 0, 0.2);
  m.pane('lobby', 1.6, 2.6, -1.5, 0.06, 0.32, 2, 2);
  m.box('#3a2018', 1.9, 0.44, 0.2, -1.5, 2.9, 0.3);
  m.sign('Pub', 0.8, 0.34, -1.5, 3.12, 0.42, '#f1e6d4', true);
  m.box('#101214', 1.5, 2.5, 0.2, 1, 0, 0.3);
  m.pane('lobby', 1.3, 2.3, 1, 0.06, 0.42, 2, 1);
  m.within(1, 0.4, 0, () => { m.box('#4a2a20', 2, 0.5, 0.12, 0, 2.72); m.sign('Restaurant', 1.7, 0.36, 0, 2.97, 0.08, '#f1e6d4', true); });
  // The balcony: a board with letters cut in the wood, a wrought rail, a green shade on thin posts.
  m.box(wood, wide + 0.2, 0.14, 1.5, mid, 3.5, 0.75);
  m.box(wood, wide + 0.3, 0.95, 0.16, mid, 3.0, 1.5);
  m.fine(() => { for (const y of [3, 3.83]) m.box('#6f4527', wide + 0.34, 0.12, 0.2, mid, y, 1.52); for (const s of [-1, 1]) for (const k of [-1, 1]) m.bar('#6f4527', [mid + s * (wide / 2 - 1.3), 3.48 - 0.24 * k, 1.6], [mid + s * (wide / 2 - 0.2), 3.48 + 0.24 * k, 1.6], 0.08, 0.05, 4); });
  m.sign('The Irish Pub', 4.9, 0.66, mid, 3.5, 1.6, '#f2dcae', true);
  m.fine(() => {
    for (const y of [4, 4.9]) m.box(IRON, wide + 0.2, 0.05, 0.05, mid, y, 1.5);
    for (let i = 0; i < wide / 0.8; i++) { const x = left + 0.4 + i * 0.8; for (let k = 0; k < 10; k++) { const [a, b] = [k, k + 1].map(j => (j / 10) * Math.PI * 1.7 * (i % 2 ? 1 : -1)); m.bar(IRON, [x + Math.cos(a) * 0.3, 4.44 + Math.sin(a) * 0.34, 1.5], [x + Math.cos(b) * 0.3, 4.44 + Math.sin(b) * 0.34, 1.5], 0.018, 0.018, 4); } m.box(IRON, 0.03, 0.9, 0.03, x + 0.4, 4, 1.5); }
  });
  for (let i = 0; i < 4; i++) m.box(IRON, 0.05, 2.5, 0.05, left + 0.3 + (i * (wide - 0.6)) / 3, 4, 1.45);
  m.box(cream, wide, 3.1, 0.1, mid, 3.6, 0.02);
  opening(m, 'salon', frame, 2.3, 1.9, left + 2.6, 3.8);
  m.box(frame, 1.5, 2.2, 0.1, left + 5.7, 3.62, 0.06);
  m.pane('lobby', 1.3, 2, left + 5.7, 3.64, 0.14, 2, 2);
  for (const x of [left + 0.8, left + 4.3, left + 7.4]) { m.turned(IRON, [[0.05, 0.16], [0.17, 0]], x, 5.1, 0.3, 8); m.turned(BULB, [[0.02, 0], [0.07, 0.05], [0.03, 0.12]], x, 5, 0.3, 6); m.shine(x, 2); }
  m.plate(green, [[left, 6.5, 0.1], [right, 6.5, 0.1], [right, 6.15, 1.7], [left, 6.15, 1.7]]);
  m.plate(green, [[left, 6.15, 1.7], [right, 6.15, 1.7], [right, 5.85, 1.72], [left, 5.85, 1.72]]);
  m.plate(tile, [[left - 0.1, 6.62, 0.7], [right, 6.62, 0.7], [right, 8.2, -1.6], [left - 0.1, 8.2, -1.6]]);
  m.fine(() => { for (let i = 0; i < wide / 0.3; i++) m.bar(tile, [left + 0.1 + i * 0.3, 6.68, 0.72], [left + 0.1 + i * 0.3, 8.24, -1.58], 0.07, 0.07, 5); });
  // The tower.
  const [tx, tz, r] = [4.35, -1.3, 2.95];
  m.cylinder(rock, r, r + 0.06, 9.2, tx, 0, tz, 36);
  m.turned('#f4efe4', [[r + 0.02, 0], [r + 0.55, 0.3], [r + 0.62, 0.7], [r - 0.2, 0.74]], tx, 9, tz, 36);
  m.turned(brown, [[r + 0.66, 0], [0.06, 5.1]], tx, 9.7, tz, 18);
  m.fine(() => { for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; m.bar('#6a574d', [tx + Math.cos(a) * (r + 0.66), 9.72, tz + Math.sin(a) * (r + 0.66)], [tx, 14.8, tz], 0.06, 0.02, 4); } for (let k = 1; k < 9; k++) m.turned('#6a574d', [[(r + 0.7) * (1 - k / 9.4), 0], [(r + 0.66) * (1 - k / 9.4) - 0.05, 0.1]], tx, 9.7 + k * 0.54, tz, 18); });
  m.bar(IRON, [tx, 14.7, tz], [tx, 15.5, tz], 0.05, 0.02, 5);
  // The wall is round and the windows are flat: each sits in a block of stone that comes out of it.
  for (const turn of [24, -24, -74]) m.within(tx, tz, turn, () => { m.panel(frame, arch(2.06, 4.78, 4.5 - 0.75, true), 0.4, 0, 3.1, r - 0.34); opening(m, 'salon', frame, 1.5, 4.5, 0, 3.1, true, r + 0.07); });
  m.within(tx, tz, 62, () => m.pierced('salon', [[-0.9, 5.3], [0.7, 5.3], [0.7, 6.9], [0, 6.7], [-0.6, 6.1]], [], r + 0.14, 0));
  m.fine(() => { m.bar(IRON, [tx - 1.1, 7.9, tz + r - 0.4], [tx - 1.1, 7.9, tz + r + 1.3], 0.04, 0.04, 5); m.bar(IRON, [tx - 1.1, 7.2, tz + r - 0.2], [tx - 1.1, 7.9, tz + r + 1.1], 0.03, 0.03, 5); m.box('#4a3324', 0.08, 1.5, 0.9, tx - 1.1, 6.1, tz + r + 0.7); m.bar('#8a5a33', [tx - 1.1, 5.7, tz + r + 0.3], [tx - 1.1, 5.7, tz + r + 1.15], 0.3, 0.3, 12); });
  // Before the door: a fence of green cloth, tables and parasols.
  m.door = [-1.5, 0.8];
  for (const [i, x] of [-5, -2, 1, 4].entries()) table(m, x, 3.3, 0, '#5a3a26', '#3a2a20', { parasol: i % 2 ? undefined : '#1d6a50' });
  for (let i = 0; i < 6; i++) if (i !== 2) { const x = -5.7 + i * 2.15; m.box('#14523c', 2, 0.86, 0.06, x, 0.12, 5.1); if (i % 2) m.sign('Irish Pub', 1, 0.3, x, 0.6, 5.15, '#ffffff', true); for (const s of [-1, 1]) m.box(IRON, 0.05, 1.05, 0.05, x + s, 0, 5.1); }
  return m.build();
}

/**
 * Pavilion with round ends under bronze ribs, and along its eastern part a glass veranda with the dairy behind the panes.
 * The other end of the same house is Broccoli Park. A cart with churns, hay and lamps stands by the door.
 */
export function syrovarnya() {
  const m = new Model(509, -59.2, facing(0.7, -0.71));
  const metal: Look = 'shine#4a3328', dark: Look = 'shine#26211f';
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const plan = at([[472.9, -74.9], [477.1, -56.2], [479, -47.7], [480, -45.8], [481.3, -44.4], [483, -43.6], [485.5, -43.1], [509.5, -42.2], [509.9, -52], [509, -53.6], [502.1, -59.7], [499.2, -60.8], [497.4, -60.8], [492.7, -59.7], [495.4, -61.7], [497, -64.1], [497.7, -67], [496.5, -72.7], [494.7, -74.6], [484.9, -83.2], [483, -84.3], [480.6, -84.6], [478, -84.1], [475.6, -82.6], [474.2, -80.9], [473.2, -78.4]]);
  m.slab('#1d1a19', plan, 0, 7.8);
  m.slab('#8a8279', plan, 7.8, 0.12);
  m.within(-4, -14, 0, () => onRoof(m, 16, 20, 7.92));
  walls(m, plan, length => {
    m.pane('lobby', length, 4, 0, 0.2, 0.07, Math.max(1, Math.round(length / 1.5)), 2);
    m.box(metal, length + 0.24, 3.2, 0.5, 0, 4.2, 0.16);
    m.box(BULB, length, 0.05, 0.08, 0, 4.14, 0.5);
    m.box(dark, length + 0.3, 0.3, 0.8, 0, 7.5, 0.16);
    m.fine(() => { for (let i = 0; i < length / 0.42; i++) m.box(i % 9 === 4 ? '#5f8a5a' : i % 7 === 2 ? '#7a4f9a' : '#2c1e17', 0.07, 3.2, 0.09, -length / 2 + 0.21 + i * 0.42, 4.2, 0.44); });
  });
  const veranda = at([[477.1, -56.2], [473.6, -55.4], [475.5, -46.9], [476.3, -44.9], [477.1, -43.4], [478.6, -41.7], [480.4, -40.4], [482.5, -39.6], [485.3, -39.3], [513.3, -38.1], [513.8, -51.8], [513.6, -54], [513.2, -55], [512.2, -56.4], [511, -57.6], [505, -62.9], [502.1, -59.7], [509, -53.6], [509.9, -52], [509.5, -42.2], [485.5, -43.1], [483, -43.6], [481.3, -44.4], [480, -45.8], [479, -47.7]]);
  m.slab(dark, veranda, 3.5, 0.3);
  m.slab('stone#8f8377', veranda, 0, 0.16);
  walls(m, veranda, (length, side) => {
    if (side > 15 || side === 0) return;
    const n = Math.max(1, Math.round(length / 2.6));
    m.pane(length > 9 ? 'drapes' : 'lobby', length, 3.3, 0, 0.16, -0.06, n, 1);
    for (let i = 0; i <= n; i++) m.box(dark, 0.14, 3.4, 0.14, (i / n - 0.5) * length, 0.1, 0);
    m.box(dark, length + 0.2, 0.5, 0.5, 0, 3.4, 0.1);
    // The long southern side looks at the trees: curtains and boxes with herbs.
    if (length > 9) m.fine(() => { for (let i = 0; i < n * 3; i++) m.turned(i % 2 ? 'leaf#5f7d43' : 'leaf#7f9c4c', [[0.1, 0], [0.22, 0.2], [0, 0.5]], ((i + 0.5) / (n * 3) - 0.5) * length, 0.5, 0.4, 6); m.box('#6a5444', length - 0.4, 0.5, 0.44, 0, 0.05, 0.4); });
  });
  m.within(-0.6, 0.3, 0, () => {
    m.box(metal, 10.6, 2.5, 0.4, 0, 3.8, -0.9);
    m.sign('СЫРОВАРНЯ', 8.8, 1.45, 0, 5.4, -0.66, '#ffffff', true);
    m.sign('РЕСТОРАН • СЫРНАЯ ЛАВКА', 7.4, 0.46, 0, 4.3, -0.66, '#ffffff', true);
    m.box(dark, 11, 0.22, 1.7, 0, 3.66, 0.3);
    // Curtains on the left, the door, white light of the dairy on the right.
    m.pane('drapes', 3.6, 3.2, -3, 0.2, 0.05, 3, 1);
    m.box('#0f0e0d', 2, 3.2, 0.2, 0, 0.16, -0.1);
    m.pane('lobby', 1.7, 3, 0, 0.2, 0.06, 2, 1);
    m.box('glow#f1f6f4', 3.3, 1.7, 0.06, 2.9, 1.4, 0);
    m.box('#d9d3c4', 3.4, 1, 0.14, 2.9, 0.3, 0.02);
    m.fine(() => { for (const x of [1.3, 2.9, 4.5]) m.box(dark, 0.08, 1.8, 0.1, x, 1.35, 0.06); for (const [x, h] of [[1.9, 0.5], [2.5, 0.34], [3.5, 0.6], [4, 0.4]]) m.cylinder('shine#b9c0c2', 0.2, 0.2, h, x, 1.42, 0.1, 10); });
    for (let i = 0; i < 2; i++) m.box('stone#9c8f80', 3.4, 0.16, 1.1 - i * 0.5, 0, i * 0.16 - 0.16, 1);
    m.within(3.6, 2.4, -14, () => {
      m.box('#a8743f', 2.6, 0.16, 1.2, 0, 0.62);
      for (const s of [-1, 1]) { m.box('#b98249', 2.6, 0.5, 0.08, 0, 0.78, s * 0.56); for (const k of [-0.85, 0.85]) m.bar('#7d4c2a', [k, 0.42, s * 0.64], [k, 0.42, s * 0.74], 0.42, 0.42, 14); }
      for (let i = 0; i < 5; i++) m.turned('shine#aeb6b8', [[0.2, 0], [0.21, 0.42], [0.11, 0.54], [0.15, 0.64]], -0.95 + i * 0.48, 0.8 + (i % 2) * 0.16, i % 2 ? 0.16 : -0.2, 10);
      for (let i = 0; i < 9; i++) m.turned(i % 2 ? '#d9b455' : '#c99f3f', [[0.16, 0], [0.34, 0.14], [0, 0.34]], -1.1 + (i % 5) * 0.55, i > 4 ? 0 : 0.78, i > 4 ? 0.95 : 0.3, 7);
    });
    for (const [x, z] of [[-2.1, 1.3], [1.7, 1.5], [5.4, 1.4]]) { m.turned('#b5623f', [[0.16, 0], [0.24, 0.36], [0.22, 0.36]], x, 0, z, 10); m.turned('leaf#4f7a35', [[0.2, 0.3], [0.34, 0.5], [0, 0.82]], x, 0, z, 8); }
    garland(m, [2.2, 1.3, 2.9], [5, 1.5, 2.2], 12, 0.16);
    garland(m, [-3.4, 0.9, 1.4], [-1.9, 1.1, 1.9], 6, 0.1);
    for (const x of [-4, 0, 4]) m.shine(x, 2);
  });
  m.city([496, -78], [0.7, -0.71], () => m.sign('BROCCOLI PARK', 7, 0.9, 0, 6.3, 0.2, '#8fd36a', true));
  // Summer tables along the eastern side.
  m.city([513.5, -45.5], [1, 0.03], () => {
    m.door = [4.4, 0.7];
    for (let i = 0; i < 4; i++) table(m, -5 + i * 3.2, 2.1, 0, '#b98a5c', '#e3d9c4', { chair: 'wicker', parasol: i % 2 ? '#e9e2d2' : undefined });
    for (const x of [-4, 3]) m.shine(x, 2);
  });
  return m.build();
}

/** House in the manner of old Tbilisi: patterned brick, a closed balcony on slanting props, an open gallery beside it. */
export function georgianYard() {
  const m = new Model(-1745.1, 3006.8, facing(-0.892, 0.452));
  const [w, d] = [22.2, 14.4];
  const floor = 3.5;
  m.box('bricks#c08d5c', w, 7, d);
  walls(m, block(-w / 2, -d / 2, w / 2, d / 2), (length, side) => {
    if (side === 2) return;
    for (let i = 0, n = Math.round(length / 4); i < n; i++) for (const y of [1, 4.5]) opening(m, 'sash', DARK_WOOD, 1.2, 1.9, ((i - (n - 1) / 2) * length) / n, y);
  });
  // Low roof of red tiles.
  const [a, b] = [w / 2 + 1, d / 2 + 1.6];
  for (const s of [-1, 1]) m.plate('#a14f38', [[-a, 6.9, s * b], [a, 6.9, s * b], [a - 5, 9.6, 0], [5 - a, 9.6, 0]]);
  for (const s of [-1, 1]) m.plate('#a14f38', [[s * a, 6.9, -b], [s * a, 6.9, b], [s * (a - 5), 9.6, 0], [s * (a - 5), 9.6, 0]]);
  m.within(0, d / 2, 0, () => {
    m.fine(() => { for (let r = 0; r < 26; r++) for (let i = 0; i < 38; i++) { const x = -w / 2 + 0.4 + i * 0.58; if ((r % 4 < 2) === ((i + (r >> 2)) % 3 === 0) && ![-9.8, -6.6, -3.4, 1.2].some(a => Math.abs(x - a) < 1.05)) m.box('bricks#dcae76', 0.42, 0.09, 0.1, x, 0.5 + r * 0.12, 0.04); } });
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
    m.fine(() => { for (let i = 0; i < 150; i++) { const x = -11.4 + ((i * 0.618) % 1) * 12.4, l = 0.5 + ((i * 7) % 5) * 0.22, z = 2.1 + (i % 3) * 0.05; for (let k = 0; k < 4; k++) { const y = floor + 0.2 - (l * k) / 3, u = x + Math.sin(i + k * 2) * 0.12; m.plate((['leaf#5d7c38', 'leaf#75923f', 'leaf#4b6a2f', 'leaf#9c4a31'] as Look[])[(i + k) % 4], [[u, y, z], [u + 0.13, y + 0.05, z + 0.05], [u + 0.2, y - 0.1, z + 0.03], [u + 0.06, y - 0.17, z]]); } } });
    board(m, 'ГРУЗИНСКИЙ ДВОРИК', 6.4, 0.62, -5.1, 6.15, 2.16, '#23405f', '#f3dfae');
    m.door = [1.2, 0.8];
    for (let i = 0; i < 6; i++) table(m, -10 + i * 3.6, 4, 0, '#7d4c2a', '#4a2f1f');
    for (let i = 0; i < 5; i++) m.shine(-10 + i * 5, 2.6);
    garland(m, [-11.6, 6.4, 2.2], [4, 3.2, 6], 16, 0.6);
    garland(m, [9, 6.4, 2.9], [-6, 3.2, 6], 16, 0.6);
    for (const x of [-6, 4]) m.box(WOOD, 0.14, 3.2, 0.14, x, 0, 6);
    for (const x of [8.8, 10.4]) { m.bar('#8a5a33', [x, 0.5, 2.6], [x, 0.5, 3.5], 0.42, 0.42, 12); for (const z of [2.75, 3.35]) m.bar('#3a3a3a', [x, 0.5, z], [x, 0.5, z + 0.06], 0.44, 0.44, 12); }
  });
  return m.build();
}

/** Ground floor of a tall house: red granite with dark courses, a round blue sign on the corner, a terrace under folding white cloth. */
export function gosht() {
  const m = new Model(-939.15, 1486.05, facing(-0.834, -0.552));
  const granite: Look = 'stone#8d4434', dark: Look = '#17181a', pale: Look = 'stone#d8c5bb', steel: Look = 'shine#b9bec2';
  const pier = (x: number, w: number) => { m.box(granite, w, 4.7, 0.7, x, 0, 0.35); m.fine(() => { for (let i = 0; i < 5; i++) m.box(dark, w + 0.04, 0.16, 0.74, x, 0.7 + i * 0.85, 0.35); }); };
  const fascia = (w: number) => { m.box(pale, w, 1.7, 0.9, 0, 4.7, 0.35); m.box(dark, w + 0.04, 0.24, 0.94, 0, 5.1, 0.35); m.box(dark, w + 0.1, 0.16, 1.3, 0, 4.6, 0.5); };
  fascia(9.9);
  for (const s of [-1, 1]) pier(s * 3.5, 2.8);
  m.box(dark, 4.3, 4.6, 0.3, 0, 0, 0.1);
  m.pane('lobby', 4, 1.4, 0, 3.1, 0.28, 3, 1);
  for (const x of [-1.55, 1.55]) m.pane('lobby', 0.8, 3, x, 0.05, 0.28, 1, 1);
  m.pane('lobby', 2, 2.9, 0, 0.05, 0.32, 2, 1);
  for (const x of [-0.12, 0.12]) m.bar(steel, [x, 0.8, 0.42], [x, 2, 0.42], 0.025, 0.025, 6);
  // Glass over the door on rods.
  m.plate('#bcd3da', [[-4.6, 5, 0.9], [2.6, 5, 0.9], [2.6, 4.86, 2.5], [-4.6, 4.86, 2.5]]);
  m.fine(() => { for (let i = 0; i < 5; i++) m.bar(steel, [-4.3 + i * 1.6, 6.3, 0.8], [-4.3 + i * 1.6, 4.95, 2.1], 0.025, 0.025, 5); });
  m.within(3.5, 0.9, 0, () => { m.bar('#1f5a80', [0, 5.5, 0], [0, 5.5, 0.2], 1.02, 1.02, 28); m.bar('#e9edf0', [0, 5.5, 0.18], [0, 5.5, 0.21], 0.9, 0.9, 28); m.bar('#1f5a80', [0, 5.5, 0.2], [0, 5.5, 0.23], 0.86, 0.86, 28); m.sign('GŌSHT', 1.3, 0.5, 0, 5.5, 0.26, '#ffffff', true); });
  for (const s of [-1, 1]) { m.box('#1e1d1c', 0.9, 0.62, 0.9, s * 2.9, 0, 1.6); m.bar('#6a4f38', [s * 2.9, 0.6, 1.6], [s * 2.9, 1.9, 1.6], 0.05, 0.05, 6); m.turned('leaf#3d7a34', [[0.2, 0], [0.72, 0.3], [0.8, 0.75], [0.56, 1.2], [0, 1.4]], s * 2.9, 1.7, 1.6, 14); }
  m.post(1.9, 1.5, 'phone', -10);
  for (const s of [-1, 1]) m.shine(s * 2, 2);
  // Along the street.
  m.city([-938.6, 1506.8], [-0.983, 0.185], () => {
    fascia(33.6);
    const n = 7, step = 33.6 / n;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * step; m.box(dark, step - 1.1, 4.6, 0.2, x, 0, 0.1); m.pane('lobby', step - 1.4, 4, x, 0.5, 0.24, 3, 2); }
    for (let i = 0; i <= n; i++) pier((i - n / 2) * step, 1.2);
    m.box('stone#b9bab8', 33.6, 0.06, 7, 0, 0, 3.5);
    // White cloth hangs in folds between dark beams.
    const out = 6.2, beams = 8;
    m.box(dark, 33.4, 0.3, 0.22, 0, 3.5, out + 0.4);
    for (let i = 0; i <= beams; i++) { const x = (i - beams / 2) * 4.1; m.bar(dark, [x, 4.5, 0.6], [x, 3.7, out + 0.4], 0.1, 0.1, 4); if (i % 2 === 0) m.box(dark, 0.16, 3.6, 0.16, x, 0, out + 0.4); }
    for (let i = 0; i < 11; i++) {
      const at = (k: number): [number, number] => [0.7 + k * 0.53, 4.42 - k * 0.068];
      const [[a, ya], [b, yb]] = [at(i), at(i + 1)];
      for (const [p, q, yp, yq] of [[a, (a + b) / 2, ya, (ya + yb) / 2 - 0.3], [(a + b) / 2, b, (ya + yb) / 2 - 0.3, yb]]) m.plate('#f1efe9', [[-16.3, yp, p], [16.3, yp, p], [16.3, yq, q], [-16.3, yq, q]]);
    }
    m.door = [-13, 1];
    m.under(() => { for (let i = 0; i < 9; i++) for (const z of [2.6, 5]) if (i || z > 3) table(m, -13.4 + i * 3.35, z, 0.06, '#8a6545', '#a98a66', { chair: 'wicker' }); });
    for (let i = 0; i < 5; i++) m.shine(-13 + i * 6.5, 3.4);
    m.fine(() => { for (let i = 0; i < 40; i++) m.turned(BULB, [[0.02, 0], [0.05, 0.04], [0, 0.09]], -16 + i * 0.82, 3.42, out + 0.4, 5); });
  });
  return m.build();
}

/** Veranda on the ground floor: a cream band with the name by hand, dark blue frames, folded glass doors, cream walls with sconces inside. */
export function ogniTashkenta() {
  const m = new Model(-598.1, 168.5, facing(-0.303, 0.953));
  const blue: Look = '#1b2b3d', cream: Look = '#f1ecdc', wall: Look = '#efdcb0';
  const [w, deep] = [14.6, 2.8];
  m.box(wall, w, 3.5, 0.2, 0, 0, 0.1);
  m.box(cream, w + 0.2, 1.75, deep + 0.3, 0, 3.5, deep / 2);
  m.box(blue, w + 0.3, 0.34, deep + 0.5, 0, 3.24, deep / 2);
  m.box('stone#a29a8c', w + 0.4, 0.12, deep + 1.6, 0, 0, (deep + 1.6) / 2);
  m.sign('Огни Ташкента', 7.4, 1.1, 0, 4.6, deep + 0.33, '#2b2770', 'hand');
  m.sign('кафе - ресторан', 3.9, 0.36, 0, 3.86, deep + 0.33, '#2b2770', true);
  m.fine(() => { for (let i = 0; i < 8; i++) { const x = -w / 2 + 1 + i * 1.8; m.box(BULB, 0.3, 0.04, 0.2, x, 3.2, deep - 0.4); } });
  for (let i = 0; i < 4; i++) m.shine(-5.4 + i * 3.6, deep);
  for (const [i, x] of [-7.2, -4.5, -1.75, 1.75, 4.5, 7.2].entries()) { m.box(blue, 0.26, 3.3, 0.3, x, 0, deep - 0.1); if (i !== 2 && i < 5) m.box(blue, 2.6, 0.12, 0.12, x + 1.36, 2.4, deep - 0.1); }
  for (const s of [-1, 1]) m.within(s * w / 2, deep / 2, s * -90, () => { m.box(blue, deep, 0.2, 0.1, 0, 0.9); m.pane('lobby', deep - 0.2, 2.2, 0, 1, 0.06, 2, 1); });
  // The folded doors, the bright bar behind them.
  for (const s of [-1, 1]) m.within(s * 1.6, deep, s * -72, () => { m.box(blue, 1.15, 3, 0.07, s * -0.56, 0.1); m.pane('lobby', 0.95, 2.7, s * -0.56, 0.25, 0.05, 1, 1); });
  m.box('#3a3430', 2.3, 2.8, 0.1, 0, 0.1, 0.2);
  m.pane('lobby', 2, 2.5, 0, 0.3, 0.27, 3, 3);
  m.box('glow#ffe3b0', 1.9, 0.5, 0.06, 0, 1.6, 0.3);
  for (const s of [-1, 1]) {
    m.pane('lobby', 2.4, 1.6, s * 4.6, 0.95, 0.24, 3, 1);
    m.box('#d9c08c', 2.6, 0.34, 0.2, s * 4.6, 2.35, 0.3);
    for (const x of [2.5, 6.7]) { m.turned('glow#ffe6b8', [[0.05, 0], [0.13, 0.05], [0.09, 0.24]], s * x, 2, 0.34, 8); m.box('#6a5638', 0.05, 0.2, 0.14, s * x, 1.86, 0.26); }
    for (const x of [3.1, 5.9]) { m.box(cream, 2.3, 0.72, 0.46, s * x, 0.12, deep + 0.3); m.fine(() => { for (let i = 0; i < 9; i++) m.turned((['leaf#3c5a33', 'leaf#6f4450', 'leaf#4f7238'] as Look[])[i % 3], [[0.1, 0], [0.2, 0.16], [0.12, 0.42], [0, 0.56]], s * x - 0.95 + i * 0.24, 0.8, deep + 0.3, 6); }); }
    m.turned('leaf#35502f', [[0.3, 0], [0.62, 0.3], [0.5, 0.8], [0, 1]], s * 3.2, 0, deep + 1.9, 12);
  }
  m.door = [0, 0.6];
  m.under(() => { for (const x of [-5.9, -3.3, 3.3, 5.9]) table(m, x, 1.5, 0.12, '#e9dfc8', '#e8e2d2', { seats: 2, top: 'round', chair: 'wicker' }); });
  return m.build();
}

/** Arcade of pale stone: burgundy bands over the doors, lattices in the piers, red parasols among shrubs in latticed boxes. */
export function afsona() {
  const m = new Model(-2883.9, -441.1, facing(0.996, 0.089));
  const stone: Look = 'stone#efe3c9', red: Look = '#8f2030', grey: Look = '#4b5258';
  const w = 15.8;
  m.box(stone, w, 4.5, 0.5, 0, 0, 0.25);
  m.box(stone, w + 0.4, 1, 1.9, 0, 4.4, 0.8);
  m.box('#f6eddb', w + 0.8, 0.28, 2.3, 0, 5.4, 0.9);
  m.box('#d8a878', w, 0.06, 1.5, 0, 4.34, 0.9);
  for (let i = 0; i < 9; i++) m.box('glow#fff1d4', 0.13, 0.03, 0.13, -7 + i * 1.75, 4.31, 1.2);
  for (const [x, b] of [[-6.2, 2.5], [-3.1, 2.5], [0.2, 2.7]]) {
    m.box(grey, b + 0.1, 3.3, 0.1, x, 0.05, 0.5);
    m.pane('lobby', b - 0.1, 3.2, x, 0.1, 0.57, x > 0 ? 3 : 2, 1);
    m.box(red, b, 0.8, 0.2, x, 3.3, 0.56);
    for (const s of [-1, 1]) m.box(stone, 0.5, 4.3, 0.3, x + s * (b / 2 + 0.28), 0, 0.5);
  }
  m.sign('AFSONA', 1.7, 0.36, 0.2, 3.58, 0.68, '#ffffff', true);
  m.fine(() => { for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; m.bar('#ffffff', [0.2 + Math.cos(a) * 0.04, 3.93 + Math.sin(a) * 0.04, 0.68], [0.2 + Math.cos(a) * 0.17, 3.93 + Math.sin(a) * 0.17, 0.68], 0.05, 0.05, 4); } });
  // The pier with its lattice, then an arch between round pillars.
  for (const [x, b] of [[3, 1.9], [7.5, 0.9]]) { m.box(stone, b, 4.4, 1.1, x, 0, 0.7); m.box('#f6eddb', b + 0.4, 0.4, 1.5, x, 4.1, 0.7); m.box('#f6eddb', b + 0.3, 0.3, 1.3, x, 0, 0.7); }
  m.fine(() => m.pierced('lattice', block(2.3, 0.7, 3.7, 3.7), [], 1.28, 0));
  m.pierced(stone, block(3.9, 0, 7.1, 4.4), [moved(arch(2.5, 3.9, 2.65, true), 5.5, 0.02)], 0.95, 0.5);
  m.pane('lobby', 2.5, 2.8, 5.5, 0.05, 0.58, 2, 1);
  m.pierced(red, moved(arch(2.5, 1.2, 0.02, true), 5.5, 2.74), [], 0.62, 0);
  for (const s of [-1, 1]) m.turned('#f2e7d0', [[0.2, 0], [0.24, 0.1], [0.17, 0.2], [0.15, 2.4], [0.25, 2.66]], 5.5 + s * 1.36, 0, 1.1, 12);
  m.box('stone#bdb9b0', w, 0.05, 6.2, 0, 0, 3.2);
  m.door = [0.2, 1];
  for (const [i, x] of [-6.4, -3.2, 2.9, 6.1].entries()) for (const z of [3, 5.4]) table(m, x, z, 0.05, '#c98f4e', '#f2f1ec', { chair: 'iron', parasol: (i + z) % 2 > 0.5 || z < 4 ? '#c3202b' : undefined });
  for (const x of [-7.2, -4.8, -2.4, 2.4, 4.8, 7.2]) {
    m.box('#ece9e1', 1.9, 0.8, 0.62, x, 0.08, 7);
    m.fine(() => { m.pierced('lattice', block(x - 0.9, 0.12, x + 0.9, 0.84), [], 7.34, 0); for (let i = 0; i < 6; i++) m.turned((['leaf#7f9c2f', 'leaf#c9a52f', 'leaf#a9562a', 'leaf#5f8f34'] as Look[])[(i * 3 + Math.round(x)) & 3], [[0.14, 0], [0.24, 0.24], [0.15, 0.6], [0, 0.8 + (i % 3) * 0.16]], x - 0.72 + i * 0.29, 0.82, 7, 7); });
  }
  for (let i = 0; i < 3; i++) m.shine(-5 + i * 5, 2.6);
  return m.build();
}

/** Terrace on the roof of the Hyatt: a white parapet with pierced stars, dark wicker chairs, yuccas in bronze tubs. The whole centre lies below. */
export function sette() {
  const m = new Model(-106.6, -543, facing(0.953, 0.302));
  const white: Look = '#f3f1ea', bronze: Look = 'shine#6e5138', floor = 26.95;
  const [w, d] = [49, 14.6];
  m.within(0, 0, 0, () => {
    m.box('stone#d6ccb8', w, 0.1, d);
    m.box('#3d4046', w, 0.02, 0.42, 0, 0.1, d / 2 - 2.5);
    const parapet = (length: number) => { m.box(white, length, 0.34, 0.34, 0, 0, 0); m.box(white, length, 0.18, 0.46, 0, 1.08, 0); for (let i = 0, n = Math.round(length / 2.6); i <= n; i++) m.box(white, 0.4, 1.14, 0.38, (i / n - 0.5) * (length - 0.4), 0, 0); m.pierced('lattice', block(-length / 2, 0.34, length / 2, 1.08), [], 0.02, 0); m.pierced('lattice', block(-length / 2, 0.34, length / 2, 1.08), [], -0.1, 0); };
    m.within(0, d / 2 - 0.3, 0, () => parapet(w));
    for (const s of [-1, 1]) m.within(s * (w / 2 - 0.3), 0, 90, () => parapet(d));
    // Kitchen and bar at the back under a light awning.
    m.box(white, 17, 3.1, 3.6, 0, 0, -d / 2 + 1.8);
    m.pane('lobby', 15.6, 2.4, 0, 0.3, -d / 2 + 3.64, 9, 1);
    m.plate('#efe6d2', [[-9, 3.1, -d / 2 + 3.5], [9, 3.1, -d / 2 + 3.5], [9, 2.6, -d / 2 + 6.3], [-9, 2.6, -d / 2 + 6.3]]);
    m.box(WARM, 15, 0.05, 0.2, 0, 2.86, -d / 2 + 3.8);
    m.sign('SETTE', 3.4, 0.8, 0, 2.68, -d / 2 + 3.7, '#8a5a2f', true);
    m.door = [0, -d / 2 + 4.4];
    for (let i = 0; i < 12; i++) { const x = -21.4 + i * 3.9; table(m, x, d / 2 - 1.5, 0.1, '#1f1d1c', '#2b2624', { seats: 2, top: 'round', chair: 'wicker' }); if (Math.abs(x) > 9.5 || i % 2) table(m, x + 1.6, 1.3, 0.1, '#1f1d1c', '#2b2624', { chair: 'wicker', parasol: Math.abs(x) > 9.5 ? '#f1ead8' : undefined }); }
    for (let i = 0; i < 6; i++) { const x = -19.5 + i * 7.8; m.turned(bronze, [[0.34, 0], [0.56, 0.5], [0.58, 1], [0.46, 1.2], [0.4, 1.2]], x, 0.1, d / 2 - 3.4, 18); m.fine(() => { for (let k = 0; k < 22; k++) { const a = k * 2.4, l = 0.7 + (k % 4) * 0.1, up = 1.2 + (k / 22) * 0.9; m.bar(k % 3 ? 'leaf#8d9f7c' : 'leaf#6f8560', [x, 1.25, d / 2 - 3.4], [x + Math.cos(a) * l, up + 0.5, d / 2 - 3.4 + Math.sin(a) * l], 0.035, 0.005, 4); } }); }
    for (const s of [-1, 1]) { m.box('stone#cdbfa6', 6, 0.7, 0.9, s * 17, 0.1, -d / 2 + 0.9); for (let i = 0; i < 9; i++) m.turned('leaf#3f6a35', [[0.2, 0], [0.34, 0.3], [0.2, 0.8], [0, 1.1]], s * 17 - 2.6 + i * 0.65, 0.75, -d / 2 + 0.9, 8); }
    for (let i = 0; i < 7; i++) m.box('glow#ffdfae', 0.2, 0.24, 0.2, -21 + i * 7, 0.1, d / 2 - 0.75);
  }, floor);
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
  m.door = [0, 0.9];
  for (const s of [-1, 1]) { table(m, s * 4, 2.6, 0, '#e8e4d8', '#6d7276'); m.box(BULB, 0.24, 0.24, 0.24, s * 5.6, 3.3, 0.6); }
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
  for (const x of [-6.2, 6.2]) m.topchan(x, 3.8);
  for (const x of [-2.6, 2.6]) table(m, x, 3.6, 0, '#a8323a', '#4a2f1f', { top: 'cloth' });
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
    for (const x of [4, 7]) table(m, s * x, 2.9, 0, '#d8b98a', '#c79f63', { chair: 'wicker' });
    m.shine(s * 4, 2);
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


/** A front on a house that stays: no house of the map gives way, only trees and small things before it. */
const front = (x: number, z: number, [fx, fz]: XZ, w: number, deep: number): Pick<Landmark, 'face' | 'clear' | 'open' | 'close' | 'fronts'> => ({
  face: [fx, fz],
  fronts: [[x, z, w / 2]],
  clear: [[x, z, 0]],
  open: [-0.3, 0, 0.3].map(k => [x + fx * (deep / 2 + 1) - fz * k * w, z + fz * (deep / 2 + 1) + fx * k * w, Math.max(deep / 2 + 1, w * 0.2)]),
  close: { within: 700, c: '', rc: '' },
});
const near = (c: string, rc: string, h?: number): Landmark['close'] => ({ within: 900, c, rc, h });

// Sources stand in docs/venues.md: where it is, how it looks, and that it is open now.
export const RESTAURANTS: Landmark[] = [
  { name: 'Кафе «Голубые купола»', face: [0.96, 0.28], about: 'Открыто в 1970 году, архитектор Вили Муратов, художник Александр Кедрин. Здесь оно такое, каким было до лета 2026 года, когда с двух куполов сняли мозаику.', sources: ['https://tashkent.uz/en/city/interesting-places/110', 'https://www.gazeta.uz/ru/2026/07/21/blue-domes/'], hours: [11, 23], clear: [[-1064.7, 506.9, 17], [-1050, 516, 13], [-1056, 494, 12]], build: blueDomes },
  { name: 'Музей плова', face: [-0.27, -0.96], about: 'Ресторан и музей плова на берегу Салара: ворота из грубого кирпича, вдоль воды терраса на резных колоннах.', sources: ['https://www.afisha.uz/ru/places/muzey-plova', 'https://www.afisha.uz/ru/tourism/2026/11/12/tashkent-restaurants'], hours: [11, 26], clear: [[2726.2, -2241.8, 9]], open: [[2720.6, -2261.6, 8], [2741, -2247, 9]], build: plovMuseum },
  { name: 'Центр плова Besh Qozon', face: [-0.01, -1], about: 'Самый известный плов города у подножия телебашни. Готовят на виду в больших казанах. Наружной фотографии не нашлось: дом построен по рисунку на его знаке.', sources: ['https://www.afisha.uz/ru/places/besh-qozon-1', 'https://www.travel-bliss.uz/blog/tashkent-restaurant-guide'], hours: [9, 18], clear: [[443, -4018, 6], [478, -4045, 6], [507, -4029, 5]], open: [[420, -4046, 9], [436, -4052, 9], [455, -4056, 7], [475, -4058, 6]], build: beshQozon },
  { name: 'Ресторан Caravan', face: [0.78, 0.63], about: 'Один из первых ресторанов узбекской кухни в городе: старый дом с двором под виноградом, на стенах блюда и корзины.', sources: ['https://www.afisha.uz/ru/places/caravan', 'https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/caravan-main.htm'], hours: [11, 26], clear: [[-1849.8, 2922.4, 5]], open: [[-1846, 2930, 9], [-1838, 2934, 7]], close: near('#d8b196', '#8d8a86', 52), build: caravan },
  { name: 'Кафе «Уголок»', face: [0.35, -0.94], about: 'Кафе на углу Бродвея и сквера, 1964 год, архитектор Нузет Заидов. Жёлтый кирпич, широкий карниз на круглых колоннах, арочные окна.', sources: ['https://tashkent.uz/en/city/interesting-places/99', 'https://www.afisha.uz/ru/places/ugolok'], hours: [11, 22], since: 1964, clear: [[-107.5, -157, 3]], open: [[-98, -176, 7], [-109, -180, 7], [-85, -158, 6]], close: near('#cba25f', '#8d8a84', 101), build: ugolok },
  { name: 'Ресторан «Зарафшан»', face: [0.35, -0.94], about: 'Построен в 1974 году, архитекторы Спивак, Синег и Меметов. Внутри рестораны, кафе и магазины, в обед здесь плов.', sources: ['https://tashkent.uz/en/city/interesting-places/78', 'https://www.afisha.uz/ru/places/zarafshon'], hours: [9, 23], clear: [[-521, -110, 9], [-500, -120, 4], [-489, -133, 3]], open: [[-462, -138, 9], [-478, -146, 7], [-497, -152, 7], [-515, -158, 7], [-454, -118, 8], [-462, -95, 7], [-470, -74, 7]], build: zarafshan },
  { name: 'Ресторан «Сыроварня»', face: [0.7, -0.71], about: 'Стеклянная веранда со своим сырным цехом у улицы Шахрисабз: за окнами варят сыр.', sources: ['https://www.afisha.uz/ru/places/sirovarnya'], hours: [10, 24], since: 2016, clear: [[490.4, -63.2, 1], [495, -49.1, 1]], open: [[512, -62, 6], [517, -46, 6]], close: near('#3a302b', '#8a8279'), build: syrovarnya },
  { name: 'Ресторан «Грузинский дворик»', face: [-0.892, 0.452], about: 'Один из старейших грузинских ресторанов города: узорный кирпич, балкон на подпорках и столики у стены.', sources: ['https://www.afisha.uz/ru/places/gruzinskiy-dvorik'], hours: [12, 24], clear: [[-1743, 3008, 4]], open: [[-1755, 3013, 7]], close: near('#c9a06c', '#a14f38', 70), build: georgianYard },
  { name: 'Ресторан Afsona', about: 'Современная узбекская кухня в парке Tashkent City: светлый камень, резные решётки и красные зонты.', sources: ['https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/afsona.htm'], hours: [11, 23], ...front(-2883.9, -441.1, [0.996, 0.089], 16, 7), build: afsona },
  { name: 'Ресторан Tandiriy', about: 'Блюда из тандыра на улице Укчи. Арки светлого камня, снопы и сухой тростник над входом.', sources: ['https://www.afisha.uz/ru/places/tandiriy', 'https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/tandiriy.htm'], hours: [12, 23], ...front(-2876, -533.9, [0.996, 0.089], 16, 5), build: tandiriy },
  { name: 'Ресторан «Огни Ташкента»', about: 'Кафе-ресторан в духе шестидесятых на улице Бухоро, веранда за тёмно-синими рамами.', sources: ['https://www.afisha.uz/ru/places/ogni-tashkenta'], hours: [8, 23], ...front(-598.1, 168.5, [-0.303, 0.953], 15, 5), build: ogniTashkenta },
  { name: 'Ресторан Sette', about: 'Терраса на крыше гостиницы Hyatt: белый парапет, плетёные кресла и весь центр внизу.', sources: ['https://www.afisha.uz/ru/places/sette'], hours: [18, 23], since: 2016, ...front(-106.6, -543, [0.953, 0.302], 0, 0), open: [], build: sette },
  { name: 'Ресторан Jumanji', face: [-0.675, 0.738], about: 'Низкий дом за стеной из дикого камня с красной черепицей. Один из старейших ресторанов города.', sources: ['https://www.afisha.uz/ru/places/jumanji', 'https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/jumanji.htm'], hours: [12, 23], clear: [[-2051, 1752.4, 4]], open: [[-2058, 1758.5, 5], [-2053, 1762, 4]], close: near('#e08a5c', '#a8453a', 36), build: jumanji },
  { name: 'The Irish Pub', face: [0.74, -0.673], about: 'Паб на улице Тараса Шевченко: башня из рваного камня, резная доска под балконом и зелёные зонты.', sources: ['https://www.advantour.com/rus/uzbekistan/tashkent/restaurants/irish-pub.htm'], hours: [11, 23], clear: [[-218.2, 1270.5, 3]], open: [[-210, 1263, 5], [-214, 1259, 5], [-206, 1267, 5]], close: near('#a3685a', '#7d685c', 92), build: irishPub },
  { name: 'Ресторан Gōsht', about: 'Мясной ресторан на улице Мирабад: красный гранит, круглая синяя вывеска, терраса под белым полотном.', sources: ['https://www.afisha.uz/ru/places/gosht'], hours: [8, 23], ...front(-939.15, 1486.05, [-0.834, -0.552], 10, 4), fronts: [[-939.1, 1486, 5], [-938.6, 1506.8, 16.8]], open: [[-943, 1484, 5], [-944, 1494, 5], [-942, 1503, 5], [-940, 1512, 5], [-938, 1521, 5]], build: gosht },
  // No photograph of these fronts was found.
  { name: 'Пельменная', page: false, about: 'Пельменная советских времён на улице Якуба Коласа. Вход в модели условный.', ...front(-960.4, 785.5, [-0.28, 0.96], 13, 4), build: pelmennaya },
  { name: 'Чайхана Navvat', page: false, about: 'Чайхана в национальном стиле у Бродвея. Вход в модели условный.', hours: [11, 29], ...front(-375.3, -43, [0.941, 0.338], 16, 6), build: navvat },
  { name: 'Ресторан «Актёр»', page: false, about: 'Веранда в два этажа у театра драмы. Место по карте, облик условный.', ...front(-2865, -1204.6, [0.43, 0.9], 12, 4), build: actor },
  ...CAFES,
];
