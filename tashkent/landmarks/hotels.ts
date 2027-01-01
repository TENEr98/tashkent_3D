import type { Landmark } from '../../engine/ground/landmark.ts';
import { arch, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';
import { flags, garland, parasol, table, tree } from './yard.ts';

// Large hotels after photographs: outlines and heights from the map, names in plain words instead of badges.

const DARK: Look = 'shine#2a2e33', WHITE: Look = '#f4f2ec', ASPHALT: Look = 'stone#8f949a';

const rounded = (w: number, d: number, r: number, n = 5): XZ[] => ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([sx, sz, q]) => Array.from({ length: n + 1 }, (_, i): XZ => {
  const a = ((q + i / n) * Math.PI) / 2;
  return [sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r];
}));
const scaled = (ring: XZ[], k: number): XZ[] => ring.map(([x, z]) => [x * k, z * k]);

export function hilton() {
  const m = new Model(-2558.8, -291, facing(-0.087, 0.996));
  const [foot, top, floor] = [9.9, 86, 3.62];
  const plan = rounded(45.5, 30.7, 6);
  m.slab(DARK, scaled(plan, 0.985), foot, top - foot);
  // Two black lines down the front draw near each other in the middle, like an hourglass.
  const half = (y: number) => 3 + 27 * ((y - foot) / (top - foot) - 0.48) ** 2;
  const shift = (y: number) => 3 - 3.4 * ((y - foot) / (top - foot));
  let k = 0;
  walls(m, plan, length => {
    m.pane('tealGlazing', length + 0.02, top - foot, 0, foot, 0.02, Math.max(1, Math.round(length / 1.6)), 21);
    // Lines of light run round the floors, longer and shorter.
    for (let f = 0; f <= 21; f++) if ((f * 7 + k * 3) % 5) m.box('glow#5b93ff', length + 0.06, 0.3, 0.12, 0, foot + f * floor, 0.05);
    k++;
  });
  for (const s of [0, 180]) m.within(0, 0, s, () => {
    for (let i = 0; i < 21; i++) {
      const y = foot + i * floor;
      const middle = y + floor / 2;
      m.pane('tealGlazing', half(middle) * 2, floor, shift(middle), y, 15.55, Math.round(half(middle) * 2.4), 1);
      for (const e of [-1, 1]) m.bar('shine#101417', [shift(y) + e * half(y), y, 15.6], [shift(y + floor) + e * half(y + floor), y + floor, 15.6], 0.36, 0.36, 5);
    }
    m.box('shine#15181b', half(top) * 2 - 0.6, 4, 0.5, shift(top), top - 4.2, 15.5);
    m.sign('HILTON', 9.4, 2.4, shift(top), top - 2.2, 15.82, '#ffffff', true);
  });
  m.slab('stone#c9cdd0', scaled(plan, 1.01), top, 1.4);
  m.box(DARK, 26, 4, 15, 0, top + 0.8, 0);
  // Podium: glass halls under a waving net of pale metal, the drive goes in under its edge.
  const low = rounded(119, 48.5, 4);
  const halls: XZ[] = [[-57, -22], [57, -22], [57, 12], [-57, 12]];
  m.slab('stone#8f9294', halls, 0, 4.4);
  walls(m, halls, length => m.pane('lobby', length - 1, 4.2, 0, 0.1, 0.05, Math.round(length / 2.4), 1));
  m.slab('stone#b9bcbd', scaled(low, 0.985), 4.4, 4.8);
  m.box('glow#ffe2ae', 108, 0.06, 9, 0, 4.34, 17.6);
  for (let i = 0; i < 12; i++) m.box('shine#3b464d', 0.7, 4.4, 0.7, -55 + i * 10, 0, 23.2);
  walls(m, low, (length, side) => {
    const n = length < 20 ? 1 : 40;
    const crest = (x: number) => length < 20 ? 9.8 : 9.6 + 2.8 * Math.cos((x / length) * Math.PI * 2.2 + side) ** 2;
    m.panel('lattice', [[-length / 2, 4.1], [length / 2, 4.1], ...Array.from({ length: n + 1 }, (_, i): XZ => { const x = length / 2 - (i * length) / n; return [x, crest(x)]; })], 0.03, 0, 0, 0.6);
    for (let i = 0; i < n; i++) { const [a, b] = [-length / 2 + (i * length) / n, -length / 2 + ((i + 1) * length) / n]; m.bar('stone#e4e7e8', [a, crest(a), 0.6], [b, crest(b), 0.6], 0.16, 0.16, 4); }
    m.box('stone#e4e7e8', length + 0.4, 0.3, 0.7, 0, 4.1, 0.4);
  });
  // One front looks at the drive, the other at the park.
  for (const s of [-1, 1]) { flags(m, 0, s * 28.6, 9, 2.4, 10); for (const x of [-34, -28, -22, 22, 28, 34]) tree(m, x, s * 28); }
  return m.build();
}

export function hyatt() {
  const m = new Model(-150, -545, facing(-0.6, -0.8));
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const base: Look = 'stone#7f4a39', glass: Look = 'shine#4f86ad';
  const main = at([[-162.5, -612.7], [-139.5, -605.4], [-140.8, -601.1], [-99.8, -588.1], [-97.9, -594.1], [-75.7, -587.1], [-81.7, -568.3], [-92.4, -571.7], [-112.2, -509.3], [-101, -505.7], [-107.1, -486.6], [-128.2, -493.3], [-126.2, -499.6], [-170.3, -513.6], [-172.4, -506.9], [-193.4, -513.5], [-187.9, -531], [-176, -527.2], [-173.7, -534.7], [-126.7, -519.8], [-122.6, -532.7], [-111, -570], [-157, -585], [-155.8, -589.8], [-167.9, -593.6]]);
  /** White walls over a floor of granite: rows of arched windows two and two, the last floor drawn back. */
  const dress = (ring: XZ[], h: number) => {
    m.slab(base, scaled(ring, 1), 0, 6.8);
    m.slab(WHITE, ring, 6.8, h - 6.8);
    const floors = Math.floor((h - 9.5) / 3.3);
    walls(m, ring, length => {
      if (length < 5) return;
      const n = Math.max(1, Math.round((length - 2) / 3.9));
      const step = (length - 2) / n;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * step;
        for (let f = 0; f < floors; f++) {
          m.pane('glazing', step * 0.62, 1.9, x, 7.9 + f * 3.3, 0.06, 2, 1);
          m.fine(() => m.box('#ffffff', step * 0.7, 0.14, 0.2, x, 7.75 + f * 3.3, 0.08));
        }
        m.pane('lobby', step * 0.6, 3.2, x, 1.6, 0.06, 2, 1);
        if (floors > 2) m.fine(() => m.pierced('#ffffff', arch(step * 0.76, 2.5, 1.9, true).map(([a, b]): XZ => [x + a, b + 7.7 + (floors - 1) * 3.3]), [arch(step * 0.63, 2.2, 1.9, true).map(([a, b]): XZ => [x + a, b + 7.75 + (floors - 1) * 3.3])], 0.12, 0.1));
      }
      m.box('#ffffff', length + 0.6, 0.5, 0.9, 0, 6.7, 0);
      m.box('#ffffff', length + 0.9, 0.9, 1.4, 0, h - 0.4, 0);
      m.box('#ffffff', length + 0.4, 0.3, 0.6, 0, h - 3, 0);
    });
    m.slab('#b9b5ab', scaled(ring, 0.99), h, 0.3);
  };
  dress(main, 26.6);
  // Taller blocks close the wings to the west: a strip of windows and the name.
  const towers = [[[-167.9, -593.6], [-162.5, -612.7], [-139.5, -605.4], [-144.9, -586.3]], [[-193.4, -513.5], [-187.9, -531], [-167, -524.4], [-172.4, -506.9]]] as XZ[][];
  for (const ring of towers.map(at)) {
    m.slab(WHITE, ring, 26, 10.6);
    m.slab('#b9b5ab', ring, 36.6, 0.3);
    walls(m, ring, (length, side) => {
      m.box(WHITE, length + 0.6, 29.6, 0.6, 0, 6.8, 0.1);
      m.box('#ffffff', length + 1.4, 1, 1.4, 0, 36, 0);
      if (side > 1) return;
      const x = side ? 0 : length * 0.24;
      m.box('#ffffff', 3, 28, 0.2, x, 7.6, 0.45);
      m.box('glow#ffe9c4', 0.12, 27, 0.1, x - 1.3, 8, 0.56);
      for (let f = 0; f < 8; f++) m.pane('glazing', 1.7, 2, x, 8.6 + f * 3.2, 0.58);
      if (!side) { m.sign('HYATT', 7.6, 2, -length * 0.16, 29.4, 0.5, '#6d747c', true); m.sign('REGENCY', 6.6, 1.2, -length * 0.16, 27.6, 0.5, '#6d747c', true); }
    });
  }
  // Round tower of blue glass in the inner corner.
  const [gx, gz] = m.local([-105, -577]);
  m.cylinder(glass, 8.2, 8.2, 28.6, gx, 2, gz, 24);
  for (let i = 0; i < 24; i++) m.within(gx, gz, i * 15, () => m.pane('blueGlazing', 2.16, 24, 0, 5, 8.2, 1, 7));
  m.cylinder('#ffffff', 8.9, 8.6, 1.1, gx, 30.4, gz, 24);
  // Pavilion with a colonnade that ends in a half circle, a pale blue roof over it.
  const hall = at([[-216.7, -592.5], [-215.4, -596.9], [-183.8, -586.6], [-157.4, -578], [-163.7, -550.9], [-168.3, -544.1], [-203.7, -555.5], [-226.2, -562.8], [-232, -569], [-232.5, -575.8], [-230.8, -582.8], [-227.8, -589.1], [-222, -593.4]]);
  const middle = hall.reduce((a, p): XZ => [a[0] + p[0] / hall.length, a[1] + p[1] / hall.length], [0, 0] as XZ);
  const inner = hall.map(([x, z]): XZ => [middle[0] + (x - middle[0]) * 0.86, middle[1] + (z - middle[1]) * 0.72]);
  m.slab(base, hall, 0, 1.4);
  m.slab(WHITE, inner, 1.4, 9);
  walls(m, inner, length => { if (length > 4) m.pane('lobby', length - 1, 6.4, 0, 1.6, 0.06, Math.round(length / 1.8), 2); });
  walls(m, hall, length => {
    const n = Math.max(1, Math.round(length / 4.6));
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      m.cylinder('#ffffff', 0.46, 0.54, 8.2, x, 1.6, -1.1, 12);
      m.box('#ffffff', 1.4, 0.4, 1.4, x, 1.4, -1.1);
      m.box('#ffffff', 1.4, 0.45, 1.4, x, 9.6, -1.1);
    }
    m.box('#ffffff', length + 0.6, 1.8, 2.4, 0, 10, -1);
    m.box('#ffffff', length + 1.2, 0.4, 3.2, 0, 11.8, -1);
  });
  m.slab('#cfd6d4', hall, 11.8, 0.3);
  m.slab('#7fb6c4', inner, 12.1, 1.2);
  m.slab('#6aa5b6', inner.map(([x, z]): XZ => [middle[0] + (x - middle[0]) * 0.7, middle[1] + (z - middle[1]) * 0.6]), 13.3, 1);
  // Restaurant Sette on the roof of the round end.
  const [tx, tz] = m.local([-221, -578]);
  for (const [i, x, z] of [[0, -6, -3], [1, -2, -5], [2, 2, -2], [3, -4, 2], [4, 0, 4], [5, 5, 4]]) { table(m, tx + x, tz + z, 12.1, '#ffffff', '#3b3f44'); if (i % 2) parasol(m, tx + x, tz + z, '#f4f1ea', 12.1, 1.9); }
  for (const [ax, az, bx, bz] of [[-8, -7, 7, 6], [-8, 6, 7, -7], [-8, -7, 7, -7], [-8, 6, 7, 6]]) garland(m, [tx + ax, 15.4, tz + az], [tx + bx, 15.4, tz + bz], 14, 0.6);
  for (const [x, z] of [[-8, -7], [7, -7], [-8, 6], [7, 6]]) m.box(DARK, 0.1, 3.4, 0.1, tx + x, 12.1, tz + z);
  // Broad canopy over the drive in the court.
  const [cx, cz] = m.local([-139, -553]);
  m.within(cx, cz, -90 - 17, () => {
    m.box(ASPHALT, 30, 0.08, 34);
    m.box('#ffffff', 21, 0.9, 25, 0, 6.6);
    m.box('glow#ffe2ae', 19, 0.06, 23, 0, 6.52);
    for (const x of [-9, 9]) for (const z of [-11, 0, 11]) m.cylinder('#ffffff', 0.5, 0.6, 6.6, x, 0, z, 12);
  });
  const [fx, fz] = m.local([-206, -611]);
  flags(m, fx, fz, 6, 2.6, 10);
  return m.build();
}

export function lotte() {
  const m = new Model(-916, 168, facing(0.949, 0.316));
  const wall: Look = '#e9e3d2', gold: Look = '#d6a24a', granite: Look = 'stone#6a4238', white: Look = '#f5f2ea', tile: Look = '#5f8fb8';
  const [w, d] = [71.6, 20.4];
  m.box(wall, w, 19.4, d - 1);
  m.within(0, d / 2, 0, () => {
    // Nineteen axes: granite floor with arches, two storeys between pilasters, two with balconies, a frieze with the name.
    const step = 3.72;
    m.box(granite, w + 0.4, 4.2, 0.5, 0, 0, -0.1);
    for (let i = -9; i <= 9; i++) {
      const x = i * step;
      const middle = Math.abs(i) < 2;
      if (!middle) {
        m.panel('lobby', arch(1.7, 2.7, 1.85, true), 0.05, x, 0.9, 0.16);
        m.fine(() => m.panel(white, arch(2.1, 2.95, 1.85, true), 0.1, x, 0.9, 0.16, [arch(1.75, 2.72, 1.85, true)]));
        for (const y of [5, 8.4]) m.pane('sash', 1.5, 2.3, x, y, 0.06, 1, 1);
        m.box(white, 0.55, 6.9, 0.35, x + step / 2, 4.4, 0.05);
      }
      for (const y of [12.4, 15.6]) m.pane('sash', 1.5, 2.1, x, y, 0.06, 1, 1);
      if (Math.abs(i) < 9) m.box(white, 0.5, 5.8, 0.3, x + step / 2, 12.1, 0.05);
      m.fine(() => {
        for (const y of middle ? [12.2] : [8.1, 12.2]) {
          m.box(white, 2.3, 0.16, 0.9, x, y - 0.1, 0.45);
          for (let k = 0; k < 8; k++) m.box(DARK, 0.04, 0.85, 0.04, x - 1.02 + k * 0.29, y, 0.86);
          m.box(DARK, 2.2, 0.05, 0.06, x, y + 0.85, 0.86);
        }
        if (!middle) m.box(gold, 1.9, 0.14, 0.2, x, 7.5, 0.05);
      });
    }
    m.box(gold, w + 0.5, 0.35, 0.9, 0, 11.4, 0);
    m.box(gold, w + 0.5, 0.45, 1, 0, 18.1, 0);
    // Portal of three high bays: two columns inlaid with tiles between tiled piers.
    m.box(tile, step * 3 + 0.4, 7.2, 0.3, 0, 4.2, -0.1);
    for (let i = -1; i <= 1; i++) {
      m.panel('lobby', arch(2, 3.2, 2.2, true), 0.06, i * step, 0.6, 0.2);
      m.panel(white, arch(2.6, 3.6, 2.2, true), 0.16, i * step, 0.6, 0.2, [arch(2.05, 3.25, 2.2, true)]);
      for (const y of [4.9, 8]) m.pane('lobby', 2, 2.5, i * step, y, 0.12, 2, 1);
      m.box(white, 2.8, 0.18, 0.8, i * step, 7.6, 0.3);
    }
    for (const x of [-0.5, 0.5]) { m.box(white, 1.1, 7.3, 1.1, x * step, 4, 0.5); m.box(tile, 0.6, 6.6, 0.1, x * step, 4.3, 1.05); m.box(white, 1.6, 0.7, 1.5, x * step, 10.6, 0.5); }
    for (const s of [-1, 1]) { m.box(white, 0.9, 11, 1.2, s * step * 1.5, 0.4, 0.4); m.box(tile, 0.5, 6.6, 0.1, s * step * 1.5, 4.3, 1.02); }
    m.box(white, step * 3 + 1.6, 0.6, 1.4, 0, 11.3, 0.4);
    m.sign('LOTTE CITY HOTEL TASHKENT PALACE', 26, 1.1, 0, 18.95, 0.2, '#f7f3e6', true);
    m.box('#7d8a86', w - 0.4, 1, 0.2, 0, 18.5, 0.02);
    steps(m, 'stone#a7a299', 24, 4, 5, 0, 3.4);
  });
  // Open gallery on the roof under wide eaves on thin columns.
  m.box('#d8d0bb', w, 0.4, d, 0, 19.4);
  m.box(wall, w - 7, 3.2, d - 8, 0, 19.8);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], length => {
    const n = Math.round(length / 2.48);
    for (let i = 0; i <= n; i++) m.box(white, 0.26, 3.1, 0.26, -length / 2 + (i * length) / n, 19.8, -0.3);
    m.box('#5d756c', length + 5, 0.7, 2.8, 0, 22.9, 1);
    m.box(gold, length + 5.2, 0.2, 0.3, 0, 22.8, 2.4);
    m.fine(() => { for (let i = 0; i < length / 1.2; i++) m.box(white, 0.2, 0.24, 1.8, -length / 2 + i * 1.2, 22.6, 0.9); });
  });
  m.box('#5d756c', w + 4, 0.5, d + 4, 0, 23.4);
  // Quiet wings round the garden court, plastered yellow under tiled roofs.
  const wing = (ring: XZ[], h: number) => {
    const p = ring.map(q => m.local(q));
    m.slab('#dcc694', p, 0, h);
    m.slab('#9c5b44', scaled(p, 1).map(([x, z]): XZ => [x, z]), h, 0.7);
    walls(m, p, length => {
      if (length < 4) return;
      const n = Math.max(1, Math.round(length / 3.7));
      m.box(granite, length, 3.2, 0.16, 0, 0, 0.02);
      for (let i = 0; i < n; i++) for (let f = 0; f < 3; f++) m.pane('sash', 1.4, 1.9, (i - (n - 1) / 2) * (length / n), 1 + f * 3.7, 0.12);
      m.box('#f0e4c2', length + 0.9, 0.35, 1.2, 0, h - 0.2, 0);
    });
  };
  wing([[-926.9, 202.1], [-937, 198.7], [-937.8, 201], [-968, 190.9], [-963.9, 178.4], [-979, 173.4], [-989.2, 203.7], [-933.7, 222.2]], 12);
  wing([[-903.9, 134], [-897.5, 114.8], [-953, 96.3], [-962.7, 125.3], [-948.2, 130.2], [-943.7, 116.9], [-912.9, 127.1], [-914.1, 130.6]], 12);
  m.slab('#dcc694', ([[-937, 198.7], [-927.8, 171.4], [-919.3, 174.3], [-912.2, 153.1], [-920.8, 150.2], [-928, 163.6]] as XZ[]).map(q => m.local(q)), 0, 9);
  for (const s of [-1, 1]) for (const x of [15, 22, 30]) tree(m, s * x, d / 2 + 5, 4.4);
  return m.build();
}

export function azimut() {
  const m = new Model(306, -2920, facing(0.606, 0.795));
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const stone: Look = 'stone#bdb9ae', pale: Look = 'stone#cfcbc0', red: Look = 'stone#a9473d', glass: Look = 'shine#2f5f7d';
  const outer = at([[260, -2885], [262, -2895], [260, -2897], [278, -2911], [285, -2914], [291, -2919], [290, -2921], [292.5, -2939], [295, -2955], [311, -2953], [329, -2950], [334, -2952], [349, -2963], [352, -2963], [363, -2961], [358, -2954], [331, -2934], [326, -2941], [315, -2942], [306, -2936], [302, -2933], [300, -2921], [305, -2915], [302, -2911], [272, -2888], [267, -2887]]);
  m.slab(stone, outer, 0, 41);
  walls(m, outer, (length, side) => {
    // The inner corner over the lobby is all glass.
    if (side > 15 && side < 23) {
      m.pane('blueGlazing', length + 0.02, 46, 0, 0.5, 0.08, Math.max(1, Math.round(length / 1.7)), 14);
      return;
    }
    if (length < 9) return;
    // Ten floors of ribbon windows cut into stone, dark arches of shops below.
    for (let f = 0; f < 10; f++) m.pane('blueGlazing', length - 3.4, 1.75, -0.3, 8 + f * 3.15, 0.07, Math.round((length - 3.4) / 1.5), 1);
    m.fine(() => { for (let f = 0; f <= 10; f++) m.box(pale, length - 2.6, 0.2, 0.3, 0, 7.4 + f * 3.15, 0.08); });
    for (let i = 0, n = Math.round(length / 4.2); i < n; i++) m.pane('lobby', 2.7, 4, (i - (n - 1) / 2) * (length / n), 1, 0.07, 2, 1);
    m.box(pale, length + 0.2, 0.6, 0.6, 0, 5.8, 0.02);
    m.box(pale, length + 0.3, 1, 0.8, 0, 40.4, 0);
    // Step at the top corner, as on the real towers.
    m.box(stone, 5, 4.6, 5, length / 2 - 3.4, 41, -2.6);
    m.box(DARK, 2, 1.2, 0.1, length / 2 - 3.4, 42.6, -0.06);
  });
  // Balconies fold over the free ends.
  for (const [a, b] of [[[359, -2955], [363, -2961]], [[261, -2885], [266, -2887]]] as [XZ, XZ][]) {
    const [p, q] = [m.local(a), m.local(b)];
    for (let f = 0; f < 11; f++) m.box(pale, 6.4, 0.9, 4.2, (p[0] + q[0]) / 2, 6.6 + f * 3.15, (p[1] + q[1]) / 2);
  }
  // Two dark glass blades over the lobby and a pyramid of glass leaning on them.
  for (const ring of [[[288, -2910], [302, -2913], [300, -2921], [291, -2919]], [[302, -2933], [299, -2940], [306, -2948], [315, -2942]], [[328, -2947], [333, -2940], [340, -2945], [334, -2952]]] as XZ[][]) {
    const p = at(ring);
    m.slab(glass, p, 41, 14);
    walls(m, p, length => { m.pane('blueGlazing', length, 13.6, 0, 41, 0.05, Math.max(1, Math.round(length / 1.6)), 4); m.box(pale, length + 0.4, 0.8, 0.6, 0, 54.6, 0); });
  }
  const base = at([[331, -2933.6], [302.5, -2933.1], [299.8, -2921], [301.5, -2911.1], [271.5, -2888.2], [284, -2871.8], [288.1, -2875.1], [295.6, -2873.7], [310.3, -2885.4], [332.2, -2910.2], [326.4, -2918], [330.4, -2926]]);
  m.slab(stone, base, 0, 6.8);
  walls(m, base, length => { if (length > 6) m.pane('lobby', length - 2, 4, 0, 1, 0.06, Math.round(length / 2.4), 1); m.box(pale, length + 0.3, 0.7, 0.5, 0, 6.3, 0); });
  const [lx, lz] = m.local([304, -2927]);
  const slope = [[lx - 13, 6.8, lz + 18], [lx + 13, 6.8, lz + 18], [lx + 6, 24, lz], [lx - 6, 24, lz]] as [number, number, number][];
  m.plate(glass, slope);
  for (const [a, b] of [[slope[0], slope[3]], [slope[1], slope[2]]]) m.plate(glass, [a, [a[0], 6.8, lz], [b[0], 6.8, lz], b]);
  m.fine(() => {
    for (let i = 0; i <= 8; i++) m.bar('shine#8fa3ac', [lx - 13 + i * 3.25, 6.9, lz + 18.05], [lx - 6 + i * 1.5, 24, lz + 0.1], 0.07, 0.07, 4);
    for (let i = 1; i < 7; i++) m.bar('shine#8fa3ac', [lx - 13 + i, 6.8 + i * 2.46, lz + 18.05 - i * 2.57], [lx + 13 - i, 6.8 + i * 2.46, lz + 18.05 - i * 2.57], 0.07, 0.07, 4);
  });
  // Red porch over the drive.
  m.within(25.8, 16.4, 0, () => {
    m.box(red, 15, 1.4, 9, 0, 4.8);
    m.box('glow#ffe2ae', 13.6, 0.06, 7.8, 0, 4.74);
    for (const x of [-6.6, 6.6]) for (const z of [-3.8, 3.8]) m.box(pale, 0.9, 4.8, 0.9, x, 0, z);
    m.sign('AZIMUT', 4.6, 0.9, 0, 5.5, 4.54, '#ffffff', true);
  });
  // Lower wing with a round end where the restaurants are.
  const wing = at([[277.9, -2910.9], [271.4, -2919.1], [267.4, -2915.9], [251.3, -2903.4], [247.6, -2900.4], [247.1, -2893.4], [254.4, -2883.7], [259.8, -2884.9], [262, -2894.8], [260, -2897.3]]);
  m.slab(stone, wing, 0, 22);
  walls(m, wing, length => { if (length > 5) for (let f = 0; f < 6; f++) m.pane('blueGlazing', length - 1.4, 1.75, 0, 2 + f * 3.3, 0.07, Math.round(length / 1.6), 1); m.box(pale, length + 0.2, 0.9, 0.6, 0, 21.4, 0); });
  // Eight-sided hall under a red band.
  const hall = at([[313.6, -2884.9], [315.9, -2900.1], [329.6, -2910.5], [340.2, -2909.1], [350.6, -2895.4], [348.8, -2884], [335.1, -2874.6], [320.2, -2876.2]]);
  m.slab(stone, hall, 0, 9);
  walls(m, hall, length => { m.box(DARK, length * 0.72, 4.6, 0.2, 0, 1.8, 0.04); m.pane('lobby', length * 0.68, 4.2, 0, 2, 0.16, 5, 2); m.box(red, length + 0.5, 3, 0.5, 0, 9, 0); });
  m.slab(red, hall, 9, 2.8);
  m.slab('stone#b9857a', scaled(hall, 1).map(([x, z]): XZ => [x, z]), 11.8, 0.3);
  const [sx, sz] = m.local([344, -2944]);
  m.sign('AZIMUT', 14, 3, sx, 43.4, sz + 1.6, '#ffffff', true);
  flags(m, 49, 26, 10, 2.6, 10);
  return m.build();
}

export function wyndham() {
  const m = new Model(48, -668, facing(0.47, 0.88));
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const white: Look = 'stone#f1efeb', grey: Look = 'stone#b5b7ba';
  const plan = at([[57.8, -721.6], [71.6, -717.5], [60.1, -678.9], [56.2, -666], [46.6, -668.9], [44.5, -661.9], [0.1, -675.2], [3.9, -688], [44.1, -675.9], [56.4, -717]]);
  m.slab(white, plan, 0, 30.6);
  walls(m, plan, length => {
    if (length < 12) return;
    // Seven floors of ribbon windows between pale bands, edged with light.
    for (let f = 0; f < 7; f++) {
      m.pane('glazing', length - 2.4, 1.9, 0, 8.4 + f * 3.1, 0.06, Math.round((length - 2.4) / 1.5), 1);
      m.fine(() => m.box(grey, length - 2, 0.16, 0.24, 0, 8.2 + f * 3.1, 0.08));
    }
    m.box('glow#fff1d0', length + 0.1, 0.16, 0.2, 0, 30.5, 0.1);
    m.box(white, length + 0.4, 0.7, 0.7, 0, 30.6, 0);
    m.pane('lobby', length - 1, 3.4, 0, 0.6, 0.06, Math.round(length / 2.2), 1);
  });
  m.slab('#b6b3ab', scaled(plan, 1), 31, 0.3);
  // Corner: two folded white pylons with black glass between them.
  const [cx, cz] = m.local([52, -666]);
  m.within(cx, cz + 1, 0, () => {
    for (const s of [-1, 1]) m.within(s * 5.2, 1.5, s * 24, () => {
      const top: XZ[] = [[3.9 * s, 34], [1.7 * s, 36.8], [-3.9 * s, 32.4]];
      m.panel(white, [[-3.9 * s, 0], [3.9 * s, 0], ...top], 2, 0, 0, -1);
      for (const [a, b] of [[top[0], top[1]], [top[1], top[2]]]) m.bar('glow#fff1d0', [a[0], a[1], 1.02], [b[0], b[1], 1.02], 0.1, 0.1, 4);
      // The right one has two strips of black glass, the left one the name.
      if (s > 0) for (const [x, w] of [[-2.2, 3], [2.3, 1.9]]) { m.box(DARK, w + 0.2, 25, 0.2, x, 7.2, 0.96); m.pane('glazing', w, 24.6, x, 7.4, 1.1, 2, 13); }
    });
    m.box(white, 9, 31, 5, 0, 0, -1.4);
    for (let i = 0; i < 7; i++) m.within(-5.2, 1.5, -24, () => m.sign('WYNDHAM'[i], 1.9, 2, -1, 31 - i * 2.4, 1.04, '#1f78d1', true));
    // Curved belt of the ground floor on brown piers.
    const r = 17;
    const curve = (k: number) => Array.from({ length: 17 }, (_, i): XZ => { const a = Math.PI * (0.1 + 0.8 * (i / 16)); return [Math.cos(a) * k, -5 + Math.sin(a) * k * 0.86]; });
    m.slab(grey, [...curve(r), [-r, -6], [r, -6]], 4.6, 2.6);
    m.slab('glow#ffe2ae', [...curve(r - 0.7), [-r + 0.7, -6], [r - 0.7, -6]], 4.52, 0.08);
    curve(r + 0.05).forEach(([ax, az], i, line) => { const q = line[i + 1]; if (q) m.bar('glow#dff0ff', [ax, 7.3, az], [q[0], 7.3, q[1]], 0.09, 0.09, 4); });
    curve(r - 1.8).forEach(([x, z], i) => { if (i % 3 === 0) m.box('stone#8a6146', 0.9, 4.6, 0.9, x, 0, z); });
    walls(m, [...curve(r - 5), [-r + 5, -6], [r - 5, -6]], length => { if (length < 8) m.pane('lobby', length, 4.4, 0, 0.1, 0, 2, 1); });
    m.sign('WYNDHAM TASHKENT', 9, 1, 0, 5.9, r * 0.86 - 4.9, '#ffffff', true);
    // Roses and flags in the turning circle.
    m.cylinder('stone#a7a299', 4.8, 4.8, 0.4, 4, 0, 20.6, 24);
    m.cylinder('#5d7a3c', 4.5, 4.5, 0.2, 4, 0.3, 20.6, 24);
    m.fine(() => { for (let i = 0; i < 20; i++) m.turned(i % 3 ? '#d8606e' : '#f0e3d8', [[0.3, 0], [0.36, 0.3], [0, 0.6]], 4 + Math.cos(i * 0.314) * 3.8, 0.4, 20.6 + Math.sin(i * 0.314) * 3.8, 6); });
    flags(m, 4, 20.6, 5, 1.6, 11);
  });
  return m.build();
}

export function swissotel() {
  const m = new Model(370.7, 835.1, facing(-0.908, 0.418));
  const brown: Look = 'shine#7a5546', [w, d, h] = [91, 24.2, 27];
  m.box(DARK, w, h, d);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    // One sheet of blue glass from corner to corner in a frame of brown metal.
    m.pane('blueGlazing', length - 1.6, 19.8, 0, 5.4, 0.1, Math.round(length / 1.45), 7);
    m.fine(() => { for (let i = 0; i <= length / 2.9; i++) m.box('shine#9fb4c2', 0.07, 19.8, 0.22, -length / 2 + 0.8 + i * 2.9, 5.4, 0.16); });
    m.box(brown, length + 0.8, 1.9, 1.6, 0, h - 1.7, 0);
    m.box(brown, length + 0.4, 1.1, 0.8, 0, 4.4, 0.05);
    for (const s of [-1, 1]) m.box(brown, 0.9, h, 0.9, s * (length / 2 - 0.2), 0, 0);
    m.box('stone#3b332f', length, 4.4, 0.3, 0, 0, 0);
    for (let i = 0, n = Math.round(length / 5.4); i < n; i++) if (side !== 2 || Math.abs(i - (n - 1) / 2) > 3) m.pane('lobby', 4, 3.2, (i - (n - 1) / 2) * (length / n), 0.5, 0.2, 3, 1);
  });
  m.box('#a19c92', w - 1, 0.3, d - 1, 0, h);
  // Oval canopy with a ceiling of light on curved ribs.
  m.within(0, d / 2, 0, () => {
    const oval = (k: number, n = 28) => Array.from({ length: n + 1 }, (_, i): XZ => { const a = (i / n) * Math.PI; return [Math.cos(a) * 21 * k, Math.sin(a) * 9.4 * k]; });
    m.slab(brown, oval(1), 5.6, 1.5);
    m.slab('stone#8b8f92', oval(0.97), 7.1, 0.15);
    m.slab('glow#ffc75a', oval(0.94), 5.5, 0.1);
    m.fine(() => { for (let i = 1; i < 14; i++) { const [x, z] = oval(0.94, 14)[i]; m.bar('shine#5b3f34', [x * 0.25, 5.48, 0], [x, 5.48, z], 0.05, 0.05, 4); } });
    m.pane('lobby', 30, 4.8, 0, 0.4, 0.5, 18, 2);
    for (const x of [-15, -5, 5, 15]) { m.box(brown, 1, 5.4, 1, x, 0, 1); m.bar(brown, [x, 3.6, 1.2], [x * 1.05, 5.6, 5.4], 0.24, 0.16, 5); }
    m.sign('SWISSÔTEL', 15, 2.6, 0, 9.2, 5.6, '#ffffff', true);
    m.box('stone#b9b2a6', 60, 0.08, 14, 0, 0, 7);
    for (const s of [-1, 1]) { flags(m, s * 33, 11, 5, 2, 10); for (const x of [23, 26]) tree(m, s * x, 8, 3.6); }
  });
  return m.build();
}

export function ramada() {
  const m = new Model(-1343, -1488.6, facing(-0.087, 0.996));
  const tan: Look = 'stone#cda179', brown: Look = 'stone#b98a63', pale: Look = '#e8e2d4', [w, d, h] = [79, 17.2, 34];
  m.box(tan, w, h, d);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    const n = Math.round(length / 3.3);
    const step = length / n;
    // Ten floors of lying windows between flat piers; a dark gallery under a slanting cornice.
    for (let i = 0; i <= n; i++) m.box(brown, 0.42, h - 6.2, 0.3, (i - n / 2) * step, 5.6, 0.05);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step;
      if (side === 2 && Math.abs(x + w * 0.26) < 3.4) continue;
      for (let f = 0; f < 9; f++) {
        m.pane('sash', step * 0.66, 1.15, x, 6.9 + f * 2.86, 0.06, 2, 1);
        m.fine(() => m.box(pale, step * 0.72, 0.1, 0.2, x, 6.8 + f * 2.86, 0.08));
      }
      m.pane('lobby', step * 0.6, 2.2, x, 1.6, 0.06, 2, 1);
      m.box(DARK, 0.3, 2.7, 0.3, x + step / 2, h, -0.6);
    }
    m.box(brown, length + 0.5, 0.5, 0.8, 0, 4.7, 0);
    m.box(pale, length + 0.6, 0.5, 1, 0, h - 0.4, 0);
    m.box(pale, length + 2.4, 1.1, 2.4, 0, h + 2.8, 0.2);
  });
  m.pane('glazing', w - 4, 2.4, 0, h + 0.2, d / 2 - 1.6, 24, 1);
  m.box(DARK, w - 3, 2.8, d - 3.4, 0, h);
  m.box('#b7b1a4', w - 1, 0.4, d - 1, 0, h + 2.8);
  m.within(0, d / 2, 0, () => {
    m.panel('glazing', arch(5.2, 27, 24.6, true), 0.2, -w * 0.26, 5.4, 0.1);
    m.fine(() => { for (let i = 0; i < 9; i++) m.box(DARK, 5.2, 0.12, 0.16, -w * 0.26, 8 + i * 2.8, 0.3); for (const x of [-1.3, 0, 1.3]) m.box(DARK, 0.1, 25, 0.16, x - w * 0.26, 5.6, 0.3); });
    m.panel(pale, arch(6, 27.5, 24.6, true), 0.35, -w * 0.26, 5.2, 0, [arch(5.2, 27.1, 24.6, true)]);
    m.box('#f2ede0', 12, 2.3, 0.2, w * 0.36, h + 0.3, -1.3);
    m.sign('RAMADA', 10.6, 2, w * 0.36, h + 1.45, -1.16, '#d1303a', true);
    // Round canopy at the doors.
    const curve = (k: number) => Array.from({ length: 21 }, (_, i): XZ => { const a = (i / 20) * Math.PI; return [w * 0.2 + Math.cos(a) * 9 * k, Math.sin(a) * 6.4 * k]; });
    m.slab(pale, curve(1), 4.4, 1.6);
    m.slab(DARK, curve(1.01), 5, 0.3);
    m.slab('glow#ffe2ae', curve(0.93), 4.34, 0.08);
    for (const i of [3, 7, 13, 17]) { const [x, z] = curve(0.9)[i]; m.cylinder(tan, 0.42, 0.5, 4.4, x, 0, z, 12); }
    m.pane('lobby', 14, 3.8, w * 0.2, 0.3, 0.3, 9, 1);
    m.sign('RAMADA', 5.6, 1, w * 0.2, 5.3, 6.62, '#d1303a', true);
    m.box('stone#a7a299', 24, 0.1, 9, w * 0.2, 0, 4.6);
    for (const x of [-30, -14, -6, 32]) tree(m, x, 4, 3.4);
    flags(m, 3, 9, 4, 2, 9);
  });
  const rear = ([[-1317.6, -1529], [-1326.8, -1529.8], [-1325.9, -1539.9], [-1336.1, -1540.9], [-1336.7, -1534.7], [-1377.1, -1538.2], [-1379.9, -1509.7], [-1396.7, -1511.3], [-1399, -1484.8], [-1382.9, -1483.4], [-1381.4, -1500.6], [-1333.7, -1496.4], [-1332.4, -1512.2], [-1319.1, -1511.1]] as XZ[]).map(p => m.local(p));
  m.slab(tan, rear, 0, 6.6);
  walls(m, rear, (length, side) => {
    // The hall of weddings Osiyo Grand is in this wing.
    if (side === 13) { m.box('#5a2430', 11, 1.5, 0.2, 0, 4.4, 0.1); m.sign('OSIYO GRAND', 9.6, 1.1, 0, 5.15, 0.22, '#ffe3a3'); }
    for (let i = 0, n = Math.floor(length / 4); i < n; i++) m.pane('glazing', 2.4, 2.6, (i - (n - 1) / 2) * 4, 1.6, 0.06, 2, 1);
    m.box(pale, length + 0.4, 0.5, 0.7, 0, 6.4, 0);
  });
  return m.build();
}

export function courtyard() {
  const m = new Model(-881.6, 3533.5, facing(0.75, -0.66));
  const brown: Look = 'stone#75665c', dark: Look = 'stone#4f4640', white: Look = '#e6e4df', [w, h] = [57.9, 28.5];
  m.box(brown, w, h, 20, 0, 0, -1);
  const frame = (x: number, width: number, y: number, high: number, z: number) => {
    m.box(brown, width, 1.3, 1.2, x, y + high - 1.3, z);
    for (const s of [-1, 1]) m.box(brown, 1.3, high, 1.2, x + s * (width / 2 - 0.65), y, z);
    // A line of light runs inside the frame.
    m.box('glow#fff0c4', width - 3, 0.12, 0.1, x, y + high - 1.5, z + 0.62);
    for (const s of [-1, 1]) m.box('glow#fff0c4', 0.12, high - 2, 0.1, x + s * (width / 2 - 1.5), y, z + 0.62);
  };
  // Block of three bays steps forward on the left.
  m.box(brown, 20, h, 24, -18.8, 0, 1);
  m.within(-18.8, 13, 0, () => {
    for (let f = 0; f < 7; f++) for (const [x, width] of [[-6.6, 2.6], [-1.6, 4.6], [3.4, 2.6], [6.9, 2.2]]) { m.pane('glazing', width, 2.4, x, 5.2 + f * 3.2, 0.1, width > 4 ? 3 : 2, 1); m.fine(() => m.box(dark, width + 0.4, 0.14, 0.4, x, 5 + f * 3.2, 0.12)); }
    frame(0, 20, 0, h, 0.2);
    m.pane('lobby', 16, 3.4, 0, 0.5, 0.1, 9, 1);
  });
  // Tower with the name, tall slots under little arches.
  m.box(brown, 12, h + 3.4, 23, -2.6, 0, 0.6);
  m.within(-2.6, 12.1, 0, () => {
    for (const x of [-3, 0, 3]) { m.panel('glazing', arch(1.7, 19, 18, true), 0.06, x, 5.6, 0.06); m.fine(() => { for (let i = 0; i < 9; i++) m.box(dark, 1.9, 0.14, 0.2, x, 7.4 + i * 2, 0.1); }); }
    m.box('glow#fff0c4', 9.6, 0.14, 0.1, 0, h + 1.6, 0.1);
    m.sign('COURTYARD', 9, 1.5, 0, h - 0.6, 0.12, '#ffffff', true);
    m.sign('BY MARRIOTT', 4.6, 0.6, 2.2, h - 1.8, 0.12, '#ffffff', true);
    // Canopy on two pale piers.
    m.box(dark, 15, 1.1, 7.4, 0, 4.6, 3.8);
    m.box('glow#ffe2ae', 13.6, 0.08, 6, 0, 4.54, 3.8);
    for (const s of [-1, 1]) m.box(white, 1, 4.6, 1, s * 5.4, 0, 6.4);
    m.pane('lobby', 9, 3.8, 0, 0.3, 0.16, 6, 1);
    m.box('stone#a7a299', 20, 0.08, 10, 0, 0, 5);
  });
  // Long wing of white floors with balconies inside a dark frame.
  m.within(16.2, 9.1, 0, () => {
    const width = 25.4;
    m.box(white, width - 1.4, h - 6, 0.5, 0, 4.6, 0);
    for (let f = 0; f < 7; f++) for (let i = 0; i < 7; i++) {
      const [x, y] = [(i - 3) * 3.3, 5 + f * 3.1];
      m.pane('glazing', 1.7, 2.4, x, y, 0.3, 2, 1);
      m.fine(() => { m.box(white, 2.7, 0.14, 0.9, x, y - 0.14, 0.6); m.box('shine#9aa0a3', 2.6, 0.05, 0.05, x, y + 0.95, 1); for (let k = 0; k < 6; k++) m.box('shine#9aa0a3', 0.04, 0.95, 0.04, x - 1.25 + k * 0.5, y, 1); });
    }
    frame(0, width, 0, h - 1.6, 0.5);
    m.pane('lobby', width - 3, 3.4, 0, 0.5, 0.3, 14, 1);
  });
  m.within(0, -11, 180, () => { for (let f = 0; f < 7; f++) for (let i = 0; i < 15; i++) m.pane('glazing', 1.8, 2, (i - 7) * 3.7, 5 + f * 3.1, 0.06, 2, 1); });
  m.box('#8f8a82', w - 1, 0.3, 19, 0, h, -1);
  flags(m, -20, 21, 5, 2.2, 9);
  for (const x of [10, 15, 20, 25]) tree(m, x, 13, 2.6);
  return m.build();
}

export function hampton() {
  const m = new Model(370.5, 431.1, facing(0.64, 0.77));
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const grey: Look = '#7d7a74', yellow: Look = '#e2ae2e', black: Look = 'stone#2b2c2f', h = 28.5;
  const plan = at([[344.5, 431.5], [367.7, 403.6], [398.1, 428.8], [386.3, 443], [370.6, 430], [357.6, 445.5]]);
  m.slab(black, plan, 0, 4.2);
  m.slab('stone#f0eee9', plan, 4.2, h - 4.2);
  walls(m, plan, length => {
    // Strips of windows with grey and yellow panels between white blades, nothing repeated twice.
    const n = Math.max(1, Math.floor((length - 2) / 3.1));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 3.1;
      m.box(grey, 2, h - 6.2, 0.12, x, 5, 0.02);
      for (let f = 0; f < 7; f++) {
        const y = 5.4 + f * 3.15;
        const left = (i * 5 + f * 3) % 4 < 2;
        m.pane('glazing', 1.15, 1.9, x + (left ? 0.38 : -0.38), y, 0.12);
        if ((i * 7 + f * 5) % 3) m.box((i * 3 + f * 7) % 4 ? '#c9a878' : yellow, 0.62, 1.9, 0.12, x + (left ? -0.6 : 0.6), y, 0.04);
      }
      m.box('#fbfaf6', 0.34, h - 5.4, 0.5, x + 1.5, 4.6, 0.14);
      m.pane('lobby', 2.4, 3, x, 0.5, 0.06, 2, 1);
    }
    m.box('stone#f0eee9', length + 0.2, 1.3, 0.5, 0, h - 1, 0);
  });
  m.slab('#a5a199', scaled(plan, 1), h, 0.25);
  // Louvres hide the machines on the roof.
  const [tx, tz] = m.local([365, 414]);
  m.within(tx, tz, 0, () => { m.box('shine#3b3029', 13, 3.4, 11, 0, h, 0); m.fine(() => { for (let i = 0; i < 9; i++) for (const z of [-5.55, 5.55]) m.box('shine#5b4a3d', 13.1, 0.12, 0.1, 0, h + 0.3 + i * 0.36, z); }); });
  walls(m, plan, (length, side) => { if (side === 3) m.sign('HAMPTON BY HILTON', 11, 1.5, 0, h - 1.6, 0.42, '#c9352c', true); });
  const [cx, cz] = m.local([366, 437]);
  m.within(cx, cz, 0, () => { m.box(black, 9, 0.5, 5, 0, 4, 2); m.box('glow#ffe2ae', 8, 0.06, 4, 0, 3.95, 2); for (const s of [-1, 1]) m.box(black, 0.4, 4, 0.4, s * 4, 0, 4); });
  const [fx, fz] = m.local([394, 446]);
  flags(m, fx, fz, 4, 2, 9);
  return m.build();
}

export function radisson() {
  const m = new Model(454, -2554, facing(0.135, 0.99));
  const at = (ring: XZ[]) => ring.map(p => m.local(p));
  const cream: Look = 'stone#ecdcae', edge: Look = '#f2e7c6', h = 21.6;
  const plan = at([[440.9, -2580.3], [434.6, -2539.6], [471.8, -2535.3], [473.6, -2548.5], [454, -2551.2], [457.7, -2578]]);
  m.slab('shine#2a5a86', plan, 0, h);
  walls(m, plan, (length, side) => {
    // A prism of blue glass; cream walls with tall arched windows are hung on it.
    m.pane('blueGlazing', length + 0.02, h - 4.8, 0, 4.8, 0.06, Math.round(length / 1.5), 7);
    m.pane('lobby', length, 4, 0, 0.4, 0.06, Math.round(length / 2), 1);
    m.box(edge, length + 0.3, 0.8, 0.5, 0, 4.2, 0.04);
    const n = Math.floor(length / 5);
    for (let i = 0; i <= n; i++) m.box(cream, 0.9, 4.2, 0.9, (i - n / 2) * (length / n), 0, 0.2);
    if (length < 24) return;
    const [x0, wide] = [length * 0.1, length * 0.7];
    m.box(cream, wide, 11.6, 1.1, x0, 5.6, 0.4);
    m.box(edge, wide + 0.6, 0.7, 1.5, x0, 17, 0.4);
    const k = Math.round(wide / 3.9);
    for (let i = 0; i < k; i++) {
      const x = x0 + (i - (k - 1) / 2) * (wide / k);
      m.panel('blueGlazing', arch(1.9, 9.6, 8.7, true), 0.1, x, 6.4, 0.92);
      m.panel(edge, arch(2.5, 10, 8.7, true), 0.16, x, 6.3, 0.9, [arch(1.95, 9.7, 8.7, true)]);
      m.fine(() => { for (let f = 0; f < 4; f++) m.box('#2b4d72', 1.9, 0.14, 0.14, x, 8.3 + f * 2, 1); m.panel(edge, [[-1, 0], [1, 0], [0.3, -0.7], [-0.3, -0.7]], 0.4, x, 6.2, 0.9); });
    }
    if (side === 1) { m.box('stone#e6cd7c', 11.6, 1.5, 0.5, -length / 2 + 5.6, 3.8, 0.4); m.sign('RADISSON BLU', 8.6, 0.95, -length / 2 + 5.8, 4.56, 0.68, '#1f4f8a', true); }
  });
  m.slab('#a8a59d', scaled(plan, 1), h, 0.3);
  m.within(2, 16, 0, () => {
    // Entrance under a cream porch, a pylon with the name in the turning circle.
    m.box(edge, 13, 1, 6, -6, 4.3, 4);
    m.box('glow#ffe2ae', 12, 0.06, 5, -6, 4.24, 4);
    for (const x of [-11.6, -0.4]) m.box(cream, 0.9, 4.3, 0.9, x, 0, 6.2);
    m.cylinder('stone#c9c4b8', 5, 5, 0.35, 3, 0, 17, 26);
    m.cylinder('#5d7a3c', 4.6, 4.6, 0.12, 3, 0.35, 17, 26);
    for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) m.bar('shine#e8eaec', [3 + x, 0.3, 17 + z], [3 + x, 6, 17 + z], 0.08, 0.08, 5);
    m.fine(() => { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.bar('shine#e8eaec', [3 - s * 0.9, 0.6 + i * 1.1, 17.9], [3 + s * 0.9, 1.7 + i * 1.1, 17.9], 0.04, 0.04, 4); });
    m.box('#f4f5f5', 2.6, 6.4, 1.6, 3, 6, 17);
    m.sign('RADISSON', 2.4, 0.7, 3, 10.6, 17.82, '#1f4f8a', true);
    m.sign('BLU', 1.4, 0.8, 3, 9.6, 17.82, '#1f4f8a', true);
    flags(m, 18, 14, 6, 2, 9);
  });
  const back = at([[454, -2551.2], [473.6, -2548.5], [471.9, -2557.6], [478.4, -2605.1], [445, -2609.6], [440.9, -2580.3], [457.7, -2578]]);
  m.slab(cream, back, 0, 9.6);
  walls(m, back, length => { if (length > 8) for (let i = 0, n = Math.round(length / 3.6); i < n; i++) for (const y of [1.4, 5.6]) m.pane('sash', 1.6, 2, (i - (n - 1) / 2) * (length / n), y, 0.06); m.box(edge, length + 0.5, 0.5, 0.7, 0, 9.5, 0); });
  return m.build();
}

/** Twelve floors, by the pool on the twelfth; the outline and the drive to the west are on the map. Looks: a photograph of the hotel at dusk. */
export function doubleTree() {
  const m = new Model(3332.6, 892.7, facing(-1, 0));
  const white: Look = '#eceae6', slate: Look = 'stone#343843', gold: Look = 'glow#ffdf9a', [w, d, storey, foot] = [59.2, 15.4, 3.35, 5];
  const h = foot + 11 * storey;
  m.box(white, w - 1, h, d - 1);
  const window = (x: number, f: number) => m.pane('glazing', 1.5, 2.1, x, foot + f * storey + 0.6, 0.56, 2, 1);
  const front = (face: number) => {
    // From the street on: a strip of glass with a maze of golden light, a stack of balconies, pylons lit from above, balconies again.
    m.pane('glazing', 6.4, h - foot - 1, -24.6, foot + 0.4, 0.5, 4, 22);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
      // Every column of frames begins a third of a frame higher than the last, and every second frame is narrower.
      const [x, y, tall, half] = [-26.6 + i * 2, foot + 0.8 + k * 6 + i * 2, k % 2 ? 4.2 : 5.2, k % 2 ? 0.72 : 1.06];
      const top = Math.min(y + tall, h - 1);
      if (top - y < 1) continue;
      for (const s of [-1, 1]) m.box(gold, 0.15, top - y, 0.12, x + s * half, y, 0.62);
      for (const at of [y, top]) m.box(gold, half * 2, 0.15, 0.12, x, at, 0.62);
    }
    for (const x of [-28.8, -20.7]) m.box(white, 1.4, h, 1.3, x, 0, 0.1);
    for (const [from, to] of [[-20, -11.4], [13.2, 28]]) for (let f = 0; f < 11; f++) {
      for (let x = from + 2; x < to; x += 4.2) window(x, f);
      m.box(white, to - from, 0.24, 1.5, (from + to) / 2, foot + f * storey, 0.75);
      m.fine(() => m.box('glass', to - from, 0.9, 0.05, (from + to) / 2, foot + f * storey + 0.24, 1.45));
    }
    m.pane('glazing', 24, h - foot - 1.6, 0.8, foot + 0.4, 0.5, 14, 11);
    for (let i = 0; i < 8; i++) {
      m.box(white, 1.3, h - 1.2, 1.2, -10.6 + i * 3.3, 0, 0.3);
      m.box(gold, 0.22, 11, 0.08, -10.6 + i * 3.3, h - 13, 0.95);
    }
    m.box(slate, w - 3, foot - 0.4, 0.3, 0, 0, 0.35);
    for (let i = 0; i < 11; i++) m.pane('lobby', 4.2, 3.6, (i - 5) * 5, 0.4, 0.56, 3, 1);
    if (face) return;
    m.sign('DoubleTree', 17, 3.4, -18.4, h + 2.8, 0.4);
    m.sign('by Hilton', 6.4, 1.7, -6, h + 2, 0.4);
  };
  m.within(0, d / 2 - 0.5, 0, () => front(0));
  m.within(0, 0.5 - d / 2, 180, () => front(1));
  // The ends are dark plates in a white frame.
  for (const s of [-1, 1]) m.within(s * (w / 2 - 0.5), 0, s * -90, () => {
    m.box(slate, d - 3.6, h - 6, 0.4, 0, foot, 0.1);
    for (const e of [-1, 1]) m.box(white, 1.9, h + 1.4, 1.5, e * (d / 2 - 0.6), 0, 0);
    m.box(white, d + 0.7, 1.5, 1.5, 0, h, 0);
    m.pane('lobby', d - 4, 4, 0, 0.4, 0.3, 6, 1);
  });
  // Dark top floor behind a parapet, and the pool on the roof.
  m.box(slate, w - 4, 1.5, d - 1.2, 0, h);
  m.box(slate, 22, 3.6, 9, 12, h + 1.5);
  m.box(white, 17, 0.5, 6.4, -13, h + 1.5);
  m.box('shine#49b3cf', 16.2, 0.1, 5.6, -13, h + 1.95);
  m.within(0, d / 2, 0, () => {
    m.box(slate, 15, 0.7, 8.4, 0, 4.5, 4.4);
    m.box('glow#ffe2ae', 13.8, 0.06, 7.4, 0, 4.44, 4.4);
    for (const s of [-1, 1]) m.box(white, 0.8, 4.5, 0.8, s * 6.5, 0, 7.8);
    flags(m, 15, 9, 4, 2, 9);
    for (const x of [-20, -14, 24]) tree(m, x, 2.4, 2.8);
  });
  return m.build();
}

/** Two floors of halls behind a white frame and a wall of glass over them. The height follows from 165 rooms on this outline and from the photograph, where the top is not seen. */
export function anorSaffron() {
  const m = new Model(-1310.3, 3952.1, facing(-0.842, 0.539));
  const white: Look = '#efe9dd', bronze: Look = 'shine#8a5640', dark: Look = 'shine#2c2622', [w, d, base, h] = [77.6, 16.6, 9.4, 26.8];
  // The glass stands back from the street over the halls.
  m.within(0, -1.6, 0, () => {
    m.box(DARK, w - 1, h, d - 3.6);
    walls(m, [[-w / 2 + 0.4, 1.8 - d / 2], [w / 2 - 0.4, 1.8 - d / 2], [w / 2 - 0.4, d / 2 - 1.8], [0.4 - w / 2, d / 2 - 1.8]], length => {
      const n = Math.round(length / 1.3);
      m.pane('blueGlazing', length - 1.6, h - base, 0, base, 0.1, n, 10);
      m.fine(() => { for (let i = 0; i <= n; i += 2) m.box('shine#e6dcc8', 0.09, h - base, 0.26, (i / n - 0.5) * (length - 1.6), base, 0.16); });
      for (const s of [-1, 1]) m.box(white, 1, h + 0.6, 0.8, s * (length / 2 - 0.4), 0, 0);
      m.box(white, length + 0.4, 0.9, 0.9, 0, h, 0);
      if (length > 20) for (let i = 0; i < 13; i++) m.pane('lobby', 4.6, 3.6, (i - 6) * 5.6, 0.5, 0.1, 3, 1);
    });
    m.box('#a8a49b', w - 1.6, 0.3, d - 4.2, 0, h);
  });
  m.box(dark, w - 1, base - 0.6, 5, 0, 0, d / 2 - 3.2);
  m.within(0, d / 2 - 0.7, 0, () => {
    m.pane('lobby', w - 2, 3.9, 0, 0.3, 0.06, 52, 1);
    m.pane('glazing', w - 2, 3.4, 0, 4.5, 0.06, 52, 2);
    m.fine(() => { for (let i = 0; i <= 52; i++) m.box(bronze, 0.07, 7.8, 0.16, (i / 52 - 0.5) * (w - 2), 0.2, 0.1); });
    // The white band, bent where the portal leans out of it on two slanting legs.
    for (const s of [-1, 1]) {
      m.box(white, w / 2 - 12.5, 1.7, 5.6, s * (w / 4 + 6.25), base - 1.5, -2);
      m.box(white, 1, base, 1.6, s * (w / 2 - 0.5), 0, 0);
      m.panel(white, [[-1.1, 0], [0.9, 0], [1.9, 10.6], [-1.1, 10.6]].map(([x, y]): XZ => [s * (12.2 - x), y]), 2.8, 0, 0, -0.6);
      m.fine(() => { for (let i = 0; i < 4; i++) m.within(s * (16 + i * 5.2), -0.4, s * 24, () => m.gable(dark, 2.6, 0.9, 1.5, 0, base + 0.2)); });
    }
    m.box(white, 26.6, 1.9, 6.8, 0, 8.9, -1);
    m.box(bronze, 25, 1.1, 7.4, 0, 4.3, 3);
    m.box('glow#ffd9a0', 23.6, 0.06, 6, 0, 4.24, 3.4);
    m.box(bronze, 3.4, 3, 0.9, 0, 0.1, 0.5);
    m.pane('lobby', 2.9, 2.7, 0, 0.2, 1, 3, 1);
    m.sign('ANOR & SAFFRON', 15, 1.9, 0, 6.5, 6.4);
    m.sign('TASHKENT', 5.6, 0.75, 0, 4.86, 6.74);
    for (const x of [-22, -17, 17, 22]) { tree(m, x, 6.4, 2.6); m.box('#31502c', 4, 0.8, 1.2, x + 0.4, 0, 8.2); }
  });
  return m.build();
}

export const HOTELS: Landmark[] = [
  // 258 rooms: https://www.cvent.com; looks: https://commons.wikimedia.org/wiki/Category:Tashkent_City
  { name: 'Hilton Tashkent City', high: 91, face: [0.3, -0.95], about: 'Башня в 21 этаж в квартале Tashkent City, 258 номеров. Открыта в декабре 2019 года. Вечером по этажам бегут синие огни.', sources: ['https://www.hilton.com/en/locations/uzbekistan/tashkent/', 'https://www.skyscrapercenter.com/building/hilton-tashkent-hotel/34350'], clear: [[-2558.8, -291, 34], [-2595, -295, 26], [-2523, -288, 26]], since: 2016, build: hilton },
  // Looks: https://commons.wikimedia.org/wiki/Category:Hyatt_Regency_Tashkent
  { name: 'Hyatt Regency Tashkent', face: [-0.6, -0.8], about: 'Построен в 2016 году на улице Навои, 301 номер. На крыше круглого зала терраса ресторана Sette.', sources: ['https://tashkent.uz/en/city/interesting-places/121', 'https://tashkent.regency.hyatt.com/'], clear: [[-132, -549, 46], [-200, -573, 32], [-150, -600, 18]], since: 2016, build: hyatt },
  { name: 'Lotte City Hotel Tashkent Palace', face: [0.949, 0.316], about: 'Открыта в октябре 1958 года как гостиница «Ташкент» напротив театра имени Навои. Архитекторы Митхат Булатов и Леонид Караш. Первая в городе гостиница с внутренним двором и бассейном.', sources: ['https://tashkent.uz/en/city/interesting-places/61', 'https://www.lottehotel.com/tashkentpalace-city/en.html'], clear: [[-916, 168, 20], [-923.6, 190.8, 14], [-908.4, 145.2, 14], [-955, 190, 21], [-935, 108, 22]], build: lotte },
  // The first name: a stamp of 2001 on Wikimedia Commons, also for the looks.
  { name: 'AZIMUT Grand Hotel Tashkent', high: 55, face: [0.606, 0.795], about: 'Гостиница строилась как «Интерконтиненталь», позже звалась International Hotel. Нынешнее имя носит с 2025 года.', sources: ['https://www.spot.uz/ru/2025/07/15/international-hotel/', 'https://zamin.uz/en/uzbekistan/154630-international-tashkent-now-operated-by-azimut.html'], clear: [[306, -2924, 68]], build: azimut },
  // The former name is on the map.
  { name: 'Wyndham Tashkent', face: [0.47, 0.88], about: 'Раньше называлась Dedeman Silk Road. На углу сходятся два белых пилона, между ними чёрное стекло.', sources: ['https://www.wyndhamhotels.com/wyndham/tashkent-uzbekistan/wyndham-tashkent/overview', 'https://www.openstreetmap.org/way/32491442'], clear: [[45, -677, 24], [22, -678, 16], [62, -700, 14]], build: wyndham },
  { name: 'Swissotel Tashkent', face: [-0.97, 0.22], about: 'Гостиница на 182 номера, сеть открыла её в январе 2025 года. Стена из стекла отражает небо, над входом светится золотой навес.', sources: ['https://all.accor.com/hotel/C093/index.en.shtml'], clear: [[370.7, 835.1, 20], [383, 862, 16], [358, 808, 16]], since: 2016, build: swissotel },
  { name: 'Radisson Blu Tashkent', face: [-0.6, 0.8], about: 'Открыта в 2003 году на проспекте Амира Темура, 111 номеров.', sources: ['https://www.radissonhotels.com/en-us/hotels/radisson-tashkent', 'https://www.travelweekly.com/Hotels/Tashkent-Uzbekistan/Radisson-Blu-Hotel-Tashkent-p4397225'], clear: [[456, -2552, 22], [462, -2585, 26]], since: 2003, build: radisson },
  // The map has the name on a smaller house 250 m to the north-west; the page of the hotel gives 41.27992, 69.26912, and the photograph shows this long one.
  { name: 'Courtyard by Marriott Tashkent', face: [0.75, -0.66], about: 'Девять этажей на улице Кичик Бешёгоч. Место сверено с координатами на сайте Marriott.', sources: ['https://www.marriott.com/en-us/hotels/tascy-courtyard-tashkent/'], clear: [[-881.6, 3533.5, 24], [-894, 3519, 15], [-869, 3548, 15]], since: 2016, build: courtyard },
  { name: 'Hampton by Hilton Tashkent', face: [0.64, 0.77], about: 'Девять этажей на улице Истикбол, открыт в октябре 2021 года. Окна и цветные панели идут в разном порядке.', sources: ['https://www.hilton.com/en/locations/uzbekistan/tashkent/'], clear: [[370.5, 431, 20]], since: 2016, build: hampton },
  { name: 'Ramada by Wyndham Tashkent', face: [-0.087, 0.996], about: 'Двенадцать этажей терракотового цвета на улице Абдуллы Кадыри. В крыле со стороны Лабзака тойхона Osiyo Grand.', sources: ['https://www.wyndhamhotels.com/ramada/tashkent-uzbekistan/ramada-tashkent/overview'], clear: [[-1343, -1488.6, 32], [-1318, -1487, 14], [-1370, -1492, 14]], build: ramada },
  // Looks: the evening photograph on the third page.
  { name: 'DoubleTree by Hilton Tashkent', high: 47, face: [-0.74, -0.67], about: 'Двенадцать этажей на улице Махтумкули, открыт в апреле 2026 года. Вечером на фасаде горит золотой узор, бассейн под крышей.', sources: ['https://www.hilton.com/en/locations/uzbekistan/tashkent/', 'https://www.uzdaily.uz/ru/v-tashkente-otkrylsia-otel-doubletree-by-hilton/', 'https://samokatus.ru/hotels/uzbekistan/tashkent/doubletree-by-hilton-tashkent-tashkent'], clear: [[3332.6, 892.7, 20], [3332.6, 871, 12], [3332.6, 914, 12]], since: 2016, build: doubleTree },
  // Looks: «Hotel exterior at sunset» of the same page.
  { name: 'Anor and Saffron Tashkent', face: [-0.842, 0.539], about: 'Гостиница коллекции Curio на улице Абдуллы Каххара, 165 номеров. Открыта 29 сентября 2026 года. Высота стеклянной стены в модели примерная.', sources: ['https://www.hilton.com/en/locations/uzbekistan/tashkent/'], clear: [[-1310.3, 3952.1, 20], [-1296, 3974, 14], [-1324, 3930, 14]], since: 2016, build: anorSaffron },
];
