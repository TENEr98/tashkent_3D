import type { Tone } from '../../../engine/metro/clay.ts';
import { type Again, along, arc, bend, chance, type Field, lay, pages, patch, ribbon, type Spot } from '../../../engine/metro/mosaic.ts';
import { foliage, paper, type Pen, relief, type Slopes } from '../../../engine/metro/relief.ts';

// Pictures of Paxtakor. The mosaic of the long walls follows that of the brothers Zharsky: the same rhythm, sizes and colours of cotton,
// tulips, ribbons and scrolls, the drawing is our own.

/** From one flower of the mosaic to the next one, how high above its middle the field goes, metres. */
export const REPEAT = 2.296, UP = 1.541;
const HALF = REPEAT / 2;
const TEAL: Tone[] = [[62, 110, 114], [54, 99, 104], [72, 121, 124], [60, 106, 104], [66, 114, 124]], DEEP: Tone[] = [[50, 92, 96], [44, 84, 90], [56, 99, 102]], BLUE: Tone[] = [[152, 188, 222], [164, 198, 228], [142, 178, 214], [172, 202, 226]];
const WHITE: Tone[] = [[234, 230, 222], [242, 238, 232], [222, 218, 212], [230, 224, 212]], GOLD: Tone[] = [[216, 168, 62], [226, 180, 74], [204, 154, 52], [232, 188, 88]], STRAW: Tone[] = [[228, 214, 132], [236, 224, 150], [216, 202, 116]], NAVY: Tone[] = [[44, 42, 124], [52, 48, 138], [38, 36, 108], [46, 44, 114]];

const disc = (x: number, y: number, r: number, tones: Tone[], piece = 0.024, ry = r): Field => patch(arc(x, y, r, ry, 0, 352), tones, piece);
/** Leaves and buds: an outline through its places, both halves alike about the line from \`root\` to \`tip\`; \`wide\`: half the width at even steps. */
const leaf = ([x0, y0]: Spot, [x1, y1]: Spot, wide: number[], lean = 0): Spot[] => {
  const long = Math.hypot(x1 - x0, y1 - y0), [dx, dy] = [(x1 - x0) / long, (y1 - y0) / long], at = (t: number, aside: number): Spot => { const b = aside + lean * long * t * t * t; return [x0 + dx * long * t - dy * b, y0 + dy * long * t + dx * b]; }, n = wide.length - 1;
  return [...bend(wide.map((w, i) => at(i / n, w)), 5), ...bend(wide.map((w, i) => at(1 - i / n, -wide[n - i])), 5)];
};

const through = (c: Pen, places: Spot[], shut = false) => { c.beginPath(); places.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (shut) c.closePath(); };
/** Cotton: round lobes, each over the one before it, all of them one field; a thin line goes round every one. */
function cloud(lobes: [x: number, y: number, r: number][], piece: number, folds = true): (Field | Again)[] {
  const white: Field = { draw: c => { for (const [x, y, r] of lobes) { through(c, arc(x, y, r, r, 0, 354), true); c.fill(); } }, tones: WHITE, pieces: piece, line: 0.004 };
  const line: Field = { draw: () => {}, tones: WHITE, pieces: [], line: 0 };
  return [white, line, ...lobes.slice(1).flatMap(([x, y, r]): Again[] => [
    { of: line, draw: c => { c.lineWidth = 0.009; through(c, arc(x, y, r, r, 0, 354), true); c.stroke(); } },
    { of: white, draw: c => { through(c, arc(x, y, r - 0.0025, r - 0.0025, 0, 354), true); c.fill(); } },
  ]), { of: line, draw: c => { c.lineWidth = 0.003; for (const [x, y, r] of folds ? lobes.slice(1) : []) { const out = (Math.atan2(y, x) * 180) / Math.PI; through(c, arc(x, y, r * 0.66, r * 0.66, out - 62, out + 62)); c.stroke(); } } }];
}
/** A quarter of the repeat: from the middle of a flower to the middle of a cross, from there up to the edge; the rest is its reflection. */
function cotton(): (Field | Again)[] {
  const all: (Field | Again)[] = [], add = (...f: (Field | Again)[]) => void all.push(...f), rows = (y0: number, y1: number, many: number) => Array.from({ length: many }, (_, i) => along([[0, y0 + ((y1 - y0) * (i + 0.5)) / many], [HALF, y0 + ((y1 - y0) * (i + 0.5)) / many]], 0.036, { seed: i + 3 })).flat();
  add(patch([[-1, -1], [2, -1], [2, 2], [-1, 2]], TEAL, 0.025), patch([[-1, 1.345], [2, 1.345], [2, 2], [-1, 2]], DEEP, rows(1.345, UP, 7), { level: 2.4, line: 0.006 }));
  /** About the middle of a cross: to the flower and up. It is the same when these two change places. */
  const cross = (u: number, y: number): Spot => [HALF - u, y], both = (make: (at: (u: number, y: number) => Spot) => Field[]) => add(...make(cross), ...make((u, y) => cross(y, u)));

  // Between the two ribbons of the octagon: straw, in it bolls that burst out of golden leaves.
  add(patch([[0.115, 1.03], [0.33, 1.03], [0.945, 0.43], [0.73, 0.215]], STRAW, 0.02));
  const run = ([x, y]: Spot, t: number, aside: number): Spot => [x + 0.716 * t + 0.698 * aside, y - 0.698 * t + 0.716 * aside];
  for (const at of [[0.335, 0.8], [0.555, 0.58]] as Spot[]) {
    const lobe = (t: number, a: number, r: number): [number, number, number] => [...run(at, t, a), r];
    add(...cloud([lobe(-0.005, 0.068, 0.062), lobe(-0.005, -0.068, 0.062), lobe(-0.05, 0, 0.078)], 0.02, false));
    for (const [t, a, w] of [[-0.005, 0.082, 0.034], [-0.005, -0.082, 0.034], [-0.045, 0, 0.042]]) add(patch(leaf(run(at, 0.112, a * 0.1), run(at, t, a), [0.012, w * 0.9, w, w * 0.55, 0]), GOLD, 0.022, { line: 0.008 }));
  }
  for (const [a, b] of [[0.17, 0.985], [0.275, 0.99], [0.16, 0.875]] as Spot[]) add(patch(leaf([0.225, 0.925], [a, b], [0.006, 0.026, 0.02, 0]), GOLD, 0.018));

  // The cross: its ground is coloured by the wall, every second one blue as night.
  const night = { mark: 1 }, lobe: Spot[] = [[0, 0.66], [0.08, 0.63], [0.17, 0.57], [0.22, 0.5], [0.2, 0.3], [0, 0.3]];
  add({ draw: c => { const fill = (o: Spot[]) => { c.beginPath(); o.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }; fill(lobe.map(([u, y]) => cross(u, y))); fill(lobe.map(([u, y]) => cross(y, u))); fill(arc(...cross(0.345, 0.345), 0.19, 0.19, 0, 355)); fill([cross(-1, -1), cross(0.45, -1), cross(0.45, 0.45), cross(-1, 0.45)]); }, tones: NAVY, pieces: 0.027, line: 0.011, ...night });
  both(at => [ribbon(bend([[0, 0.672], [0.07, 0.645], [0.15, 0.592], [0.222, 0.52]].map(([u, y]) => at(u, y)), 5), 0.04, BLUE, { seed: 4 })]);
  add(ribbon(bend([[0.056, 0.385], [0.11, 0.462], [0.195, 0.526], [0.3, 0.54], [0.43, 0.505], [0.505, 0.43], [0.54, 0.3], [0.526, 0.195], [0.462, 0.11], [0.385, 0.056]].map(([u, y]) => cross(u, y)), 4), 0.04, BLUE, { seed: 9 }));
  both(at => [
    // A tulip: three pointed leaves and the bud between them.
    patch([[-0.02, 0.243], [0.088, 0.243], [0.086, 0.3], [0.113, 0.372], [0.062, 0.338], [0.046, 0.352], [-0.02, 0.352]].map(([u, y]) => at(u, y)), GOLD, 0.023),
    patch([[-0.02, 0.35], [0.03, 0.35], [0.041, 0.39], [0.03, 0.44], [0, 0.51], [-0.02, 0.47]].map(([u, y]) => at(u, y)), GOLD, 0.022),
    patch([[-0.02, 0.139], [0.042, 0.139], [0.05, 0.168], [-0.02, 0.168]].map(([u, y]) => at(u, y)), GOLD, 0.018),
    patch([[0.24, 0.28], [0.256, 0.28], [0.264, 0.35], [0.25, 0.43], [0.24, 0.36]].map(([u, y]) => at(u, y)), BLUE, [at(0.25, 0.3), at(0.25, 0.345), at(0.25, 0.39)], { line: 0.006 }),
  ]);
  add(patch(bend([[0.285, 0.285], [0.33, 0.3], [0.375, 0.285], [0.362, 0.33], [0.375, 0.375], [0.33, 0.362], [0.285, 0.375], [0.3, 0.33], [0.285, 0.285]].map(([u, y]) => cross(u, y)), 2), GOLD, 0.022));
  for (let i = 0; i < 4; i++) { const a = ((22.5 + i * 45 - 45) * Math.PI) / 180; add(disc(HALF - Math.cos(a) * 0.084, Math.sin(a) * 0.084, 0.041, GOLD, 0.021)); }
  add(disc(HALF, 0, 0.057, WHITE, 0.022));

  // Ribbons of two octagons; one runs over the other in the cross and under it at the top.
  const outer = ribbon([[0.945, -0.1], [0.945, 0.43], [0.33, 1.03], [-0.1, 1.03]], 0.046, BLUE, { seed: 11, line: 0.013 }), inner = ribbon([[HALF + 0.1, 0.215], [0.73, 0.215], [0.115, 0.81], [0.115, 1.03]], 0.046, BLUE, { seed: 15, line: 0.013 });
  add(outer, inner, { of: outer, draw: c => { c.lineWidth = 0.046; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(0.52, 0.845); c.lineTo(0.33, 1.03); c.lineTo(-0.1, 1.03); c.stroke(); } });

  // Cotton that has opened: white lobes one behind another, over them a flower of eight golden leaves.
  add(...cloud([[0, 0.2, 0.28], [0, 0.622, 0.112], [0.272, 0.425, 0.108], [0.135, 0.52, 0.118], [0.418, 0.14, 0.12], [0.235, 0.35, 0.11], [0.3, 0.17, 0.12]], 0.025));
  for (const [tip, wide, lean] of [[[0.335, 0.02], [0.012, 0.04, 0.062, 0.05, 0], 0], [[0.245, 0.285], [0.012, 0.042, 0.06, 0.044, 0], -0.16], [[0.03, 0.47], [0.014, 0.062, 0.1, 0.074, 0.01], 0]] as [Spot, number[], number][]) {
    add(patch(leaf([0, 0], tip, wide, lean), GOLD, 0.023), patch(leaf([0, 0], [tip[0] * 0.9, tip[1] * 0.9], wide.map(w => w * 0.4), lean), GOLD, 0.02, { line: 0.007 }));
  }
  // The tip of the tall leaf ends in teeth.
  for (const [x, y] of [[0.082, 0.515], [0.046, 0.53]] as Spot[]) add(patch(leaf([0.042, 0.42], [x, y], [0.018, 0.02, 0]), GOLD, 0.02, { line: 0.006 }));
  add(disc(0, 0, 0.082, STRAW, 0.026), disc(0.408, 0, 0.066, BLUE, 0.024), { draw: c => { c.beginPath(); c.ellipse(0.408, 0, 0.032, 0.014, 0, 0, 7); c.fill(); }, tones: BLUE, pieces: [], line: 0 });

  // Scrolls between two octagons, a small flower where they meet, a loop under it.
  const turns: Spot[] = Array.from({ length: 64 }, (_, i) => { const t = i / 63, a = -0.08 + t * 13.4, r = 0.238 - 0.19 * t ** 0.86; return [0.812 + Math.cos(a) * r, 1.052 + Math.sin(a) * r]; });
  const tail = bend([[1.075, 0.985], [1.03, 0.86], [0.94, 0.765], [0.84, 0.708], [0.7, 0.668]], 5);
  add(ribbon([[0.985, 0.845], [0.92, 0.9]], 0.04, BLUE, { seed: 2 }), ribbon([[0.9, 0.735], [0.99, 0.66]], 0.04, BLUE, { seed: 5 }), ribbon(tail, 0.04, BLUE, { seed: 6 }), ribbon([[0.872, 1.112], [0.955, 1.205]], 0.036, BLUE, { seed: 3 }), ribbon(turns, 0.038, BLUE, { seed: 8 }), disc(...turns[63], 0.037, BLUE, 0.022));
  add(ribbon([[1.13, 0.665], [1.02, 0.79]], 0.038, BLUE, { seed: 13 }), disc(HALF, 0.775, 0.054, BLUE, 0.022, 0.07), { draw: c => { c.beginPath(); c.ellipse(HALF, 0.775, 0.012, 0.03, 0, 0, 7); c.fill(); }, tones: BLUE, pieces: [], line: 0 });
  for (const [x, y] of [[0, 0.068], [0.068, 0], [0, -0.068]] as Spot[]) add(patch(leaf([HALF - x * 0.2, 1.045 + y * 0.2], [HALF - x * 1.72, 1.045 + y * 1.72], [0.016, 0.046, 0.044, 0]), GOLD, 0.021));
  add(disc(HALF, 1.045, 0.034, WHITE, 0.018));
  // A bracket on top of every octagon and a small scroll in it.
  const curl: Spot[] = [[0.236, 1.055], [0.24, 1.12], [0.285, 1.19], [0.36, 1.215], [0.43, 1.18], [0.44, 1.115], [0.395, 1.085], [0.358, 1.115]];
  add(ribbon([[0.115, 1.055], [0.115, 1.292], [0.425, 1.292], [0.595, 1.125]], 0.044, BLUE, { seed: 17 }), ribbon(bend(curl, 5), 0.036, BLUE, { seed: 19 }), disc(0.358, 1.118, 0.03, BLUE, 0.02));
  add({ of: outer, draw: c => { c.lineWidth = 0.046; c.beginPath(); c.moveTo(0.3, 1.03); c.lineTo(-0.1, 1.03); c.stroke(); } });
  return all;
}
const wall = pages(() => lay(cotton(), { low: [0, 0], high: [HALF, UP], dense: 890, gap: 0.0025, mortar: [54, 56, 46], lean: 0.7 }));
/** Its colours, and how its pieces lie. */
export const mosaic = () => wall('colours') as OffscreenCanvas;
export const pieces = (): Slopes => wall('slopes');

/**
 * The bowl on a column, one of its eight parts: leaves and stems of bronze, under the rim two arches with a post between them, and here and
 * there an opening three fingers wide, where the photographs show them. Across it, and along the bronze from its foot to the rim, metres.
 */
export const BOWL = { parts: 8, wide: 0.5074, high: 0.656 };
/** The openings of one half, from the post in the middle aside and from the foot upwards; the other half is its reflection. */
const GAPS: Spot[][] = [
  [[0.16, 0.428], [0.144, 0.42], [0.169, 0.346], [0.211, 0.345], [0.194, 0.39]], [[0.082, 0.417], [0.032, 0.415], [0.04, 0.401], [0.06, 0.387], [0.071, 0.357], [0.085, 0.362], [0.074, 0.39]],
  [[0.176, 0.321], [0.154, 0.321], [0.1, 0.297], [0.103, 0.28], [0.126, 0.255], [0.134, 0.26], [0.126, 0.285], [0.17, 0.304]], [[-0.033, 0.164], [0, 0.197], [0.033, 0.164], [0.011, 0.125], [-0.011, 0.125]],
  [[0.042, 0.282], [0.055, 0.272], [0.052, 0.236], [0.043, 0.244]], [[0.17, 0.206], [0.175, 0.187], [0.159, 0.156], [0.128, 0.171]], [[0.095, 0.118], [0.045, 0.107], [0.078, 0.072], [0.129, 0.06], [0.134, 0.077]],
  [[0.254, 0.1], [0.208, 0.089], [0.228, 0.058], [0.254, 0.066], [0.28, 0.058], [0.3, 0.089]], [[0.157, 0.033], [0.086, 0.026], [0.096, 0.008], [0.167, 0.012]],
  [[0.107, 0.574], [0.076, 0.561], [0.094, 0.551]], [[0.172, 0.505], [0.135, 0.499], [0.146, 0.461], [0.163, 0.478]], [[0.036, 0.508], [0.063, 0.48], [0.038, 0.48]], [[0, 0.534], [0.011, 0.508], [0, 0.494], [-0.011, 0.508]],
];
export function bowl(): Slopes {
  const [w, h] = [768, 992], s = h / BOWL.high, m = BOWL.wide / 2, cut = paper(w, h).c;
  const made = relief((c, wide, high) => {
    // Leaves that wind over each other on one half, the other one is its reflection.
    foliage(c, [-8, -20, wide / 2 + 8, high + 20], 0.13 * s, 5);
    c.save();
    c.translate(wide, 0);
    c.scale(-1, 1);
    c.drawImage(c.canvas, 0, 0, wide / 2, high, 0, 0, wide / 2, high);
    c.restore();
    for (const pen of [c, cut]) { pen.setTransform(s, 0, 0, -s, 0, high); pen.lineCap = pen.lineJoin = 'round'; pen.fillStyle = pen === c ? '#000' : '#fff'; }
    const line = (places: Spot[], width: number, grey: number) => { c.lineWidth = width; c.strokeStyle = `rgb(${grey},${grey},${grey})`; through(c, places); c.stroke(); };
    for (const k of [-1, 1]) {
      const at = (list: Spot[]) => list.map(([a, b]): Spot => [m + k * a, b]);
      // Two stems wind up between the openings.
      for (const stem of [[[0.018, -0.02], [0.03, 0.08], [0.056, 0.16], [0.076, 0.25], [0.1, 0.34], [0.116, 0.43], [0.118, 0.5], [0.135, 0.545], [0.17, 0.54], [0.185, 0.505]], [[0.18, -0.02], [0.188, 0.08], [0.2, 0.18], [0.203, 0.28], [0.228, 0.37], [0.222, 0.46], [0.2, 0.52], [0.205, 0.555], [0.23, 0.56]], [[0.03, 0.08], [0.06, 0.13], [0.1, 0.15], [0.118, 0.2], [0.1, 0.232], [0.082, 0.21]]] as Spot[][]) { const way = at(bend(stem, 6)); line(way, 0.013, 14); line(way, 0.007, 190); }
      // An opening is what the leaves about it left: its sides bend inwards.
      for (const gap of GAPS) for (const pen of [c, cut]) {
        const o = at(gap), [x, y] = [0, 1].map(i => o.reduce((sum, q) => sum + q[i], 0) / o.length);
        pen.beginPath();
        pen.moveTo(...o[0]);
        o.forEach(([p, q], i) => { const [u, v] = o[(i + 1) % o.length]; pen.quadraticCurveTo((p + u) / 2 * 0.86 + x * 0.14, (q + v) / 2 * 0.86 + y * 0.14, u, v); });
        pen.fill();
      }
      // The arch, its feet turned up towards the posts; over it the bowl is open as far as the rim.
      const arch = at(bend([[0, 0.626], [0.016, 0.612], [0.041, 0.589], [0.072, 0.613], [0.127, 0.628], [0.182, 0.613], [0.213, 0.589], [0.238, 0.612], [0.254, 0.626]], 5));
      for (const pen of [c, cut]) { through(pen, [...arch, ...at([[0.254, 0.68], [0, 0.68]])], true); pen.fill(); }
      line(arch, 0.026, 14); line(arch, 0.02, 225); line(arch, 0.006, 90);
      for (const a of [0, 0.254]) {
        line(at([[a, 0.6], [a, 0.68]]), 0.02, 14); line(at([[a, 0.6], [a, 0.68]]), 0.013, 235);
        c.fillStyle = '#fff';
        through(c, at([[a, 0.63], [a + 0.01, 0.602], [a + 0.008, 0.575], [a, 0.552], [a - 0.008, 0.575], [a - 0.01, 0.602]]), true); c.fill();
        c.fillStyle = '#000';
      }
      // Bronze over the openings: the arch and the posts.
      cut.globalCompositeOperation = 'destination-out';
      cut.lineWidth = 0.021; through(cut, arch); cut.stroke();
      for (const a of [0, 0.254]) { cut.lineWidth = 0.015; through(cut, at([[a, 0.56], [a, 0.68]])); cut.stroke(); }
      cut.globalCompositeOperation = 'source-over';
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }, [w, h], { depth: 0.014, span: BOWL.wide, soft: 1 });
  // Where it is cut through goes into a number of its own: from afar the openings melt into what shines behind them.
  const open = cut.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) made.data[(y * w + x) * 4 + 2] = open[((h - 1 - y) * w + x) * 4 + 3];
  return made;
}

// ---------- over the stairs ----------

/** The runner with the Olympic fire, smalt; metres. After the panel by Vladimir Burmakin: its place, size, stones and subject, the drawing is our own. */
export const PANEL = { wide: 4.9, high: 2.03 };
/** It is drawn larger than it is: so many metres of it in one of the drawing. */
const DRAWN = 0.843;
const mixed = (a: Tone, b: Tone, t: number): Tone => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * Math.max(0, Math.min(1, t))) as Tone;
/** Through several colours, `t` from 0 to 1. */
const ramp = (tones: Tone[], t: number): Tone => { const s = Math.max(0, Math.min(0.9999, t)) * (tones.length - 1), i = Math.floor(s); return mixed(tones[i], tones[i + 1], s - i); };
const FIRE: Tone[] = [[228, 222, 70], [202, 188, 56], [168, 134, 62], [150, 86, 52], [100, 62, 60], [62, 48, 70]], SKIN: Tone[] = [[84, 40, 32], [122, 56, 38], [170, 84, 44], [214, 130, 58], [238, 182, 88]], UMBER: Tone = [58, 46, 38];
function runner(): (Field | Again)[] {
  const [W, H] = [PANEL.wide / 2 / DRAWN, PANEL.high / 2 / DRAWN], DISC = 0.83, RAYS = 0.72, dice = chance(4242), spots: Spot[] = [], rays: Spot[] = [];
  /** Ovals one round another, rounder towards the middle: which of them a place lies on, 0 at the disc. */
  const size = (t: number) => [DISC + t * 1.5, DISC + t * 0.42], oval = (x: number, y: number) => { let [low, high] = [0, 3]; for (let i = 0; i < 20; i++) { const t = (low + high) / 2, [a, b] = size(t); if ((x / a) ** 2 + (y / b) ** 2 > 1) low = t; else high = t; } return low; };
  for (let t = 0.014; t < 2.6; t += 0.0165 + t * 0.002) { const [a, b] = size(t); for (let turn = dice(0, 0.03); turn < Math.PI * 2; turn += (0.027 * dice(0.75, 1.25)) / Math.hypot(a * Math.sin(turn), b * Math.cos(turn))) { const [x, y] = [a * Math.cos(turn), b * Math.sin(turn)]; if (Math.abs(x) < W + 0.05 && Math.abs(y) < H + 0.05) spots.push([x, y]); } }
  for (let r = 0.03; r < DISC - 0.02; r += 0.034) for (let a = dice(0, 0.02) / r; a < 6.283; a += (0.021 * dice(0.85, 1.15)) / r) rays.push([Math.cos(a) * r * dice(0.985, 1.015), Math.sin(a) * r]);
  const ground = patch([[-W - 1, -H - 1], [W + 1, -H - 1], [W + 1, H + 1], [-W - 1, H + 1]], (x, y) => {
    // Rays bend from the sun to both sides and fill a wide oval. Beyond it two sheaves of curves cross: in each of their meshes the fire runs
    // from one corner to the other, towards the ends of the panel it goes out.
    const t = oval(x, y), [a, b] = size(t), turn = Math.atan2(y / b, x / a), arcs = Math.hypot(a * Math.sin(turn), b * Math.cos(turn)) * (Math.PI / 9);
    const one = (turn / (Math.PI * 2)) * 18 + t * 2.1, two = (turn / (Math.PI * 2)) * 18 - t * 2.1, [u, v] = [one - Math.floor(one), two - Math.floor(two)], near = Math.min(u, 1 - u, v, 1 - v) * arcs * 0.72;
    if (Math.abs(t - RAYS) < 0.011 || (t > RAYS && near < 0.011)) return mixed(UMBER, [92, 74, 54], dice());
    if (t < RAYS) return ramp(FIRE, 0.04 + 0.33 * Math.abs(Math.sin((turn - 0.75 * t * Math.sin(2 * turn)) * 23)) ** 1.5 + t * 0.07 + dice(-0.06, 0.18));
    const far = Math.min(1, Math.abs(x) / W), corner = (Math.floor(one) + Math.floor(two)) & 1 ? (u + v) / 2 : 1 - (u + v) / 2;
    return ramp(FIRE, corner * (0.5 + far * 0.25) + far ** 2 * 0.3 + dice(-0.06, 0.1));
  }, spots, { line: 0 });
  const sun: Field = { draw: c => { through(c, arc(0, 0, DISC - 0.014, DISC - 0.014, 0, 356, 90), true); c.fill(); }, tones: (x, y) => { const a = (Math.atan2(y, x) / (Math.PI * 2)) * 28, r = Math.hypot(x, y) / DISC, wide = a - Math.floor(a); return wide < 0.5 ? ramp([[240, 226, 100], [214, 188, 70], [176, 146, 66]], r * 0.8 + dice(-0.15, 0.25)) : ramp([[222, 214, 178], [182, 172, 146], [132, 120, 100]], r * 0.7 + dice(-0.1, 0.35)); }, pieces: rays, line: 0.022 };
  const all: (Field | Again)[] = [ground, sun];
  /** Part of the body along its joints `[x, y, half its width]`, in one piece; the smalt lies in rows along it and is lit from the upper left. */
  const body = (joints: [number, number, number][], tones: Tone[] = SKIN, lit = 0.5) => {
    const line = bend(joints.map(([x, y]): Spot => [x, y]), 6), wide = line.map((_, i) => { const t = i / 6, k = Math.min(joints.length - 2, Math.floor(t)), f = t - k; return joints[k][2] + (joints[k + 1][2] - joints[k][2]) * (f * f * (3 - 2 * f)); });
    const side = (i: number): Spot => { const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / long, (q[0] - p[0]) / long]; }, off = (i: number, s: number): Spot => [line[i][0] + side(i)[0] * wide[i] * s, line[i][1] + side(i)[1] * wide[i] * s];
    const many = Math.max(2, Math.round(Math.max(...wide) / 0.0125)), seed = all.length * 17;
    all.push({
      draw: c => { line.forEach(([x, y], i) => { through(c, arc(x, y, wide[i], wide[i], 0, 350, 24), true); c.fill(); if (i) { through(c, [off(i - 1, 1), off(i, 1), off(i, -1), off(i - 1, -1)], true); c.fill(); } }); },
      tones: (x, y) => { let [best, k] = [9, 0]; line.forEach(([p, q], i) => { const d = Math.hypot(x - p, y - q); if (d < best) [best, k] = [d, i]; }); const n = side(k), s = ((x - line[k][0]) * n[0] + (y - line[k][1]) * n[1]) / wide[k]; return ramp(tones, lit + s * (n[1] * 0.3 - n[0] * 0.24) + dice(-0.13, 0.13)); },
      pieces: Array.from({ length: many }, (_, r) => along(line.map((_, i) => off(i, ((r + 0.5) / many) * 2 - 1)), 0.026, { seed: seed + r })).flat(), line: 0.009,
    });
  };
  const mark = (o: Spot[], wide = 0.007) => all.push({ draw: c => { c.lineWidth = wide; through(c, bend(o, 5)); c.stroke(); }, tones: [UMBER], pieces: [], line: 0 });
  // He runs to the left, the fire before him, the far arm and leg behind.
  body([[0.13, 0.3, 0.056], [0.27, 0.235, 0.05], [0.365, 0.13, 0.042], [0.31, 0.03, 0.038], [0.235, -0.04, 0.03], [0.21, -0.075, 0.036]], SKIN, 0.3);
  body([[0.08, -0.13, 0.092], [0.2, -0.28, 0.078], [0.3, -0.41, 0.056], [0.44, -0.415, 0.06], [0.58, -0.385, 0.034], [0.625, -0.33, 0.03], [0.645, -0.25, 0.022]], SKIN, 0.3);
  // Chest and back in one outline, the shoulders broad, the waist narrow.
  const chest = bend([[-0.1, 0.352], [-0.03, 0.372], [0.06, 0.365], [0.155, 0.33], [0.182, 0.27], [0.15, 0.16], [0.115, 0.05], [0.14, -0.06], [0.03, -0.1], [-0.06, -0.06], [-0.045, 0.06], [-0.095, 0.17], [-0.152, 0.245], [-0.165, 0.31], [-0.1, 0.352]], 4);
  all.push(patch(chest, (x, y) => ramp(SKIN, 0.62 - (x + 0.02) * 1.7 + 0.12 * Math.sin(y * 34) - 0.16 * Math.exp(-(((x - 0.0) / 0.02) ** 2)) + dice(-0.12, 0.12)), Array.from({ length: 22 }, (_, i) => along([[-0.19, 0.38 - i * 0.0225], [0.2, 0.36 - i * 0.0225]], 0.024, { seed: 90 + i })).flat(), { line: 0.009 }));
  mark([[-0.145, 0.215], [-0.09, 0.185], [-0.01, 0.2], [0.06, 0.18], [0.135, 0.205]]); mark([[-0.005, 0.32], [-0.012, 0.2], [-0.002, 0.08], [0.02, -0.04]], 0.005); mark([[-0.07, 0.11], [-0.01, 0.1], [0.07, 0.105]], 0.005);
  body([[0.0, 0.345, 0.055], [-0.035, 0.4, 0.046], [-0.055, 0.45, 0.046]], SKIN, 0.4);
  body([[0.0, -0.13, 0.09], [-0.16, -0.2, 0.084], [-0.31, -0.27, 0.062], [-0.325, -0.43, 0.058], [-0.29, -0.58, 0.034], [-0.3, -0.64, 0.032], [-0.42, -0.675, 0.02]], SKIN, 0.55);
  // White trunks.
  all.push(patch(bend([[-0.062, -0.03], [0.04, -0.045], [0.142, -0.03], [0.195, -0.13], [0.215, -0.225], [0.12, -0.285], [0.05, -0.215], [0.0, -0.25], [-0.1, -0.315], [-0.185, -0.305], [-0.205, -0.17], [-0.12, -0.1], [-0.062, -0.03]], 4), (x, y) => ramp([[138, 128, 110], [196, 188, 166], [236, 230, 210]], 0.6 + (y + 0.15) * 1.6 - x * 1.1 + 0.1 * Math.sin(x * 50 + y * 30) + dice(-0.15, 0.15)), 0.021, { line: 0.009 }));
  mark([[0.05, -0.215], [0.045, -0.13], [0.06, -0.06]], 0.005);
  // The head from its side: brow, nose, chin; hair that the wind combs back.
  all.push(patch(bend([[-0.045, 0.43], [-0.098, 0.425], [-0.122, 0.452], [-0.123, 0.487], [-0.148, 0.502], [-0.128, 0.54], [-0.12, 0.585], [-0.06, 0.615], [0.01, 0.58], [0.015, 0.5], [-0.01, 0.445], [-0.045, 0.43]], 4), (x, y) => ramp(SKIN, 0.42 - (x + 0.06) * 4 + (y - 0.52) * 1.5 + dice(-0.12, 0.12)), 0.019, { line: 0.009 }));
  all.push(patch(bend([[-0.118, 0.575], [-0.085, 0.63], [-0.02, 0.645], [0.045, 0.605], [0.075, 0.565], [0.035, 0.55], [0.03, 0.49], [-0.005, 0.47], [-0.01, 0.53], [-0.055, 0.575], [-0.118, 0.575]], 4), [[66, 34, 28], [88, 44, 32], [52, 30, 30]], 0.018, { line: 0.008 }));
  mark([[-0.112, 0.535], [-0.085, 0.54]], 0.009); mark([[-0.118, 0.468], [-0.092, 0.47]], 0.006);
  body([[-0.13, 0.285, 0.06], [-0.24, 0.215, 0.052], [-0.36, 0.165, 0.045], [-0.425, 0.25, 0.041], [-0.468, 0.345, 0.031], [-0.478, 0.395, 0.037]], SKIN, 0.55);
  // The torch and its fire.
  body([[-0.452, 0.27, 0.015], [-0.476, 0.38, 0.016], [-0.5, 0.49, 0.022]], [[96, 72, 46], [150, 116, 70], [206, 172, 108]]);
  body([[-0.452, 0.345, 0.024], [-0.495, 0.385, 0.026]], SKIN, 0.6);
  all.push(patch([[-0.575, 0.535], [-0.44, 0.555], [-0.468, 0.505], [-0.53, 0.49]], [[176, 138, 78], [206, 170, 100], [146, 110, 66]], 0.02, { line: 0.009 }));
  for (const [o, tones] of [[[[-0.57, 0.55], [-0.585, 0.65], [-0.52, 0.72], [-0.44, 0.735], [-0.33, 0.71], [-0.38, 0.655], [-0.31, 0.64], [-0.4, 0.6], [-0.445, 0.56], [-0.57, 0.55]], [[216, 86, 36], [230, 118, 40], [198, 68, 34]]], [[[-0.545, 0.562], [-0.545, 0.635], [-0.5, 0.68], [-0.425, 0.69], [-0.44, 0.64], [-0.465, 0.575], [-0.545, 0.562]], [[252, 222, 96], [246, 198, 72], [255, 238, 140]]]] as [Spot[], Tone[]][]) all.push(patch(bend(o, 4), tones, 0.021, { line: 0.007 }));
  return all;
}
const panel = pages(() => lay(runner(), { low: [-PANEL.wide / 2 / DRAWN, -PANEL.high / 2 / DRAWN], high: [PANEL.wide / 2 / DRAWN, PANEL.high / 2 / DRAWN], dense: 410 * DRAWN, gap: 0.0035, mortar: [70, 62, 52], vary: 1.2, lean: 1.4 }));
export const fire = () => panel('colours') as OffscreenCanvas;
export const smalt = (): Slopes => panel('slopes');

// ---------- upstairs ----------

/** Pale blue ceramics of the upper halls, four on a sheet: a round one with a bush of cotton, a sage with a book in a frame, a tall branch, a round one with a sun. */
export const ceramics = () => relief((c, size) => {
  const h = size / 2, cell = (i: number, draw: () => void) => { c.save(); c.beginPath(); c.rect((i % 2) * h, Math.floor(i / 2) * h, h, h); c.clip(); c.translate(((i % 2) + 0.5) * h, (Math.floor(i / 2) + 0.5) * h); c.scale(h / 2, -h / 2); c.lineCap = c.lineJoin = 'round'; draw(); c.restore(); };
  const grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`, fill = (o: Spot[], v: number) => { c.fillStyle = grey(v); through(c, o, true); c.fill(); }, line = (o: Spot[], wide: number, v: number, shut = false) => { c.strokeStyle = grey(v); c.lineWidth = wide; through(c, o, shut); c.stroke(); };
  /** Raised with a dark furrow about it. */
  const raised = (o: Spot[], v: number) => { line(o, 0.035, 0.05, true); fill(o, v); };
  const ringed = (r: number) => { fill(arc(0, 0, r, r, 0, 356, 90), 0.9); fill(arc(0, 0, r * 0.955, r * 0.955, 0, 356, 90), 0.18); for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; raised(leaf([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], [Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94], [0, 0.045, 0.04, 0]), 0.72); } fill(arc(0, 0, r * 0.79, r * 0.79, 0, 356, 90), 0.85); fill(arc(0, 0, r * 0.745, r * 0.745, 0, 356, 90), 0.3); };
  const boll = (x: number, y: number, r: number) => { for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i - 2) * 1.05; raised(arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.52, r * 0.52, 0, 350), 0.95); } raised(arc(x, y, r * 0.5, r * 0.5, 0, 350), 1); for (const d of [-0.5, 0, 0.5]) raised(leaf([x, y - r * 1.05], [x + d * r * 1.5, y - r * 0.1], [0, r * 0.2, r * 0.16, 0]), 0.62); };
  cell(0, () => {
    ringed(0.98);
    // Scales behind, a bush before them.
    for (let j = -9; j < 9; j++) for (let i = -9; i < 9; i++) { const [x, y] = [(i + (j & 1) / 2) * 0.085, j * 0.072]; if (Math.hypot(x, y) < 0.7) line(arc(x, y, 0.042, 0.042, 180, 360), 0.012, 0.52); }
    line(bend([[0, -0.7], [0.02, -0.3], [0, 0.18]]), 0.05, 0.85);
    for (const s of [1, -1]) { line(bend([[0.01, -0.45], [s * 0.2, -0.22], [s * 0.34, 0.02]]), 0.04, 0.8); raised(leaf([s * 0.05, -0.42], [s * 0.5, -0.34], [0, 0.1, 0.09, 0], s * 0.1), 0.7); raised(leaf([s * 0.03, -0.05], [s * 0.46, 0.34], [0, 0.09, 0.08, 0], -s * 0.1), 0.7); boll(s * 0.36, 0.06, 0.15); }
    boll(0, 0.34, 0.2);
  });
  cell(1, () => {
    const box = (r: number, v: number) => fill([[-r, -r], [r, -r], [r, r], [-r, r]], v);
    box(0.98, 0.85); box(0.94, 0.2);
    for (let k = 0; k < 4; k++) { c.save(); c.rotate((k * Math.PI) / 2); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.205; raised([[x - 0.09, 0.82], [x, 0.74], [x + 0.09, 0.82], [x, 0.9]], 0.75); raised(arc(x, 0.82, 0.026, 0.026, 0, 340), 1); } c.restore(); }
    box(0.69, 0.9); box(0.65, 0.35); box(0.58, 0.8); box(0.55, 0.16);
    // He sits with a book on his knees: turban, beard, wide sleeves; a niche behind him.
    c.save(); through(c, [[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]], true); c.clip();
    line([[-0.42, -0.6], [-0.42, 0.2], ...bend([[-0.42, 0.2], [-0.3, 0.4], [0, 0.53], [0.3, 0.4], [0.42, 0.2]]), [0.42, -0.6]], 0.03, 0.55);
    raised(bend([[-0.5, -0.56], [-0.46, -0.36], [-0.24, -0.27], [-0.2, 0.0], [-0.1, 0.11], [0.12, 0.11], [0.22, 0.0], [0.25, -0.27], [0.47, -0.36], [0.5, -0.56]], 5), 0.55);
    raised(bend([[-0.2, 0.02], [-0.33, -0.14], [-0.27, -0.27], [-0.05, -0.24], [-0.04, -0.19], [-0.17, -0.15], [-0.1, 0.02], [-0.2, 0.02]], 4), 0.68); raised(bend([[0.21, 0.02], [0.35, -0.14], [0.29, -0.27], [0.07, -0.24], [0.06, -0.19], [0.19, -0.15], [0.12, 0.02], [0.21, 0.02]], 4), 0.68);
    for (const s of [1, -1]) raised([[0.01, -0.3], [0.01 + s * 0.2, -0.26], [0.01 + s * 0.19, -0.14], [0.01, -0.18]], 0.92);
    raised(arc(0.01, 0.2, 0.085, 0.105, 0, 350), 0.82); raised(bend([[-0.07, 0.18], [-0.055, 0.08], [0.01, -0.03], [0.075, 0.08], [0.09, 0.18], [0.01, 0.13], [-0.07, 0.18]], 4), 0.66);
    for (const [y, w] of [[0.27, 0.13], [0.325, 0.14], [0.38, 0.1]]) raised(arc(0.01, y, w, 0.04, 0, 350), 0.9);
    for (const s of [1, -1]) line(bend([[s * 0.1, -0.5], [s * 0.26, -0.42], [s * 0.42, -0.47]]), 0.014, 0.25);
    c.restore();
  });
  cell(2, () => {
    fill([[-0.34, -0.98], [0.34, -0.98], [0.34, 0.98], [-0.34, 0.98]], 0.88); fill([[-0.29, -0.93], [0.29, -0.93], [0.29, 0.93], [-0.29, 0.93]], 0.2);
    line(bend([[0, -0.9], [0.05, -0.45], [-0.04, 0], [0.04, 0.45], [0, 0.72]]), 0.035, 0.85);
    for (const [y, s] of [[-0.66, 1], [-0.38, -1], [-0.08, 1], [0.22, -1], [0.48, 1]]) { raised(leaf([0, y - 0.05], [s * 0.24, y + 0.09], [0, 0.055, 0.05, 0]), 0.7); boll(-s * 0.13, y + 0.06, 0.085); }
    boll(0, 0.76, 0.1);
  });
  cell(3, () => {
    ringed(0.98);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, long = i % 2 ? 0.52 : 0.68; raised(leaf([Math.cos(a) * 0.2, Math.sin(a) * 0.2], [Math.cos(a) * long, Math.sin(a) * long], [0.02, 0.07, 0.06, 0]), i % 2 ? 0.62 : 0.82); }
    boll(0, 0.02, 0.2);
  });
}, [1024, 1024], { depth: 0.05, span: 2.4, soft: 1 });
