import { noise } from '../../../engine/metro/clay.ts';
import { Frieze, soft, type Spot } from '../../../engine/metro/frieze.ts';
import { paper, type Pen, relief } from '../../../engine/metro/relief.ts';

// Oybek: the glazed tiles on its columns, after the manner of M. Mamajonov, and two panels of chamotte on the subjects of those by Ozad
// Khabibullin, which hang over the stairs: the writer among the things of his century, and people out of his novels. Size, place, material and
// what is told are as in life, the modelling is our own and no face is a likeness.

/** The strip: metres across, the height of a tile, of the lowest tile, and from the ground of the relief to its top. */
export const STRIP = { wide: 0.296, high: 0.3065, low: 0.286, deep: 0.019 };
const SHEET: [number, number] = [1024, 530], SCALE = SHEET[0] / 2 / STRIP.wide;

/** Glaze: where it lies thick in the hollows, and what shows on the ridges. */
type Glaze = [slope: string, ridge: string];
const GREEN: Glaze = ['#1b3529', '#6a9482'], OLIVE: Glaze = ['#22382e', '#627f6e'], CLAY: Glaze = ['#3a4236', '#a59184'], YELLOW: Glaze = ['#8a7d48', '#cfc699'], BARK: Glaze = ['#2c3630', '#918878'], RUST: Glaze = ['#3a140c', '#6f2f1f'], DEEP: Glaze = ['#14261a', '#2a4a33'];
const mixed = (a: string, b: string, t: number) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join()})`;
/** Ridges and lobes of one tile: the same drawing gives the colours or, as greys, the heights. Metres from the middle of a tile, y up. */
class Tile {
  readonly c: Pen;
  readonly high: boolean;
  constructor(c: Pen, high: boolean) { [this.c, this.high] = [c, high]; }
  private ink([slope, ridge]: Glaze, t: number, height: number) { const g = Math.round(255 * height); return this.high ? `rgb(${g},${g},${g})` : mixed(slope, ridge, Math.min(1, t * 1.25)); }
  private way(points: Spot[], closed: boolean) { const { c } = this; c.beginPath(); points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); if (closed) c.closePath(); }
  /** A round ridge along a line; `from` the height of its foot. */
  ridge(points: Spot[], wide: number, height: number, glaze: Glaze, { closed = false, curved = true, from = 0.14 } = {}) {
    const { c } = this, line = curved ? soft(points, closed, 8) : points, n = 8;
    c.lineCap = c.lineJoin = 'round';
    for (let k = 0; k < n; k++) { const t = k / (n - 1); this.way(line, closed); c.lineWidth = wide * (1 - t * 0.88); c.strokeStyle = this.ink(glaze, t, from + (height - from) * Math.sqrt(1 - (1 - t) ** 2)); c.stroke(); }
    return this;
  }
  /** Glaze of another colour along a line, no clay. */
  stain(points: Spot[], wide: number, css: string, { closed = false, curved = true } = {}) {
    const { c } = this;
    if (this.high) return this;
    c.lineCap = c.lineJoin = 'round';
    for (const [w, a] of [[1.5, '40'], [1, '70'], [0.5, '90']] as const) { this.way(curved ? soft(points, closed, 8) : points, closed); c.lineWidth = wide * w; c.strokeStyle = css + a; c.stroke(); }
    return this;
  }
  /** A swollen leaf or petal within a closed line, or with a `from` over its `height` a hollow. */
  lobe(points: Spot[], height: number, glaze: Glaze, { curved = true, rim = 0.006, from = 0.2 } = {}) {
    const { c } = this, line = curved ? soft(points, true, 8) : points, n = 8;
    c.lineJoin = 'round';
    // From its edge inwards: what is drawn later lies higher.
    c.save();
    this.way(line, true);
    c.clip();
    c.fillStyle = this.ink(glaze, 1, height);
    c.fill();
    for (let k = n; k > 0; k--) { const t = (n - k) / n; this.way(line, true); c.lineWidth = rim * 2 * (k / n); c.strokeStyle = this.ink(glaze, t * 0.8, from + (height - from) * Math.sqrt(1 - (1 - t) ** 2)); c.stroke(); }
    c.restore();
    return this;
  }
  ball(x: number, y: number, r: number, height: number, glaze: Glaze, from = 0.2) { return this.lobe(Array.from({ length: 10 }, (_, i): Spot => [x + Math.cos(i * 0.6283) * r, y + Math.sin(i * 0.6283) * r]), height, glaze, { rim: r * 0.8, from }); }
  /** Drawn in measures of its own: from (0, y), so many times as large. */
  at(y: number, size: number, draw: (t: this) => unknown) { const { c } = this; c.save(); c.translate(0, y); c.scale(size, size); draw(this); c.restore(); return this; }
  /** The same to both sides of the upright axis. */
  twice(draw: (t: this) => unknown) { const { c } = this; for (const s of [1, -1]) { c.save(); c.scale(s, 1); draw(this); c.restore(); } return this; }
  over(draw: (t: this) => unknown) { const { c } = this; for (const s of [1, -1]) { c.save(); c.scale(1, s); draw(this); c.restore(); } return this; }
}
const turned = (points: Spot[], a: number): Spot[] => points.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);

// All of it is measured on two photographs laid flat by their cameras (column-close.jpg and across.jpg): a point of them is less than a millimetre.
/** The frame: lines one within another, `d` metres from its outer edge. Its points above and below are cut off by the joint. */
const hexagon = (d: number): Spot[] => { const [x, y, top] = [0.118 - d, 0.0925 - 0.525 * d, 0.1739 - 1.215 * d]; return [[0, top], [x, y], [x, -y], [0, -top], [-x, -y], [-x, y]]; };
/** Of the lowest tile: pointed above, below it is cut square with hollow corners. y from the joint over it. */
const shield = (d: number): Spot[] => {
  const [x, y, top, low, r] = [0.1145 - d, -0.0565 - 0.525 * d, 0.0225 - 1.215 * d, -0.269, 0.038 + 0.68 * d], [a, b] = [Math.acos(d / r), Math.asin(d / r)];
  const half: Spot[] = [[0, top], [x, y], ...Array.from({ length: 6 }, (_, i): Spot => { const t = a + ((b - a) * i) / 5; return [0.1145 - r * Math.cos(t), low + r * Math.sin(t)]; })];
  return [...half, ...half.slice(1).reverse().map(([p, q]): Spot => [-p, q])];
};
/** From its edge inwards: a thread of yellow, a thick ridge brown on one side and green on the other, a dark hollow, a yellow ridge. */
function frame(t: Tile, line: (d: number) => Spot[]) {
  const flat = { closed: true, curved: false };
  t.ridge(line(0.0148), 0.0296, 0.34, DEEP, { ...flat, from: 0.3 });
  t.ridge(line(0.0019), 0.004, 0.66, YELLOW, { ...flat, from: 0.3 });
  t.ridge(line(0.0108), 0.0142, 1, BARK, { ...flat, from: 0.36 });
  t.stain(line(0.0142), 0.0034, '#5f8a6c', flat).stain(line(0.0072), 0.0026, '#75543c', flat);
  t.ridge(line(0.0258), 0.0074, 0.84, YELLOW, { ...flat, from: 0.3 });
}
/** Two leaves that curl away from each other under crossed stems, over and under every flower; from the knot between them. */
const volutes = (t: Tile) => t.twice(u => {
  u.ridge([[0.001, -0.003], [0.01, 0.015], [0.0205, 0.0365]], 0.0088, 0.7, CLAY).stain([[0.0045, 0.002], [0.0135, 0.016], [0.0225, 0.034]], 0.0026, '#659272');
  u.lobe([[0.0705, -0.0135], [0.0585, -0.0015], [0.0435, 0.0105], [0.0285, 0.019], [0.012, 0.018], [0.001, 0.0065], [0.004, -0.0065], [0.0145, -0.0145], [0.0265, -0.0165], [0.0325, -0.0135], [0.0395, -0.0175], [0.0465, -0.0135], [0.0525, -0.0165], [0.0615, -0.0165]], 0.7, GREEN, { rim: 0.0075 });
  // Shadows between its fingers, then the ridge along its back, and the curl.
  u.stain([[0.038, 0.007], [0.0375, -0.004], [0.033, -0.0125]], 0.0036, '#3a2c20').stain([[0.0505, -0.001], [0.0505, -0.008], [0.047, -0.0125]], 0.003, '#3a2c20').stain([[0.0435, 0.004], [0.044, -0.006], [0.041, -0.0145]], 0.003, '#a2856c');
  u.ridge([[0.003, 0.0055], [0.0125, 0.0145], [0.0275, 0.0155], [0.0435, 0.0065], [0.058, -0.0045], [0.0695, -0.013]], 0.0062, 0.9, GREEN, { from: 0.5 });
  u.ridge([[0.0125, 0.0105], [0.0245, 0.0105], [0.0305, 0.0015], [0.0265, -0.0095], [0.0165, -0.0105], [0.0122, -0.003], [0.0175, 0.002], [0.0212, -0.0025]], 0.0056, 0.94, CLAY, { from: 0.4 });
  u.ball(0, 0, 0.0075, 0.86, CLAY);
});
/** What grows beside the frames: a lily across the joint, and a bow from it along the edge of the strip into the side of the frame. */
const aside = (t: Tile, joint: number, s: number) => t.twice(u => {
  const at = (x: number, y: number): Spot => [x, joint + s * y];
  u.ridge([at(0.1185, 0.0245), at(0.1325, 0.044), at(0.1385, 0.0715), at(0.1335, 0.098), at(0.1155, 0.1255)], 0.0122, 0.68, OLIVE).stain([at(0.1215, 0.025), at(0.1355, 0.0445), at(0.1415, 0.0715), at(0.136, 0.099), at(0.118, 0.127)], 0.0042, '#8b6c54');
  u.lobe([at(0.1165, 0.021), at(0.126, 0.0205), at(0.1385, 0.0155), at(0.1375, 0.0235), at(0.1305, 0.0305), at(0.1215, 0.0335)], 0.74, OLIVE, { rim: 0.005 }).stain([at(0.1215, 0.026), at(0.1365, 0.0185)], 0.003, '#a2856c');
  u.ridge([at(0.071, 0.0015), at(0.055, 0.0055), at(0.034, 0.013)], 0.0068, 0.6, GREEN);
  // Of four petals two belong to this tile, one brown and one green, with a dark slit between them.
  u.lobe([at(0.0875, 0.0425), at(0.0965, 0.033), at(0.1065, 0.018), at(0.1115, 0.0065), at(0.105, 0.0012), at(0.0975, 0.0035), at(0.0935, 0.016), at(0.0895, 0.0295)], 0.86, CLAY, { rim: 0.006 });
  u.lobe([at(0.0845, 0.0415), at(0.0862, 0.0285), at(0.0885, 0.0145), at(0.0865, 0.0025), at(0.0745, 0.002), at(0.0685, 0.012), at(0.0715, 0.0245), at(0.0785, 0.0355)], 0.82, GREEN, { rim: 0.0065 });
  u.lobe([at(0.093, -0.003), at(0.099, 0.0042), at(0.1105, 0.007), at(0.122, 0.0052), at(0.1305, -0.003)], 0.8, BARK, { rim: 0.005 });
});
const petal = (from: number, to: number, half: number): Spot[] => { const at = (t: number) => from + (to - from) * t; const side: Spot[] = [[0.02, 0.34], [0.24, 0.8], [0.5, 1], [0.74, 0.94], [0.92, 0.6]].map(([t, w]): Spot => [at(t), half * w]); return [...side, [at(1), 0], ...side.map(([x, y]): Spot => [x, -y]).reverse()]; };
function flower(t: Tile) {
  // Six round lobes behind, a clasp to each side; six petals before them, each a green seed in a brown rim; a button.
  t.twice(u => u.ridge([[0.0765, 0.0012], [0.083, 0.0075], [0.0905, 0.0052]], 0.0066, 0.6, CLAY).ridge([[0.0765, -0.0012], [0.083, -0.0075], [0.0905, -0.0052]], 0.0066, 0.6, CLAY));
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, [x, y] = [Math.cos(a), Math.sin(a)]; t.ball(x * 0.0655, y * 0.0655, 0.0172, 0.68, GREEN).ball(x * 0.067, y * 0.067, 0.0064, 0.72, RUST, 0.6); }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3, leaf = (from: number, to: number, half: number) => turned(petal(from, to, half), a);
    t.lobe(leaf(0.0165, 0.0805, 0.0206), 0.6, GREEN, { rim: 0.005, from: 0.22 }).lobe(leaf(0.018, 0.0785, 0.0188), 0.9, CLAY, { rim: 0.0036, from: 0.55 });
    t.lobe(leaf(0.0245, 0.0725, 0.0134), 0.4, DEEP, { rim: 0.0026, from: 0.88 }).lobe(leaf(0.0275, 0.0685, 0.0096), 0.9, GREEN, { rim: 0.0075, from: 0.4 }).lobe(leaf(0.0375, 0.0595, 0.0044), 0.94, RUST, { rim: 0.002, from: 0.88 });
  }
  t.ball(0, 0, 0.0218, 0.98, CLAY, 0.3).lobe(Array.from({ length: 10 }, (_, i): Spot => [Math.cos(i * 0.6283) * 0.0152, Math.sin(i * 0.6283) * 0.0152]), 0.44, DEEP, { rim: 0.003, from: 0.94 }).ball(0, 0, 0.0122, 0.92, YELLOW, 0.44).ball(0, 0, 0.006, 1, RUST, 0.9);
}
/** Within the lowest frame: two stems that meet as a heart, crowned with tulips, and a sprout in it. */
const heart = (t: Tile) => {
  t.twice(u => {
    u.ridge([[0.0715, -0.1395], [0.0815, -0.1395]], 0.0075, 0.55, CLAY).lobe([[0.056, -0.211], [0.066, -0.2035], [0.0735, -0.2185], [0.0655, -0.229]], 0.6, CLAY, { rim: 0.004 });
    const stem: Spot[] = [[0.0015, -0.0775], [0.0095, -0.0925], [0.0245, -0.107], [0.0425, -0.1165], [0.0575, -0.1295], [0.0655, -0.149], [0.064, -0.1745], [0.0535, -0.1965], [0.0375, -0.2095], [0.019, -0.212], [0.006, -0.2065], [0.0005, -0.198]];
    u.ridge(stem, 0.0128, 0.8, OLIVE).stain(stem.map(([x, y]): Spot => [x * 0.95, -0.15 + (y + 0.15) * 0.95]), 0.0038, '#a2856c');
    // The tulip on its shoulder: three points.
    u.lobe([[0.0665, -0.0955], [0.0705, -0.1215], [0.0685, -0.139], [0.0605, -0.1385], [0.0475, -0.1215], [0.0395, -0.1105], [0.0505, -0.1085]], 0.86, GREEN, { rim: 0.0055, curved: false }).stain([[0.0635, -0.102], [0.0575, -0.1165], [0.0615, -0.133]], 0.0034, '#14261a').stain([[0.0668, -0.1], [0.0692, -0.121], [0.0675, -0.136]], 0.0028, '#a2856c');
    u.ridge([[0.0012, -0.1265], [0.0125, -0.1385], [0.0245, -0.1485]], 0.0085, 0.74, CLAY).ball(0.0088, -0.1175, 0.0088, 0.9, CLAY);
    u.lobe([[0.0255, -0.1475], [0.0365, -0.1435], [0.0495, -0.1475], [0.0475, -0.1535], [0.0425, -0.157], [0.0385, -0.1685], [0.0305, -0.1645]], 0.8, CLAY, { rim: 0.006 });
    u.lobe([[0.0465, -0.1935], [0.0405, -0.1785], [0.0285, -0.171], [0.0145, -0.172], [0.0025, -0.1815], [0.0015, -0.196], [0.0185, -0.1985], [0.0355, -0.194]], 0.84, OLIVE, { rim: 0.005 }).lobe([[0.0335, -0.186], [0.0205, -0.178], [0.0085, -0.1845], [0.0185, -0.191]], 0.5, DEEP, { rim: 0.002, from: 0.8 }).lobe([[0.0305, -0.1858], [0.0205, -0.1802], [0.0115, -0.1845], [0.0185, -0.189]], 0.9, CLAY, { rim: 0.005, from: 0.5 });
  });
  t.lobe([[0, -0.141], [0.0085, -0.1535], [0.0148, -0.1685], [0, -0.1765], [-0.0148, -0.1685], [-0.0085, -0.1535]], 0.84, GREEN, { rim: 0.0045 }).lobe([[0, -0.1495], [0.0062, -0.163], [0, -0.172], [-0.0062, -0.163]], 0.46, DEEP, { rim: 0.002, from: 0.8 }).lobe([[0, -0.154], [0.0042, -0.1635], [0, -0.17], [-0.0042, -0.1635]], 0.9, CLAY, { rim: 0.004, from: 0.5 });
};
function tiles(c: Pen, high: boolean) {
  const t = new Tile(c, high);
  c.fillStyle = high ? '#242424' : '#16225a';
  c.fillRect(0, 0, ...SHEET);
  const cell = (x: number, y: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x, 0, SHEET[0] / 2, SHEET[1]); c.clip(); c.translate(x + SHEET[0] / 4, y); c.scale(SCALE, -SCALE); draw(); c.restore(); };
  // Deep where it is thick, thin and light along the ridges: the blue has clouds.
  const blue = () => { if (high) return; for (let i = 0; i < 90; i++) { const [x, y, r] = [(noise(i * 3.7, 1) - 0.5) * 0.3, (noise(i * 5.1, 7) - 0.5) * 0.32, 0.01 + noise(i, 3) * 0.03], g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? '#2b429c55' : '#0c133855'); g.addColorStop(1, '#16225a00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } };
  cell(0, SHEET[1] / 2, () => { blue(); for (const s of [1, -1]) aside(t, s * (STRIP.high / 2), -s); t.over(u => u.at(0.0922, 1, volutes)); flower(t); frame(t, hexagon); });
  // The lowest tile hangs from the joint over it.
  cell(SHEET[0] / 2, 0, () => {
    c.save(); c.translate(0, -0.14); blue(); c.restore();
    aside(t, 0, -1);
    heart(t);
    t.at(-0.0565, 0.86, volutes);
    frame(t, shield);
  });
}
export const strip = () => { const { canvas, c } = paper(...SHEET); tiles(c, false); return canvas as OffscreenCanvas; };
export const stripRelief = () => relief(c => tiles(c, true), SHEET, { depth: STRIP.deep, span: STRIP.wide * 2, soft: 1 });

// The panels. One unit is half their height; x to the right as one sees them, y up, heights from -1, the ground.
/** Half their length in units, the height in metres, how high they hang over the platform, metres of a unit, the slab behind the deepest places. */
export const PANEL = { long: 2.542, high: 2.32, foot: 3.8, unit: 1.16, back: 0.045 };
type Box = [number, number, number, number];
const G = -1;
const dice = (seed: number) => { let now = (seed * 7919 + 13) % 2147483647; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };

/** The page: clay torn and laid in long layers, one over another; their faces are smoothed, their ends are torn. Towards its edges the page is plain and bends. */
function page(f: Frieze, seed: number) {
  const roll = dice(seed);
  interface Row { y0: number; y1: number; bits: { x0: number; x1: number; z: number; slot: number }[] }
  // Five stretches side by side, each torn in its own rows: no line runs from one edge to the other.
  const walls = [-1.55, -0.62, 0.5, 1.5, 9], zones = walls.map(() => {
    const rows: Row[] = [];
    for (let y = 1; y > -1;) {
      const h = roll(0.09, 0.2), bits: Row['bits'] = [];
      for (let x = -2.7 - roll(0, 0.4); x < 2.6;) { const w = roll(0.45, 1.5); bits.push({ x0: x, x1: x + w, z: roll(0, 0.055), slot: roll() > 0.45 ? roll(0.035, 0.06) : 0 }); x += w; }
      rows.push({ y0: y - h, y1: y, bits });
      y -= h;
    }
    return rows;
  });
  const L = f.long;
  return f.shape((x, y) => {
    // Every thread of clay breaks at a place of its own.
    const tear = (noise(y * 64, seed) - 0.5) * 0.24 + (noise(y * 19, seed + 4) - 0.5) * 0.2, which = walls.findIndex(w => x + tear < w), rows = zones[which], row = rows.find(r => y > r.y0) ?? rows[rows.length - 1], h = row.y1 - row.y0, t = (y - row.y0) / h, bit = row.bits.find(b => x + tear < b.x1) ?? row.bits[row.bits.length - 1];
    const end = Math.min(bit.x1 - x - tear, x + tear - bit.x0, walls[which] - x - tear, which ? x + tear - walls[which - 1] : 9), rough = Math.max(0.1 + 0.25 * noise(x * 1.7 + seed, y * 2.3), 1 - end / 0.2), edge = Math.max(0, Math.min(1, Math.min((L - Math.abs(x)) / 0.3, (1 - Math.abs(y)) / 0.13)));
    let z = bit.z + 0.007 * t + (noise(x * 4, y * 85) - 0.5) * 0.02 * rough + (noise(x * 17, y * 210) - 0.5) * 0.008 * rough + (noise(x * 2.2, y * 3.1) - 0.5) * 0.018;
    // A dark gap under some of the layers, and the layer over it a little round at its lower edge.
    const gap = 0.021 / h;
    if (bit.slot && end > 0.05) z += t < gap ? -bit.slot * Math.min(1, (end - 0.05) * 14) : t < gap * 2.4 ? -0.01 * (1 - (t - gap) / (gap * 1.4)) : 0;
    const plain = 0.03 + (noise(x * 3, y * 4) - 0.5) * 0.008 + 0.035 * Math.max(0, 1 - (L - Math.abs(x)) / 0.16);
    return G + 0.045 + plain + (z - plain) * edge ** 0.7;
  });
}
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The fold in the middle of an open book, at its upper (`s` 1) or lower edge: both halves of the page swell towards it and roll in, between them it is dark. */
function fold(f: Frieze, s: 1 | -1, half: number, deep: number) {
  return f.shape((x, y, was) => {
    const a = Math.abs(x), b = 1 - s * y;
    if (a > half || b > deep) return NaN;
    const lie = 1 - smooth(half * 0.2, half, a), round = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, b / (deep * 0.3))) ** 2)) * (1 - smooth(deep * 0.35, deep, b)), side = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, a / 0.085)) ** 2));
    return Math.max(was, was + (G + 0.07 - was) * lie * (1 - smooth(deep * 0.6, deep, b)) + 0.105 * lie * round * side) - (a < 0.02 ? 0.1 * (1 - smooth(deep * 0.55, deep, b)) : 0);
  }, [-half, s > 0 ? 1 - deep : -1, half, s > 0 ? 1 : -1 + deep]);
}
/** A corner of the page that has rolled up, `sx`, `sy` which one: under it the next page, over that a cone of clay. */
function curl(f: Frieze, sx: number, sy: number, size = 1) {
  const at = (a: number, b: number): Spot => [sx * (PANEL.long - a * size), sy * (1 - b * size)];
  f.shape((x, y, was) => { const a = (PANEL.long - sx * x) / size, b = (1 - sy * y) / size; return a * 1.45 + b < 0.6 ? G + 0.022 + 0.045 * Math.min(1, (a + b) * 2) : was; });
  f.limb([[...at(-0.02, 0.64), G + 0.05, 0.02], [...at(0.1, 0.52), G + 0.07, 0.055], [...at(0.22, 0.38), G + 0.08, 0.072], [...at(0.33, 0.2), G + 0.07, 0.062], [...at(0.43, -0.02), G + 0.05, 0.025]], { blend: 0.012 });
  f.cut([at(0.07, 0.49), at(0.18, 0.37), at(0.28, 0.21), at(0.35, 0.05)], 0.012, 0.045);
  return f.cut([at(0.03, 0.6), at(0.17, 0.47), at(0.3, 0.31), at(0.42, 0.06)], 0.02, 0.02);
}
/** Cloth is held somewhere, at `from`, and its folds run away from there and grow: `many` of them to a full circle, within the oval `[x, y, rx, ry]`, on all that stands higher than `low`. */
function drape(f: Frieze, [cx, cy, rx, ry]: Box, from: Spot, many: number, deep: number, low = G + 0.1) {
  return f.shape((x, y, was) => {
    const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    // Never the page itself, whose highest layers reach up to 0.13.
    if (e > 1 || was < Math.max(low, G + 0.135)) return NaN;
    const [dx, dy] = [x - from[0], y - from[1]], d = Math.hypot(dx, dy), u = (Math.atan2(dy, dx) * many * 0.62) / 6.2832 + (noise(x * 4.3 + many, y * 4.3) - 0.5) * 1.9 + (noise(x * 11, y * 11 + many) - 0.5) * 0.4, t = u - Math.floor(u), k = Math.floor(u);
    // Round ridges, narrow valleys; no two folds are as deep.
    const one = (0.15 + 0.85 * noise(k * 7.3, many)) * (0.45 + 0.9 * noise(x * 3.1, y * 3.1 + many)), shape = Math.sin(Math.PI * t) ** 0.8 - 0.6;
    return was + deep * 1.25 * one * shape * smooth(1, 0.45, e) * smooth(0.02, 0.2, d);
  }, [cx - rx, cy - ry, cx + rx, cy + ry]);
}
/** Ribbons, banners, smoke: a strip along a way that turns over and back, higher by turns. */
function ribbon(f: Frieze, way: [x: number, y: number, half: number][], z: number, swing = 0.05, blend = 0.01) {
  const line = soft(way.map(([x, y]): Spot => [x, y]), false, 7), n = line.length - 1, wide = (i: number) => { const t = (i / n) * (way.length - 1), k = Math.min(way.length - 2, Math.floor(t)); return way[k][2] + (way[k + 1][2] - way[k][2]) * (t - k); };
  const xs = line.map(p => p[0]), ys = line.map(p => p[1]), m = Math.max(...way.map(w => w[2])) * 1.1;
  return f.add([Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m], (x, y) => {
    let best = Infinity, at = 0, side = 0;
    for (let i = 1; i <= n; i++) { const [ax, ay] = line[i - 1], ex = line[i][0] - ax, ey = line[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), ox = x - ax - ex * t, oy = y - ay - ey * t, d = ox * ox + oy * oy; if (d < best) { best = d; at = i - 1 + t; side = ex * oy - ey * ox > 0 ? 1 : -1; } }
    const w = wide(Math.min(n, at)), q = (Math.sqrt(best) * side) / w;
    return Math.abs(q) > 1 ? NaN : z + swing * Math.sin((at / n) * Math.PI * (way.length - 1) * 0.9 + 0.6) * q + swing * 0.55 * (1 - q * q) + 0.012 * Math.max(0, Math.abs(q) * 8 - 7);
  }, { blend });
}
/** Folds of cloth between places: soft ridges. */
const folds = (f: Frieze, lines: Spot[][], z: number, r = 0.018) => { for (const line of lines) { const p = soft(line, false, 5), n = p.length - 1; f.limb(p.map(([x, y], i): [number, number, number, number] => [x, y, z, r * (0.25 + 0.75 * Math.sin(Math.PI * (0.1 + (i / n) * 0.8)))]), { blend: r * 1.2 }); } return f; };
/** A block of a house: a flat face, its openings sunk; lit side and shade side by a slope. */
function house(f: Frieze, [x0, y0, x1, y1]: Box, z: number, holes: [number, number, number, number, number?][] = [], slope = 0) {
  f.add([x0, y0, x1, y1], (x, y) => z + (x - x0) * slope - 0.006 * noise(x * 40, y * 40), { blend: 0 });
  for (const [a, b, w, h, arch = 0] of holes) { const [cx, cy, hw, hh] = [x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, ((x1 - x0) * w) / 2, ((y1 - y0) * h) / 2]; f.shape((x, y, was) => { const dx = Math.abs(x - cx) / hw, top = arch ? hh * (1 - dx ** 2.2) ** 0.6 : hh; return dx < 1 && y > cy - hh && y < cy + top ? was - 0.05 : NaN; }, [cx - hw, cy - hh, cx + hw, cy + hh]); }
  return f;
}
/** A round post with level ends. */
const shaft = (f: Frieze, x: number, y0: number, y1: number, r0: number, r1: number, z: number) => f.add([x - r0, y0, x + r0, y1], (px, py) => { const q = (px - x) / (r0 + ((r1 - r0) * (py - y0)) / (y1 - y0)); return Math.abs(q) > 1 ? NaN : z + Math.sqrt(1 - q * q) * r0; }, { blend: 0 });
/** A round tower with a lantern on top. */
function tower(f: Frieze, x: number, y0: number, y1: number, r: number, z = G + 0.07, belts = 3) {
  shaft(f, x, y0, y1, r * 1.12, r * 0.84, z);
  for (let i = 1; i <= belts; i++) { const y = y0 + ((y1 - y0) * i) / (belts + 0.3); f.limb([[x - r * 0.9, y, z + r * 0.35, 0.008], [x, y, z + r * 0.96, 0.009], [x + r * 0.9, y, z + r * 0.35, 0.008]], { blend: 0.002 }); }
  f.limb([[x - r * 1.05, y1, z + r * 0.3, 0.013], [x, y1, z + r, 0.015], [x + r * 1.05, y1, z + r * 0.3, 0.013]], { blend: 0.003 });
  for (const e of [-0.62, 0, 0.62]) f.limb([[x + e * r, y1 + 0.01, z + r * 0.75, 0.0085], [x + e * r, y1 + r * 1.3, z + r * 0.75, 0.0085]], { blend: 0.002 });
  return f.ball(x, y1 + r * 1.55, z, r * 0.86, r * 0.78, r).limb([[x, y1 + r * 2.1, z + 0.02, 0.012], [x, y1 + r * 2.9, z + 0.02, 0.003]]);
}
/** A dome with ribs on a drum. */
function dome(f: Frieze, x: number, y: number, r: number, z = G + 0.07) {
  house(f, [x - r * 0.82, y - r * 0.55, x + r * 0.82, y + 0.01], z + r * 0.45);
  f.ball(x, y + r * 0.1, z, r, r * 1.08, r * 0.95);
  for (const e of [-0.72, -0.36, 0, 0.36, 0.72]) f.cut([[x + e * r, y + r * 0.05], [x + e * r * 0.82, y + r * 0.7], [x + e * r * 0.2, y + r * 1.15]], 0.006, 0.022);
  return f.limb([[x, y + r * 1.1, z + 0.03, 0.014], [x, y + r * 1.5, z + 0.03, 0.004]]);
}
const leaf = (f: Frieze, x: number, y: number, a: number, long: number, z: number, wide = 0.3) => { const at = (p: number, q: number): Spot => [x + (p * Math.cos(a) - q * Math.sin(a)) * long, y + (p * Math.sin(a) + q * Math.cos(a)) * long]; return f.sheet([at(0, 0), at(0.3, wide * 0.9), at(0.68, wide * 0.72), at(1, 0.04), at(0.68, -wide * 0.72), at(0.3, -wide * 0.9)], z, 0.028, { edge: 0.05 }).cut([at(0.04, 0), at(0.5, 0.02), at(0.95, 0.03)], 0.005, 0.018); };
/** Petals wound about each other. */
const rose = (f: Frieze, x: number, y: number, r: number, z: number, turn = 0) => { for (const [n, q, h] of [[5, 1, 0], [4, 0.66, 0.02], [3, 0.38, 0.035]]) for (let i = 0; i < n; i++) { const a = turn + q * 2 + (i / n) * 6.283; f.ball(x + Math.cos(a) * r * q * 0.52, y + Math.sin(a) * r * q * 0.52, z + h, r * 0.58 * (0.5 + q * 0.5), r * 0.46 * (0.5 + q * 0.5), r * 0.42, a + 1.57, { blend: 0 }); } return f.ball(x, y, z + 0.05, r * 0.2); };
/** A fruit with segments, or a pomegranate with its crown. */
const fruit = (f: Frieze, x: number, y: number, r: number, z: number, parts = 0) => { f.ball(x, y, z, r, r * 0.92, r * 0.85, 0, { blend: 0.006 }); for (let i = 0; i < parts; i++) { const e = ((i + 0.5) / parts) * 2 - 1; f.cut([[x + e * r * 0.3, y + r * 0.8], [x + e * r * 0.95, y], [x + e * r * 0.3, y - r * 0.8]], r * 0.07, r * 0.2); } return parts ? f.limb([[x, y + r * 0.72, z + r * 0.5, r * 0.15], [x + r * 0.16, y + r * 1.05, z + r * 0.5, r * 0.1]]) : f.sheet([[x - r * 0.26, y + r * 0.8], [x - r * 0.34, y + r * 1.24], [x - r * 0.08, y + r * 1.05], [x, y + r * 1.3], [x + r * 0.1, y + r * 1.05], [x + r * 0.34, y + r * 1.22], [x + r * 0.26, y + r * 0.8]], z + r * 0.5, 0.02, { hard: true, edge: 0.02 }); };
/** Cotton that has burst its boll. */
const cotton = (f: Frieze, x: number, y: number, r: number, z: number) => { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; f.ball(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.42, z, r * 0.56, r * 0.52, r * 0.62, a, { blend: 0.004 }); } for (let i = 0; i < 4; i++) leaf(f, x + Math.cos(i * 1.571 + 1.3) * r * 0.7, y + Math.sin(i * 1.571 + 1.3) * r * 0.7, i * 1.571 + 1.3, r * 0.75, z - 0.01, 0.26); return f; };
const star = (f: Frieze, x: number, y: number, r: number, z: number, turn = 0) => f.add([x - r, y - r, x + r, y + r], (px, py) => { const a = Math.atan2(py - y, px - x) - turn, d = Math.hypot(px - x, py - y), k = (((a / 1.2566) % 1) + 1) % 1, e = Math.abs(k - 0.5) * 2, rim = r * (0.4 + 0.6 * e ** 1.7); return d > rim ? NaN : z + 0.055 * (1 - d / rim) + 0.02; }, { blend: 0 });
/** The moon: a horn of clay, open to where `turn` points. */
const moon = (f: Frieze, x: number, y: number, r: number, z: number, turn: number) => f.add([x - r, y - r, x + r, y + r], (px, py) => { const d = Math.hypot(px - x, py - y), [cx, cy] = [x + Math.cos(turn) * r * 0.34, y + Math.sin(turn) * r * 0.34], e = Math.hypot(px - cx, py - cy), inner = r * 0.79; return d > r || e < inner * 0.93 ? NaN : z + 0.075 * Math.sqrt(Math.max(0, Math.min(1, (r - d) / (r * 0.07)))) * Math.min(1, Math.max(0.35, (e - inner * 0.9) / (r * 0.12))); }, { blend: 0 });
/** A dove: where its breast is, its size, which way it flies, 1 or -1, and how it lies in the air. */
function dove(f: Frieze, x: number, y: number, s: number, way: number, lean: number, z = G + 0.1) {
  const [c, q] = [Math.cos(lean), Math.sin(lean)], at = (a: number, b: number): Spot => [x + (a * c - b * q) * s * way, y + (a * q + b * c) * s], p = (a: number, b: number, h: number, r: number): [number, number, number, number] => [...at(a, b), z + h * s, r * s];
  f.limb([p(-0.75, -0.02, 0, 0.1), p(-0.2, 0, 0.08, 0.25), p(0.25, 0.08, 0.1, 0.24), p(0.5, 0.26, 0.08, 0.14)], { blend: 0.01 }).ball(...at(0.6, 0.36), z + 0.08 * s, 0.15 * s).limb([p(0.72, 0.36, 0.1, 0.05), p(0.86, 0.32, 0.08, 0.01)]);
  for (const [b0, h] of [[0.1, 0.05], [0.05, 0.12]]) { f.sheet([at(0.2, b0), at(0.12, 0.5), at(-0.12, 0.92), at(-0.55, 1.16), at(-0.5, 0.86), at(-0.66, 0.72), at(-0.5, 0.52), at(-0.52, 0.34), at(-0.25, b0)], z + h * s, 0.1 * s, { edge: 0.12 * s }); for (let i = 0; i < 4; i++) f.cut([at(0.02 - i * 0.09, 0.25), at(-0.1 - i * 0.1, 0.6), at(-0.3 - i * 0.1, 0.84)], 0.02 * s, 0.05 * s); }
  return f.sheet([at(-0.65, 0.04), at(-1.05, 0.2), at(-1.12, -0.02), at(-1.02, -0.2), at(-0.65, -0.1)], z + 0.02, 0.05 * s);
}
/** Hair that lies back from the face in heavy waves; `long` how far it hangs behind the ear, `wild` how uneven its outline is. */
function hair(f: Frieze, x: number, y: number, z: number, s: number, way: number, long = 0.3, wild = 1) {
  const k = Math.sign(way) || 1;
  return f.shape((px, py, was) => {
    const a = ((px - x) / s) * k, b = (py - y) / s, turn = Math.atan2(b - 0.05, a - 0.1), out = 1 + wild * 0.17 * (noise(turn * 2.6 + 9, s * 90) - 0.25) + (b < 0 ? long * 0.4 : 0), q = ((a + 0.07) / 0.86) ** 2 + ((b - 0.17) / 0.96) ** 2;
    // How far within the hairline: over the forehead, then steeply down before the ear, and a little down on the other side.
    const over = b - 0.66 - 0.07 * (noise(a * 7 + 3, s * 50) - 0.5), in_ = Math.max(over, (over - 3.2 * (a + 0.13)) / 3.35 + 0.07 * (noise(b * 7, s * 30) - 0.5), (over + 0.8 * (a - 0.42)) / 1.28);
    if (q > out * out || in_ < 0 || b < -0.4 - long) return NaN;
    // Locks run away from the face: broad ones, and threads on them.
    const u = (turn * 15) / 6.2832 + (noise(a * 3.1 + 5, b * 3.1) - 0.5) * 1.5, v = u * 3.3 + (noise(a * 8, b * 8 + 3) - 0.5) * 0.9, wave = (w: number) => Math.sin(Math.PI * (w - Math.floor(w))) ** 0.7, rise = smooth(0, 0.16, in_);
    const lies = z + s * (0.03 + 0.14 * rise + 0.8 * Math.sqrt(Math.max(0, 1 - q / (out * out))) + rise * (0.11 * wave(u) * (0.5 + noise(Math.floor(u) * 3.3, 2)) + 0.035 * wave(v) - 0.06));
    // It grows out of the forehead: at its edge no more than a finger higher, or the face would look like a mask.
    return was < z - s * 0.5 ? lies : Math.max(was, was + (lies - was) * smooth(0, 0.34, in_) + s * 0.03 * smooth(0, 0.03, in_));
  }, [x - s * 1.4, y - s * 0.9, x + s * 1.3, y + s * 1.5]);
}

/** Cuts a face deeper, as one does for those who look from afar: what stands out from round about rises, what lies lower sinks. */
function keen(f: Frieze, x: number, y: number, s: number, more = 0.9) {
  const box: Box = [x - s * 0.8, y - s * 0.95, x + s * 0.8, y + s * 0.75], round = Math.max(2, Math.round(s * f.high * 0.055)), by: number[] = [];
  f.shape((px, py, was) => { const e = Math.hypot((px - x) / (s * 0.8), (py - y) / (s * 0.95)); by.push(e > 1 ? 0 : more * (was - f.height(px, py, round)) * Math.min(1, (1 - e) * 5)); return NaN; }, box);
  let i = 0;
  return f.shape((_x, _y, was) => was + by[i++], box);
}
function writer(f: Frieze) {
  page(f, 5);
  fold(f, 1, 0.66, 0.34);
  fold(f, -1, 0.34, 0.3);
  curl(f, -1, -1);
  curl(f, 1, -1, 0.95);
  // The upper left corner has been turned over like a wave; doves fly out from under it.
  f.sheet([[-2.5, 0.38], [-2.47, 0.55], [-2.32, 0.76], [-2.08, 0.92], [-1.78, 0.99], [-1.96, 0.86], [-2.05, 0.74], [-2.12, 0.56], [-2.26, 0.5], [-2.4, 0.46]], G + 0.06, 0.12, { edge: 0.2 });
  f.limb([[-2.5, 0.36, G + 0.1, 0.02], [-2.36, 0.53, G + 0.14, 0.035], [-2.2, 0.6, G + 0.14, 0.035], [-2.1, 0.55, G + 0.1, 0.02]]);
  dove(f, -1.9, 0.68, 0.17, -1, 0.35); dove(f, -1.66, 0.7, 0.16, 1, 0.15); dove(f, -1.44, 0.63, 0.15, 1, -0.45);

  // An old town on its hill: flat roofs, a poplar, a gateway with two towers.
  house(f, [-1.78, 0.34, -1.55, 0.53], G + 0.13, [[0.3, 0.62, 0.14, 0.24], [0.66, 0.62, 0.14, 0.24]], 0.06);
  house(f, [-2.0, 0.2, -1.74, 0.4], G + 0.1, [[0.25, 0.68, 0.12, 0.2], [0.5, 0.68, 0.12, 0.2]], -0.06);
  house(f, [-2.08, 0.02, -1.82, 0.19], G + 0.14, [[0.5, 0.4, 0.2, 0.62, 1], [0.16, 0.7, 0.1, 0.18], [0.84, 0.7, 0.1, 0.18]], 0.04);
  f.limb([[-2.04, 0.14, G + 0.07, 0.035], [-2.05, 0.34, G + 0.09, 0.062], [-2.03, 0.5, G + 0.07, 0.01]], { folds: 9, deep: 0.35 }).strands(26, t => [-2.05 + (t - 0.5) * 0.03, 0.16 + t * 0.2], (t, r) => [-2.05 + (r - 0.5) * 0.15, 0.26 + t * 0.2], t => [-2.04 + (t - 0.5) * 0.02, 0.4 + t * 0.12], G + 0.13, 0.011);
  tower(f, -2.36, -0.03, 0.15, 0.03); tower(f, -2.14, -0.06, 0.16, 0.034);
  house(f, [-2.34, -0.03, -2.16, 0.11], G + 0.09, [[0.5, 0.36, 0.34, 0.7, 1], [0.16, 0.74, 0.1, 0.16], [0.84, 0.74, 0.1, 0.16]]);
  for (let i = 0; i < 6; i++) house(f, [-2.335 + i * 0.03, 0.11, -2.317 + i * 0.03, 0.135], G + 0.095);
  for (const [x, y, r] of [[-1.84, 0.27, 0.05], [-1.7, 0.25, 0.045], [-2.28, -0.13, 0.055], [-2.2, -0.19, 0.045]]) fruit(f, x, y, r, G + 0.09);
  ribbon(f, [[-1.52, 0.2, 0.03], [-1.7, 0.17, 0.045], [-1.86, 0.1, 0.045], [-1.8, -0.02, 0.04], [-1.64, -0.02, 0.02]], G + 0.11, 0.04);
  ribbon(f, [[-2.05, -0.06, 0.03], [-2.18, -0.12, 0.045], [-2.16, -0.24, 0.05], [-2.28, -0.3, 0.02]], G + 0.1, 0.05);

  // The wheel of a ship, as tall as a boy, half in the waves.
  const [wx, wy, R] = [-1.79, -0.33, 0.27];
  for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.2, at = (r: number): Spot => [wx + Math.cos(a) * r, wy + Math.sin(a) * r]; f.limb([[...at(0.05), G + 0.13, 0.017], [...at(0.16), G + 0.15, 0.022], [...at(R), G + 0.14, 0.015]], { blend: 0.004 }); f.limb([[...at(R + 0.02), G + 0.13, 0.017], [...at(R + 0.07), G + 0.14, 0.024], [...at(R + 0.12), G + 0.13, 0.012]], { blend: 0.004 }); }
  f.add([wx - 0.32, wy - 0.32, wx + 0.32, wy + 0.32], (x, y) => { const d = Math.hypot(x - wx, y - wy), q = (d - R) / 0.03; return Math.abs(q) > 1 ? NaN : G + 0.15 + 0.03 * Math.sqrt(1 - q * q) + (Math.abs(Math.abs(q) - 0.55) < 0.12 ? -0.012 : 0); }, { blend: 0 });
  f.ball(wx, wy, G + 0.13, 0.066, 0.066, 0.05).ball(wx, wy, G + 0.17, 0.034, 0.034, 0.03, 0, { blend: 0 });
  for (const [y, x0, x1, h] of [[-0.55, -2.12, -1.42, 0.17], [-0.63, -2.22, -1.3, 0.14], [-0.71, -2.05, -1.5, 0.12]]) f.limb(soft(Array.from({ length: 8 }, (_, i): Spot => [x0 + ((x1 - x0) * i) / 7, y + (i % 2 ? 0.022 : -0.012)]), false, 4).map(([a, b]): [number, number, number, number] => [a, b, G + h - 0.03, 0.034]), { blend: 0.02 });
  ribbon(f, [[-2.06, -0.66, 0.02], [-1.98, -0.74, 0.035], [-1.86, -0.74, 0.04], [-1.84, -0.66, 0.02]], G + 0.13, 0.05);

  // Night over him: stars and the moon.
  star(f, -0.67, 0.6, 0.078, G + 0.08, 0.3); star(f, -0.43, 0.5, 0.07, G + 0.08, 0.9);
  moon(f, -0.17, 0.62, 0.155, G + 0.07, 0.55);

  // Roses at his left: a bough that grows from under his foot.
  f.limb([[-0.22, -0.84, G + 0.08, 0.016], [-0.5, -0.78, G + 0.1, 0.02], [-0.7, -0.62, G + 0.11, 0.018], [-0.72, -0.42, G + 0.11, 0.014], [-0.6, -0.3, G + 0.1, 0.01]]).limb([[-0.5, -0.78, G + 0.1, 0.014], [-0.72, -0.84, G + 0.09, 0.01], [-0.86, -0.82, G + 0.08, 0.006]]).limb([[-0.7, -0.62, G + 0.1, 0.012], [-0.84, -0.5, G + 0.1, 0.008]]);
  for (const [x, y, a, l] of [[-0.62, -0.72, 2.3, 0.14], [-0.7, -0.54, 2.9, 0.15], [-0.72, -0.44, 0.5, 0.13], [-0.56, -0.79, -0.7, 0.13], [-0.8, -0.84, 2.8, 0.12], [-0.38, -0.82, 0.9, 0.14], [-0.84, -0.5, 2.2, 0.13], [-0.66, -0.66, 0.1, 0.12], [-0.86, -0.3, 2.6, 0.13]]) leaf(f, x, y, a, l, G + 0.1);
  rose(f, -0.62, -0.29, 0.082, G + 0.13, 0.4); rose(f, -0.9, -0.16, 0.06, G + 0.08, 1.1); rose(f, -0.5, -0.38, 0.06, G + 0.14, 2);

  // The writer. He sits on a stone with one knee drawn up, looks away over the page, an open hand on his knee, in the other one sheets of paper.
  const S = 0.168, [hx, hy] = [0.205, 0.595], Z = G + 0.1;
  // A cloak behind him rolls up like paper.
  f.sheet([[-0.1, 0.3], [-0.3, 0.16], [-0.52, 0.02], [-0.5, -0.16], [-0.34, -0.3], [-0.05, -0.34], [0.1, 0]], G + 0.06, 0.06);
  ribbon(f, [[-0.2, 0.2, 0.05], [-0.14, 0.02, 0.07], [-0.26, -0.12, 0.07], [-0.4, -0.04, 0.06], [-0.34, 0.06, 0.035]], G + 0.12, 0.08);
  f.ball(-0.25, -0.32, G + 0.05, 0.28, 0.17, 0.15, -0.2, { blend: 0.03 });
  drape(f, [-0.34, -0.08, 0.3, 0.34], [0.02, 0.2], 40, 0.05, G + 0.1);
  // Trunk, neck, the head turned to the right.
  f.limb([[0.2, 0.2, G - 0.03, 0.24], [0.17, 0, G - 0.02, 0.235], [0.12, -0.24, G - 0.02, 0.25]], { blend: 0.05 });
  f.limb([[-0.05, 0.3, G + 0.06, 0.105], [0.18, 0.35, G + 0.1, 0.11], [0.44, 0.29, G + 0.05, 0.105]], { blend: 0.05 });
  f.limb([[0.17, 0.33, G + 0.12, 0.085], [0.195, 0.5, G + 0.14, 0.075]], { blend: 0.02 });
  f.head(hx, hy, Z + 0.06, S, { way: 0.62, lean: -0.05, stern: 0.55, smile: 0.02, age: 0.5, wide: 0.98 });
  keen(f, hx, hy, S, 1.1);
  hair(f, hx, hy, Z + 0.06, S, 0.62, 0.12, 1.2);
  // The collar of his shirt, the seam with its buttons; the jacket thrown over one shoulder.
  f.sheet([[0.175, 0.36], [0.075, 0.47], [0.035, 0.4], [0.06, 0.32], [0.13, 0.28]], G + 0.21, 0.022, { edge: 0.02, hard: true }).sheet([[0.205, 0.35], [0.315, 0.455], [0.36, 0.37], [0.33, 0.3], [0.25, 0.27]], G + 0.21, 0.022, { edge: 0.02, hard: true });
  f.cut([[0.19, 0.3], [0.2, 0.08], [0.19, -0.12]], 0.008, 0.03);
  for (const y of [0.22, 0.1, -0.02]) f.ball(0.222, y, G + 0.215, 0.011, 0.011, 0.01);
  drape(f, [0.13, 0.04, 0.24, 0.34], [0.36, -0.04], 36, 0.05, G + 0.12);
  f.sheet([[0.28, 0.4], [0.4, 0.38], [0.53, 0.26], [0.62, 0.05], [0.6, -0.16], [0.5, -0.22], [0.42, -0.1], [0.4, 0.08], [0.33, 0.18], [0.27, 0.27]], G + 0.13, 0.11, { edge: 0.12 });
  drape(f, [0.45, 0.1, 0.22, 0.36], [0.27, 0.46], 64, 0.06, G + 0.16);
  // His right arm lies on the knee, the palm is open to us.
  f.limb([[-0.06, 0.28, G + 0.1, 0.09], [-0.12, 0.1, G + 0.13, 0.085], [-0.12, -0.08, G + 0.16, 0.078], [0.0, -0.18, G + 0.19, 0.07], [0.11, -0.24, G + 0.2, 0.052]], { blend: 0.02 });
  drape(f, [-0.09, 0.08, 0.13, 0.3], [-0.14, -0.1], 34, 0.045, G + 0.16); drape(f, [0.02, -0.17, 0.16, 0.12], [-0.13, -0.1], 26, 0.035, G + 0.2);
  f.hand(0.085, -0.225, G + 0.24, 0.13, -0.62, -1, 0.42, { blend: 0.01 });
  // The left one comes back from the elbow with the sheets.
  f.limb([[0.52, 0.12, G + 0.15, 0.085], [0.6, -0.02, G + 0.18, 0.08], [0.5, -0.1, G + 0.21, 0.066], [0.4, -0.08, G + 0.22, 0.05]], { blend: 0.02 });
  drape(f, [0.5, -0.05, 0.16, 0.14], [0.6, -0.04], 30, 0.04, G + 0.2);
  f.sheet([[0.24, 0.13], [0.41, 0.15], [0.47, -0.05], [0.3, -0.09]], G + 0.2, 0.018, { edge: 0.02, slope: [0.16, 0.1], hard: true }).sheet([[0.2, 0.08], [0.36, 0.12], [0.41, -0.09], [0.25, -0.12]], G + 0.215, 0.018, { edge: 0.02, slope: [0.16, 0.1], hard: true });
  for (let i = 0; i < 5; i++) f.cut([[0.235 + i * 0.008, 0.055 - i * 0.031], [0.3, 0.066 - i * 0.031], [0.345 + i * 0.008, 0.078 - i * 0.031]], 0.0035, 0.008);
  f.hand(0.44, -0.075, G + 0.24, 0.12, 2.75, 1, 0.55, { blend: 0.01 });
  // Legs: one drawn up, the other under the flap of his coat.
  f.limb([[0.14, -0.3, G + 0.1, 0.15], [-0.14, -0.3, G + 0.15, 0.145], [-0.36, -0.37, G + 0.16, 0.125]], { blend: 0.03 });
  f.limb([[-0.36, -0.37, G + 0.15, 0.12], [-0.17, -0.58, G + 0.14, 0.105], [0.06, -0.78, G + 0.12, 0.075]], { blend: 0.03 });
  drape(f, [-0.16, -0.32, 0.36, 0.2], [0.16, -0.2], 46, 0.045, G + 0.16); drape(f, [-0.14, -0.6, 0.3, 0.26], [-0.42, -0.34], 58, 0.045, G + 0.14);
  f.limb([[0.05, -0.77, G + 0.11, 0.055], [0.16, -0.86, G + 0.12, 0.062], [0.27, -0.88, G + 0.11, 0.045]], { blend: 0.02 }).cut([[0.06, -0.72], [0.13, -0.77], [0.17, -0.83]], 0.007, 0.02);
  f.sheet([[-0.05, -0.18], [0.12, -0.22], [0.34, -0.26], [0.36, -0.42], [0.3, -0.58], [0.2, -0.7], [0.17, -0.8], [0.1, -0.74], [0.02, -0.58], [-0.06, -0.4]], G + 0.17, 0.09, { edge: 0.11 });
  drape(f, [0.16, -0.48, 0.25, 0.36], [0.1, -0.12], 44, 0.075, G + 0.18);
  // Leaves of a manuscript that the wind has taken.
  f.sheet([[0.27, -0.37], [0.47, -0.33], [0.53, -0.57], [0.33, -0.62]], G + 0.17, 0.02, { edge: 0.02, slope: [0.3, -0.1], hard: true });
  for (let i = 0; i < 6; i++) f.cut([[0.305 + i * 0.006, -0.405 - i * 0.032], [0.4, -0.392 - i * 0.032], [0.47 + i * 0.007, -0.385 - i * 0.032]], 0.0035, 0.008);
  ribbon(f, [[0.5, -0.38, 0.1], [0.62, -0.48, 0.1], [0.74, -0.44, 0.09], [0.8, -0.34, 0.06]], G + 0.13, 0.08);
  ribbon(f, [[0.44, -0.62, 0.05], [0.6, -0.68, 0.06], [0.74, -0.6, 0.05], [0.9, -0.6, 0.02]], G + 0.1, 0.06);
  f.ball(0.36, -0.9, G + 0.04, 0.34, 0.1, 0.1, 0.05, { blend: 0.03 });

  // The new time: chimneys and their smoke, blocks with many floors, a ladle under its crane, mountains.
  f.limb([[1.95, 0.44, G + 0.07, 0.048], [1.95, 0.72, G + 0.07, 0.04]], { blend: 0.004 }).limb([[2.06, 0.44, G + 0.09, 0.05], [2.06, 0.78, G + 0.09, 0.042]], { blend: 0.004 });
  ribbon(f, [[2.06, 0.82, 0.05], [1.9, 0.86, 0.07], [1.7, 0.9, 0.06], [1.5, 0.84, 0.035], [1.34, 0.86, 0.015]], G + 0.09, 0.07); ribbon(f, [[1.95, 0.76, 0.035], [1.82, 0.74, 0.05], [1.62, 0.8, 0.02]], G + 0.07, 0.05);
  house(f, [1.6, 0.38, 1.86, 0.66], G + 0.1, [1, 2, 3, 4].map((i): [number, number, number, number] => [0.3, i * 0.2, 0.5, 0.09]), 0.05);
  house(f, [1.74, 0.16, 1.93, 0.5], G + 0.15, [], -0.08);
  house(f, [1.93, 0.22, 2.17, 0.47], G + 0.13, [0, 1, 2, 3].flatMap(i => [[0.2, 0.2 + i * 0.2, 0.18, 0.1], [0.5, 0.2 + i * 0.2, 0.18, 0.1], [0.8, 0.2 + i * 0.2, 0.18, 0.1]] as [number, number, number, number][]));
  house(f, [2.17, 0.26, 2.32, 0.41], G + 0.09, [[0.3, 0.6, 0.2, 0.24], [0.7, 0.6, 0.2, 0.24]]);
  house(f, [1.62, 0.16, 2.3, 0.2], G + 0.14);
  house(f, [2.02, -0.02, 2.05, 0.17], G + 0.11); house(f, [1.7, 0.14, 2.08, 0.17], G + 0.16);
  for (const [x, y, w, h] of [[2.2, -0.08, 0.13, 0.27], [2.34, -0.1, 0.11, 0.2]]) f.add([x - w, y, x + w, y + h], (px, py) => { const t = (py - y) / h, e = (px - x) / (w * (1 - t)); return Math.abs(e) > 1 ? NaN : G + 0.06 + 0.1 * (1 - t) * (e < 0.15 ? 1 : 1.5 - e * 1.2) + 0.03; }, { blend: 0 });
  ribbon(f, [[1.36, 0.24, 0.05], [1.56, 0.28, 0.07], [1.7, 0.18, 0.07], [1.8, 0.04, 0.04]], G + 0.11, 0.07);
  ribbon(f, [[1.52, 0.1, 0.03], [1.6, -0.04, 0.06], [1.56, -0.2, 0.06], [1.62, -0.3, 0.025]], G + 0.12, 0.06);
  // The ladle hangs askew, its hook over the crane; a bow about its belly, the lip to the right.
  const [lx, ly] = [1.9, -0.13], tip = (a: number, b: number): Spot => [lx + a * 0.9 - b * 0.42, ly + a * 0.42 + b * 0.9];
  f.add([lx - 0.34, ly - 0.34, lx + 0.34, ly + 0.34], (x, y) => { const [dx, dy] = [(x - lx) / 1, (y - ly) / 1], a = dx * 0.906 + dy * 0.423, b = -dx * 0.423 + dy * 0.906, r = 0.2 + b * 0.16, low = -0.17 - 0.05 * Math.sqrt(Math.max(0, 1 - (a / r) ** 2)), q = a / r; return Math.abs(q) > 1 || b > 0.17 || b < low ? NaN : G + 0.06 + 0.17 * Math.sqrt(1 - q * q) * (1 - 0.35 * smooth(-0.1, -0.22, b)); }, { blend: 0.004 });
  f.limb([[...tip(-0.24, 0.16), G + 0.09, 0.02], [...tip(0, 0.185), G + 0.1, 0.022], [...tip(0.25, 0.16), G + 0.09, 0.02]], { blend: 0.003 }).limb([[...tip(-0.24, 0.16), G + 0.13, 0.02], [...tip(0, 0.13), G + 0.235, 0.022], [...tip(0.25, 0.16), G + 0.13, 0.02]], { blend: 0.003 });
  f.limb([[...tip(-0.19, -0.05), G + 0.13, 0.013], [...tip(0, -0.085), G + 0.225, 0.016], [...tip(0.19, -0.05), G + 0.13, 0.013]], { blend: 0.004 });
  f.limb([[1.9, 0.16, G + 0.17, 0.035], [1.9, 0.06, G + 0.2, 0.026], [1.9, -0.06, G + 0.24, 0.028]], { blend: 0.004 }).ball(1.9, -0.1, G + 0.2, 0.06, 0.06, 0.06).ball(1.9, -0.1, G + 0.25, 0.03, 0.03, 0.03, 0, { blend: 0 });
  ribbon(f, [[2.05, -0.24, 0.05], [2.12, -0.12, 0.04], [2.24, -0.08, 0.03], [2.32, 0, 0.015]], G + 0.12, 0.06);
  star(f, 1.46, -0.1, 0.06, G + 0.07, 0.5); star(f, 1.36, 0.02, 0.045, G + 0.06, 1.2);
  // What the gardens give.
  cotton(f, 1.73, -0.4, 0.085, G + 0.13);
  fruit(f, 1.9, -0.5, 0.115, G + 0.11, 5); fruit(f, 2.04, -0.4, 0.09, G + 0.12, 4); fruit(f, 2.18, -0.36, 0.1, G + 0.09); fruit(f, 1.76, -0.62, 0.085, G + 0.11); fruit(f, 2.1, -0.56, 0.07, G + 0.1);
  for (const [x, y, a, l] of [[1.66, -0.5, 2.9, 0.16], [1.8, -0.7, 3.5, 0.17], [2.14, -0.64, -0.5, 0.16], [2.26, -0.46, 0.2, 0.14], [1.98, -0.64, -1.3, 0.14], [1.6, -0.34, 2.4, 0.13]]) leaf(f, x, y, a, l, G + 0.11);
  for (const [x, y, a] of [[1.28, 0.16, -0.5], [1.14, 0.14, 0.4], [1.02, 0.2, 0.1]]) leaf(f, x, y, a, 0.13, G + 0.11, 0.24);
  return f.soften(0.005);
}

/** A banner that hangs in heavy folds from two places. */
function banner(f: Frieze, line: Spot[], ridges: Spot[][], z: number) {
  f.sheet(line, z, 0.07, { edge: 0.12 });
  const xs = line.map(p => p[0]), ys = line.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  drape(f, [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.62, (y1 - y0) * 0.62], line[1], 26, 0.075);
  return folds(f, ridges, z + 0.035, 0.03);
}
const flame = (f: Frieze, x: number, y: number, h: number, lean: number, z: number, w = 0.07) => { const at = (t: number): Spot => [x + lean * w * (Math.sin(t * 5.4) * 1.05 + t * t * 1.2), y + h * t], wide = (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.9)) ** 0.9 * (1.15 - t * 0.55); f.limb(Array.from({ length: 11 }, (_, i): [number, number, number, number] => { const t = i / 10; return [...at(t), z - wide(t) * 0.35, Math.max(0.004, wide(t))]; }), { blend: 0.004 }); for (const q of [-0.35, 0.3]) f.cut([0.12, 0.3, 0.48, 0.66, 0.82].map(t => { const [a, b] = at(t); return [a + q * wide(t), b] as Spot; }), w * 0.13, w * 0.3); return f; };

function novels(f: Frieze) {
  page(f, 11);
  curl(f, -1, -1, 1.1); curl(f, 1, -1, 1.15);
  f.sheet([[-2.5, 0.98], [-1.9, 0.985], [-1.3, 0.96], [-0.7, 0.99], [0, 0.96], [0.7, 0.99], [1.4, 0.96], [2.5, 0.98], [2.5, 0.9], [1.5, 0.89], [0.5, 0.93], [-0.5, 0.9], [-1.5, 0.92], [-2.5, 0.9]], G + 0.06, 0.05);

  // At the left: banners over a fortress, a mosque and its towers.
  banner(f, [[-2.26, 0.82], [-2.0, 0.76], [-1.78, 0.86], [-1.62, 0.78], [-1.66, 0.64], [-1.95, 0.6], [-1.98, 0.3], [-2.1, 0.02], [-2.2, 0.3], [-2.3, 0.56]], [[[-2.2, 0.78], [-2.1, 0.5], [-2.1, 0.1]], [[-2.06, 0.76], [-1.99, 0.6], [-2.02, 0.3]], [[-1.96, 0.74], [-1.8, 0.7], [-1.68, 0.72]]], G + 0.1);
  f.limb([[-1.8, 0.86, G + 0.12, 0.03], [-1.7, 0.8, G + 0.14, 0.045], [-1.64, 0.68, G + 0.12, 0.03]]);
  f.sheet([[-2.34, 0.6], [-2.2, 0.62], [-2.18, 0.1], [-2.28, 0.14]], G + 0.05, 0.06);
  banner(f, [[-1.62, 0.62], [-1.5, 0.66], [-1.36, 0.6], [-1.4, 0.5], [-1.56, 0.4], [-1.62, 0.5]], [[[-1.58, 0.6], [-1.48, 0.54], [-1.4, 0.54]]], G + 0.09);
  tower(f, -2.08, 0.04, 0.4, 0.05); tower(f, -1.76, -0.28, 0.3, 0.056, G + 0.1, 4);
  house(f, [-1.98, -0.1, -1.82, 0.16], G + 0.1, [[0.32, 0.62, 0.22, 0.3, 1], [0.7, 0.62, 0.22, 0.3, 1], [0.5, 0.22, 0.24, 0.3, 1]]);
  dome(f, -2.12, 0.02, 0.105, G + 0.05);
  house(f, [-2.24, -0.3, -2.02, -0.02], G + 0.12, [[0.5, 0.36, 0.42, 0.66, 1]]);
  house(f, [-2.0, -0.44, -1.7, -0.1], G + 0.15, [[0.5, 0.34, 0.3, 0.6, 1], [0.2, 0.88, 0.09, 0.1], [0.4, 0.88, 0.09, 0.1], [0.6, 0.88, 0.09, 0.1], [0.8, 0.88, 0.09, 0.1]]);
  for (let i = 0; i < 7; i++) house(f, [-2 + i * 0.044, -0.1, -1.974 + i * 0.044, -0.062], G + 0.15);
  for (const x of [-2.0, -1.7]) f.limb([[x, -0.46, G + 0.13, 0.05], [x, -0.04, G + 0.13, 0.042]], { blend: 0.004 }).ball(x, 0, G + 0.13, 0.042);
  for (const [x, y, r] of [[-2.27, -0.44, 0.046], [-2.19, -0.5, 0.05], [-2.29, -0.55, 0.045], [-2.2, -0.6, 0.04]]) f.ball(x, y, G + 0.09, r);
  // The great horns that hang over a gate for luck.
  for (const s of [1, -1]) f.limb([[-1.85 + s * 0.055, -0.5, G + 0.13, 0.03], [-1.85 + s * 0.13, -0.52, G + 0.15, 0.042], [-1.85 + s * 0.19, -0.62, G + 0.15, 0.037], [-1.85 + s * 0.17, -0.73, G + 0.14, 0.03], [-1.85 + s * 0.08, -0.74, G + 0.15, 0.022], [-1.85 + s * 0.07, -0.66, G + 0.17, 0.009]], { folds: 17, deep: 0.1, blend: 0.005 });

  // A ploughman, naked to the waist, with his hoe on the shoulder; he points to what has been done to them.
  const s1 = 0.125, [mx, my] = [-0.5, 0.63];
  f.limb([[-0.56, -0.08, G + 0.05, 0.12], [-0.6, -0.42, G + 0.05, 0.1], [-0.62, -0.82, G + 0.05, 0.06]], { blend: 0.03 }).limb([[-0.44, -0.1, G + 0.03, 0.12], [-0.46, -0.5, G + 0.02, 0.09]], { blend: 0.03 });
  f.limb([[-0.63, -0.84, G + 0.06, 0.045], [-0.72, -0.89, G + 0.07, 0.04], [-0.78, -0.9, G + 0.06, 0.025]]);
  f.limb([[-0.5, 0.3, G - 0.01, 0.2], [-0.5, 0.12, G, 0.17], [-0.5, -0.06, G, 0.155]], { blend: 0.05 });
  for (const e of [-1, 1]) f.ball(-0.5 + e * 0.085, 0.3, G + 0.1, 0.1, 0.075, 0.09, e * 0.2, { blend: 0.05 });
  f.cut([[-0.5, 0.34], [-0.5, 0.1], [-0.5, -0.02]], 0.012, 0.022).cut([[-0.62, 0.2], [-0.55, 0.13], [-0.46, 0.13], [-0.38, 0.2]], 0.012, 0.018);
  for (const y of [0.13, 0.07, 0.01]) f.cut([[-0.58, y], [-0.5, y - 0.01], [-0.42, y]], 0.008, 0.01);
  f.limb([[-0.5, 0.42, G + 0.1, 0.06], [-0.5, 0.56, G + 0.11, 0.058]], { blend: 0.02 });
  f.head(mx, my, G + 0.13, s1, { way: 0.45, lean: -0.12, stern: 0.9, smile: 0, age: 0.85 });
  keen(f, mx, my, s1);
  f.strands(17, t => [mx - 0.07 + t * 0.165, my - 0.035 - Math.sin(t * 3.14) * 0.05], (t, r) => [mx - 0.045 + t * 0.14 + (r - 0.5) * 0.02, my - 0.115], (t, r) => [mx + 0.005 + t * 0.07 + (r - 0.5) * 0.025, my - 0.15 - Math.sin(t * 3.14) * 0.055 - r * 0.02], G + 0.205, 0.0125, { blend: 0.002 }).strands(6, t => [mx + 0.05 - t * 0.02, my - 0.04], t => [mx + 0.01 + t * 0.08, my - 0.045], t => [mx - 0.025 + t * 0.14, my - 0.07], G + 0.235, 0.008, { blend: 0.002 });
  // A kerchief tied about his head, its ends in the wind.
  f.ball(mx - 0.005, my + 0.1, G + 0.13, 0.118, 0.085, 0.1, 0, { blend: 0.01 });
  for (const [dy, r] of [[0.058, 0.028], [0.09, 0.03], [0.124, 0.022]]) f.limb([[mx - 0.115, my + dy - 0.012, G + 0.14, r * 0.8], [mx, my + dy + 0.012, G + 0.22, r], [mx + 0.1, my + dy, G + 0.15, r * 0.8]], { blend: 0.008 });
  ribbon(f, [[mx - 0.11, my + 0.06, 0.03], [mx - 0.2, my + 0.02, 0.04], [mx - 0.24, my + 0.1, 0.035], [mx - 0.33, my + 0.08, 0.012]], G + 0.11, 0.05);
  f.limb([[-0.68, 0.33, G + 0.08, 0.078], [-0.78, 0.18, G + 0.12, 0.066], [-0.86, 0.26, G + 0.14, 0.05], [-0.94, 0.4, G + 0.13, 0.037]], { blend: 0.02 }).hand(-0.945, 0.41, G + 0.15, 0.085, 2.25, 1, 0.1, { blend: 0.008 });
  f.limb([[-0.33, 0.33, G + 0.08, 0.078], [-0.22, 0.2, G + 0.12, 0.066], [-0.3, 0.12, G + 0.16, 0.052], [-0.38, 0.14, G + 0.17, 0.04]], { blend: 0.02 });
  f.limb([[-0.43, 0.04, G + 0.16, 0.026], [-0.38, 0.4, G + 0.19, 0.027], [-0.31, 0.8, G + 0.17, 0.026]], { blend: 0.003 });
  f.hand(-0.35, 0.15, G + 0.2, 0.08, 2.95, -1, 0.85, { blend: 0.008 });
  f.sheet([[-0.36, 0.8], [-0.28, 0.86], [-0.16, 0.8], [-0.1, 0.68], [-0.18, 0.72], [-0.27, 0.76]], G + 0.17, 0.03, { edge: 0.03, slope: [-0.25, 0] });
  moon(f, -0.13, 0.7, 0.155, G + 0.06, 2.75);
  f.sheet([[-0.66, -0.02], [-0.5, 0.0], [-0.33, -0.02], [-0.3, -0.16], [-0.4, -0.3], [-0.52, -0.24], [-0.66, -0.34], [-0.7, -0.16]], G + 0.11, 0.06);
  drape(f, [-0.5, -0.22, 0.28, 0.34], [-0.5, 0.1], 64, 0.06, G + 0.1);

  // A prisoner on his knees, seen from behind, hands bound on the small of his back.
  const [px, py, s2] = [-0.13, 0.08, 0.1];
  f.limb([[-0.27, -0.02, G + 0.03, 0.17], [-0.28, -0.2, G + 0.05, 0.155], [-0.25, -0.38, G + 0.07, 0.14]], { blend: 0.05 });
  f.cut([[-0.24, 0.05], [-0.28, -0.14], [-0.27, -0.34]], 0.014, 0.026);
  for (const e of [-1, 1]) f.ball(-0.27 + e * 0.085, -0.04, G + 0.13, 0.065, 0.085, 0.065, e * -0.3, { blend: 0.05 });
  f.limb([[-0.19, 0.0, G + 0.13, 0.052], [-0.15, 0.06, G + 0.14, 0.05]], { blend: 0.02 });
  f.head(px, py, G + 0.15, s2, { way: 0.85, lean: -0.42, stern: 0.3, smile: 0, age: 0.3, eyes: 'shut' });
  keen(f, px, py, s2);
  hair(f, px - 0.01, py + 0.005, G + 0.15, s2 * 0.99, 0.85, 0.05, 0.5);
  f.limb([[px - 0.1, py + 0.045, G + 0.17, 0.011], [px, py + 0.045, G + 0.25, 0.012], [px + 0.085, py + 0.005, G + 0.19, 0.011]], { blend: 0.003 });
  f.limb([[-0.43, -0.02, G + 0.11, 0.066], [-0.52, -0.2, G + 0.13, 0.058], [-0.44, -0.36, G + 0.18, 0.046], [-0.38, -0.4, G + 0.2, 0.034]], { blend: 0.02 }).limb([[-0.11, -0.04, G + 0.11, 0.066], [-0.1, -0.24, G + 0.14, 0.058], [-0.22, -0.38, G + 0.19, 0.046], [-0.31, -0.4, G + 0.2, 0.034]], { blend: 0.02 });
  f.hand(-0.37, -0.4, G + 0.22, 0.066, -0.55, 1, 0.6, { blend: 0.006 }).hand(-0.32, -0.41, G + 0.24, 0.066, -2.5, -1, 0.6, { blend: 0.006 });
  for (const d of [0, 0.024, 0.048]) f.limb([[-0.41 + d, -0.36, G + 0.25, 0.0095], [-0.345 + d * 0.3, -0.395 - d * 0.4, G + 0.275, 0.0095], [-0.28 - d * 0.5, -0.37, G + 0.25, 0.0095]], { blend: 0.002 });
  f.limb([[-0.27, -0.46, G + 0.11, 0.135], [-0.12, -0.62, G + 0.14, 0.12], [-0.06, -0.75, G + 0.12, 0.085]], { blend: 0.03 }).limb([[-0.06, -0.77, G + 0.1, 0.082], [-0.24, -0.82, G + 0.11, 0.07], [-0.4, -0.84, G + 0.1, 0.045]], { blend: 0.03 }).limb([[-0.4, -0.84, G + 0.1, 0.04], [-0.47, -0.76, G + 0.1, 0.036], [-0.48, -0.7, G + 0.08, 0.022]], { blend: 0.02 });
  drape(f, [-0.14, -0.64, 0.24, 0.26], [-0.3, -0.42], 42, 0.05, G + 0.12); drape(f, [-0.2, -0.81, 0.2, 0.1], [0.0, -0.76], 34, 0.035, G + 0.12);

  // A cloak without a face; a mother in a shawl; before them a young woman who looks back at the ploughman.
  f.limb([[0.67, 0.7, G + 0.02, 0.11], [0.68, 0.45, G + 0.01, 0.17], [0.7, 0.1, G, 0.19], [0.72, -0.25, G, 0.2]], { blend: 0.02 }); f.cut([[0.68, 0.76], [0.7, 0.4], [0.73, -0.1]], 0.014, 0.03); drape(f, [0.7, 0.2, 0.24, 0.62], [0.67, 0.98], 74, 0.07, G + 0.08);
  f.limb([[0.47, 0.55, G + 0.05, 0.13], [0.47, 0.3, G + 0.05, 0.2], [0.48, -0.1, G + 0.04, 0.21], [0.5, -0.4, G + 0.02, 0.2]], { blend: 0.03 });
  f.head(0.47, 0.67, G + 0.14, 0.1, { way: -0.14, lean: 0.06, stern: 0.35, smile: -0.1, age: 0.25, wide: 0.92 });
  keen(f, 0.47, 0.67, 0.1);
  f.add([0.3, 0.44, 0.64, 0.9], (x, y) => { const a = (x - 0.47) / 0.15, b = (y - 0.68) / 0.195, o = a * a + b * b, u = (x - 0.47) / 0.088, v = (y - 0.665) / 0.118, i = u * u + v * v; return o > 1 || i < 1 ? NaN : G + 0.14 + 0.11 * Math.sqrt(1 - o) + 0.03 * Math.max(0, 1 - (i - 1) * 3); }, { blend: 0.006 });
  f.sheet([[0.36, 0.56], [0.44, 0.5], [0.47, 0.3], [0.5, 0.1], [0.58, 0.3], [0.61, 0.54], [0.54, 0.5], [0.48, 0.46]], G + 0.19, 0.035); drape(f, [0.47, 0.12, 0.25, 0.5], [0.46, 0.72], 70, 0.065, G + 0.12);
  f.limb([[0.62, 0.3, G + 0.13, 0.07], [0.66, 0.12, G + 0.17, 0.06], [0.56, 0.06, G + 0.2, 0.04]], { blend: 0.02 }).hand(0.55, 0.06, G + 0.22, 0.062, 3.0, 1, 0.4, { blend: 0.006 });
  const s3 = 0.115, [gx, gy] = [0.15, 0.63];
  f.limb([[0.17, 0.3, G + 0.05, 0.15], [0.17, 0.08, G + 0.07, 0.125], [0.17, -0.14, G + 0.07, 0.155], [0.14, -0.5, G + 0.06, 0.145], [0.1, -0.86, G + 0.05, 0.13]], { blend: 0.03 });
  f.limb([[0.17, 0.42, G + 0.13, 0.052], [0.165, 0.55, G + 0.14, 0.048]], { blend: 0.02 });
  f.head(gx, gy, G + 0.15, s3, { way: -1.0, lean: 0.08, stern: 0, smile: 0.1, age: 0, wide: 0.9 });
  keen(f, gx, gy, s3);
  hair(f, gx, gy, G + 0.15, s3, -1, 0.1, 0.1);
  f.ball(gx + 0.075, gy + 0.01, G + 0.14, 0.085, 0.1, 0.1, 0, { blend: 0.01 });
  f.limb([[gx + 0.1, gy - 0.02, G + 0.18, 0.045], [gx + 0.13, gy - 0.14, G + 0.16, 0.05], [gx + 0.12, gy - 0.27, G + 0.14, 0.03]], { folds: 8, deep: 0.2 }).ball(gx + 0.045, gy - 0.05, G + 0.255, 0.011);
  // Her dress: a smooth yoke, pleats from it to the hem, wide sleeves.
  f.sheet([[0.05, 0.385], [0.1, 0.4], [0.17, 0.37], [0.24, 0.4], [0.29, 0.385], [0.3, 0.27], [0.04, 0.27]], G + 0.185, 0.016, { edge: 0.014, hard: true });
  for (let i = 0; i < 6; i++) star(f, 0.07 + i * 0.04, 0.3, 0.015, G + 0.17, i);
  for (let i = 0; i < 9; i++) { const x = 0.05 + i * 0.03; f.cut([[x, 0.25], [x + (i - 4) * 0.002, 0.08], [x + (i - 4) * 0.006, -0.1]], 0.006, 0.016); }
  f.limb([[0.02, 0.36, G + 0.12, 0.066], [-0.03, 0.14, G + 0.14, 0.062], [-0.02, -0.06, G + 0.16, 0.056]], { blend: 0.02 }).sheet([[-0.09, -0.02], [0.03, 0.0], [0.07, -0.16], [0.0, -0.2], [-0.07, -0.16]], G + 0.14, 0.05).hand(-0.01, -0.165, G + 0.19, 0.088, -1.5, 1, 0.3, { blend: 0.006 });
  f.limb([[0.32, 0.36, G + 0.14, 0.066], [0.39, 0.16, G + 0.18, 0.064], [0.47, -0.02, G + 0.19, 0.058]], { blend: 0.02 }).sheet([[0.38, 0.02], [0.5, 0.08], [0.56, -0.06], [0.5, -0.12], [0.4, -0.08]], G + 0.17, 0.05).hand(0.5, -0.09, G + 0.22, 0.088, -0.95, -1, 0.3, { blend: 0.006 });
  drape(f, [-0.03, 0.1, 0.1, 0.28], [0.03, 0.42], 30, 0.035, G + 0.15); drape(f, [0.42, 0.1, 0.14, 0.24], [0.33, 0.42], 30, 0.035, G + 0.18); drape(f, [0.12, -0.52, 0.2, 0.46], [0.17, 0.22], 96, 0.05, G + 0.1);
  f.limb([[0.02, -0.9, G + 0.1, 0.035], [-0.04, -0.93, G + 0.1, 0.03]]).limb([[0.14, -0.9, G + 0.1, 0.035], [0.13, -0.95, G + 0.1, 0.03]]);
  // Her veil has been caught by the wind and by the fire.
  f.sheet([[0.12, -0.24], [0.3, -0.2], [0.5, -0.3], [0.66, -0.44], [0.6, -0.58], [0.46, -0.66], [0.42, -0.82], [0.28, -0.76], [0.14, -0.66], [0.08, -0.46]], G + 0.14, 0.13, { edge: 0.2 });
  drape(f, [0.36, -0.5, 0.36, 0.34], [0.05, -0.16], 40, 0.085, G + 0.16);

  // Fire.
  for (const [x, y, h, lean, z, w] of [[0.94, -0.52, 0.78, 1, 0.1, 0.055], [1.06, -0.66, 0.62, -1, 0.1, 0.055], [0.8, -0.6, 0.72, -1, 0.12, 0.062], [1.18, -0.8, 0.46, 1, 0.1, 0.045], [0.68, -0.8, 0.62, 1, 0.16, 0.062], [0.9, -0.82, 0.66, 1, 0.16, 0.066], [1.02, -0.9, 0.5, -1, 0.15, 0.055], [0.56, -0.92, 0.42, -1, 0.18, 0.052], [0.78, -0.95, 0.5, -1, 0.19, 0.058], [1.12, -0.96, 0.34, 1, 0.14, 0.045], [0.66, -0.97, 0.32, 1, 0.2, 0.045], [0.92, -0.98, 0.34, 1, 0.19, 0.048]]) flame(f, x, -1.06, y + h + 1.06, lean, G + z, w);

  // At the right: another town under banners, a tower with a gallery, shadows at the wall, the harvest.
  banner(f, [[1.6, 0.68], [1.72, 0.84], [1.98, 0.86], [2.18, 0.74], [2.24, 0.6], [2.1, 0.44], [2.0, 0.22], [1.9, 0.06], [1.8, 0.28], [1.6, 0.4], [1.46, 0.42], [1.5, 0.58]], [[[1.7, 0.8], [1.9, 0.72], [2.12, 0.7]], [[1.66, 0.66], [1.84, 0.56], [2.06, 0.5]], [[1.56, 0.5], [1.76, 0.42], [1.92, 0.2]], [[2.16, 0.66], [2.02, 0.44], [1.94, 0.16]]], G + 0.1);
  f.limb([[1.66, 0.72, G + 0.13, 0.035], [1.72, 0.84, G + 0.15, 0.04], [1.88, 0.88, G + 0.14, 0.035], [1.96, 0.84, G + 0.12, 0.02]]);
  f.sheet([[2.18, 0.7], [2.32, 0.62], [2.26, 0.42], [2.14, 0.24], [2.1, 0.4]], G + 0.06, 0.07);
  for (const x of [1.68, 1.76]) f.limb([[x, -0.1, G + 0.07, 0.036], [x, 0.26, G + 0.07, 0.028]], { blend: 0.004 });
  house(f, [1.48, -0.18, 1.64, 0.02], G + 0.08, [[0.5, 0.4, 0.3, 0.5, 1]]);
  house(f, [1.62, -0.32, 1.84, -0.06], G + 0.11, [[0.3, 0.36, 0.24, 0.5, 1], [0.7, 0.36, 0.24, 0.5, 1]]);
  house(f, [1.86, -0.44, 2.12, 0.14], G + 0.14, [0, 1, 2].flatMap(i => [[0.32, 0.2 + i * 0.27, 0.24, 0.19, 1], [0.7, 0.2 + i * 0.27, 0.24, 0.19, 1]] as [number, number, number, number, number][]), 0.05);
  house(f, [1.84, 0.12, 2.14, 0.155], G + 0.18); house(f, [2.0, 0.155, 2.13, 0.28], G + 0.1, [[0.5, 0.5, 0.3, 0.5, 1]]);
  tower(f, 2.2, -0.14, 0.4, 0.05, G + 0.09, 4);
  for (const [x, y] of [[1.5, -0.62], [1.64, -0.6]]) f.add([x - 0.1, y, x + 0.1, y + 0.36], (px, py) => { const t = (py - y) / 0.36, w = 0.095 * Math.sqrt(Math.max(0, 1 - t ** 3)), e = (px - x) / w; return Math.abs(e) > 1 ? NaN : G + 0.06 + 0.09 * Math.sqrt(1 - e * e) * (1 - t * 0.3); }, { blend: 0.004 });
  fruit(f, 1.74, -0.52, 0.085, G + 0.12, 5); cotton(f, 1.92, -0.64, 0.095, G + 0.14); cotton(f, 1.62, -0.78, 0.085, G + 0.13); fruit(f, 2.05, -0.58, 0.085, G + 0.12, 5); cotton(f, 1.8, -0.84, 0.08, G + 0.13); fruit(f, 1.98, -0.82, 0.075, G + 0.12); rose(f, 2.2, -0.5, 0.085, G + 0.1, 0.7); fruit(f, 2.14, -0.72, 0.07, G + 0.11);
  for (const [x, y, a, l] of [[1.7, -0.66, 2.8, 0.14], [2.12, -0.84, -0.6, 0.14], [2.26, -0.62, 0.2, 0.13], [1.9, -0.92, -1.8, 0.1]]) leaf(f, x, y, a, l, G + 0.11);
  return f.soften(0.005);
}

/** A panel as clay, so many points high: few for its shape, many for its slopes. */
export const panelClay = (which: 'writer' | 'novels', high: number) => (which === 'writer' ? writer : novels)(new Frieze(high, PANEL.long));
const pages = (which: 'writer' | 'novels') => () => panelClay(which, 800).slopes(-1, -0.66);
const [writerPage, novelsPage] = [pages('writer'), pages('novels')];
export { writerPage as writer, novelsPage as novels };
