import { railGeometry } from '../../../engine/ground/geometry.ts';
import { exhibits, type Spot } from './exhibits.ts';
import { house, plaque } from './houses.ts';
import { arch, around, dome, facing, Model, ogive, steps, walls, type XZ } from './kit.ts';
import type { Landmark } from '../../../engine/ground/landmark.ts';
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
  // The narrow-gauge line of the children's train, with its platform by the gate.
  [[835.7, 1855.3], [843.3, 1849], [864.2, 1832.8], [970.6, 1752.4], [996.2, 1728.2], [1003.6, 1716.4], [1008.5, 1705.1], [1016.6, 1700], [1018, 1695.3], [1021.2, 1676.6], [1025.4, 1640], [1027.1, 1611.7]],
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
  // Platform with a white roof on trusses, a train is waiting.
  put(3, [858.4, 1837.3], () => diesel(m, { l: 7.6, axles: 2, body: 'shine#3a6fb0', kind: 'hood', h: 2.1, low: true, bands: [[STRAW, 0, 0.35]] }));
  put(3, [866.2, 1831.3], () => coach(m, { l: 9.1, body: 'shine#2c6d4a', band: 'shine#e6e8e2', low: true, rows: 6 }));
  m.within(842.9, 1850.6, -37.8, () => {
    m.box('stone#a08d84', 25, 0.55, 4.6, 0, 0, 2.4);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.box('shine#e2e4e2', 0.14, 4.4 + s * 0.4, 0.14, -11.5 + i * 4.6, 0, 1.6 + s * 2.6);
    m.plate('shine#dfe3e2', [[-13, 3.8, -2.6], [13, 3.8, -2.6], [13, 5.2, 5.6], [-13, 5.2, 5.6]]);
    m.fine(() => {
      for (let i = 0; i < 6; i++) { const x = -11.5 + i * 4.6; m.bar('shine#c9cecd', [x, 3.4, -1], [x, 4.7, 4.2], 0.05, 0.05, 4); m.bar('shine#c9cecd', [x, 3.9, -1], [x, 4.2, 4.2], 0.05, 0.05, 4); }
      for (const x of [-7, 0, 7]) { m.box('#8a4a2c', 2, 0.08, 0.5, x, 1, 3.4); m.box('#8a4a2c', 2, 0.5, 0.07, x, 1.1, 3.7); }
    });
  });
  put(4, [1042.5, 1672.5], () => {
    diesel(m, { l: 11, axles: 2, body: 'shine#e3d7a8', kind: 'hood', h: 2.3, rigid: true, bands: [[CRIMSON, 1.2, 0.08]] });
  });
  // The small green engine on a marble stand beside the gate.
  m.within(804.5, 1866.5, 9.7, () => {
    m.box('stone#7d4a40', 14.4, 0.35, 4.6);
    m.box('stone#d8d6d0', 13.4, 0.75, 3.4, 0, 0.35);
  });
  m.within(804.5, 1866.5, 9.7, () => steam(m, { l: 6.3, t: 5.3, axles: [0, 4, 0], r: 0.4, b: 0.56, c: 1.72, body: 'shine#1c8a72', domes: 1, funnel: 0.95, under: 3, narrow: true }), 1.1);
  // Gate: three arches of grey ribbed sheet with gilded letters.
  m.within(816, 1866, facing(-0.777, 0.63), () => {
    const [w, h, spring] = [27, 8.6, 4.7];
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
    m.sign('TEMIR YO‘L TEXNIKASI MUZEYI', 19, 1, 0, h - 0.72, 0.4, '#d8a93a');
    for (const x of [-bay, bay]) m.box('railings', bay - 1, 1.6, 0.02, x, 0.5);
  });
  // Rounded white hoops over the way in behind the gate.
  m.within(816.7, 1850.9, -39.7, () => { for (let i = 0; i < 6; i++) m.within(-8.6 + i * 3.4, 0, 90, () => m.panel('shine#eceeee', arch(5.6, 4.4, 1.7, true), 0.2, 0, 0, 0, [arch(5, 4.1, 1.7, true)])); });
  for (const line of [[[825.6, 1877.6], [833.1, 1885.9], [1018.8, 1725.5], [1032.5, 1713.4], [1040.5, 1703], [1046, 1693.8], [1056.6, 1684.2]], [[806.8, 1854], [821.1, 1841.6], [956.5, 1741.1], [972.4, 1728.6], [984.3, 1717.1], [991.9, 1702.6], [997.1, 1680.3], [1014.6, 1566]]] as XZ[][]) {
    line.slice(1).forEach((b, i) => rail(m, line[i], b));
  }
  // Paved walk between the lines with cast lamps.
  const walk: XZ[] = [[815, 1864], [833, 1861], [860, 1840.6], [902, 1808.6], [966, 1760], [994, 1734], [1009, 1712]];
  walk.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = walk[i];
    const length = Math.hypot(bx - ax, bz - az);
    m.within((ax + bx) / 2, (az + bz) / 2, (Math.atan2(bz - az, bx - ax) * 180) / Math.PI, () => {
      m.box('stone#b7b3aa', length + 1.5, 0.08, 3.2);
      for (let k = 0; k < length / 16; k++) m.within(-length / 2 + 6 + k * 16, k % 2 ? 2 : -2, 0, () => lanterns(m, 0, 0));
    });
  });
  return m.build();
}
const standing = (line: number, at: XZ): Spot => { const [x, z, turn] = onto(LINES[line], at); return [x, z, turn, 0.24]; };
/** The ДА and the ТЭ1 are shown by the model of a ЧМЭ3, which is as long and has the same hood. */
const railwayModels = exhibits({ br52: [standing(0, [987.8, 1742.7])], vl60: [standing(0, [1035.4, 1690.6])], te1: [standing(0, [967.7, 1759.2]), standing(1, [998.9, 1689.4])] });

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
  dome(m, 'shine#3f86ad', 8.6, 0, 0, 16.6, 1.2, { wall: CORNICE, tall: 0.94 });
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
      m.pane('mirror', back * 0.2, 9.4, s * back * 0.2, 1.9, -4.6, 5, 7);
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
  // The telescope aimed at the sky from a blue earth, planets and a trail of golden stars.
  const tube: Look = 'shine#7ba3bd';
  const ball = (look: Look, x: number, y: number, z: number, r: number) => m.turned(look, Array.from({ length: 11 }, (_, i): XZ => [r * Math.sin((i * Math.PI) / 10), r - r * Math.cos((i * Math.PI) / 10)]), x, y - r, z, 20);
  m.turned('#2a6fa8', [[3.4, 0], [3.1, 1], [2.3, 1.9], [1.2, 2.4], [0, 2.6]], 5.6, 0, 25, 24);
  for (const s of [-0.35, 0.35]) m.bar(tube, [5.6 + s, 2.2, 25], [5.6 + s, 6.2, 25], 0.16, 0.16, 8);
  const at = (t: number): [number, number, number] => [-2.2 + 12.4 * t, 2.9 + 7.4 * t, 25];
  for (const [a, b, r, q] of [[0, 0.1, 0.3, 0.3], [0.08, 0.14, 0.5, 0.5], [0.12, 0.62, 0.62, 0.7], [0.6, 0.66, 0.92, 0.92], [0.64, 0.95, 0.86, 0.92], [0.94, 1, 1.12, 1.12]]) m.bar(tube, at(a), at(b), r, q, 18);
  m.bar('#1b3148', at(0.995), at(1.004), 0.9, 0.9, 18);
  ball('#b8c4cc', 7.4, 11.4, 25, 0.9);
  ball('#8ea6b4', -13, 2.9, 17.6, 1.3);
  ball('#c9713a', 11.6, 2.9, 17.6, 1.2);
  m.fine(() => {
    for (let i = 0; i < 14; i++) m.box('#b5472f', 0.28, 0.28, 0.28, -13 + Math.cos((i / 14) * Math.PI * 2) * 1.8, 2.8 + Math.sin((i / 14) * Math.PI * 2) * 1.8, 17.6);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.98 - i * 0.085);
      m.within(5.4 + Math.cos(a) * 8.6, 25.4, 0, () => m.panel('shine#d8b657', Array.from({ length: 10 }, (_, k): XZ => { const t = Math.PI / 2 + (k * Math.PI) / 5 + i * 0.3; const r = k % 2 ? 0.28 : 0.68; return [Math.cos(t) * r, Math.sin(t) * r]; }), 0.08), 1 + Math.sin(a) * 6.4);
    }
  });
  for (const s of [-1, 1]) m.box('stone#7c4a40', 3, 1, 3.4, s * 15.4, 0, 19);
  for (const [x, z] of [[-15.6, 19], [15.4, 19]]) bush(m, x, z, 3, 0.8);
  return m.build();
}

export function contemporaryArts() {
  // Power station of the tramway: a brick nave with a gable, and the new concrete wing round the yard.
  const m = new Model(65.3, 671.6, facing(0.337, 0.942));
  const [half, depth, eaves, ridge] = [8.7, 21.4, 9.8, 15.6];
  const stone: Look = '#cbb98e', roof: Look = 'shine#8b8e8f', concrete: Look = 'stone#a39b8c';
  m.box('brick', half * 2, eaves, depth * 2);
  for (const s of [-1, 1]) m.within(s * half, 0, s * -90, () => {
    // Tall windows with flat arches between buttresses.
    const n = 9;
    const bay = (depth * 2) / n;
    const holes = Array.from({ length: n }, (_, i) => arch(2.1, 5.4, 4.7, true).map(([a, b]): XZ => [a + (i - (n - 1) / 2) * bay, b + 2.4]));
    m.pierced('brick', [[-depth, 0], [depth, 0], [depth, eaves], [-depth, eaves]], holes, 0.45, 0.45);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * bay;
      m.pane('sash', 2.1, 5.4, x, 2.4, 0.04, 2, 3);
      m.panel(stone, arch(2.7, 5.75, 4.75, true), 0.16, x, 2.4, 0.42, [arch(2.1, 5.4, 4.7, true)]);
      m.box(stone, 2.6, 0.22, 0.4, x, 2.2, 0.5);
    }
    for (let i = 0; i <= n; i++) {
      const x = (i - n / 2) * bay;
      m.within(x, 0.4, -90, () => m.panel('brick', [[0, 0], [1.5, 0], [1.3, 3.4], [0.7, 7.6], [0, 8.4]], 0.9, 0, 0, -0.45));
      m.box(stone, 1.1, 0.22, 0.9, x, 8.3, 0.8);
    }
    m.box(stone, depth * 2 + 0.6, 0.5, 1, 0, eaves - 0.4, 0.4);
    m.fine(() => { for (let i = 0; i < 60; i++) m.box(stone, 0.34, 0.4, 0.4, -depth + (i + 0.5) * (depth / 30), eaves - 0.85, 0.6); });
  });
  for (const s of [1, -1]) m.within(0, s * depth, s > 0 ? 0 : 180, () => {
    // Gable of three bays under blind arches, small windows low down, turrets at the corners.
    const bays = [-5.4, 0, 5.4];
    const holes = bays.flatMap(x => [arch(1.7, 2.2, 1.9, true).map(([a, b]): XZ => [a + x, b + 3.6]), arch(1.5, 1, 0.7, true).map(([a, b]): XZ => [a + x, b + 0.8])]);
    m.pierced('brick', [[-half - 0.4, 0], [half + 0.4, 0], [half + 0.4, eaves], [0, ridge + 0.4], [-half - 0.4, eaves]], holes, 0.5, 0.4);
    m.panel('brick', [[-half, eaves], [half, eaves], [0, ridge]], 0.4, 0, 0, -0.2);
    for (const x of bays) {
      m.pane('sash', 1.7, 2.2, x, 3.6, 0.12);
      m.pane('sash', 1.5, 1, x, 0.8, 0.12);
      m.panel(stone, arch(3.4, 5.6, 4.6, true), 0.2, x, 2.6, 0.5, [arch(2.8, 5.3, 4.6, true)]);
    }
    m.panel(stone, arch(2.4, 1.3, 0.1, true), 0.2, 0, 10.4, 0.5, [arch(1.9, 1.05, 0.1, true)]);
    m.pane('sash', 1.8, 0.8, 0, 10.6, 0.53, 2, 1);
    for (const x of [-8.1, -2.7, 2.7, 8.1]) {
      const h = Math.abs(x) > 5 ? 9.5 : 11.3;
      m.box('brick', 0.95, h, 0.8, x, 0, 0.8);
      m.box(stone, 1.3, 0.35, 1.1, x, h, 0.8);
      m.box(stone, 1.2, 0.9, 1.2, x, 0, 0.9);
    }
    for (const e of [-1, 1]) m.bar(stone, [e * (half + 0.6), eaves + 0.1, 0.55], [0, ridge + 0.6, 0.55], 0.28, 0.28, 4);
    m.fine(() => { for (let i = 1; i < 14; i++) for (const e of [-1, 1]) m.box(stone, 0.3, 0.5, 0.25, (e * half * i) / 14, eaves + (ridge - eaves) * (1 - i / 14) - 0.95, 0.6); });
    if (s > 0) for (const e of [-1, 1]) {
      m.box('brick', 1.7, 12.2, 1.7, e * (half + 0.2), 0, 0.1);
      m.box(stone, 2.1, 0.35, 2.1, e * (half + 0.2), 12.2, 0.1);
      m.within(e * (half + 0.2), 0.1, 45, () => m.cylinder(stone, 0.05, 1.35, 2.3, 0, 12.5, 0, 4));
    }
  });
  // Seamed metal roof with a lantern along the ridge.
  for (const s of [-1, 1]) {
    m.plate(roof, [[s * (half + 0.9), eaves - 0.05, -depth - 0.4], [s * (half + 0.9), eaves - 0.05, depth + 0.3], [0, ridge + 0.35, depth + 0.3], [0, ridge + 0.35, -depth - 0.4]]);
    m.fine(() => { for (let i = 0; i < 48; i++) m.bar('shine#7c7f80', [s * (half + 0.9), eaves, -depth + (i + 0.5) * (depth / 24)], [0, ridge + 0.42, -depth + (i + 0.5) * (depth / 24)], 0.035, 0.035, 4); });
  }
  m.within(0, -3, 90, () => { m.box('shine#26323a', 24, 0.9, 2.3, 0, ridge - 0.5); m.gable(roof, 25, 0.8, 3.1, 0, ridge + 0.4); });
  // Two-storey house of the workers with a concrete floor on top.
  m.box('brick', 19, 6.4, 12.5, -20.5, 0, 13.4);
  m.within(-20.5, 19.65, 0, () => {
    const holes = Array.from({ length: 10 }, (_, i): XZ[] => arch(1.7, 1.5, 1.25, true).map(([a, b]): XZ => [a + ((i % 5) - 2) * 3.6, b + (i < 5 ? 1 : 4)]));
    m.pierced('brick', [[-9.5, 0], [9.5, 0], [9.5, 6.4], [-9.5, 6.4]], holes, 0.4, 0.35);
    holes.forEach((_, i) => m.pane('sash', 1.7, 1.5, ((i % 5) - 2) * 3.6, i < 5 ? 1 : 4, 0.06));
    for (let i = 0; i <= 5; i++) m.box(stone, 0.5, 6.2, 0.25, (i - 2.5) * 3.6, 0, 0.45);
    m.box(stone, 19.2, 0.3, 0.5, 0, 3.2, 0.4);
  });
  m.box(concrete, 19.3, 3.4, 12.9, -20.5, 6.4, 13.4);
  m.box('#8d877b', 18.3, 0.3, 11.9, -20.5, 9.6, 13.4);
  m.box('#26292b', 9, 0.35, 1, -20, 9.9, 13.4);
  m.box(concrete, 7.2, 7.4, 26, -27.5, 0, -5);
  m.sign('CCA TASHKENT', 6, 0.9, -20.5, 8.1, 19.88, '#efeadd', true);
  // Quarter of a ring round the paved yard.
  const curve = (r: number) => Array.from({ length: 13 }, (_, i): XZ => [-10.4 - Math.sin((i / 12) * Math.PI * 0.5) * r, 4 - Math.cos((i / 12) * Math.PI * 0.5) * r]);
  m.slab(concrete, [...curve(13.6), ...curve(8.6).reverse()], 0, 5.6);
  m.slab(roof, [...curve(13.9), ...curve(8.3).reverse()], 5.6, 0.25);
  m.slab('stone#c9bfa9', [[-9, -9], [-9, 20], [-11, 20], [-20, 7], [-19, -2]], 0, 0.08);
  m.box(concrete, 4.4, 3.4, 9, 10.6, 0, -8);
  return m.build();
}

export function exhibitionHall() {
  // Folded walls of linked concrete rings stand on pointed arches round a gallery.
  const m = new Model(-1115, 273.3, facing(0.947, 0.322));
  const [w, d] = [44, 53.8];
  const white: Look = '#e7e4dc', granite: Look = 'stone#a6a49e', [ground, spring, tip, top] = [1.6, 4.6, 8.2, 15.4];
  m.box(granite, w + 5, ground, d + 5);
  for (let i = 0; i < 9; i++) m.box(granite, 34, 0.178 * (9 - i), 0.5, 0, 0, d / 2 + 2.8 + i * 0.5);
  m.box('stone#3c5c63', w - 9, top - ground - 0.6, d - 9, 0, ground);
  m.box('#253840', w - 0.8, 0.4, d - 0.8, 0, 8.9);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    const n = Math.round(length / 7.3);
    const bay = length / n;
    const out = 1.3;
    const long = Math.hypot(bay / 2, out);
    const turn = (Math.atan2(out, bay / 2) * 180) / Math.PI;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * bay;
      // Each bay is two leaves that meet in a ridge over the tip of the arch.
      for (const s of [-1, 1]) m.within(x + (s * bay) / 4, out / 2, -s * turn, () => {
        const curve = Array.from({ length: 9 }, (_, k): XZ => [s * (long * ogive(k / 8) - long / 2), spring + (tip - spring) * (k / 8)]);
        m.panel('cotton', [[s * (long / 2), top], ...curve, [-s * (long / 2), top]], 0.3, 0, 0, -0.15);
        m.box(white, long + 0.1, 0.4, 0.5, 0, top);
        m.box(white, 0.35, top - tip, 0.42, -s * (long / 2 - 0.1), tip);
        for (let k = 0; k < 8; k++) m.bar(white, [curve[k][0], curve[k][1], 0.16], [curve[k + 1][0], curve[k + 1][1], 0.16], 0.24, 0.24, 4);
      });
      m.fine(() => { if (i % 2) m.cylinder('glow#fff4d8', 0.7, 0.7, 0.12, x, 8.7, -2.2, 16); });
    }
    for (let i = 0; i <= n; i++) {
      const x = (i - n / 2) * bay;
      m.box(white, 0.95, spring - ground, 0.95, x, ground);
      m.box('#23282b', 1.05, 0.35, 1.05, x, ground);
      m.box(white, 0.5, top - spring + 0.2, 0.5, x, spring);
    }
    if (side === 2) for (const x of [-14.6, 0, 14.6]) {
      m.pane('lobby', 7, 3.6, x, ground, -4.4, 5, 2);
      m.box('wood', 2.6, 2.9, 0.2, x, ground, -4.3);
    }
    else for (const x of [-9, 9]) m.pane('glazing', 6, 2.4, x, ground + 1, -4.4, 4, 1);
  });
  m.box('#a5a39c', w - 0.4, 0.3, d - 0.4, 0, top - 0.6);
  m.sign('O‘ZBEKISTON BADIIY AKADEMIYASI', 6, 0.5, 0, 6.1, d / 2 - 4.3, '#e9e2cf');
  m.sign('MARKAZIY KO‘RGAZMALAR ZALI', 6, 0.5, 0, 5.5, d / 2 - 4.3, '#e9e2cf');
  for (const s of [-1, 1]) {
    m.box(granite, 2.4, 1.1, 5.2, s * 18.4, 0, d / 2 + 4.6);
    for (const k of [0, 1]) bush(m, s * (20.6 + k * 2), d / 2 + 5, 4 - k, 1.1);
  }
  return m.build();
}

/** Kneeling man in uniform, `k` times as large as life, looking at +z: limbs are swept between joints, so that nothing is a box. */
const kneeling = (m: Model, look: Look, k: number) => {
  type P = [x: number, y: number, z: number, r: number];
  const ball = ([x, y, z, r]: P) => m.turned(look, Array.from({ length: 7 }, (_, i): XZ => [r * k * Math.sin((i * Math.PI) / 6), -r * k * Math.cos((i * Math.PI) / 6)]), x * k, y * k, z * k, 12);
  const limb = (...joints: P[]) => joints.forEach((p, i) => {
    ball(p);
    const q = joints[i + 1];
    if (q) m.bar(look, [p[0] * k, p[1] * k, p[2] * k], [q[0] * k, q[1] * k, q[2] * k], p[3] * k, q[3] * k, 12);
  });
  // Back, shoulders, neck and a head bowed over the flag.
  limb([0, 0.52, -0.06, 0.17], [0, 0.78, -0.04, 0.165], [0, 1.02, 0.02, 0.19], [0, 1.16, 0.05, 0.12], [0, 1.27, 0.09, 0.062]);
  limb([-0.19, 1.09, 0.03, 0.095], [0.19, 1.09, 0.03, 0.095]);
  m.turned(look, [[0, 0], [0.055, 0.02], [0.082, 0.08], [0.092, 0.16], [0.075, 0.23], [0, 0.26]].map(([r, h]): XZ => [r * k, h * k]), 0, 1.27 * k, 0.12 * k, 14);
  // Skirt of the tunic with its belt, the right knee on the ground, the left leg before him.
  m.turned(look, [[0.2, 0], [0.19, 0.12], [0.165, 0.24]].map(([r, h]): XZ => [r * k, h * k]), 0, 0.45 * k, -0.05 * k, 16);
  m.cylinder(look, 0.18 * k, 0.18 * k, 0.045 * k, 0, 0.7 * k, -0.04 * k, 16);
  limb([0.1, 0.5, -0.02, 0.105], [0.14, 0.1, 0.14, 0.082], [0.14, 0.08, -0.3, 0.06], [0.14, 0.05, -0.42, 0.045]);
  limb([-0.1, 0.5, 0, 0.11], [-0.15, 0.56, 0.42, 0.085], [-0.15, 0.12, 0.4, 0.058], [-0.15, 0.05, 0.58, 0.045]);
  // The right hand lifts the edge of the flag to his lips, the left holds the cap on the knee.
  limb([0.23, 1.07, 0.03, 0.078], [0.3, 0.8, 0.16, 0.06], [0.06, 1.16, 0.27, 0.04], [0.02, 1.24, 0.27, 0.04]);
  limb([-0.23, 1.07, 0.03, 0.078], [-0.34, 0.82, 0.16, 0.06], [-0.2, 0.7, 0.4, 0.042]);
  m.turned(look, [[0.1, 0], [0.105, 0.03], [0.145, 0.05], [0.12, 0.08], [0, 0.085]].map(([r, h]): XZ => [r * k, h * k]), -0.16 * k, 0.66 * k, 0.44 * k, 16);
};

export function armedForcesMuseum() {
  const turn = facing(-0.769, -0.639);
  const m = new Model(4518, -2228.9, turn);
  const granite: Look = 'stone#7f5448', white: Look = 'stone#eceae6', front = 16.6;
  m.box(granite, 37, 3, 19.2, 0, 0, 7);
  // White box leaning over the granite floor, its front one wall of blue glass.
  m.box(white, 35.6, 12.6, 18.4, 0, 3, 7);
  m.panel(white, [[-18.5, 3], [18.5, 3], [17.3, 16.2], [-17.3, 16.2]], 0.9, 0, 0, front - 0.6, [[[-15.6, 4.4], [15.6, 4.4], [14.9, 14.2], [-14.9, 14.2]]]);
  m.pane('mirror', 31, 9.8, 0, 4.4, front + 0.02, 18, 7);
  m.box(white, 35.8, 0.7, 19.2, 0, 15.5, 6.9);
  for (const s of [-1, 1]) {
    m.box('#22272b', 8.4, 2.4, 0.3, s * 8.4, 0.3, front + 0.05);
    m.pane('lobby', 7.8, 2.2, s * 8.4, 0.35, front + 0.22, 5, 1);
    m.within(s * 17.85, 7, s * -90, () => { for (let i = 0; i < 4; i++) m.pane('mirror', 2.2, 7, (i - 1.5) * 4.2, 5.4, 0.06, 2, 5); });
    for (let i = 0; i < 4; i++) m.box(granite, 10, 0.15 * (4 - i), 0.4, s * 8.4, 0, front + 0.3 + i * 0.4);
  }
  m.sign('O‘ZBEKISTON RESPUBLIKASI', 4.8, 0.42, 15, 2.3, front + 0.1, '#d9b368');
  m.sign('QUROLLI KUCHLAR DAVLAT MUZEYI', 5.2, 0.42, 15, 1.75, front + 0.1, '#d9b368');
  m.sign('THE STATE MUSEUM OF', 4.2, 0.4, -15, 2.3, front + 0.1, '#d9b368');
  m.sign('THE ARMED FORCES', 4.2, 0.4, -15, 1.75, front + 0.1, '#d9b368');
  m.box('stone#d9d5cb', 14, 11.4, 14, -0.4, 0, -9.6);
  m.within(-0.4, -16.6, 180, () => { for (let i = 0; i < 12; i++) m.pane('mirror', 1.6, 1.8, ((i % 4) - 1.5) * 3.2, 1.4 + Math.floor(i / 4) * 3.3, 0.05); });
  m.box('#a9a69e', 13.6, 0.3, 13.6, -0.4, 11.4, -9.6);
  // «Oath to the Motherland»: a stele of white stone with the figure of the mother, the flag and a kneeling soldier.
  m.within(0.4, 32.4, 0, () => {
    m.box(granite, 8.6, 0.35, 8.2, 0, 0, 1.4);
    m.box(granite, 7, 0.5, 6.4, 0, 0.3, 0.8);
    m.panel('stone#e4dfd2', [[-2.75, 0], [2.75, 0], [2.45, 13.2], [-2.45, 13.2]], 2, 0, 0.6, -1.6);
    m.box('stone#e4dfd2', 5.4, 0.45, 2.5, 0, 13.6, -0.6);
    m.fine(() => { for (let i = 0; i < 13; i++) m.box('#d6d0c1', 0.24, 0.3, 0.24, (i - 6) * 0.38, 13.25, 0.45); });
    const relief: Look = '#d8d2c4';
    m.panel(relief, arch(3.4, 4.6, 2.9, true), 0.12, 0.3, 7.8, 0.4, [arch(3.1, 4.4, 2.9, true)]);
    m.turned(relief, [[0.95, 0], [0.8, 1.2], [0.62, 2.2], [0.5, 2.6], [0, 2.8]], 0.3, 8, 0.35, 12);
    m.turned(relief, [[0, 0], [0.34, 0.2], [0.42, 0.55], [0.3, 0.95], [0, 1.1]], 0.3, 10.6, 0.45, 12);
    for (const s of [-1, 1]) m.bar(relief, [0.3 + s * 0.7, 10.1, 0.5], [0.3 + s * 0.2, 9.5, 0.9], 0.2, 0.16, 8);
    // The flag falls from the staff to the hands of the soldier.
    const falls: XZ[] = [[-1.5, 11.6], [-1.7, 9], [-1.9, 6.6], [-1.5, 5], [-0.6, 5.4]];
    for (const [look, dx] of [['#2f7fd0', 0], ['#f0f0ec', 0.36], ['#3a9a55', 0.7]] as [Look, number][]) for (let i = 1; i < falls.length; i++) {
      const [[ax, ay], [bx, by]] = [falls[i - 1], falls[i]];
      m.plate(look, [[ax + dx, ay, 0.62], [ax + dx + 0.36, ay, 0.62], [bx + dx + 0.36, by + dx * 0.5, 0.8 + i * 0.12], [bx + dx, by + dx * 0.5, 0.8 + i * 0.12]]);
    }
    m.bar('shine#4a4038', [-1.45, 5, 0.6], [-1.45, 12.4, 0.6], 0.07, 0.05, 6);
    m.box('stone#5f3b33', 3.6, 3.9, 2.9, 0, 0.7, 2);
    m.box('stone#6d463d', 3.9, 0.3, 3.2, 0, 4.4, 2);
    m.within(0, 1.7, 0, () => kneeling(m, 'shine#54453a', 3.5), 4.72);
  });
  // Guns, tanks and a fighter line the alley: what stands in the park is known, its order here is ours.
  m.box('stone#b9b6ae', 9, 0.07, 62, 0, 0, 60);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.box('stone#a9a69e', 7.6, 0.3, 11, s * 11.6, 0, 46 + i * 13.5);
  // Launching rails, rockets and wheels of the «Katyusha»; its lorry comes as a model.
  m.within(-11.6, 73, 90, () => {
    for (const x of [2.1, -1.2, -2.35]) for (const s of [-1, 1]) m.bar('shine#1b1c1c', [x, 0.8, s * 0.7], [x, 0.8, s * 1.04], 0.5, 0.5, 14);
    for (let i = 0; i < 8; i++) {
      const z = (i - 3.5) * 0.28;
      m.bar('shine#4a573b', [-3.4, 2.5, z], [1.7, 3.7, z], 0.045, 0.045, 4);
      m.fine(() => { for (const y of [0.13, -0.13]) { m.bar('shine#5d6a48', [-3.3, 2.52 + y, z], [-1.7, 2.9 + y, z], 0.066, 0.066, 7); m.bar('shine#5d6a48', [-1.7, 2.9 + y, z], [-1.45, 2.96 + y, z], 0.066, 0.01, 7); } });
    }
    for (const s of [-1, 1]) for (const [a, b] of [[[-2.4, 1.7], [-2.6, 2.7]], [[-2.4, 1.7], [-0.6, 3.1]], [[0.1, 1.7], [-0.6, 3.1]], [[0.1, 1.7], [0.6, 3.4]]]) m.bar('shine#46513a', [a[0], a[1], s * 0.75], [b[0], b[1], s * 0.85], 0.06, 0.06, 5);
  });
  return m.build();
}
/** From the axes of the museum to those of the city. */
const inPark = (x: number, z: number, degrees: number, y = 0.3): Spot => {
  const turn = facing(-0.769, -0.639);
  const [c, n] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return [4518 + x * c - z * n, -2228.9 + x * n + z * c, degrees + turn, y];
};
const armedForcesModels = exhibits({
  t34: [inPark(11.6, 46, 180)], t54: [inPark(-11.6, 46, 0)], zis3: [inPark(11.6, 57.5, 180), inPark(11.6, 62, 180), inPark(-11.6, 59.5, 0)], mig21: [inPark(13.6, 79, 122)], bm13: [inPark(-11.6, 73, 90, 0.72)],
}, true);

/** One face of the glass bay of the geological museum. */
const glassBay = (m: Model, frame: Look, w: number) => {
  m.pane('lobby', w - 0.6, 7.6, 0, 0.4, 0.06, 6, 3);
  m.pane('mirror', w - 0.6, 11.6, 0, 9, 0.06, 6, 5);
  for (let i = 0; i <= 6; i++) m.box(frame, 0.14, i % 2 ? 9 : 11.6, 0.42, (i / 6 - 0.5) * (w - 0.6), i % 2 ? 11.6 : 9, 0.2);
  for (const y of [9, 13, 17, 20.6]) m.box(frame, w, 0.2, 0.3, 0, y, 0.12);
};

export function geologicalMuseum() {
  const m = new Model(5131.4, -3332.8, facing(0.603, -0.798));
  const pale: Look = 'stone#dfdbd3', dark: Look = 'stone#4b5055', frame: Look = 'shine#2b3036', wood: Look = '#a86f42', h = 19;
  m.box(pale, 52, h, 16.6, 0, 0, 3.2);
  m.box(pale, 19, h, 6.5, -16.5, 0, -8.2);
  walls(m, [[-26, -11.5], [-7, -11.5], [-7, -5.1], [26, -5.1], [26, 11.5], [-26, 11.5]], length => {
    if (length < 8) return;
    // Granite floor, above it narrow windows between white and grey panels.
    m.box(dark, length + 0.1, 4, 0.2, 0, 0, 0.02);
    const n = Math.round(length / 2.05);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (length / n);
      if (i % 3 === 0) m.box('stone#bdb8af', 1.1, h - 5.4, 0.12, x + 1, 4.4, 0.02);
      if (i % 2 === 0) m.pane('glazing', 1.3, 1.7, x, 1.4, 0.16);
      if (i % 5 === 2) { m.pane('glazing', 0.75, h - 6, x, 4.6, 0.09, 1, 8); continue; }
      for (let f = 0; f < 4; f++) {
        m.pane('glazing', 0.8, 2.1, x, 4.9 + f * 3.5, 0.09, 1, 2);
        if ((i * 7 + f * 3) % 11 === 0) m.box('#c9793a', 0.8, 0.5, 0.12, x, 4.9 + f * 3.5, 0.05);
      }
    }
    m.box('#ece8e0', length + 0.8, 0.5, 1, 0, h, 0);
    m.box(wood, length + 0.4, 0.08, 0.8, 0, h - 0.08, 0.1);
  });
  m.box('#a9a59c', 51, 0.3, 15.6, 0, h + 0.2, 3.2);
  m.box(pale, 5, 23, 7, 6, 0, 8.3);
  m.pane('glazing', 0.9, 17, 6, 4.6, 11.86, 1, 9);
  // Corner bay of dark glass with fins, a wooden soffit over the entrance.
  m.box('#ece8e0', 12.4, 1, 12.4, 22.4, 21.2, 7.9);
  m.box(frame, 11, 21.2, 11, 22, 0, 7.5);
  m.within(22, 13.05, 0, () => glassBay(m, frame, 11));
  m.within(27.55, 7.5, -90, () => glassBay(m, frame, 11));
  m.box(frame, 15.4, 0.55, 15.4, 23.4, 8.2, 8.9);
  m.box(wood, 15, 0.1, 15, 23.4, 8.1, 8.9);
  m.box(wood, 0.5, 8.2, 3.4, 30.6, 0, 3);
  for (let i = 0; i < 4; i++) m.box(dark, 13 + i * 0.8, 0.15 * (4 - i), 13 + i * 0.8, 23, 0, 8.5);
  m.sign('GEOLOGIYA MUZEYI', 7.6, 0.8, 22, 10.6, 13.5, '#f0ede6', true);
  for (let i = 0; i < 7; i++) bush(m, 13 - i * 5, 14.6, 4.6, 0.62);
  for (let i = 0; i < 3; i++) bush(m, 29.6, -1 - i * 4, 4.6, 0.62);
  return m.build();
}

export function mingUrik() {
  // Clay ruins of the old citadel under a wide roof, a wall with two towers before them.
  const m = new Model(520.8, 1444.8, facing(0.657, 0.754));
  const clay: Look = '#c3a27c', old: Look = '#b8976f', white: Look = 'shine#e4e6e4';
  for (const x of [-20, -6.7, 6.7, 20]) for (const z of [-15.5, 0, 15.5]) m.cylinder(white, 0.32, 0.36, 9.5, x, 0, z, 12);
  for (const s of [-1, 1]) m.plate('shine#c9cdca', [[-23, 9.4, s * 19], [23, 9.4, s * 19], [23, 12.4, 0], [-23, 12.4, 0]]);
  m.fine(() => {
    // Trusses under the roof.
    for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) {
      const x = -22 + i * 4.4;
      m.bar(white, [x, 8.7, s * 18.6], [x, 9.3, 0], 0.07, 0.07, 4);
      for (let k = 0; k < 5; k++) m.bar(white, [x, 8.7 + k * 0.12, s * (18.6 - k * 3.72)], [x, 9.8 + k * 0.55, s * (16.7 - k * 3.72)], 0.05, 0.05, 4);
    }
  });
  for (const z of [-19, 19]) m.box('#4d4a52', 46.6, 1.1, 0.35, 0, 8.9, z);
  for (const s of [-1, 1]) m.within(s * 23, 0, s * -90, () => m.panel('#dfe0dc', [[-19, 8.9], [19, 8.9], [19, 9.7], [0, 12.6], [-19, 9.7]], 0.12));
  m.box('#4d4a52', 15, 1.7, 0.5, 0, 9, 19.3);
  m.sign('MING O‘RIK', 9.5, 1.2, 0, 9.85, 19.62, '#f2f0ea');
  // The mound: melted walls and towers of three heights.
  for (const [x, z, r, h] of [[-9, -4, 9, 4.6], [-3, -7, 7.5, 6.4], [6, -5, 8, 5.4], [12, -8, 6, 3.6], [-14, -9, 5, 3.4], [3, 1, 6.5, 3.2], [-7, 3, 5, 2.4]]) m.turned(old, [[r, 0], [r * 0.94, h * 0.3], [r * 0.8, h * 0.72], [r * 0.6, h * 0.95], [0, h]], x, 0, z, 11);
  for (const [x, z, w, d, h] of [[-12, 2, 7, 1.6, 2.4], [9, 2, 1.8, 9, 2.8], [0, -11, 14, 2, 4.8]]) m.box(old, w, h, d, x, 0, z);
  // Wall of rammed earth with two round towers at the gate.
  for (const s of [-1, 1]) {
    m.box(clay, 17, 2.8, 1.1, s * 14.4, 0, 21);
    m.turned(clay, [[2.7, 0], [2.5, 1.4], [2.35, 3.2], [2.1, 3.4], [0, 3.45]], s * 4.2, 0, 21, 18);
    m.fine(() => { for (let i = 0; i < 9; i++) m.box(clay, 0.9, 0.5, 1.1, s * (6.8 + i * 1.9), 2.8, 21); });
    m.box('wood', 1.5, 2.6, 0.15, s * 0.78, 0, 20.6);
    for (const [x, z] of [[8, 24.5], [13, 25], [18, 24]]) bush(m, s * x, z, 2.2, 1.2);
  }
  m.box('stone#c4bba8', 4.4, 0.07, 14, 0, 0, 28);
  return m.build();
}

export function cityMuseum() {
  // An ayvan on carved columns goes round halls of dark glass; over the doors it steps forward and up.
  const m = new Model(-3448.3, 990, facing(1, 0));
  const wood: Look = '#a9682f', pale: Look = '#cf9350', gilt: Look = '#a88445', granite: Look = 'stone#9a6a58', marble: Look = '#eeebe4', frame: Look = 'shine#20272b', base = 1.2;
  const plan: XZ[] = [[-30, -17.8], [-7, -17.8], [-3.4, -23.4], [3.4, -23.4], [7, -17.8], [30, -17.8], [30, 17.8], [7, 17.8], [3.4, 23.4], [-3.4, 23.4], [-7, 17.8], [-30, 17.8]];
  m.slab(granite, plan.map(([x, z]): XZ => [x * 1.02, z * 1.03]), 0, base);
  m.box(frame, 50, 7, 25.4, 0, base);
  around(m, 50.2, 25.6, length => {
    const n = Math.round(length / 4.2);
    const at = (i: number) => (i - (n - 1) / 2) * (length / n);
    m.pane('tealGlazing', length - 0.6, 5.8, 0, base + 0.3, 0.02, n * 4, 4);
    m.pierced(frame, [[-length / 2, base], [length / 2, base], [length / 2, 8.2], [-length / 2, 8.2]], Array.from({ length: n }, (_, i) => arch(3.7, 5.9, 4).map(([x, y]): XZ => [x + at(i), y + base + 0.25])), 0.2, 0.18);
    m.fine(() => { for (let i = 0; i < n; i++) { for (const x of [-0.92, 0, 0.92]) m.box(frame, 0.06, 5.4, 0.08, at(i) + x, base + 0.3, 0.08); for (const y of [2.9, 4.4, 5.9]) m.box(frame, 3.6, 0.06, 0.08, at(i), y, 0.08); } });
  });
  /** A column of `h` metres with a white foot, a swelling under the shaft and a carved head. */
  const column = (x: number, z: number, h: number) => {
    m.turned(marble, [[0.62, 0], [0.6, 0.3], [0.34, 0.62], [0.3, 1.05]], x, base, z, 10);
    m.turned(pale, [[0.2, 1], [0.36, 1.7], [0.33, 2.3], [0.25, 2.7], [0.29, 3.2], [0.21, h - 1.1], [0.27, h - 0.9], [0.5, h - 0.35], [0.56, h]], x, base, z, 10);
  };
  /** Beam, scalloped arches under it and two rows of brackets under the eaves, along one side. */
  const eaves = (length: number, y: number, n: number) => {
    m.box(pale, length + 0.4, 0.85, 0.5, 0, y, -0.9);
    m.box(wood, length + 1, 0.5, 2.2, 0, y + 0.85, -0.5);
    m.box(gilt, length + 1.8, 0.55, 3, 0, y + 1.35, -0.4);
    m.fine(() => {
      for (let i = 0, k = Math.round(length / 0.7); i < k; i++) { m.box(wood, 0.26, 0.28, 0.7, ((i + 0.5) / k - 0.5) * length, y + 1.05, 0.75); m.box('#7c4d22', 0.2, 0.16, 0.4, ((i + 0.5) / k - 0.5) * length, y + 1.9, 1.15); }
      for (let i = 0; i < n; i++) for (const e of [-1, 1]) m.panel(pale, [[0, 0], [1.7, 0], [1.25, -0.2], [0.85, -0.28], [0.55, -0.62], [0.3, -0.72], [0, -1.15]].map(([a, b]): XZ => [-e * a + ((i + 0.5 + e * 0.5) / n - 0.5) * length, b + y]), 0.14, 0, 0, -0.97);
    });
  };
  walls(m, plan, (length, side) => {
    // The six short sides belong to the two porches.
    const porch = length < 10;
    const n = porch ? 1 : Math.round(length / 5.8);
    const y = base + (porch ? 8.2 : 6.2);
    for (let i = 0; i < n; i++) column((i / n - 0.5) * length + 0.3, -0.9, y - base);
    if (side === 8) column(length / 2 - 0.3, -0.9, y - base);
    eaves(length, y, n);
  });
  const porch = (k: number): XZ[] => [[-7, -18.4], [-3.6, -23.6], [3.6, -23.6], [7, -18.4], [7, 18.4], [3.6, 23.6], [-3.6, 23.6], [-7, 18.4]].map(([x, z]) => [x * k, z * k]);
  m.box(wood, 59, 0.4, 34.8, 0, 8.3);
  m.box('#7b6152', 61.6, 0.3, 37.4, 0, 9.3);
  m.slab(wood, porch(0.97), 8.6, 1.9);
  m.slab('#7b6152', porch(1.05), 11.3, 0.3);
  m.box('wood', 4.6, 2.9, 0.2, 0, base, 13.1);
  // A rounded terrace with a railing, steps at its sides and a marble book with the name.
  m.cylinder(granite, 8.2, 8.3, base, 0, 0, 20, 36);
  m.fine(() => { for (let i = -7; i <= 7; i++) m.within(0, 20, i * 11, () => { m.box('railings', 1.6, 1, 0.03, 0, base, 8); }); });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) m.box(granite, 3, 0.2 * (6 - i), 0.4, s * 10, 0, 18.6 + i * 0.4);
  for (const s of [-1, 1]) m.within(s * 1.35, 29, s * 9, () => {
    m.box(granite, 2.8, 0.4, 1);
    m.panel(marble, [[-1.3, 0], [1.3, 0], [1.38, 1.3], [0.9, 1.75], [0, 1.85], [-0.9, 1.75], [-1.38, 1.3]], 0.4, 0, 0.4, -0.2);
    m.sign(s < 0 ? 'TOSHKENT MUZEYI' : 'TASHKENT MUSEUM', 2, 0.26, 0, 1.3, 0.22, '#9a7a3a');
  });
  for (const [x, z] of [[-26, 21], [-17, 21.5], [17, 21.5], [26, 21], [-20, -21], [20, -21]]) bush(m, x, z, Math.abs(x) > 18 ? 4.4 : 2, 0.85);
  return m.build();
}

export function healthMuseum() {
  // Outline and floors are from the map, the look is of an ordinary public house of the fifties: no photograph was found.
  const m = new Model(678.7, 1037.7, facing(-0.594, -0.804));
  const wall: Look = '#e2cfa4';
  m.within(6.7, -3.75, 180, () => house(m, { w: 52, d: 16.6, floors: 3, storey: 3.2, wall, plinth: 'stone#7d766d', roof: '#7f8d86', bays: 15, door: 7, over: 'columns' }));
  m.within(-26, 0, 180, () => house(m, { w: 13.4, d: 24.2, floors: 3, storey: 3.2, wall, plinth: 'stone#7d766d', roof: '#7f8d86', bays: 4, door: -1 }));
  m.within(6.7, -12.1, 180, () => {
    for (let i = 0; i <= 15; i++) if (i < 7 || i > 8) m.box('#efe6cc', 0.42, 9.2, 0.3, (i - 7.5) * 3.47, 0.6, 0.12);
    m.sign('SOG‘LIQNI SAQLASH MUZEYI', 6.6, 0.55, 0, 4.7, 1.4, '#7a5a2c');
    plaque(m, ['MUZEY', '1973'], 2.6, 1.6, 0.06, 1);
  });
  return m.build();
}

/** The long stone house of the car makers; the museum has its doors in the middle. */
export function polytechnicMuseum() {
  const m = new Model(-108, 463.4, facing(-0.987, -0.163));
  const stone: Look = 'stone#ddd5c3', trim: Look = '#e9e3d4', granite: Look = 'stone#7d4a3c', black: Look = 'shine#15171a', [w, d, h] = [158.6, 24.4, 19];
  m.box(stone, w - 1, h - 0.4, d - 1);
  const opening = (x: number, y: number, wide: number, high: number): XZ[] => [[x - wide / 2, y], [x + wide / 2, y], [x + wide / 2, y + high], [x - wide / 2, y + high]];
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    // Dark windows below, over them tall arches of blue glass with a narrow strip between every two.
    const n = Math.round(length / 6.1);
    const step = length / n;
    const holes: XZ[][] = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * step;
      const doors = side === 2 && Math.abs(x) < 5.5;
      if (!doors) {
        holes.push(opening(x, 1.7, 3.1, 3.3), arch(3.5, 10, 8.2, true).map(([a, b]): XZ => [a + x, b + 7]));
        m.pane('glazing', 3.1, 3.3, x, 1.7, -0.22, 2, 1);
        m.pane('blueGlazing', 3.5, 10, x, 7, -0.22, 3, 6);
      }
      if (i === n - 1 || doors) continue;
      holes.push(opening(x + step / 2, 7.4, 1.1, 8.4));
      m.pane('blueGlazing', 1.1, 8.4, x + step / 2, 7.4, -0.22, 1, 5);
    }
    m.pierced(stone, opening(0, 0, length, h - 1), holes, 0, 0.3);
    m.box(granite, length + 0.5, 0.9, 0.5);
    for (const [y, out] of [[5.7, 0.35], [6.3, 0.55], [h - 1.9, 0.5], [h - 0.7, 1]]) m.box(trim, length + out, 0.4, out * 2, 0, y, 0);
    m.fine(() => { for (let i = 0, k = Math.round(length / 0.8); i < k; i++) m.box(trim, 0.36, 0.5, 0.5, ((i + 0.5) / k - 0.5) * length, h - 1.3, 0.3); });
  });
  m.box('#aaa69c', w - 2, 0.3, d - 2, 0, h - 0.4);
  m.within(0, d / 2, 0, () => {
    // The portal: dark glass between two piers, a screen over it, the door in a frame of its own.
    for (const s of [-1, 1]) m.box(stone, 1.5, h - 2, 1.1, s * 5.4, 0, 0.3);
    m.pane('mirror', 9.4, 6.6, 0, 1, 0.1, 6, 3);
    m.pane('blueGlazing', 9.4, 4.4, 0, 12.6, 0.1, 6, 3);
    m.box(black, 9.6, 4.9, 0.7, 0, 7.7, 0.7);
    m.box('glow#39566e', 9, 4.3, 0.04, 0, 8, 1.06);
    const cog = (x: number, y: number, r: number, teeth: number) => m.panel('glow#d9dde0', Array.from({ length: teeth * 4 }, (_, i): XZ => { const a = (i / (teeth * 4)) * Math.PI * 2; const q = i % 4 < 2 ? r : r * 0.82; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0.04, x, y, 1.09, [Array.from({ length: 14 }, (_, i): XZ => [Math.cos((i / 14) * Math.PI * 2) * r * 0.4, Math.sin((i / 14) * Math.PI * 2) * r * 0.4])]);
    cog(-1.1, 10.1, 1.5, 12);
    cog(1.4, 9.6, 1, 9);
    for (const s of [-1, 1]) m.box(trim, 0.9, 4.7, 0.8, s * 2.1, 1, 0.5);
    m.box(trim, 5.1, 1.3, 0.9, 0, 5.7, 0.5);
    m.pane('lobby', 3.3, 4.7, 0, 1, 0.5, 2, 2);
    m.sign('TOSHKENT POLITEXNIKA MUZEYI', 4.8, 0.5, 0, 6.35, 0.97, '#2b2723');
    for (let i = 0; i < 6; i++) m.box(granite, 11, (1 / 6) * (6 - i), 0.45, 0, 0, 1.4 + i * 0.45);
    m.box(granite, 12, 1, 1.4, 0, 0, 0.5);
    for (const s of [-1, 1]) {
      m.within(s * 6, 0.9, -90, () => m.panel(granite, [[0, 0], [3.6, 0], [3.6, 0.4], [0, 1.3]], 0.9, 0, 0, -0.45));
      m.turned('#a8232a', [[0.3, 0], [0.24, 0.3], [0.62, 0.75], [0.72, 1.1], [0.6, 1.1], [0, 1.02]], s * 6.4, 0, 5.6, 14);
      m.turned('#c86b2a', [[0.58, 0], [0.4, 0.22], [0, 0.3]], s * 6.4, 1.04, 5.6, 9);
      for (const x of [11, 30, 52, 73]) m.within(s * x, 6.5, 0, () => {
        m.cylinder('shine#1d1f20', 0.05, 0.12, 2.9, 0, 0, 0, 7);
        for (const [a, y] of [[-0.55, 2.9], [0, 3.15], [0.55, 2.9]]) m.turned('glow#fff3d8', [[0.05, 0], [0.24, 0.12], [0.28, 0.3], [0.2, 0.48], [0, 0.56]], a, y, 0, 9);
      });
      for (const x of [14, 21, 27, 36, 44, 58, 66]) bush(m, s * x, 4.2, 3.6, 1.2);
    }
  });
  return m.build();
}

export function aviationMuseum() {
  const m = new Model(2640.3, 1159.9, facing(0.961, 0.275));
  house(m, { w: 20.4, d: 9.8, storey: 3.4, wall: '#cfdbe2', trim: '#f2f4f4', plinth: 'stone#6f7a82', roof: '#5b7f9b', bays: 6, door: 3, over: 'slab' });
  m.sign('AVIATSIYA MUZEYI', 6.4, 0.6, -4.6, 3.75, 5, '#1f4f8a');
  // Blades of an old propeller by the door.
  m.cylinder('stone#8b9196', 0.5, 0.6, 1.1, 8.4, 0, 7.4, 12);
  for (let i = 0; i < 3; i++) m.within(8.4, 7.4, 0, () => m.bar('shine#30363a', [0, 2.2, 0], [Math.sin((i * Math.PI * 2) / 3) * 1.5, 2.2 + Math.cos((i * Math.PI * 2) / 3) * 1.5, 0.1], 0.1, 0.05, 6));
  m.bar('shine#c33a2c', [8.4, 1.1, 7.4], [8.4, 2.2, 7.5], 0.12, 0.2, 10);
  return m.build();
}
/** The map has the outline of the fighter itself: its place and where it looks. */
const FIGHTER: Spot = [2612.8, 904.6, -119, 2.7];
export function mig15() {
  const [x, z, nose] = FIGHTER;
  const m = new Model(x, z, nose);
  m.box('stone#b5b1a8', 9, 0.3, 7);
  m.box('stone#a39e94', 7.4, 0.3, 5.4, 0, 0.3);
  m.panel('stone#d9d6ce', [[-1.7, 0], [1.1, 0], [0.7, 2.6], [-0.5, 2.6]], 0.9, 0, 0.6, -0.45);
  m.box('stone#7b3b30', 1.9, 0.8, 1, -0.2, 0.6, 0);
  return m.build();
}

// ---------- houses where they lived ----------

export function aybek() {
  const m = new Model(-666, -3524.1, facing(-0.64, 0.77));
  house(m, { w: 9.6, d: 11.6, storey: 3.1, wall: '#d8b98c', plinth: 'stone#7f776c', roof: '#9aa09c', bays: 3, door: -1 });
  // Yellow tower with a carved gate under a window.
  m.box('#e3c394', 4.8, 6.4, 5.4, 7, 0, 2.7);
  m.box('#8d8a83', 5.4, 0.22, 6, 7, 6.4, 2.7);
  m.box('wood', 3.5, 2.7, 0.14, 7, 0.1, 5.42);
  m.pane('sash', 1.3, 1.5, 7, 4.3, 5.43);
  m.sign('OYBEK UY-MUZEYI', 3.7, 0.36, 7, 3.4, 5.44, '#8a5a24');
  for (let i = 0; i < 6; i++) { m.box('redBrick', 0.5, 1.2, 0.5, -5 + i * 2, 0, 10.4); if (i < 5) m.box('shine#4a5f54', 1.5, 0.8, 0.06, -4 + i * 2, 0.25, 10.4); }
  for (const x of [-3.6, -1, 1.6]) bush(m, x, 8.4, 1.8, 0.8);
  return m.build();
}
export function gafurGulom() {
  const m = new Model(-2622.8, 518.5, facing(0.48, 0.88));
  house(m, { w: 21.4, d: 23.2, floors: 2, storey: 3.5, wall: '#d6bd8c', trim: '#f1ede2', plinth: 'stone#8d8578', roof: '#8e938f', bays: 6, door: 4, over: 'slab', wide: 0.34 });
  m.box('#ddcba0', 4.4, 2.9, 0.4, -13, 0, 11.4);
  m.box('wood', 1.7, 2.2, 0.12, -13, 0.1, 11.62);
  plaque(m, ['G‘AFUR G‘ULOM', 'UY-MUZEYI'], 1.6, 1.6, 11.68, 1.5);
  return m.build();
}
export function qahhor() {
  const m = new Model(-1633.6, 688.6, facing(-0.34, -0.94));
  house(m, { w: 26.8, d: 15.4, floors: 2, storey: 3.4, wall: '#ddc7ae', trim: '#f1ece2', plinth: 'stone#a49c90', roof: '#8c6a5c', bays: 8, door: 2, over: 'gable', wide: 0.38 });
  m.box('shine#4d453c', 1.1, 0.8, 0.14, -6.1, 2, 7.76);
  plaque(m, ['ABDULLA QAHHOR', 'UY-MUZEYI'], -3, 1.7, 7.72, 1.6);
  return m.build();
}
export function rajabiy() {
  const m = new Model(-1580.7, 732.1, facing(0.95, -0.31));
  house(m, { w: 20.4, d: 14, floors: 2, storey: 3.4, wall: '#eadfc6', trim: '#f6f1e6', plinth: 'stone#a49c90', roof: '#8c6a5c', bays: 7, door: 1, over: 'gable', wide: 0.4 });
  plaque(m, ['YUNUS RAJABIY', 'UY-MUZEYI'], -4.6, 1.7, 7.02, 1.5);
  for (const [a, b] of [[[-10, 12], [10, 12]], [[-10, 7.4], [-10, 12]], [[10, 7.4], [10, 12]]] as [XZ, XZ][]) rail(m, a, b);
  m.box('stone#8f6a5a', 0.9, 0.9, 0.9, 5, 0, 9.6);
  m.turned('shine#6b4a38', [[0.42, 0], [0.36, 0.7], [0.26, 1.1], [0.17, 1.2], [0.19, 1.5], [0, 1.65]], 5, 0.9, 9.6, 12);
  return m.build();
}
export function borodin() {
  const m = new Model(1236.9, -1123.1, facing(0.14, -0.99));
  house(m, { w: 18.1, d: 18.1, floors: 2, storey: 3.2, wall: '#d9d2c2', trim: '#f4f0e6', roof: '#6d7f78', bays: 5, door: 2, over: 'slab', wide: 0.4 });
  plaque(m, ['SERGEY BORODIN', 'UY-MUZEYI'], 2, 1.7, 9.12, 1.5);
  for (const [a, b] of [[[-11, 14], [-1.6, 14]], [[1.6, 14], [11, 14]]] as [XZ, XZ][]) rail(m, a, b);
  for (const x of [-7, -4, 4, 7]) bush(m, x, 12, 3, 0.9);
  return m.build();
}
export function tamaraKhanum() {
  const m = new Model(1818.4, -896.9, facing(-0.72, -0.69));
  const grey: Look = 'stone#b9b6ae';
  m.box(grey, 10, 3.9, 17.6);
  // Heavy concrete canopy over a brick lattice.
  m.box('#8f8c86', 11.4, 0.75, 6.4, 0, 3.6, 7.4);
  m.box('redBrick', 1, 3.6, 3.4, -2.6, 0, 9);
  m.box('dark', 3.4, 2.7, 0.2, 0.1, 0, 8.9);
  m.box('wood', 1.6, 2.4, 0.2, 0.9, 0, 9);
  m.box('redBrick', 1.6, 3.6, 0.4, 3.4, 0, 9);
  m.fine(() => { for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) if ((i + k) % 2) m.box('dark', 0.16, 0.2, 0.05, 2.8 + i * 0.24, 0.5 + k * 0.32, 9.21); });
  m.sign('TAMARA XONIM MUZEYI', 5.6, 0.45, 0.6, 3.98, 10.62, '#5f2f24');
  for (const s of [-1, 1]) m.pane('glazing', 1.4, 1.2, s * 3.6, 1.6, -8.82);
  for (const x of [-4.6, 5.2]) m.cylinder('stone#9b968c', 0.55, 0.4, 0.6, x, 0, 11.2, 12);
  return m.build();
}
export function tansykbaev() {
  const m = new Model(4296.9, -2578.9, facing(-0.77, -0.64));
  house(m, { w: 21.6, d: 27, floors: 2, storey: 3.4, wall: '#dfe6e8', trim: '#a9c4d2', glass: 'blueGlazing', bays: 8, door: 6, over: 'slab', wide: 0.7 });
  m.box('#a9c4d2', 21.8, 0.9, 0.16, 0, 3.5, 13.56);
  m.box('#8f8b84', 26, 2.4, 0.4, -4, 0, 19);
  plaque(m, ['O‘ROL TANSIQBOYEV', 'UY-MUZEYI'], 4, 1.2, 19.23, 2);
  for (const x of [-9, -5, -1]) bush(m, x, 16, 2.6, 1);
  return m.build();
}
export function qodiriy() {
  // One long brick front with a porch of carved wood, two wings round the yard, a painted summer house in it.
  const m = new Model(-5114.5, -288.2, facing(0, -1));
  const eaves: Look = '#a9682f';
  m.box('brick', 28.6, 4, 7);
  m.within(0, 3.5, 0, () => {
    for (const s of [-1, 1]) for (const x of [5.4, 8.8, 12.2]) { m.box('#5d3a22', 1.4, 1.7, 0.1, s * x, 1.1, 0.03); m.fine(() => m.box('brick', 1.8, 0.16, 0.2, s * x, 0.95, 0.06)); }
    m.box(eaves, 29.4, 0.3, 1.5, 0, 4, 0);
    m.box('brick', 28.8, 0.5, 0.7, 0, 4.3, -0.3);
    m.box('brick', 1.1, 4.9, 2.4, -3.2, 0, 0.6);
    m.box('brick', 1.1, 4.9, 2.4, 3.2, 0, 0.6);
    m.box('brick', 8.6, 1, 3.2, 0, 4.9, 0.5);
    m.box(eaves, 8.2, 0.35, 3, 0, 4.55, 0.5);
    for (const s of [-1, 1]) m.turned('#9a5a2a', [[0.2, 0], [0.26, 0.4], [0.17, 0.8], [0.22, 1.4], [0.16, 3.2], [0.36, 3.8]], s * 2.2, 0.3, 1.3, 9);
    m.box('wood', 3.2, 3.2, 0.2, 0, 0.2, -0.1);
    m.box('stone#b9b1a0', 8, 0.25, 3, 0, 0, 1.4);
    m.sign('ABDULLA QODIRIY UY-MUZEYI', 7.4, 0.5, 0, 5.4, 2.14, '#6b431f');
  });
  m.box('brick', 9.2, 3.6, 29, 9.7, 0, -18);
  m.box('#8d857a', 9.8, 0.25, 29.6, 9.7, 3.6, -18);
  m.box('#8d857a', 28.4, 0.2, 6.8, 0, 4, 0);
  m.within(-6, -16, 90, () => {
    const mint: Look = '#6fb7a2';
    m.box('brick', 5.2, 2.6, 4.2);
    for (const s of [-1, 1]) m.box(mint, 1, 1.6, 0.1, s * 1.7, 0.6, 2.12);
    m.box(mint, 1, 2, 0.12, 0, 0.1, 2.14);
    m.box(mint, 6, 0.14, 5, 0, 2.6);
    for (const x of [-2.5, 0, 2.5]) for (const z of [-2, 2]) m.box('#eceae2', 0.3, 2.1, 0.3, x, 2.7, z);
    m.fine(() => { for (let i = 0; i < 20; i++) for (const z of [-2.3, 2.3]) m.box(mint, 0.06, 0.7, 0.06, -2.7 + i * 0.284, 2.74, z); });
    m.box(mint, 6.8, 0.25, 5.8, 0, 4.8);
  });
  return m.build();
}
export function burkhanov() {
  const m = new Model(6843.2, -2517.3, facing(-0.81, -0.58));
  house(m, { w: 15.4, d: 10.8, storey: 3.2, wall: '#ead9b6', roof: '#8f4b36', bays: 4, door: 1, over: 'gable' });
  plaque(m, ['SHUKUR BURHONOV', 'UY-MUZEYI'], 0.6, 1.5, 5.46, 1.5);
  return m.build();
}
export function yesenin() {
  // Way in with two white columns on the wall of a longer house.
  const m = new Model(1531.4, -958.5, facing(0.5, 0.86));
  const white: Look = '#efece3';
  m.box('#8f8c83', 9, 4.4, 0.35, 0, 0.3, 0.1);
  m.panel(white, [[-2.6, 0], [2.6, 0], [2.4, 3.9], [-2.4, 3.9]], 0.4, 0, 0.3, 0.2, [[[-2.1, 0.02], [2.1, 0.02], [2, 3.5], [-2, 3.5]]]);
  for (const s of [-1, 1]) { m.cylinder(white, 0.24, 0.3, 3, s * 1.35, 0.3, 0.75, 16); m.box(white, 0.7, 0.2, 0.7, s * 1.35, 3.3, 0.75); }
  m.box(white, 4.4, 0.4, 1.1, 0, 3.5, 0.6);
  m.box('wood', 1.5, 2.6, 0.14, 0, 0.3, 0.36);
  m.sign('SERGEY YESENIN MUZEYI', 2.4, 0.24, 0, 3.12, 0.5, '#6d6a62');
  for (let i = 0; i < 2; i++) m.box('stone#a7a299', 4.6, 0.15 * (2 - i), 0.4, 0, 0, 1.3 + i * 0.4);
  return m.build();
}
export function ashrafiy() {
  // Flat on the first floor of a block: a canopy, a relief, stairs along a wall of grey stone.
  const m = new Model(899.1, -314, facing(0.37, 0.93));
  m.box('stone#cfc8ba', 3.4, 3, 0.3, 0, 0.9, 0.1);
  m.box('#e9e5da', 4.4, 0.9, 2, 0, 3.5, 0.9);
  m.box('wood', 1.7, 2.3, 0.14, 0, 0.95, 0.3);
  m.box('shine#4a4038', 1.3, 0.9, 0.16, 2.8, 2, 0.2);
  m.box('stone#a9a49a', 5, 0.9, 2.6, 0, 0, 1.3);
  for (let i = 0; i < 6; i++) m.box('stone#8d5f4c', 3, 0.15 * (6 - i), 0.4, 3.6, 0, 1.4 + i * 0.4);
  m.box('stone#a9a59b', 9.5, 1.7, 0.5, -4.4, 0, 5.6);
  m.box('#20378f', 5.4, 0.95, 0.12, -4.4, 0.6, 5.9);
  m.sign('MUXTOR ASHRAFIY MUZEYI', 5, 0.55, -4.4, 1.08, 5.98, '#e6cd86');
  return m.build();
}
export function behzod() {
  const m = new Model(-1176.7, 291.7, facing(-0.33, 0.94));
  house(m, { w: 21.4, d: 25, floors: 3, storey: 3.2, wall: 'stone#e6e1d4', trim: '#f3f0e7', plinth: 'stone#7c6a5e', glass: 'glazing', bays: 7, door: 3, over: 'slab', arched: true, wide: 0.5 });
  m.sign('KAMOLIDDIN BEHZOD MUZEYI', 7, 0.55, 0, 4.4, 12.72, '#2b4f86');
  // Mosaic fountain of the yard.
  m.cylinder('stone#8a3c34', 6.6, 6.8, 0.6, 0, 0, 27, 8);
  m.cylinder('#7fb4d2', 6, 6, 0.06, 0, 0.58, 27, 8);
  m.turned('#e6e1cf', [[0.5, 0], [0.35, 1], [2.1, 1.5], [2.2, 1.7], [0.3, 1.6], [0.25, 2.4], [1.2, 2.7], [1.25, 2.85], [0, 2.8]], 0, 0.6, 27, 20);
  return m.build();
}
export function communications() {
  const m = new Model(-2247.7, -1299.9, facing(0.09, -1));
  const white: Look = 'stone#e8e8e4', blue: Look = 'shine#2b62a8';
  m.box(white, 33.6, 12, 25);
  walls(m, [[-17, -12.7], [17, -12.7], [17, 12.7], [-17, 12.7]], (length, side) => {
    const n = Math.round(length / 4.2);
    for (let i = 0; i < n; i++) for (let f = 0; f < 3; f++) {
      const x = (i - (n - 1) / 2) * (length / n);
      if (side === 2 && Math.abs(x) < 6) continue;
      m.pane('mirror', (length / n) * 0.72, 2.3, x, 1 + f * 3.8, 0.06, 3, 1);
      m.fine(() => m.box('#cfd3d4', (length / n) * 0.8, 0.1, 0.25, x, 0.88 + f * 3.8, 0.08));
    }
    m.box(blue, length + 0.4, 0.5, 0.5, 0, 12, 0);
  });
  m.box('shine#28333c', 12, 11.6, 1.6, 0, 0.2, 12.9);
  m.pane('mirror', 11.6, 8, 0, 3.8, 13.74, 7, 5);
  m.pane('lobby', 11.6, 3.2, 0, 0.4, 13.74, 7, 2);
  m.box(blue, 8, 0.3, 3.4, 0, 3.7, 15);
  m.sign('ALOQA TARIXI MUZEYI', 10, 0.95, 0, 11, 13.8, '#ffffff', true);
  steps(m, 'stone#a7a299', 9, 2, 3, 0, 15);
  // Dish and mast on the roof, a letter box by the door.
  m.bar('shine#c9ced2', [9, 12.2, -4], [9, 19, -4], 0.12, 0.05, 6);
  m.within(-9, -3, 40, () => m.turned('shine#e4e7e8', [[0.1, 0], [1.2, 0.2], [2, 0.7], [2.2, 1], [1.9, 0.9], [0, 0.3]], 0, 13, 0, 20));
  m.box(blue, 0.6, 1.1, 0.45, 6.6, 0.3, 16.6);
  return m.build();
}
export function fairyTales() {
  // Typical house on the outline of the map: no photograph of its front was found.
  const m = new Model(3411.3, 3808.5, facing(-0.6, -0.8));
  house(m, { w: 17.6, d: 17.6, storey: 3.6, wall: '#f0dcb8', trim: '#d9694a', plinth: 'stone#8f7a68', roof: '#b1452f', bays: 5, door: 2, over: 'gable', arched: true, wide: 0.5 });
  m.sign('ERTAKLAR MUZEYI', 5, 0.5, 4.6, 4.1, 9.1, '#b1452f');
  return m.build();
}

// ---------- the list ----------

const along = LINES.flatMap(line => line.slice(1).flatMap(([bx, bz], i): [number, number, number][] => {
  const [ax, az] = line[i];
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 9);
  return Array.from({ length: n }, (_, k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 6]);
}));

/** No tree grows through a house as long as this. */
const POLYTECHNIC = [0, -66, -44, -22, 22, 44, 66].map((t): [number, number, number] => [-108 - 0.163 * t, 463.4 + 0.987 * t, 13]);

export const MUSEUMS: Landmark[] = [
  // Places and kinds of the engines: OpenStreetMap; looks: https://commons.wikimedia.org/wiki/Category:Tashkent_railway_museum
  { name: 'Музей железнодорожной техники', face: [-0.84, 0.54], about: 'Паровозы, тепловозы, электровозы и вагоны под открытым небом. Открыт 4 августа 1989 года. Самый старый паровоз, Ов-1534, построен в 1914 году.', sources: ['https://www.advantour.com/rus/uzbekistan/tashkent/railway-museum.htm', 'https://www.openstreetmap.org/way/135401603'], clear: [[822, 1858, 20], [842, 1850, 4], [804, 1866, 9], ...along], since: 1989, build: railwayMuseum, near: railwayModels },
  // Looks: https://commons.wikimedia.org/wiki/Category:State_Museum_of_Nature_of_Uzbekistan
  { name: 'Государственный музей природы Узбекистана', face: [0.425, 0.905], about: 'Создан 12 июля 1876 года. В фондах около 400 тысяч экспонатов, среди них одна из крупнейших в Средней Азии коллекций насекомых, а залы показывают природу страны ландшафтами.', sources: ['https://www.orexca.com/rus/uzbekistan/tashkent/museum_nature.htm'], clear: [[-3420, -2024, 40]], build: natureMuseum },
  // Looks: files 153 and 154 of https://commons.wikimedia.org/wiki/Category:Museums_in_Tashkent
  { name: 'Галерея изобразительного искусства Узбекистана', face: [-0.328, 0.945], about: 'Построена в 2004 году Национальным банком рядом с дворцом князя Романова. В пятнадцати залах картины и собрание монет.', sources: ['https://tashkent.uz/en/city/interesting-places/120'], clear: [[-706, -458, 34]], since: 2004, build: fineArtsGallery },
  { name: 'Музей Олимпийской славы', face: [0.74, 0.67], about: 'Построен в 1976 году вместе с монументом «Мужество» как музей дружбы народов. С 1996 года здесь рассказывают об олимпийцах страны: награды, форма, снаряды.', sources: ['https://tashkent.uz/en/city/interesting-places/106'], clear: [[-717, -1477, 24], [-700, -1461, 12]], build: olympicGlory },
  { name: 'Музей памяти жертв репрессий', face: [0.989, 0.146], about: 'Основан 31 августа 2002 года у канала Бозсу. В трёх залах документы, фотографии и вещи тех, кого арестовали и расстреляли. Два купола и айваны на резных колоннах построены в старом ташкентском духе.', sources: ['https://www.advantour.com/rus/uzbekistan/tashkent/museum-of-repression.htm', 'https://www.orexca.com/rus/uzbekistan/tashkent/monument_victims_repressions.htm'], clear: [[711, -3956, 26]], since: 2002, build: repressionMuseum },
  // Looks: https://www.afisha.uz/ru/places/planetariy
  { name: 'Ташкентский планетарий', face: [0.435, 0.9], about: 'Открыт в ноябре 2003 года. В одном зале показывают звёздное небо, в другом рассказывают о планетах и Земле. Стеклянный куб стоит под голубым куполом, перед входом телескоп и планеты.', sources: ['https://en.wikipedia.org/wiki/Tashkent_Planetarium'], clear: [[-3136, -1692, 22], [-3125, -1668, 13]], since: 2003, build: planetarium },
  // Looks: https://uzbekistan.travel/ru/o/muzey-voorujennih-sil/
  { name: 'Музей Вооружённых сил Узбекистана', face: [-0.769, -0.639], about: 'Основан в 1965 году, в этом здании с 7 мая 1975 года. Внутри больше 10 тысяч предметов, от времён Темуридов до наших дней. Перед входом монумент «Клятва Родине», в парке МиГ-21, «Катюша», танки и пушки, их порядок здесь условный.', sources: ['https://en.wikipedia.org/wiki/State_Museum_of_the_Armed_Forces_of_Uzbekistan'], clear: [[4514, -2232, 24], [4492, -2250, 9], [4482, -2262, 12], [4470, -2272, 13], [4458, -2283, 13], [4446, -2293, 12]], build: armedForcesMuseum, near: armedForcesModels },
  { name: 'Центр современного искусства', face: [0.337, 0.942], about: 'Электростанция трамвайного депо 1912 года, архитектор Вильгельм Гейнцельман. Её перестроила студия KO, центр открылся 6 сентября 2026 года.', sources: ['https://www.designboom.com/architecture/studio-ko-1912-tram-depot-centre-contemporary-arts-tashkent-09-11-2025/', 'https://uz.kursiv.media/2026-09-04/iz-elektrostanczii-v-art-prostranstvo-v-tashkente-otkroetsya-cca-tashkent/'], clear: [[62, 676, 26], [45, 697, 10], [42, 664, 9], [71, 707, 7]], build: contemporaryArts },
  { name: 'Центральный выставочный зал', face: [0.947, 0.322], about: 'Открыт в 1974 году, архитекторы Рафаэль Хайрутдинов и Фархад Турсунов. Стены из бетонных колец напоминают раскрытый хлопок. С июля 2026 года в списке ЮНЕСКО вместе с другими зданиями ташкентского модернизма.', sources: ['https://tashkent.uz/en/city/interesting-places/115', 'https://dezeen.com/2026/07/28/tashkent-modernism-unesco-world-heritage-site-soviet-architecture-uzbekistan-unesco'], clear: [[-1115, 273, 34]], build: exhibitionHall },
  { name: 'Государственный геологический музей', face: [0.25, -0.97], about: 'В конце 2024 года музей переехал из старого дома на улице Шевченко в это здание на улице Олимлар. Внутри минералы, пещера и макет вулкана.', sources: ['https://anhor.uz/news/new-location/', 'https://www.afisha.uz/ru/gorod/2025/08/18/geology'], clear: [[5133, -3331, 26]], since: 2016, build: geologicalMuseum },
  // Looks: the picture of the entrance on the first page; the house from the map.
  { name: 'Ташкентский политехнический музей', face: [-0.987, -0.163], about: 'Открыт в ноябре 2015 года. На первом этаже история автомобиля, на втором опыты по физике. Музей занимает низ дома автостроителей, «Узавтосаноата».', sources: ['https://politomuseum.uz/', 'https://en.wikipedia.org/wiki/Tashkent_Polytechnical_Museum', 'https://www.afisha.uz/ru/gorod/2016/01/25/politomuseum'], clear: POLYTECHNIC, since: 2015, build: polytechnicMuseum },
  // Looks: a photograph on the first page.
  { name: 'Музей истории Ташкента', face: [1, 0], about: 'Открыт в мае 2020 года в бывшем Выставочном зале культуры и искусства у Аллеи литераторов. Около тысячи экспонатов рассказывают о 2200 годах города. Вокруг стеклянных залов идёт деревянный айван на резных колоннах.', sources: ['https://uzbekistan.travel/en/o/museum-of-tashkent', 'https://president.uz/ru/lists/view/3579', 'https://kun.uz/news/2020/05/21/prezident-yangi-tashkil-etilgan-toshkent-muzeyini-borib-kordi'], clear: [[-3448, 990, 34]], build: cityMuseum },
  { name: 'Музей здравоохранения', face: [0.594, 0.804], about: 'Основан в 1973 году, рассказывает об истории медицины в Узбекистане. Фасад в модели условный.', sources: ['https://www.orexca.com/rus/uzbekistan/tashkent/museum_health.htm', 'https://en.wikipedia.org/wiki/The_Museum_of_Health_Care_of_Uzbekistan'], clear: [[682, 1034, 18], [658, 1053, 10]], build: healthMuseum },
  // Looks: https://commons.wikimedia.org/wiki/Category:Ming_Urik_settlement
  { name: 'Городище Минг Урик', face: [0.657, 0.754], about: 'Остатки древнего Ташкента в центре города. Под навесом глиняные стены, которые археологи раскапывают с середины двадцатого века.', sources: ['https://uz.sputniknews.ru/20250713/muzey-gorodische-ming-urik-v-tashkente-pogrujenie-v-istoriyu-drevnego-goroda-47715067.html'], clear: [[521, 1445, 30], [538, 1465, 10]], build: mingUrik },
  // On the map as «Музей Авиации»; there is no open-air one yet, says the second page.
  { name: 'Музей авиации', face: [0.961, 0.275], page: false, about: 'Небольшой музей в Авиагородке, по данным карты. Музей самолётов под открытым небом в Ташкенте пока только обсуждают. Фасад в модели условный.', sources: ['https://www.openstreetmap.org/way/103024003', 'https://www.gazeta.uz/ru/2025/08/25/avia-museum-oped/'], clear: [[2640, 1160, 14]], build: aviationMuseum },
  // The place is from the map, the pylon is ours.
  { name: 'Памятник самолёту МиГ-15', face: [0.35, -0.94], page: false, about: 'Истребитель стоит в Авиагородке с 23 февраля 1981 года. Постамент в модели условный.', sources: ['https://mytashkent.uz/2020/08/17/aviagorodok-22/'], clear: [[2612, 903, 9]], build: mig15, near: exhibits({ mig15: [FIGHTER] }) },
  // Houses where they lived; looks: their photographs on the same pages and on Wikimedia Commons.
  { name: 'Дом-музей Айбека', face: [-0.64, 0.77], page: false, about: 'Писатель Айбек жил здесь с 1940 года. Музей открыли 9 сентября 1985 года: его книги и переводы, библиотека и кабинет, в котором он работал.', sources: ['https://muzei-tashkenta.narod.ru/Aibek.htm'], clear: [[-665, -3525, 11]], build: aybek },
  { name: 'Дом-музей Гафура Гуляма', face: [0.48, 0.88], page: false, about: 'Поэт жил в этом особняке с 1944 по 1966 год. Музей создан в 1983 году: рабочий кабинет, библиотека с подаренными ему книгами и рассказ о его стихах.', sources: ['https://muzei-tashkenta.narod.ru/Gafur-Gulyam.htm'], clear: [[-2623, 518, 16]], build: gafurGulom },
  { name: 'Дом-музей Абдуллы Каххара', face: [-0.34, -0.94], page: false, about: 'Писатель жил здесь с 1958 по 1968 год. Музей открыли 6 мая 1987 года, с 1992 года он занимает весь дом. Четыре зала рассказывают о его жизни, рассказах и комедиях.', sources: ['https://gov.uz/ru/madaniymeros/news/view/222821', 'https://muzei-tashkenta.narod.ru/Abdulla-Kahhar.htm'], closed: 'Закрыт на ремонт с 21 сентября 2026 года. Обещали открыть к 2027 году.', clear: [[-1634, 688.6, 13]], build: qahhor },
  { name: 'Дом-музей Юнуса Раджаби', face: [0.95, -0.31], page: false, about: 'Музыкант прожил здесь последние двадцать лет, с 1956 по 1976 год. Музей открыт в декабре 1997 года. Внутри его кабинет и записанные им народные песни и «Шашмаком».', sources: ['https://gov.uz/ru/madaniymeros/news/view/217895', 'https://muzei-tashkenta.narod.ru/Yunus-Radjabi.htm'], closed: 'Закрыт на ремонт с 14 сентября 2026 года до 30 мая 2027 года.', clear: [[-1580.7, 732, 13]], build: rajabiy },
  { name: 'Дом-музей Сергея Бородина', face: [0.14, -0.99], page: false, about: 'Писатель жил и работал здесь с 1950 по 1974 год, внутри сохранили его кабинет и библиотеку в десять тысяч книг.', sources: ['https://muzei-tashkenta.narod.ru/Sergey-Borodin.htm', 'https://www.openstreetmap.org/way/470097818'], closed: 'На карте отмечен как недействующий.', clear: [[1237, -1123, 13]], build: borodin },
  { name: 'Дом-музей Тамары Ханум', face: [-0.72, -0.69], page: false, about: 'Танцовщица собирала платья народов мира, и первая выставка открылась ещё при ней. Музей создан через три года после её смерти, в 1994 году: костюмы, афиши, фотографии.', sources: ['https://www.advantour.com/rus/uzbekistan/tashkent/tamara-khanum-museum.htm', 'https://muzei-tashkenta.narod.ru/Tamara-Khanum.htm'], clear: [[1818.4, -897, 12]], build: tamaraKhanum },
  { name: 'Дом-музей Урала Тансыкбаева', face: [-0.77, -0.64], page: false, about: 'Художник прожил здесь последние годы. Музей открыт 16 января 1981 года: картины и мастерская, где на мольберте осталось последнее полотно.', sources: ['https://muzei-tashkenta.narod.ru/Ural-Tansykbaev.htm', 'https://www.orexca.com/rus/uzbekistan/tashkent/museum_ural.htm'], clear: [[4297, -2579, 15]], build: tansykbaev },
  { name: 'Дом-музей Абдуллы Кадыри', face: [0, -1], page: false, about: 'Дом основоположника узбекского романа у Самарканд-дарвоза, музей открыт в декабре 2019 года. Кирпичный фасад с резной дверью, во дворе летняя постройка.', sources: ['https://uza.uz/ar/posts/vechnyy-obraz-v-serdtsakh-nashego-naroda-27-12-2019', 'https://www.norma.uz/novoe_v_zakonodatelstve/v_stolice_otkrylsya_dom-muzey_abdully_kadyri'], clear: [[-5114, -273, 10], [-5120, -290, 9]], build: qodiriy },
  { name: 'Дом-музей Мухтара Ашрафи', face: [0.37, 0.93], page: false, about: 'Квартира, в которой композитор жил с 1969 по 1975 год: его кабинет и рассказ о первых узбекских операх.', sources: ['https://muzei-tashkenta.narod.ru/Muhtar-Ashrafi.htm'], clear: [[899, -311, 6]], build: ashrafiy },
  { name: 'Музей Сергея Есенина', face: [0.5, 0.86], page: false, about: 'Создан в 1988 году на основе общественного музея 1981 года. Поэт приезжал в Ташкент весной 1921 года. Внутри прижизненные издания и его автограф.', sources: ['https://podrobno.uz/cat/calche/stalo-izvestno-kogda-muzey-esenina-v-tashkente-snova-otkroet-dveri-dlya-posetiteley/', 'https://muzei-tashkenta.narod.ru/Sergey-Esenin.htm'], closed: 'Закрыт на ремонт с осени 2025 года.', clear: [[1532, -957, 4]], build: yesenin },
  // The rest of the small ones, by the map.
  { name: 'Дом-музей Шукура Бурханова', face: [-0.81, -0.58], page: false, about: 'Небольшой дом-музей, по данным карты. Фасад в модели условный.', sources: ['https://www.openstreetmap.org/node/5300318322'], clear: [[6843, -2517, 9]], build: burkhanov },
  // The fountain: https://commons.wikimedia.org/wiki/Category:Museum_of_Oriental_miniature_named_after_Kamoliddin_Behzod
  { name: 'Музей миниатюры имени Бехзада', face: [-0.33, 0.94], page: false, about: 'Музей восточной миниатюры открыт 23 декабря 1997 года. Фонтан с чашами сделан по фотографии, фасад условный.', sources: ['https://kbmsm.uz/', 'https://turistas.me/world/articles/3199/muzej-iskusstva-miniatjury-vostoka-imeni-kamoliddina-behzoda-gde-nahoditsja-kakie-eksponaty-posmotret-tochnyj-adres-i-kak-dobratsja-skolko-stoit-poseschenie-kakie-dostoprimechatelnosti-est-poblizosti'], clear: [[-1177, 293, 16], [-1185, 317, 8]], build: behzod },
  { name: 'Музей истории связи', face: [0.09, -1], page: false, about: 'Трёхэтажное здание на улице Навои построено в 2009 году. Внутри больше 400 экспонатов: телефоны, радио, марки и телеграф. Фасад в модели условный.', sources: ['https://aloqamuzeyi.uz/', 'https://sprav.uz/article/294-muzej-istorii-svyazi-uzbekistana'], clear: [[-2247, -1300, 20]], since: 2009, build: communications },
  { name: 'Музей сказок', face: [-0.6, -0.8], page: false, about: 'Небольшой музей на улице Мухтара Ашрафи, по данным карты. Фасад в модели условный.', sources: ['https://www.openstreetmap.org/way/1470847006'], clear: [[3411, 3808, 12]], build: fairyTales },
];
