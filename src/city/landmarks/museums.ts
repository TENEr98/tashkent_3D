import { railGeometry } from '../geometry.ts';
import { exhibits, type Spot } from './exhibits.ts';
import { arch, around, dome, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Landmark } from './index.ts';
import type { Look } from './looks.ts';
import { coach, diesel, steam, type Steam } from './trains.ts';

const rail = (m: Model, a: XZ, b: XZ) => {
  // Cast-iron fence on a low wall.
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dz);
  m.within((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (Math.atan2(dz, dx) * 180) / Math.PI, () => {
    m.box('stone#7d3a2c', length, 0.45, 0.4);
    m.box('railings', length, 1.6, 0.02, 0, 0.45);
    for (let i = 0; i <= Math.round(length / 6.4); i++) m.box('shine#17191a', 0.14, 1.75, 0.14, Math.min(length / 2, -length / 2 + i * 6.4), 0.45);
  });
};
/** Two lanterns on a cast post. */
const lanterns = (m: Model, x: number, z: number, turn = 0) => m.within(x, z, turn, () => {
  m.cylinder('shine#17191a', 0.05, 0.09, 3.6, 0, 0, 0, 7);
  m.box('shine#17191a', 1.1, 0.05, 0.05, 0, 3.5);
  for (const s of [-0.55, 0.55]) {
    m.cylinder('glow#fff0c8', 0.17, 0.11, 0.34, s, 3.02, 0, 6);
    m.cylinder('shine#17191a', 0.03, 0.22, 0.14, s, 3.36, 0, 6);
  }
});

/** Point of a track next to a place, and where an engine standing there looks: towards the gate, where the line begins. */
function onto(track: XZ[], [x, z]: XZ): Spot {
  let best: [number, Spot] = [Infinity, [x, z, 0]];
  for (let i = 1; i < track.length; i++) {
    const [[ax, az], [bx, bz]] = [track[i - 1], track[i]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const [px, pz] = [ax + dx * t, az + dz * t];
    const off = Math.hypot(px - x, pz - z);
    if (off < best[0]) best = [off, [px, pz, (Math.atan2(-dz, -dx) * 180) / Math.PI]];
  }
  return best[1];
}

const GREEN: Look = 'shine#1f6b3c', DARK: Look = 'shine#1f5a44', BLACK: Look = 'shine#17191b', STRAW: Look = 'shine#dcc062', CRIMSON: Look = 'shine#a5261e';
const E_CLASS: Steam = { l: 11.6, t: 8.9, axles: [0, 5, 0], r: 0.66, b: 0.84, c: 2.7, domes: 3, funnel: 1.1 };

/** Tracks and engines stand where the map has them, every one by its outline there. */
const LINES: XZ[][] = [
  [[828, 1880.6], [851.2, 1860.2], [893, 1823.4], [935.6, 1787.7], [967.7, 1759.2], [987.8, 1742.7], [1007.8, 1724.9], [1022.6, 1708], [1034.8, 1691.5], [1040.5, 1682]],
  [[827, 1845.6], [862.9, 1819.2], [901, 1790.6], [926.4, 1771.2], [949.1, 1753.7], [974.8, 1732.5], [991.8, 1710.7], [999.1, 1690.1], [1003.8, 1661.5], [1008.8, 1622.3], [1012.5, 1595.5], [1014, 1584]],
  [[999.6, 1707], [1003.7, 1690.1], [1006.6, 1675.2], [1011.3, 1649.8], [1014.6, 1625.3], [1017.2, 1611.2], [1018.8, 1601]],
  [[1016.2, 1704], [1018, 1695.3], [1021.2, 1676.6], [1023.4, 1659]],
  [[1041.8, 1680], [1043.2, 1665]],
];

export function railwayMuseum() {
  const m = new Model(0, 0);
  const { bed, rails } = railGeometry(LINES.map(line => ({ p: line.flat().map(v => v * 10), w: 15, c: 2 as const })));
  m.add('ballast', bed, true);
  for (const g of rails) {
    g.deleteAttribute('normal'); // theirs are bytes and would not merge
    g.computeVertexNormals();
    m.add('shine#a3a9ac', g);
  }
  const put = (line: number, at: XZ, draw: () => void) => {
    const [x, z, turn] = onto(LINES[line], at);
    m.within(x, z, turn, draw, 0.24);
  };
  const engine = (line: number, at: XZ, spec: Steam) => put(line, at, () => steam(m, spec));
  // Along the street, from the gate on.
  engine(0, [839.4, 1870.6], { l: 13.4, t: 10.2, axles: [1, 3, 1], r: 0.925, b: 0.86, c: 2.95, body: GREEN, domes: 3, funnel: 0.8 });
  engine(0, [852.4, 1859.1], { l: 9.6, t: 0, axles: [0, 3, 0], r: 0.525, b: 0.62, c: 2.15, body: 'shine#1d3a2a', tank: true, domes: 1, funnel: 0.6 });
  put(0, [860.6, 1851.9], () => diesel(m, { l: 8.3, axles: 2, body: DARK, kind: 'hood', h: 2.6, rigid: true, bands: [[STRAW, 1.9, 0.12]] }));
  // The oldest engine has no outline on the map; it stands in the gap where photographs show it.
  engine(0, [870.8, 1842.9], { l: 9.7, t: 6.9, axles: [0, 4, 0], r: 0.6, b: 0.74, c: 2.4, domes: 1, funnel: 1.35, under: 3 });
  put(0, [881.3, 1833.3], () => diesel(m, { l: 8.9, axles: 3, body: DARK, kind: 'hood', h: 2.8, rigid: true, bands: [[STRAW, 2.05, 0.14]] }));
  engine(0, [893, 1823.4], { l: 12.6, t: 8.2, axles: [1, 5, 0], r: 0.66, b: 0.86, c: 2.75, domes: 2, funnel: 1.15 });
  put(0, [905.8, 1812.5], () => diesel(m, { l: 9.8, axles: 3, body: DARK, kind: 'hood', h: 2.9, rigid: true, bands: [[STRAW, 2.15, 0.14], [CRIMSON, 0, 0.3]] }));
  engine(0, [919.6, 1801.3], { ...E_CLASS, body: GREEN });
  put(0, [935.6, 1787.7], () => diesel(m, { l: 12.6, axles: 2, body: DARK, kind: 'hood', bands: [[STRAW, 2.2, 0.16]], nose: 'shine#e4e6e2' }));
  engine(0, [950.2, 1774.6], { ...E_CLASS, body: GREEN, coal: BLACK, domes: 1 });
  engine(0, [1007.8, 1724.9], { l: 12.9, t: 9.3, axles: [1, 5, 0], r: 0.66, b: 0.9, c: 2.85, domes: 2, funnel: 0.8 });
  put(0, [1022.6, 1708], () => diesel(m, { l: 16.4, axles: 3, body: 'shine#2b62ad', kind: 'box', bands: [[CRIMSON, 0, 0.25]], bows: true }));
  // The inner line.
  engine(1, [840.9, 1835.4], { l: 15.5, t: 13.4, axles: [2, 4, 2], r: 0.925, b: 1, c: 3.2, body: 'shine#2c8a45', wings: true, funnel: 0.45, under: 6 });
  put(1, [868.4, 1815.1], () => coach(m, { l: 24.4, body: 'shine#3a7fb4', band: 'shine#e4e6e2', decks: 2 }));
  put(1, [888.6, 1800], () => coach(m, { l: 23.6, body: 'shine#1d5a3c', band: 'shine#dfe3de' }));
  put(1, [908.6, 1784.9], () => coach(m, { l: 22.9, body: 'shine#8fae96', band: 'shine#e8e8e0', roof: 'shine#3c6fa3' }));
  engine(1, [927.6, 1770.3], { l: 14, t: 9.7, axles: [1, 5, 1], r: 0.75, b: 0.96, c: 3.05, casing: true, funnel: 0.6 });
  put(1, [949.1, 1753.7], () => diesel(m, { l: 21.7, axles: 3, body: 'shine#1f6b52', kind: 'cab', bands: [[CRIMSON, 1.05, 0.12], [CRIMSON, 1.35, 0.12], [STRAW, 0, 0.35]] }));
  engine(1, [974.8, 1732.5], { l: 16, t: 12.4, axles: [1, 5, 1], r: 0.75, b: 1.05, c: 3.15, domes: 1, funnel: 1.1, under: 6 });
  put(1, [991.8, 1710.7], () => diesel(m, { l: 19.2, axles: 3, body: 'shine#23704f', kind: 'cab', bands: [[CRIMSON, 0.95, 0.3], [STRAW, 0.8, 0.12], [STRAW, 0, 0.3]] }));
  for (const [x, z] of [[1002.4, 1670], [1005.1, 1652.9]] as XZ[]) put(1, [x, z], () => diesel(m, { l: 16.9, axles: 3, body: 'shine#2a7a45', kind: 'cab', bands: [[CRIMSON, 0.55, 0.1], [CRIMSON, 0.8, 0.1]] }));
  for (const [x, z] of [[1007.7, 1630.8], [1009.9, 1613.8]] as XZ[]) put(1, [x, z], () => diesel(m, { l: 16.9, axles: 3, body: 'shine#1d5c43', kind: 'cab', bands: [[CRIMSON, 0.75, 0.32], [STRAW, 1.1, 0.1]] }));
  put(1, [1012.5, 1595.5], () => diesel(m, { l: 16.9, axles: 3, body: 'shine#2459a8', kind: 'hood', bands: [[STRAW, 2.1, 0.22]] }));
  // Track machines, then the narrow-gauge train under its roof.
  engine(2, [1002.6, 1694.6], E_CLASS);
  for (const [x, z, l] of [[1006.1, 1678.3, 9], [1011.3, 1649.8, 6], [1017.2, 1611.2, 8]]) put(2, [x, z], () => {
    for (const s of [-1, 1]) m.bar('shine#2c3033', [s * l * 0.3, 0.45, -0.8], [s * l * 0.3, 0.45, 0.8], 0.45, 0.45, 12);
    m.box('shine#5b6a6c', l, 0.3, 2.7, 0, 0.9);
    m.box('shine#d9b65c', l * 0.36, 1.9, 2.3, -l * 0.18, 1.2);
    for (const s of [-1, 1]) m.box('shine#1b262d', l * 0.24, 0.7, 0.04, -l * 0.18, 2.1, s * 1.15);
    m.fine(() => {
      m.bar('shine#a5261e', [l * 0.2, 1.2, 0], [l * 0.2, 3.4, 0], 0.09, 0.09, 6);
      m.bar('shine#a5261e', [l * 0.2, 3.4, 0], [l * 0.48, 3.9, 0], 0.08, 0.06, 6);
    });
  });
  put(2, [1014.6, 1625.3], () => {
    coach(m, { l: 13, body: 'shine#c99e52', band: 'shine#c99e52', rows: 3 });
    for (const s of [-1, 1]) m.panel('shine#8b9092', [[s * 6.6, 0.2], [s * 9.2, 0.2], [s * 7.4, 2.6], [s * 6.6, 2.6]], 2.9, 0, 0, -1.45);
  });
  put(3, [1018, 1695.3], () => diesel(m, { l: 7.6, axles: 2, body: 'shine#2f62a5', kind: 'hood', h: 2.1, low: true, bands: [[STRAW, 0, 0.35]] }));
  for (const at of [[1019.5, 1686.3], [1021.2, 1676.6], [1022.6, 1666.8]] as XZ[]) put(3, at, () => coach(m, { l: 9.1, body: 'shine#2c6d4a', band: 'shine#e6e8e2', low: true, rows: 6 }));
  m.within(1020.6, 1678, 98, () => {
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) m.box('shine#e2e4e2', 0.16, 4.4 + s * 0.5, 0.16, -17.5 + i * 5, 0, s * 3.2);
    m.plate('shine#dfe3e2', [[-19, 3.4, -4], [19, 3.4, -4], [19, 5.4, 4], [-19, 5.4, 4]]);
    for (const s of [-1, 1]) m.box('shine#c9cecd', 38, 0.28, 0.2, 0, 4.2 + s * 0.6, s * 3.2);
  });
  put(4, [1042.5, 1672.5], () => {
    diesel(m, { l: 11, axles: 2, body: 'shine#e3d7a8', kind: 'hood', h: 2.3, rigid: true, bands: [[CRIMSON, 1.2, 0.08]] });
  });
  // The small green engine on a marble stand beside the gate.
  m.within(805, 1861.2, 9.7, () => {
    m.box('stone#7d4a40', 14.4, 0.35, 4.6);
    m.box('stone#d8d6d0', 13.4, 0.75, 3.4, 0, 0.35);
  });
  m.within(805, 1861.2, 189.7, () => steam(m, { l: 6.3, t: 5.3, axles: [0, 4, 0], r: 0.4, b: 0.56, c: 1.72, body: 'shine#1c8a72', domes: 1, funnel: 0.95, under: 3, narrow: true }), 1.1);
  // Gate: three arches of grey ribbed sheet with gilded letters.
  m.within(814.2, 1848.2, facing(-0.65, -0.76), () => {
    const [w, h, spring] = [23.4, 8.4, 4.6];
    const bay = w / 3;
    const outline: XZ[] = [[-w / 2 - 0.6, spring], [w / 2 + 0.6, spring], [w / 2 + 0.6, h], [-w / 2 - 0.6, h]];
    // Openings are cut out of the lower edge.
    const lower: XZ[] = [0, 1, 2].flatMap(i => arch(bay - 1, 2.6, 0.01, true).slice(1, -1).reverse().map(([x, y]): XZ => [x + (i - 1) * bay, spring + y]));
    m.panel('shine#a9b4bd', [outline[0], ...lower, outline[1], outline[2], outline[3]], 0.7, 0, 0, -0.35);
    m.box('shine#e8ebec', w + 1.9, 0.5, 1.2, 0, h);
    m.box('shine#e8ebec', w + 1.6, 0.16, 0.9, 0, h - 1.55);
    for (let i = 0; i <= 3; i++) {
      m.box('shine#a9b4bd', 0.62, spring, 0.62, (i - 1.5) * bay, 0);
      m.box('shine#e8ebec', 1.05, 0.5, 1.05, (i - 1.5) * bay, spring - 0.5);
      m.box('stone#7d4a40', 1.3, 0.9, 1.3, (i - 1.5) * bay, 0);
    }
    m.fine(() => { for (let i = 0; i < 52; i++) for (const s of [-1, 1]) m.box('shine#949fa8', 0.05, 1.5, 0.04, -w / 2 + (i + 0.5) * (w / 52), h - 1.5, s * 0.36); });
    m.sign('TEMIR YO‘L TEXNIKASI MUZEYI', 17, 0.95, 0, h - 0.72, 0.4, '#d8a93a');
    for (const x of [-bay, bay]) m.box('railings', bay - 1, 1.6, 0.02, x, 0.5);
  });
  for (const line of [[[806.4, 1857.4], [825.1, 1877.1], [833.1, 1885.9], [1018.8, 1725.5], [1032.5, 1713.4], [1040.5, 1703], [1046, 1693.8], [1056.6, 1684.2]], [[823.6, 1839.8], [956.5, 1741.1], [972.4, 1728.6], [984.3, 1717.1], [991.9, 1702.6], [997.1, 1680.3], [1014.6, 1566]]] as XZ[][]) {
    line.slice(1).forEach((b, i) => rail(m, line[i], b));
  }
  // Paved walk between the lines with cast lamps.
  const walk: XZ[] = [[817, 1851], [838, 1851.5], [878, 1817.5], [940, 1766], [990, 1724], [1004, 1707]];
  walk.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = walk[i];
    const length = Math.hypot(bx - ax, bz - az);
    m.within((ax + bx) / 2, (az + bz) / 2, (Math.atan2(bz - az, bx - ax) * 180) / Math.PI, () => {
      m.box('stone#b7b3aa', length + 1.5, 0.08, 3.2);
      for (let k = 0; k < length / 16; k++) m.within(-length / 2 + 6 + k * 16, k % 2 ? 2 : -2, 0, () => lanterns(m, 0, 0));
    });
  });
  const [te, vl, da, te1] = [onto(LINES[0], [987.8, 1742.7]), onto(LINES[0], [1035.4, 1690.6]), onto(LINES[0], [967.7, 1759.2]), onto(LINES[1], [998.9, 1689.4])];
  const raised = ([x, z, turn]: Spot): Spot => [x, z, turn, 0.24];
  return exhibits(m.build(), { br52: [raised(te)], vl60: [raised(vl)], te1: [raised(da), raised(te1)] });
}

// ---------- buildings after photographs ----------

/** Evergreen bushes that grow by the doors of every museum. */
const bush = (m: Model, x: number, z: number, h: number, r = h * 0.3) => m.turned('#2f4a2c', [[r * 0.6, 0], [r, h * 0.22], [r * 0.72, h * 0.6], [0, h]], x, 0, z, 9);
const NAVY: Look = '#3a3f63', CORNICE: Look = '#ebe8e1';

/** Straight cornice with teeth under it, along a wall at z = 0. */
const cornice = (m: Model, look: Look, length: number, y: number, h: number, out: number, x = 0, z = 0) => {
  m.box(look, length + out, h, out * 2, x, y, z);
  m.box(look, length + out * 0.4, h * 0.35, out * 1.3, x, y - h * 0.35, z);
  m.fine(() => { for (let i = 0, n = Math.round(length / 0.7); i < n; i++) m.box(look, 0.3, h * 0.3, out * 0.5, x - length / 2 + ((i + 0.5) * length) / n, y - h * 0.6, z + out * 0.35); });
};

export function natureMuseum() {
  const m = new Model(-3420.1, -2023.9, facing(0.425, 0.905));
  const granite: Look = 'stone#8c5d50';
  m.box(granite, 94, 1.2, 34, 0, 0, -2);
  m.box(granite, 34, 1.2, 46, 0, 0, 0);
  // Two wings of yellow brick with tall arched windows in white frames.
  for (const [x0, x1, front, n] of [[-46, -15, 14.4, 5], [14, 46, 12.5, 6]]) {
    const [x, w] = [(x0 + x1) / 2, x1 - x0];
    m.box('brick', w - 0.5, 9, front + 16.5, x, 1.2, (front - 17.5) / 2);
    m.box('#a7a39a', w - 0.6, 0.7, front + 16.4, x, 10.2, (front - 17.5) / 2);
    const window = (length: number, count: number) => {
      const step = length / count;
      const holes = Array.from({ length: count }, (_, i) => arch(2.7, 7, 5.65, true).map(([a, b]): XZ => [a + (i + 0.5) * step - length / 2, b + 1.7]));
      m.pierced('brick', [[-length / 2, 1.2], [length / 2, 1.2], [length / 2, 10.2], [-length / 2, 10.2]], holes, 0.5, 0.5);
      for (let i = 0; i < count; i++) {
        const at = (i + 0.5) * step - length / 2;
        m.pane('glazing', 2.7, 7, at, 1.7, 0.03, 3, 6);
        m.panel(CORNICE, arch(3.1, 7.2, 5.65, true), 0.14, at, 1.7, 0.46, [arch(2.7, 7, 5.65, true)]);
        m.fine(() => m.panel('#c9a54a', arch(1.5, 1.5, 0.75, true).map(([a, b]): XZ => [a, b]), 0.05, at, 6.9, 0.2));
      }
      cornice(m, CORNICE, length, 10.2, 1.2, 0.8, 0, 0.4);
    };
    m.within(x, front, 0, () => window(w, n));
    const side = x < 0 ? -1 : 1;
    m.within(side * 45.7, (front - 17.5) / 2, side * -90, () => window(front + 16.5, 4));
    m.within(x, -17, 180, () => window(w, n));
  }
  // The middle: pylons of brick with violet strips, between them a deep porch with carved columns.
  m.box('brick', 29.4, 13.6, 34, 0, 1.2, -5.6);
  for (const s of [-1, 1]) {
    m.box('brick', 7.6, 13.6, 9.6, s * 11, 1.2, 16);
    m.box(NAVY, 0.55, 12.4, 0.12, s * 12.6, 1.6, 20.84);
    m.box(NAVY, 0.12, 12.4, 0.55, s * 14.84, 1.6, 17);
    m.box('brick', 0.9, 13.6, 3.4, s * 7.6, 1.2, 18.8);
    for (const x of [5.5, 6.6]) {
      m.turned('#9a6234', [[0.42, 0], [0.3, 0.5], [0.24, 0.9], [0.36, 1.6], [0.3, 4.6], [0.25, 6.4], [0.5, 7.1], [0.62, 7.6]], s * x, 1.8, 16.6, 10);
      m.cylinder(granite, 0.42, 0.5, 0.6, s * x, 1.2, 16.6, 8);
    }
  }
  m.box('#d9b7a2', 14.4, 3.2, 0.3, 0, 1.2, 11.5);
  for (const x of [-3.4, 0, 3.4]) m.box('wood', 2, 2.7, 0.2, x, 1.2, 11.7);
  for (const x of [-9, -3, 3, 9]) m.within(x, -22.6, 180, () => { m.panel('glazing', arch(2.4, 7, 5.8, true), 0.05, 0, 3); m.panel(CORNICE, arch(2.9, 7.25, 5.8, true), 0.12, 0, 3, 0, [arch(2.4, 7, 5.8, true)]); });
  // Window of white girih stars over the doors.
  m.pane('blueGlazing', 11.4, 4.4, 0, 4.6, 11.7, 6, 3);
  m.fine(() => {
    for (let i = -1; i <= 1; i++) for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      m.bar(CORNICE, [i * 3.8, 6.8, 11.85], [i * 3.8 + Math.cos(a) * 2.1, 6.8 + Math.sin(a) * 2.1, 11.85], 0.05, 0.05, 4);
      m.bar(CORNICE, [i * 3.8 + Math.cos(a) * 1.5, 6.8 + Math.sin(a) * 1.5, 11.85], [i * 3.8 + Math.cos(a + Math.PI / 4) * 1.5, 6.8 + Math.sin(a + Math.PI / 4) * 1.5, 11.85], 0.05, 0.05, 4);
    }
  });
  m.box(NAVY, 14.4, 1.5, 0.5, 0, 9.4, 18.6);
  m.sign('O‘ZBEKISTON DAVLAT TABIAT MUZEYI', 13, 0.95, 0, 10.15, 18.88, '#e6cf8d');
  m.box('brick', 14.4, 0.4, 7.4, 0, 9, 15);
  m.pane('glazing', 14.4, 2.3, 0, 11, 15.4, 9, 1);
  // The white crown bends forward over the porch.
  const crown: XZ[] = [[-16.2, -23.8], [15.2, -23.8], [15.2, 21.6], [8.4, 21.9], [5.4, 23.2], [2.6, 23.9], [-0.7, 24.2], [-4, 23.9], [-7, 23.2], [-10.2, 21.9], [-16.2, 21.6]];
  m.slab(CORNICE, crown, 14.8, 1.7);
  m.slab(CORNICE, crown.map(([x, z]): XZ => [x * 1.03, z * 1.03]), 16.3, 0.5);
  m.slab('#b9b4a8', crown.map(([x, z]): XZ => [x * 0.97, z * 0.97]), 14.2, 0.6);
  dome(m, 'azure', 8.6, 0, 0, 16.6, 1.2, { wall: 'white', tall: 0.94 });
  steps(m, granite, 14, 5, 6, 0, 24.5, 0.2, 0.45);
  for (const [x, z, h] of [[-13, 25, 3.4], [-10.6, 27, 2.2], [11.6, 25.4, 3.6], [14, 27, 2], [-24, 19, 2.4], [-34, 19, 2], [25, 17, 2.4], [36, 17, 2.2]]) bush(m, x, z, h, h * 0.42);
  return m.build();
}

export function fineArtsGallery() {
  const m = new Model(-705.8, -458.3, facing(-0.328, 0.945));
  const [w, d] = [69.1, 54.2];
  const plinth: Look = 'stone#6f463b', ochre: Look = '#d8bd88', grey: Look = 'stone#a9b2b8';
  m.box(plinth, w + 1.6, 1.9, d + 1.6);
  m.box('#f0eee8', w - 10.5, 10, d - 10.5, 0, 1.9);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], length => {
    const n = Math.round((length - 11) / 7.6);
    const bay = (length - 11) / n;
    for (let i = 0; i <= n; i++) {
      // A bundle of three marble shafts with a flower for a capital.
      const x = (i - n / 2) * bay;
      if (i && i < n) {
        for (const [a, b] of [[-0.3, 0], [0.3, 0], [0, 0.32]]) m.cylinder(grey, 0.34, 0.38, 7.9, x + a, 2.5, -1.1 + b, 8);
        m.cylinder(plinth, 0.95, 1, 0.6, x, 1.9, -1, 10);
        m.turned(ochre, [[0.6, 0], [0.72, 0.4], [0.98, 1.3], [1.06, 1.6]], x, 10.3, -1, 12);
      }
      if (i === n) continue;
      // Shallow arches with stalactites in the beam over every bay.
      const at = x + bay / 2;
      m.fine(() => {
        m.panel('#c5a873', arch(bay * 0.82, 1.6, 0.35, true), 0.14, at, 12.5, 0, [arch(bay * 0.76, 1.42, 0.35, true)]);
        for (let k = 0; k < 11; k++) m.box('#c5a873', 0.28, 0.34 + 0.2 * Math.sin((k / 10) * Math.PI), 0.24, at + (k - 5) * bay * 0.066, 12.25, 0);
      });
    }
    m.box(ochre, length + 0.6, 3.1, 3, 0, 11.9, -1.2);
    m.box('#e2cc9e', length + 1, 0.35, 3.4, 0, 14.8, -1.2);
    // The wall behind: blue glass in tall bays, yellow panels, fluted marble strips.
    const back = length - 10.6;
    for (const s of [-1, 1]) {
      m.pane('blueGlazing', back * 0.2, 9.4, s * back * 0.2, 1.9, -4.6, 5, 7);
      for (const e of [-1, 1]) m.box('#1f2a35', 0.25, 9.6, 0.5, s * back * 0.2 + e * back * 0.1, 1.9, -4.7);
      m.box('#e6d28c', back * 0.12, 8.6, 0.2, s * back * 0.41, 2.1, -5.1);
      m.fine(() => { for (let k = 0; k < 6; k++) m.box(grey, 0.2, 7, 0.25, s * back * 0.335 + (k - 2.5) * 0.36, 2.8, -5.05); });
    }
    m.box('#e6d28c', back * 0.14, 8.6, 0.2, 0, 2.1, -5.1);
  });
  // Corner towers of white stucco with inlaid marble under ochre brackets.
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.within(x * (w / 2 - 2.4), z * (d / 2 - 2.4), 0, () => {
    m.box('#f2f0ea', 4.9, 10, 4.9, 0, 1.9);
    around(m, 4.9, 4.9, () => {
      m.fine(() => { for (let k = 0; k < 7; k++) m.box(grey, 0.2, 6.6, 0.14, (k - 3) * 0.27, 2.6, 0.03); });
      m.panel(ochre, [[-1.3, 0], [1.3, 0], [0, -1.5]], 0.25, 0, 11.9, 0);
      m.panel(ochre, arch(3.4, 1.2, 0.2, true), 0.2, 0, 12, 0.1);
    });
  });
  m.box('#bdb9ae', w - 4, 0.3, d - 4, 0, 15);
  // Glass dome over the round hall.
  m.cylinder('#ece9e2', 11.6, 11.6, 1, 0, 15.2, 0, 40);
  m.turned('glass', [[11.2, 0], [9.8, 2], [7, 3.5], [3.6, 4.4], [0, 4.7]], 0, 16.1, 0, 32);
  for (let i = 0; i < 16; i++) m.within(0, 0, i * 22.5, () => { for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) { const p: XZ[] = [[11.25, 0], [9.85, 2], [7.05, 3.5], [3.6, 4.4]]; m.bar('#ece9e2', [0, 16.1 + p[a][1], p[a][0]], [0, 16.1 + p[b][1], p[b][0]], 0.12, 0.12, 4); } });
  for (let i = 0; i < 10; i++) m.box(plinth, 17, 0.19 * (10 - i), 0.5, -8, 0, d / 2 + 1 + i * 0.5);
  m.sign('O‘ZBEKISTON TASVIRIY SAN‘AT GALEREYASI', 13, 0.8, 8.4, 6.6, d / 2 - 4.9, '#8a7238');
  for (let i = 0; i < 6; i++) bush(m, -30 + i * 12 + (i > 2 ? 4 : 0), d / 2 + 3.4, 2.8, 0.9);
  return m.build();
}

export function olympicGlory() {
  const m = new Model(-717, -1477, facing(0.74, 0.67));
  const granite: Look = 'stone#5d3d36', white: Look = '#eeeae2', cobalt: Look = 'stone#3648ad';
  m.cylinder(granite, 21, 22, 1.5, 0, 0, 0, 48);
  steps(m, granite, 21, 9, 8, 0, 19.5, 0.19, 0.5);
  // The ground floor steps back, so the drum seems to float.
  m.cylinder('#d8a78c', 12.4, 12.4, 4.4, 0, 1.5, 0, 32);
  const n = 16;
  for (let i = 0; i < n; i++) m.within(0, 0, ((i + 0.5) * 360) / n, () => {
    m.pane(i === 0 || i === n - 1 ? 'lobby' : 'glazing', 4.4, 4, 0, 1.6, 12.6, 3, 1);
    m.panel('stone#3a2a27', [[0, 0], [1.4, 0], [3.4, 4.4], [0, 4.4]].map(([a, b]): XZ => [a, b]), 0.5, 0, 1.5, -0.25);
  });
  for (let i = 0; i < n; i++) m.within(0, 0, (i * 360) / n, () => m.within(0, 0, -90, () => m.panel('stone#3a2a27', [[12, 0], [13.6, 0], [16, 4.5], [12, 4.5]], 0.55, 0, 1.5, -0.27)));
  // Drum: white ribs, stripes of cobalt mosaic, and between them panels of interlaced stars.
  m.turned(white, [[13, 5.9], [17.3, 5.9], [17.1, 15.6], [16.4, 16.2], [15.4, 16.2], [15.4, 15.4], [0, 15.4]], 0, 0, 0, 64);
  const sector = (2 * Math.PI * 17.2) / n;
  for (let i = 0; i < n; i++) m.within(0, 0, ((i + 0.5) * 360) / n, () => {
    m.box(cobalt, 4.1, 7.6, 0.3, 0, 7.3, 17.2);
    for (let k = 0; k < 3; k++) {
      const y = 8.55 + k * 2.5;
      for (const turn of [0, 45]) m.within(0, 0, 0, () => {
        const c = 1.12 * (turn ? Math.SQRT2 * 0.9 : 1);
        const p: XZ[] = turn ? [[c, 0], [0, c], [-c, 0], [0, -c]] : [[c, c], [-c, c], [-c, -c], [c, -c]];
        p.forEach(([ax, ay], q) => { const [bx, by] = p[(q + 1) % 4]; m.bar(white, [ax, y + ay, 17.42], [bx, y + by, 17.42], 0.11, 0.11, 4); });
      });
    }
    for (const s of [-1, 1]) m.box(white, 0.2, 7.9, 0.4, s * 2.15, 7.2, 17.2);
  });
  for (let i = 0; i < n; i++) m.within(0, 0, (i * 360) / n, () => {
    m.box(cobalt, sector - 4.8, 7.2, 0.2, 0, 7.6, 17.24);
    for (let k = 0; k < 4; k++) m.box(white, 0.17, 9.6, 0.4, (k - 1.5) * 0.52, 6, 17.24);
  });
  m.turned(white, [[9, 0], [9, 3.6], [8.4, 4], [0, 4]], 0, 15.4, 0, 40);
  for (const s of [-1, 1]) m.within(0, 0, s * 9, () => m.box('#1f9ed2', 3.8, 1.5, 0.2, 0, 6.1, 17.55));
  m.within(0, 0, 9, () => { m.sign('OLIMPIYA', 2.6, 0.5, 0, 7.2, 17.68, '#f3e6b2'); m.sign('SHON-SHUHRATI MUZEYI', 3.5, 0.45, 0, 6.6, 17.68, '#f3e6b2'); });
  m.within(0, 0, -9, () => { m.sign('MUSEUM OF', 2.6, 0.5, 0, 7.2, 17.68, '#f3e6b2'); m.sign('OLYMPIC GLORY', 3.2, 0.45, 0, 6.6, 17.68, '#f3e6b2'); });
  for (const s of [-1, 1]) for (const a of [38, 55, 74]) m.within(0, 0, s * a, () => bush(m, 0, 24, 4.6, 1.5));
  return m.build();
}

export function repressionMuseum() {
  // Long side to the east; doors at the ends, under raised wooden porches.
  const m = new Model(710.7, -3956.2, facing(0.989, 0.146));
  const [w, d] = [55.6, 28.4];
  const granite: Look = 'stone#a8705f', wood: Look = '#a9682f', pale: Look = '#c98c4c', wall: Look = '#e9e2d3';
  m.box(granite, w, 1.3, d);
  m.box('stone#8d9390', w - 7.4, 0.5, d - 7.4, 0, 1.3);
  m.box(wall, w - 7.8, 4.9, d - 7.8, 0, 1.3);
  const pillar = (x: number, z: number, h: number) => {
    m.turned(pale, [[0.16, 0], [0.27, 0.5], [0.2, 0.9], [0.25, 1.6], [0.17, h - 1.2]], x, 1.95, z, 8);
    m.cylinder('#f1efe9', 0.2, 0.36, 0.65, x, 1.3, z, 8);
    for (const [k, y] of [[0.42, h - 0.62], [0.66, h - 0.4], [0.95, h - 0.2]]) m.box(pale, k, 0.22, k, x, y + 1.35, z);
  };
  /** Blue tiled window in a frame. */
  const window = (x: number) => {
    m.box('#2f4f9e', 2.2, 3.3, 0.1, x, 2.2, 0.03);
    m.box('tile', 1.8, 2.9, 0.12, x, 2.4, 0.06);
    m.fine(() => { for (const s of [-1, 1]) m.box('#f1ece0', 0.18, 3.9, 0.12, x + s * 1.5, 1.9, 0.03); m.box('#f1ece0', 3.2, 0.18, 0.12, x, 5.75, 0.03); });
  };
  const porch = (depth: number) => {
    // Raised frame with a cusped wooden arch over the door.
    m.box(wood, 9.4, 0.5, 5.2, 0, 8.9, depth - 2.2);
    m.box(pale, 10, 0.35, 5.8, 0, 9.4, depth - 2.2);
    m.box(wood, 10.6, 0.22, 6.4, 0, 9.75, depth - 2.2);
    m.panel(wood, [[-4.6, 0], [4.6, 0], [4.6, 3.1], [-4.6, 3.1]], 0.4, 0, 5.9, depth - 0.3, [arch(3.9, 2.4, 0.5).map(([a, b]): XZ => [a, b + 0.02])]);
    for (const s of [-1, 1]) m.box(wood, 0.4, 3.1, 4.4, s * 4.4, 5.9, depth - 2.4);
    m.fine(() => { for (let i = 0; i < 16; i++) m.box(pale, 0.22, 0.3, 0.5, (i - 7.5) * 0.58, 8.6, depth + 0.3); });
    m.box('tile', 4.6, 6.4, 0.3, 0, 1.3, 0.1);
    m.panel('wood', arch(2.3, 4.4, 3), 0.2, 0, 1.3, 0.2);
    for (let i = 0; i < 7; i++) m.box(granite, 6.4, 0.186 * (7 - i), 0.42, 0, 0, depth + 0.5 + i * 0.42);
    for (const s of [-1, 1]) m.box(granite, 0.6, 1.5, 3.4, s * 3.5, 0, depth + 1.9);
  };
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    const long = side % 2 === 0;
    const n = Math.round((length - 1.6) / 4);
    for (let i = 0; i < n; i++) pillar(-length / 2 + 0.8 + (i * (length - 1.6)) / n, -0.8, 4.9);
    m.fine(() => { for (let i = 0; i < n * 2; i++) if (Math.abs(i - n) > 1.6 || long) m.box('#efeee9', 0.16, 0.85, 0.16, -length / 2 + 0.8 + (i * (length - 1.6)) / n / 2, 1.3, -0.35); });
    m.within(0, -3.9, 0, () => {
      const k = long ? 10 : 4;
      for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * (long ? 4.4 : 3.9); if (long ? Math.abs(x) > 3 : Math.abs(x) > 2.6) window(x + (long ? 0 : Math.sign(x) * 1.6)); }
      porch(3.6);
    });
    // Deep eaves in carved steps with brackets.
    m.box(wood, length, 0.5, 1.6, 0, 6.2, -0.8);
    m.fine(() => { for (let i = 0, q = Math.round(length / 0.62); i < q; i++) m.box(pale, 0.24, 0.26, 0.9, -length / 2 + ((i + 0.5) * length) / q, 6.7, 0.15); });
  });
  m.box(wood, w + 1.8, 0.3, d + 1.8, 0, 6.9);
  m.box(pale, w + 2.6, 0.24, d + 2.6, 0, 7.2);
  m.box('#7d6a55', w + 2, 0.2, d + 2, 0, 7.44);
  for (const x of [-14.2, 14.2]) {
    m.cylinder('#6fa9c4', 7, 7.2, 1.1, x, 7.5, 0, 36);
    m.fine(() => { for (let i = 0; i < 30; i++) m.within(x, 0, i * 12, () => m.panel('#e8efee', arch(1.1, 0.8, 0.3), 0.06, 0, 7.6, 7.12)); });
    m.turned('turquoise', [[6.8, 0], [6.9, 0.9], [6.6, 2.4], [5.7, 4.1], [4.1, 5.5], [2.2, 6.3], [1.1, 6.6], [1.1, 7.6], [1.3, 7.7], [1.2, 8.3], [0.6, 8.9], [0, 9.2]], x, 8.6, 0, 36);
    m.cylinder('gold', 0.03, 0.12, 1.6, x, 17.6, 0, 8);
  }
  for (const [x, z] of [[-20, 17.5], [-9, 17.5], [9, 17.5], [20, 17.5], [31, 8], [31, -8], [-31, 8], [-31, -8]]) bush(m, x, z, 2.2, 0.9);
  return m.build();
}

export function planetarium() {
  const m = new Model(-3136, -1691.8, facing(0.435, 0.9));
  const sky: Look = '#2f8fd6', pale: Look = '#55b0ea', slate: Look = 'stone#8d9296', night: Look = '#12284d';
  m.box(slate, 31, 1.6, 31);
  for (let i = 0; i < 9; i++) m.box(slate, 27, 0.178 * (9 - i), 0.5, 0, 0, 15.7 + i * 0.5);
  // Glass hall behind the porch, a strip of painted night over it, a globe in the round window.
  m.box(night, 23, 5.2, 20, 0, 1.6, -2.4);
  walls(m, [[-11.6, -12.6], [11.6, -12.6], [11.6, 7.7], [-11.6, 7.7]], (length, side) => {
    m.pane('glazing', length - 1, 3.7, 0, 1.65, 0.06, Math.round(length / 1.5), 3);
    if (side === 2) {
      m.panel(sky, [...arch(3.2, 5, 3.4, true)], 0.2, 0, 1.8, 0.1, [arch(2, 3, 2, true)]);
      m.turned('#c4602c', Array.from({ length: 9 }, (_, i): XZ => [1.25 * Math.sin((i * Math.PI) / 8), 1.25 - 1.25 * Math.cos((i * Math.PI) / 8)]), 0, 4.1, 0.6, 20);
      m.pane('lobby', 3, 2.4, 0, 1.6, 0.14, 2, 1);
    }
  });
  walls(m, [[-13.9, -13.6], [13.9, -13.6], [13.9, 13.6], [-13.9, 13.6]], length => {
    // Pairs of piers with an arch at the corners, two single ones between.
    for (const s of [-1, 1]) m.within(s * (length / 2 - 2.2), -0.7, 0, () => {
      m.panel(pale, [[-1.9, 0], [1.9, 0], [1.9, 4.9], [-1.9, 4.9]], 1, 0, 1.6, -0.5, [arch(1.3, 4.1, 3.45, true)]);
      m.panel('#e8f4fb', arch(1.7, 4.3, 3.45, true), 0.12, 0, 1.6, 0.5, [arch(1.3, 4.1, 3.45, true)]);
      for (const e of [-1, 1]) m.box(sky, 0.55, 4.9, 1.2, e * 1.6, 1.6);
    });
    for (const s of [-1, 1]) {
      m.box(pale, 0.7, 4.6, 0.7, s * length * 0.14, 1.6, -0.8);
      m.box(sky, 1.7, 0.5, 1.5, s * length * 0.14, 6, -0.8);
    }
  });
  m.within(0, 0, 45, () => { m.cylinder(sky, 21.4, 19.9, 1.5, 0, 6.5, 0, 4); m.cylinder(pale, 21.6, 21.4, 0.2, 0, 8, 0, 4); });
  m.sign('PLANETARIY', 13.5, 1.15, 0, 7.3, 15.02, '#d2404a', true);
  m.turned('turquoise', [[10.8, 0], [9.4, 1.2], [6.6, 2.5], [3.2, 3.4], [1, 3.8], [0.8, 4.2], [0.3, 4.3], [0, 6.4]], 0, 8, 0, 40);
  for (let i = 0; i < 24; i++) m.within(0, 0, i * 15, () => { for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) { const p: XZ[] = [[10.8, 0], [9.4, 1.2], [6.6, 2.5], [3.2, 3.4]]; m.bar('#8fe0e6', [0, 8.05 + p[a][1], p[a][0]], [0, 8.05 + p[b][1], p[b][0]], 0.1, 0.1, 4); } });
  return m.build();
}

// ---------- the list ----------

const along = LINES.flatMap(line => line.slice(1).flatMap(([bx, bz], i): [number, number, number][] => {
  const [ax, az] = line[i];
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 9);
  return Array.from({ length: n }, (_, k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 6]);
}));

export const MUSEUMS: Landmark[] = [
  // https://www.advantour.com/rus/uzbekistan/tashkent/railway-museum.htm ; places and kinds of the engines: OpenStreetMap ; looks: https://commons.wikimedia.org/wiki/Category:Tashkent_railway_museum
  { name: 'Музей железнодорожной техники', face: [-0.65, -0.76], page: false, about: 'Паровозы, тепловозы, электровозы и вагоны под открытым небом. Открыт 4 августа 1989 года. Самый старый паровоз, Ов-1534, построен в 1914 году.', clear: [[834, 1846, 14], ...along], since: 1989, build: railwayMuseum },
  // https://www.orexca.com/rus/uzbekistan/tashkent/museum_nature.htm, https://avesta.tj/?p=228054 ; looks: https://commons.wikimedia.org/wiki/Category:State_Museum_of_Nature_of_Uzbekistan
  { name: 'Государственный музей природы Узбекистана', face: [0.425, 0.905], page: false, about: 'В фондах больше 400 тысяч зоологических и геологических экспонатов, залы показывают природу страны ландшафтами.', clear: [[-3420, -2024, 40]], build: natureMuseum },
  // https://tashkent.uz/en/city/interesting-places/120 ; looks: files 153 and 154 of https://commons.wikimedia.org/wiki/Category:Museums_in_Tashkent
  { name: 'Галерея изобразительного искусства Узбекистана', face: [-0.328, 0.945], page: false, about: 'Построена в 2004 году Национальным банком рядом с дворцом князя Романова. Пятнадцать залов, 3500 квадратных метров.', clear: [[-706, -458, 34]], since: 2004, build: fineArtsGallery },
  // https://tashkent.uz/en/city/interesting-places/106
  { name: 'Музей Олимпийской славы', face: [0.74, 0.67], page: false, about: 'Построен в 1976 году вместе с монументом «Мужество» как музей дружбы народов. С 1996 года здесь рассказывают об олимпийцах страны.', clear: [[-717, -1477, 24]], build: olympicGlory },
  // https://www.advantour.com/rus/uzbekistan/tashkent/museum-of-repression.htm, https://www.orexca.com/rus/uzbekistan/tashkent/monument_victims_repressions.htm
  { name: 'Музей памяти жертв репрессий', face: [0.989, 0.146], page: false, about: 'Музей у канала Бозсу основан 31 августа 2002 года. Два купола и айваны на резных колоннах построены в старом ташкентском духе.', clear: [[711, -3956, 26]], since: 2002, build: repressionMuseum },
  // https://en.wikipedia.org/wiki/Tashkent_Planetarium ; looks: https://www.afisha.uz/ru/places/planetariy
  { name: 'Ташкентский планетарий', face: [0.435, 0.9], page: false, about: 'Открыт в ноябре 2003 года. Стеклянный куб под голубым куполом, перед входом телескоп и планеты.', clear: [[-3136, -1692, 22]], since: 2003, build: planetarium },
];
