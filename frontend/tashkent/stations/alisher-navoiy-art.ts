import { Clay, ease, type Head, noise, type Tone } from '../../../engine/metro/clay.ts';
import { paper, type Pen, relief } from '../../../engine/metro/relief.ts';

// Ornament and pictures of Alisher Navoiy: glazed pieces on domes, frames and panels. Drawings of our own in the manner and on the subjects of
// Muhamadjonov, Rahimov, Ahmarov and Shaymuradov.

/** Colours of the glaze: [in the hollows, where it is thin]. */
type Glaze = [string, string];
const LEAF: Glaze = ['#648a70', '#a2bfa2'], DEEP: Glaze = ['#48785f', '#8bb394'], NAVY: Glaze = ['#343a56', '#626b8a'], PLUM: Glaze = ['#555064', '#858092'], GOLD: Glaze = ['#96681e', '#f0c45c'], RUST: Glaze = ['#6e2c1a', '#b3603a'], PALE: Glaze = ['#9db7ac', '#d3e0d6'], SAGE: Glaze = ['#34506a', '#82a08f'];
type Path = (c: Pen) => void;

/** Pieces laid on a ground. The same drawing gives their colours, or, as greys, how high they stand. Metres; x away from the middle. */
class Tiles {
  readonly c: Pen;
  private high: boolean;
  constructor(c: Pen, high: boolean) { [this.c, this.high] = [c, high]; }
  /** Draws somewhere else: moved, turned, made larger or turned over. */
  at(x: number, y: number, turn: number, draw: (t: this) => unknown, size = 1, over = 1) {
    const { c } = this;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(size, size * over);
    draw(this);
    c.restore();
    return this;
  }
  /** One piece: higher in its middle, with a raised rim of another glaze. `from` and `to`: along x, where the glaze is thick and thin. */
  piece(path: Path, [dark, light]: Glaze, height: number, { rim, wide = 0.011, from = 0, to = 0.2 }: { rim?: Glaze; wide?: number; from?: number; to?: number } = {}) {
    const { c } = this, grey = (v: number) => { const g = Math.round(255 * v); return `rgb(${g},${g},${g})`; }, g = c.createLinearGradient(from, 0, to, 0);
    for (const [s, css, v] of [[0, dark, 0.82], [0.55, light, 1], [1, dark, 0.88]] as [number, string, number][]) g.addColorStop(s, this.high ? grey(height * v) : css);
    c.beginPath();
    path(c);
    c.fillStyle = g;
    c.fill();
    c.lineJoin = 'round';
    c.lineWidth = wide;
    c.strokeStyle = this.high ? grey(height * (rim ? 1.12 : 0.7)) : rim ? rim[0] : dark;
    c.stroke();
    if (rim && !this.high) { c.lineWidth = wide * 0.3; c.strokeStyle = rim[1]; c.stroke(); }
    return this;
  }
  /** So high, as a grey; null where colours are drawn. */
  grey(height: number) { const g = Math.round(255 * height); return this.high ? `rgb(${g},${g},${g})` : null; }
  line(path: Path, [dark, light]: Glaze, wide: number, height: number) {
    const { c } = this;
    c.beginPath();
    path(c);
    c.lineCap = 'round';
    c.lineWidth = wide;
    c.strokeStyle = this.grey(height) ?? (height > 0.35 ? light : dark);
    c.stroke();
    return this;
  }
  /** A stem along places [x, y, half its width]. */
  stem(points: [number, number, number][], glaze: Glaze, height: number) {
    const sides = points.map(([x, y, w], i) => { const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]; return [[x + nx * w, y + ny * w], [x - nx * w, y - ny * w]]; });
    return this.piece(c => { [...sides.map(s => s[0]), ...sides.map(s => s[1]).reverse()].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, glaze, height, { wide: 0.005, from: points[0][0], to: points.at(-1)![0] });
  }
  ball(x: number, y: number, r: number, glaze: Glaze = GOLD, height = 1) {
    const { c } = this, g = c.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r), v = Math.round(255 * height);
    g.addColorStop(0, this.high ? `rgb(${v},${v},${v})` : glaze[1]);
    g.addColorStop(1, this.high ? `rgb(${v >> 1},${v >> 1},${v >> 1})` : glaze[0]);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    return this;
  }
}
/** A leaf along x with a point at its end that bends aside. */
const leaf = (long: number, wide: number, bend = 0): Path => c => { c.moveTo(0, 0); c.bezierCurveTo(long * 0.05, wide * 0.62, long * 0.55, wide * 0.72 + bend * 0.3, long, bend); c.bezierCurveTo(long * 0.72, bend * 0.5 - wide * 0.1, long * 0.5, -wide * 0.62, 0, 0); c.closePath(); };
/** The same on both sides of x. */
const petal = (long: number, wide: number): Path => c => { c.moveTo(0, 0); c.bezierCurveTo(long * 0.1, wide * 0.7, long * 0.62, wide * 0.72, long, 0); c.bezierCurveTo(long * 0.62, -wide * 0.72, long * 0.1, -wide * 0.7, 0, 0); c.closePath(); };
const round = (x: number, y: number, r: number): Path => c => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };
/** A heart with its point at x = long. */
const heart = (long: number, wide: number): Path => c => { c.moveTo(long * 0.12, 0); c.bezierCurveTo(-long * 0.16, wide * 0.3, long * 0.12, wide * 0.86, long * 0.52, wide * 0.4); c.quadraticCurveTo(long * 0.78, wide * 0.2, long, 0); c.quadraticCurveTo(long * 0.78, -wide * 0.2, long * 0.52, -wide * 0.4); c.bezierCurveTo(long * 0.12, -wide * 0.86, -long * 0.16, -wide * 0.3, long * 0.12, 0); c.closePath(); };
/** A leaf whose tip curls back on itself, as on all the twigs of these domes. */
const hook = (long: number, wide: number): Path => c => { c.moveTo(0, -wide * 0.1); c.bezierCurveTo(long * 0.12, wide * 0.5, long * 0.52, wide * 0.92, long * 0.86, wide * 0.5); c.bezierCurveTo(long * 1.06, wide * 0.24, long * 1.04, -wide * 0.3, long * 0.82, -wide * 0.28); c.bezierCurveTo(long * 0.68, -wide * 0.26, long * 0.7, wide * 0.02, long * 0.82, 0); c.bezierCurveTo(long * 0.74, wide * 0.24, long * 0.4, wide * 0.1, long * 0.1, -wide * 0.22); c.closePath(); };
/** A tendril that winds itself up: from (x, y) heading `turn`, `long` metres. */
function curl(x: number, y: number, turn: number, long: number, hand: number, thick = 0.014, times = 0.85): [number, number, number][] {
  let [px, py, a] = [x, y, turn];
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16, here: [number, number, number] = [px, py, thick * (0.55 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2 * (1 - t) + 0.35 * t)], step = (long / 11) * (1 - t * 0.72);
    a += (hand * times * Math.PI * 2 * (0.2 + 1.6 * t * t)) / 16;
    px += Math.cos(a) * step;
    py += Math.sin(a) * step;
    return here;
  });
}
const both = (t: Tiles, draw: (t: Tiles) => unknown) => t.at(0, 0, 0, draw).at(0, 0, 0, draw, 1, -1);

// What grows on the domes. All of it stands at x = 0 and looks along x; about a hand to two feet long.
/** A twig: a calyx, two curled leaves and a bud between them. */
const sprig = (t: Tiles, size = 1, tone = LEAF) => t.at(0, 0, 0, u => {
  u.stem([[0, 0, 0.012], [0.06, 0, 0.009]], tone, 0.5);
  both(u, v => v.stem([[0.045, 0.002, 0.009], [0.075, 0.02, 0.009], [0.1, 0.052, 0.008]], tone, 0.52).at(0.088, 0.036, 0.62, w => w.piece(hook(0.13, 0.075), tone, 0.62, { to: 0.13, wide: 0.005 })).at(0.03, 0.006, 1.35, w => w.piece(petal(0.036, 0.026), tone, 0.55, { to: 0.036, wide: 0.004 })));
  u.at(0.055, 0, 0, v => v.piece(petal(0.07, 0.034), tone, 0.64, { to: 0.07, wide: 0.005 }));
}, size);
/** A cross of small leaves, its ends of another colour. */
const cross = (t: Tiles, size = 1, tip = RUST) => t.at(0, 0, 0, u => both(u, v => v.at(0.05, 0.01, 1.1, w => w.piece(leaf(0.09, 0.05, 0.03), LEAF, 0.55, { to: 0.09, wide: 0.005 }).ball(0.088, 0.03, 0.015, tip, 0.7))).stem([[0, 0, 0.012], [0.1, 0, 0.01]], LEAF, 0.5).at(0.07, 0, 0, v => v.piece(petal(0.09, 0.045), LEAF, 0.6, { to: 0.09, wide: 0.005 })), size);
/** A flower seen from above: petals, a scalloped ring of gold, green within. */
const rosette = (t: Tiles, r: number, n = 8, outer = NAVY, ring: Glaze | null = GOLD, inner = LEAF) => {
  for (let i = 0; i < n; i++) t.at(0, 0, ((i + 0.5) / n) * Math.PI * 2, u => u.piece(round(r * 0.7, 0, r * 0.3), outer, 0.55, { from: r * 0.4, to: r, wide: r * 0.06 }).at(r * 0.62, 0, 0, v => v.piece(petal(r * 0.3, r * 0.16), [outer[1], GOLD[1]], 0.65, { to: r * 0.3, wide: r * 0.02 })));
  if (ring) for (let i = 0; i < n; i++) t.at(0, 0, (i / n) * Math.PI * 2, u => u.piece(round(r * 0.44, 0, r * 0.24), ring, 0.8, { from: r * 0.2, to: r * 0.7, wide: r * 0.03 }));
  for (let i = 0; i < n; i++) t.at(0, 0, (i / n) * Math.PI * 2, u => u.piece(petal(r * 0.6, r * 0.42), inner, 0.78, { to: r * 0.6, wide: r * 0.04 }));
  return t.ball(0, 0, r * 0.2, DEEP, 0.85).ball(0, 0, r * 0.13);
};
/** An almond with leaves round it, base towards the middle of the dome. */
const palmette = (t: Tiles, size = 1, { leaves = SAGE, heartOf = DEEP, vein = GOLD, bead = GOLD }: { leaves?: Glaze; heartOf?: Glaze; vein?: Glaze; bead?: Glaze } = {}) => t.at(0, 0, 0, u => {
  const one = (x: number, y: number, a: number, long: number, wide: number, bend: number) => both(u, v => v.at(x, y, a, w => w.piece(leaf(long, wide, bend), leaves, 0.6, { to: long, rim: leaves === SAGE ? NAVY : leaves, wide: 0.011 }).at(long * 0.2, 0, 0, q => q.piece(leaf(long * 0.58, wide * 0.3, bend * 0.55), vein, 0.72, { to: long * 0.6, wide: 0.004 })).ball(long * 0.3, wide * 0.02, 0.0125, bead)));
  one(0.03, 0.02, 2.0, 0.17, 0.1, -0.03);
  one(0.1, 0.06, 1.22, 0.19, 0.11, -0.05);
  one(0.19, 0.07, 0.72, 0.2, 0.1, -0.05);
  one(0.27, 0.05, 0.34, 0.19, 0.085, -0.03);
  u.at(0.3, 0, 0, v => { both(v, w => w.at(0.05, 0.015, 0.62, q => q.piece(leaf(0.1, 0.05, -0.01), leaves, 0.62, { to: 0.1, rim: leaves === SAGE ? NAVY : leaves, wide: 0.009 }))); v.piece(petal(0.2, 0.09), leaves, 0.66, { to: 0.2, rim: leaves === SAGE ? NAVY : leaves, wide: 0.01 }).at(0.04, 0, 0, w => w.piece(petal(0.11, 0.03), vein, 0.75, { to: 0.11, wide: 0.004 })); });
  u.piece(petal(0.34, 0.2), leaves, 0.7, { to: 0.34, rim: leaves === SAGE ? NAVY : leaves, wide: 0.018 }).at(0.02, 0, 0, v => v.piece(petal(0.29, 0.155), heartOf, 0.8, { to: 0.29, rim: [heartOf[0], heartOf[1]], wide: 0.008 }));
  both(u, v => v.stem(curl(0.08, 0.006, 0.9, 0.11, -1, 0.008, 0.9), [heartOf[0], PALE[1]], 0.95));
  u.at(0.14, 0, 0, v => v.piece(petal(0.1, 0.036), [heartOf[0], GOLD[1]], 0.95, { to: 0.1, wide: 0.004 })).ball(0.005, 0, 0.03);
}, size);
/** A lotus: wide petals about a seed-case. */
const lotus = (t: Tiles, size = 1, { petals = NAVY, gold = GOLD, seed = DEEP }: { petals?: Glaze; gold?: Glaze; seed?: Glaze } = {}) => t.at(0, 0, 0, u => {
  for (const [a, long, wide] of [[1.9, 0.17, 0.1], [1.35, 0.22, 0.11], [0.9, 0.27, 0.11], [0.5, 0.33, 0.11], [0.2, 0.39, 0.1]]) both(u, v => v.at(0.04, 0, a, w => w.piece(leaf(long, wide, -0.02), petals, 0.55, { to: long, rim: petals, wide: 0.009 }).at(long * 0.42, 0, 0, q => q.piece(leaf(long * 0.44, wide * 0.42, -0.012), gold, 0.66, { to: long * 0.45, wide: 0.004 }))));
  u.at(0.05, 0, 0, v => v.piece(petal(0.38, 0.11), petals, 0.6, { to: 0.38, rim: petals, wide: 0.009 }).at(0.2, 0, 0, w => w.piece(petal(0.14, 0.045), gold, 0.7, { to: 0.14, wide: 0.004 })));
  u.at(0.03, 0, 0, v => v.piece(petal(0.25, 0.19), seed, 0.85, { to: 0.25, rim: petals, wide: 0.014 }));
  for (const [x, y] of [[0.09, 0], [0.13, 0.03], [0.13, -0.03], [0.17, 0], [0.17, 0.045], [0.17, -0.045], [0.21, 0.02], [0.21, -0.02]]) u.ball(x, y, 0.011, PALE, 0.95);
  u.ball(0.02, 0, 0.026);
}, size);
/** A tulip of three petals. */
const tulip = (t: Tiles, size = 1, outer = NAVY, inner = LEAF, drop = RUST) => t.at(0, 0, 0, u => {
  both(u, v => v.at(0, 0.006, 0.72, w => w.piece(leaf(0.23, 0.12, 0.05), inner, 0.6, { to: 0.23, rim: outer, wide: 0.014 }).at(0.05, 0, 0.1, q => q.piece(leaf(0.11, 0.03, 0.02), GOLD, 0.72, { to: 0.11, wide: 0.003 }))));
  u.piece(petal(0.25, 0.15), inner, 0.7, { to: 0.25, rim: outer, wide: 0.014 }).at(0.06, 0, 0, v => v.piece(petal(0.12, 0.035), GOLD, 0.82, { to: 0.12, wide: 0.004 }));
  both(u, v => v.at(0.035, 0.03, 0.5, w => w.piece(heart(0.045, 0.04), drop, 0.85, { to: 0.045, wide: 0.003 })));
  u.ball(0, 0, 0.026, [LEAF[0], GOLD[1]]);
}, size);
/** A bell that hangs down, its petals turned out. */
const lily = (t: Tiles, size = 1, outer = NAVY, inner = DEEP) => t.at(0, 0, 0, u => {
  both(u, v => v.at(0.02, 0.02, 0.9, w => w.piece(leaf(0.24, 0.12, 0.08), inner, 0.55, { to: 0.24, rim: outer, wide: 0.012 })).at(0.12, 0.04, 0.35, w => w.piece(leaf(0.24, 0.1, 0.05), inner, 0.62, { to: 0.24, rim: outer, wide: 0.011 }).ball(0.24, 0.055, 0.018, RUST, 0.8)));
  u.piece(petal(0.42, 0.16), inner, 0.75, { to: 0.42, rim: outer, wide: 0.013 });
  for (const e of [0, 1, -1]) u.at(0.06, e * 0.012, e * 0.16, v => v.piece(petal(0.22, 0.035), e ? PALE : GOLD, 0.9, { to: 0.22, wide: 0.004 }));
  u.ball(0, 0, 0.028).ball(0.43, 0, 0.018);
}, size);
/** A seed-pod with its crown. */
const pomegranate = (t: Tiles, size = 1, skin = SAGE) => t.at(0, 0, 0, u => {
  both(u, v => v.at(0, 0.01, 1.15, w => w.piece(leaf(0.24, 0.1, -0.07), LEAF, 0.5, { to: 0.24, rim: NAVY, wide: 0.01 })).at(0.02, 0.02, 0.62, w => w.piece(leaf(0.3, 0.1, -0.06), LEAF, 0.55, { to: 0.3, rim: NAVY, wide: 0.01 })));
  both(u, v => v.at(0.26, 0, 0.5, w => w.piece(leaf(0.13, 0.05, 0.02), skin, 0.6, { to: 0.13, wide: 0.006 }))).at(0.25, 0, 0, v => v.piece(petal(0.16, 0.06), skin, 0.65, { to: 0.16, wide: 0.006 }));
  u.piece(c => { c.moveTo(0.3, 0.02); c.bezierCurveTo(0.26, 0.17, 0.04, 0.16, 0.02, 0); c.bezierCurveTo(0.04, -0.16, 0.26, -0.17, 0.3, -0.02); c.closePath(); }, skin, 0.78, { to: 0.3, rim: NAVY, wide: 0.012 });
  u.at(0.05, 0, 0, v => v.piece(petal(0.19, 0.12), GOLD, 0.88, { to: 0.19, wide: 0.006 }));
  for (let i = 0; i < 7; i++) u.ball(0.09 + (i % 3) * 0.04, ((i * 5) % 7) * 0.012 - 0.036, 0.011, skin, 1);
}, size);

/** A bough that winds itself up, curled leaves to both its sides and a flower at its end. */
const bough = (t: Tiles, turn: number, long: number, hand: number, tone = LEAF, bud = RUST) => {
  const way = curl(0, 0, turn, long, hand, 0.017, 0.66);
  for (const [i, side, size] of [[3, -1, 0.2], [6, 1, 0.15], [8, -1, 0.25], [12, -1, 0.17]]) { const [[x, y], [x1, y1]] = [way[i], way[i + 1]], a = Math.atan2(y1 - y, x1 - x), s = size * long * 1.7; t.at(x, y, a + side * hand * 0.55, u => u.at(0, 0, 0, v => v.piece(hook(s, s * 0.58), tone, 0.58, { to: s, wide: 0.005 }), 1, side * hand)); }
  t.stem(way, tone, 0.66);
  return t.at(way[16][0], way[16][1], turn, u => { for (let k = 0; k < 4; k++) u.at(0, 0, (k * Math.PI) / 2, v => v.piece(round(0.019, 0, 0.017), bud, 0.75, { from: 0, to: 0.036, wide: 0.003 })); u.ball(0, 0, 0.016, GOLD, 0.95); });
};

/** One dome: where its straps turn and cross, metres from the top along the shell, and what grows between them. */
interface Dome { net: [turn: number, first: number, second: number, tip: number]; strap: Glaze; middle: number; star: number; kite: number; field: number; rim: number; accent: Glaze }
/** The shell of a dome unrolled: radius of the ball, and how far from its top the drawing goes. */
export const BALL = { r: 2.95, long: 3.14 };
const slot = (t: Tiles, far: number, degrees: number, draw: (t: Tiles) => unknown, size = 1) => { const a = (degrees * Math.PI) / 180, narrow = (BALL.r * Math.sin(far / BALL.r)) / far; return t.at(Math.cos(a) * far, Math.sin(a) * far, a, u => u.at(0, 0, 0, draw, size, 1 / narrow)); };
function dome(t: Tiles, { net, strap, middle, star, kite, field, rim, accent }: Dome) {
  const spot = (far: number, degrees: number): [number, number] => { const a = (degrees * Math.PI) / 180; return [Math.cos(a) * far, Math.sin(a) * far]; };
  // Straps: three closed lines, each of four corners within and four without.
  const way = (c: Pen, turn: number) => {
    for (let q = 0; q < 4; q++) for (const s of [1, -1]) {
      const nodes = net.map((far, i) => spot(far, turn + q * 90 + (s > 0 ? i * 15 : 90 - i * 15))), line = s > 0 ? nodes : nodes.reverse();
      line.forEach(([x, y], i) => {
        if (!i) { if (!q && s > 0) c.moveTo(x, y); return; }
        const [p, n] = [line[Math.max(0, i - 2)], line[Math.min(3, i + 1)]], [x0, y0] = line[i - 1];
        c.bezierCurveTo(x0 + (x - p[0]) / 6, y0 + (y - p[1]) / 6, x - (n[0] - x0) / 6, y - (n[1] - y0) / 6, x, y);
      });
    }
    c.closePath();
  };
  const [turn, first, second] = net;
  // In the points of the white star, in the kites over them, in the large fields and along the rim.
  for (const k of [-15, 15, 45]) slot(t, (turn + first) / 2 - 0.2, k, [
    (u: Tiles) => { both(u, v => v.at(0.02, 0.1, 0.9, w => sprig(w, 0.72))); u.at(0.02, 0, 0, v => rosette(v, 0.108, 8, NAVY, accent, LEAF)); },
    (u: Tiles) => { u.at(0.1, 0, 0, v => sprig(v, 1.05)); u.at(0.1, 0, Math.PI, v => v.piece(heart(0.19, 0.2), DEEP, 0.7, { to: 0.19, rim: NAVY, wide: 0.012 })); both(u, v => v.stem(curl(0.07, 0.01, 2.3, 0.1, -1, 0.008, 0.9), PALE, 0.9)); },
    (u: Tiles) => { u.at(0.15, 0, 0, v => sprig(v, 0.8)); u.at(0.13, 0, Math.PI, v => tulip(v, 0.74, NAVY, LEAF, accent)); },
    (u: Tiles) => { u.at(0.12, 0, Math.PI, v => v.piece(petal(0.24, 0.1), LEAF, 0.7, { to: 0.24, rim: NAVY, wide: 0.011 })); both(u, v => v.at(0.1, 0.02, 2.35, w => w.piece(leaf(0.14, 0.06, 0.03), LEAF, 0.6, { to: 0.14, rim: NAVY, wide: 0.009 }))); u.ball(0.12, 0, 0.024, accent).at(0.14, 0, 0, v => sprig(v, 0.7)); },
  ][star]);
  for (const k of [-30, 0, 30]) slot(t, turn + (second - turn) * 0.3, k, [
    (u: Tiles) => { u.at(-0.05, 0, Math.PI, v => sprig(v, 0.62)); both(u, v => v.at(0.1, 0.12, 0.6, w => sprig(w, 0.6))); tulip(u, 1.12, NAVY, LEAF, accent); },
    (u: Tiles) => { u.at(-0.02, 0, Math.PI, v => sprig(v, 0.8)); u.at(0.02, 0, 0, v => lily(v, 0.66, NAVY, DEEP)); },
    (u: Tiles) => { for (const [a, l] of [[1.25, 0.16], [0.8, 0.2], [0.4, 0.24]]) both(u, v => v.at(0.02, 0, a, w => w.piece(leaf(l, 0.07, 0.03), LEAF, 0.6, { to: l, rim: DEEP, wide: 0.01 }))); u.piece(petal(0.29, 0.08), LEAF, 0.7, { to: 0.29, rim: DEEP, wide: 0.01 }).ball(0.01, 0, 0.03, accent).at(-0.03, 0, Math.PI, v => sprig(v, 0.66)); },
    (u: Tiles) => { u.at(0.11, 0, 0, v => rosette(v, 0.115, 6, DEEP, accent, PALE)); u.at(-0.02, 0, Math.PI, v => sprig(v, 0.6)).at(0.24, 0, 0, v => sprig(v, 0.66)); },
  ][kite]);
  for (const k of [-15, 15, 45]) slot(t, first + (second - first) * 0.62, k, [
    (u: Tiles) => { u.at(-0.02, 0, Math.PI, v => sprig(v, 1.15)); both(u, v => v.at(0.3, 0.2, 0.85, w => sprig(w, 0.85))); palmette(u, 1.22, { bead: accent }); },
    (u: Tiles) => { u.at(-0.02, 0, Math.PI, v => cross(v, 1.25, accent)); both(u, v => v.at(0.16, 0.16, 1.15, w => cross(w, 0.95, accent))); lotus(u, 1.24); },
    (u: Tiles) => { u.at(-0.03, 0, Math.PI, v => sprig(v, 1.2)); both(u, v => v.at(0.34, 0.08, 0.5, w => cross(w, 0.9, accent))); lily(u, 1.2); },
    (u: Tiles) => { u.at(-0.03, 0, Math.PI, v => cross(v, 1.15, accent)); both(u, v => v.at(0.25, 0.16, 0.9, w => sprig(w, 0.85))); pomegranate(u, 1.25); },
  ][field]);
  for (const k of [-30, 0, 30]) slot(t, second + 0.42, k, [
    (u: Tiles) => { u.at(-0.13, 0, Math.PI, v => cross(v, 1.15, RUST)); both(u, v => v.at(0.08, 0.17, 1.5, w => sprig(w, 1.1)).at(-0.06, 0.16, 2.1, w => cross(w, 0.9, RUST))); u.at(0.06, 0, 0, v => rosette(v, 0.185, 8, NAVY, accent, LEAF)); },
    (u: Tiles) => {
      both(u, v => v.at(0.19, 0.012, 0, w => bough(w, 1.15, 0.5, 1, DEEP, accent === GOLD ? RUST : accent)).at(0.21, 0.01, 0, w => bough(w, 0.3, 0.36, -1, DEEP, RUST)));
      u.at(0.2, 0, Math.PI, v => {
        both(v, w => { for (const [x, y] of [[0.05, 0.135], [0.16, 0.115]]) for (const a of [0, 2.1, 4.2]) w.at(x, y, a, q => q.piece(round(0.022, 0, 0.022), RUST, 0.55, { from: 0, to: 0.044, wide: 0.004 })); w.at(0.02, 0.03, 0.72, q => q.piece(petal(0.19, 0.075), GOLD, 0.66, { to: 0.19, rim: NAVY, wide: 0.011 })); });
        v.piece(petal(0.34, 0.2), DEEP, 0.78, { to: 0.34, rim: NAVY, wide: 0.013 });
        for (let i = 0; i < 5; i++) v.at(0.07 + i * 0.046, 0, 0, w => w.piece(petal(0.05, 0.05 - i * 0.005), LEAF, 0.86, { to: 0.05, wide: 0.003 }));
        v.piece(c2 => { c2.moveTo(0.1, 0.13); c2.bezierCurveTo(-0.05, 0.14, -0.06, 0.02, 0, 0); c2.bezierCurveTo(-0.06, -0.02, -0.05, -0.14, 0.1, -0.13); c2.bezierCurveTo(0.0, -0.1, 0.03, -0.02, 0.05, 0); c2.bezierCurveTo(0.03, 0.02, 0, 0.1, 0.1, 0.13); c2.closePath(); }, LEAF, 0.85, { from: -0.05, to: 0.1, rim: NAVY, wide: 0.011 });
      });
    },
    (u: Tiles) => { both(u, v => v.at(0.2, 0.01, 0, w => bough(w, 1.3, 0.42, 1, LEAF, RUST)).at(0.27, 0.01, 0, w => bough(w, 0.9, 0.34, -1, LEAF, accent)).at(0.2, 0.27, 1.25, w => tulip(w, 0.62, NAVY, DEEP, accent)).at(0.05, 0.1, 1.9, w => rosette(w, 0.05, 6, RUST, null, [RUST[0], GOLD[1]]))); u.piece(c2 => { c2.moveTo(0.26, 0.05); c2.bezierCurveTo(0.2, 0.15, 0.1, 0.1, 0.06, 0.03); c2.lineTo(0.06, -0.03); c2.bezierCurveTo(0.1, -0.1, 0.2, -0.15, 0.26, -0.05); c2.closePath(); }, LEAF, 0.7, { to: 0.26, rim: DEEP, wide: 0.01 }); u.at(0.07, 0, Math.PI, v => tulip(v, 0.86, NAVY, DEEP, accent)).ball(0.27, 0, 0.026); },
    (u: Tiles) => { both(u, v => v.at(0.2, 0.03, 0, w => bough(w, 1.5, 0.44, 1, DEEP, accent)).at(0.26, 0.03, 1.0, w => cross(w, 1.25, accent))); u.at(0.24, 0, Math.PI, v => lotus(v, 0.82, { petals: PLUM, gold: accent })); },
  ][rim]);
  for (const k of [-15, 15, 45]) slot(t, net[3] - 0.36, k, u => u.at(0.04, 0, Math.PI, v => cross(v, 0.95, accent)));
  const { c } = t;
  c.lineJoin = 'miter';
  c.miterLimit = 12;
  for (const [glaze, wide, height] of [[[strap[0], strap[0]], 0.08, 0.5], [[strap[1], strap[0]], 0.064, 0.62], [[strap[0], strap[1]], 0.05, 0.66], [[strap[0], strap[0]], 0.019, 0.34], [GOLD, 0.008, 0.5]] as [Glaze, number, number][]) for (const turn of [0, 30, 60]) t.line(p => way(p, turn), glaze, wide, height);
  // They are tiles, a foot long each.
  c.lineCap = 'butt';
  c.setLineDash([0.005, 0.305]);
  for (const turn of [0, 30, 60]) { c.beginPath(); way(c, turn); c.lineWidth = 0.066; c.strokeStyle = t.grey(0.4) ?? '#a9a6b8'; c.stroke(); }
  c.setLineDash([]);
  // The flower at the top.
  const twelve = (draw: (u: Tiles) => unknown, off = 0) => { for (let i = 0; i < 12; i++) t.at(0, 0, ((i + off) * Math.PI) / 6, draw); };
  [
    () => { twelve(u => { u.stem([[0.3, 0, 0.012], [0.46, 0, 0.01]], LEAF, 0.5); both(u, v => v.stem(curl(0.38, 0.004, 0.5, 0.12, 1, 0.01, 1), LEAF, 0.55)); u.at(0.45, 0, 0, v => { both(v, w => w.at(0.02, 0, 0.75, q => q.piece(leaf(0.11, 0.05, 0.02), DEEP, 0.62, { to: 0.11, rim: NAVY, wide: 0.011 }))); v.piece(petal(0.21, 0.08), DEEP, 0.7, { to: 0.21, rim: NAVY, wide: 0.012 }); }).ball(0.455, 0, 0.016, accent); }); twelve(u => u.at(0.32, 0, 0, v => v.piece(petal(0.13, 0.05), LEAF, 0.65, { to: 0.13, rim: NAVY, wide: 0.011 })).at(0.2, 0, 0, v => v.piece(heart(0.13, 0.14), LEAF, 0.7, { to: 0.13, wide: 0.007 }).at(0.045, 0, 0, w => w.piece(heart(0.05, 0.05), accent, 0.85, { to: 0.05, wide: 0.003 }))), 0.5); twelve(u => u.piece(round(0.155, 0, 0.05), LEAF, 0.8, { from: 0.1, to: 0.2, rim: RUST, wide: 0.014 })); t.piece(round(0, 0, 0.158), LEAF, 0.85, { from: -0.16, to: 0.16, wide: 0.002 }); twelve(u => u.at(0.05, 0, 0, v => v.piece(petal(0.1, 0.035), DEEP, 0.9, { to: 0.1, wide: 0.004 }))); twelve(u => u.piece(petal(0.1, 0.03), NAVY, 0.95, { to: 0.1, wide: 0.003 }), 0.5); t.ball(0, 0, 0.04); },
    () => { twelve(u => { u.at(0.14, 0, 0, v => v.piece(petal(0.4, 0.115), DEEP, 0.65, { to: 0.4, rim: NAVY, wide: 0.013 })); for (let i = 0; i < 5; i++) u.ball(0.24 + i * 0.05, 0, 0.011, [LEAF[0], GOLD[1]], 0.9); u.at(0.52, 0, 0, v => { both(v, w => w.at(0, 0, 0.9, q => q.piece(leaf(0.07, 0.035, 0.01), NAVY, 0.6, { to: 0.07, wide: 0.005 }))); v.piece(petal(0.13, 0.05), NAVY, 0.65, { to: 0.13, wide: 0.006 }); }); }); rosette(t, 0.2, 12, RUST, null, NAVY); },
    () => { twelve(u => u.at(0.34, 0, 0, v => sprig(v, 1.2))); twelve(u => u.at(0.12, 0, 0, v => v.piece(petal(0.3, 0.13), LEAF, 0.65, { to: 0.3, rim: DEEP, wide: 0.012 }).at(0.08, 0, 0, w => w.piece(petal(0.14, 0.04), accent, 0.8, { to: 0.14, wide: 0.003 }))), 0.5); rosette(t, 0.19, 12, NAVY, accent, PALE); },
    () => { twelve(u => u.at(0.3, 0, 0, v => tulip(v, 0.95, NAVY, LEAF, accent))); twelve(u => u.at(0.2, 0, 0, v => v.piece(petal(0.26, 0.07), NAVY, 0.6, { to: 0.26, wide: 0.007 })), 0.5); rosette(t, 0.24, 8, PLUM, accent, DEEP); },
  ][middle]();
}
const LOOSE: Dome['net'] = [1.13, 1.37, 1.83, 3.04], TIGHT: Dome['net'] = [1.2, 1.47, 1.95, 2.92], EVEN: Dome['net'] = [1.16, 1.42, 1.89, 3.0];
/** Sixteen domes; the same one stands over the hall three times, never near itself. */
const DOMES: Dome[] = [
  { net: LOOSE, strap: NAVY, middle: 2, star: 2, kite: 2, field: 3, rim: 1, accent: GOLD }, { net: TIGHT, strap: PLUM, middle: 0, star: 1, kite: 2, field: 1, rim: 3, accent: GOLD },
  { net: LOOSE, strap: PLUM, middle: 0, star: 0, kite: 0, field: 0, rim: 0, accent: GOLD }, { net: EVEN, strap: NAVY, middle: 1, star: 3, kite: 1, field: 3, rim: 2, accent: GOLD },
  { net: EVEN, strap: PLUM, middle: 3, star: 0, kite: 2, field: 0, rim: 0, accent: RUST }, { net: LOOSE, strap: PLUM, middle: 2, star: 1, kite: 3, field: 2, rim: 3, accent: GOLD },
  { net: TIGHT, strap: NAVY, middle: 1, star: 2, kite: 0, field: 2, rim: 1, accent: GOLD }, { net: EVEN, strap: PLUM, middle: 3, star: 3, kite: 3, field: 1, rim: 2, accent: RUST },
  { net: TIGHT, strap: PLUM, middle: 2, star: 0, kite: 1, field: 0, rim: 1, accent: GOLD }, { net: TIGHT, strap: PLUM, middle: 0, star: 2, kite: 1, field: 2, rim: 2, accent: GOLD },
  { net: LOOSE, strap: NAVY, middle: 3, star: 1, kite: 0, field: 3, rim: 0, accent: RUST }, { net: EVEN, strap: NAVY, middle: 1, star: 0, kite: 3, field: 1, rim: 3, accent: GOLD },
  { net: LOOSE, strap: PLUM, middle: 3, star: 2, kite: 1, field: 1, rim: 0, accent: GOLD }, { net: TIGHT, strap: PLUM, middle: 2, star: 3, kite: 0, field: 0, rim: 2, accent: RUST },
  { net: EVEN, strap: PLUM, middle: 0, star: 3, kite: 2, field: 2, rim: 1, accent: RUST }, { net: TIGHT, strap: PLUM, middle: 1, star: 1, kite: 0, field: 1, rim: 1, accent: RUST },
];
/** Of every dome a slice of fifteen degrees, the rest are its reflections: two in a row, lying along x, with a little to spare at their sides. */
export const SLICE = { wide: 768, high: 224, spare: 9, columns: 2, rows: 8 };
function slices(c: Pen, high: boolean) {
  const { wide, high: tall, spare, columns } = SLICE, scale = wide / BALL.long;
  DOMES.forEach((d, i) => {
    c.save();
    c.beginPath();
    c.rect((i % columns) * wide, Math.floor(i / columns) * tall, wide, tall);
    c.clip();
    c.translate((i % columns) * wide, Math.floor(i / columns) * tall + spare);
    c.scale(scale, scale);
    dome(new Tiles(c, high), d);
    c.restore();
  });
}
const SHEET: [number, number] = [SLICE.wide * SLICE.columns, SLICE.high * SLICE.rows];
export function domes() {
  const { canvas, c } = paper(...SHEET);
  c.fillStyle = '#c9cbd2';
  c.fillRect(0, 0, ...SHEET);
  slices(c, false);
  return canvas;
}
export const domeReliefs = () => relief(c => slices(c, true), SHEET, { depth: 0.034, span: BALL.long * SLICE.columns, soft: 1 });


// The panels: a frame of turquoise tiles with a crest of cobalt, the ring of a medallion, a cartouche, five titles. All on one sheet, of the
// frame and the cartouche the left halves, of the ring a quarter. Metres from the middle of the panel, y up from its lower edge.
const TILE: Glaze = ['#58a08d', '#97d8c3'], WELL: Glaze = ['#4b9080', '#74b8a4'], SKY: Glaze = ['#5fadb9', '#a4dfe2'], BLUE: Glaze = ['#23278a', '#4b52c4'], VINE: Glaze = ['#6e6318', '#b9a63a'], CREAM: Glaze = ['#b9beb0', '#eceee2'], WHITE: Glaze = ['#cfcabb', '#f4f0e4'];
/** Half the width of a panel, its height with the crest and without, the width of the border; radii of the ring; half a cartouche. */
export const PANEL = { half: 1.351, high: 4.889, crest: 4.542, band: 0.315, ring: [0.8, 1.0] as [number, number], plate: [0.931, 0.322] as [number, number] };
/** Where the parts lie on the sheet, points: from its left and from its top; points to a metre. */
export const SHEETS = { size: [1024, 2048] as [number, number], scale: 418, ring: [580, 6] as [number, number], plate: [580, 436] as [number, number], titles: [580, 716] as [number, number], title: [1.42, 0.27, 300] as [number, number, number] };
const box = (x0: number, y0: number, x1: number, y1: number): Path => c => c.rect(x0, y0, x1 - x0, y1 - y0);
const plain = (t: Tiles, x0: number, y0: number, x1: number, y1: number, glaze: Glaze, height: number) => { const { c } = t; c.beginPath(); box(x0, y0, x1, y1)(c); c.fillStyle = t.grey(height) ?? glaze[height > 0.4 ? 1 : 0]; c.fill(); };
const bead = (t: Tiles, x: number, y: number, r = 0.0195) => t.ball(x, y, r, TILE, 0.95).ball(x, y, r * 0.34, [BLUE[0], BLUE[0]], 0.8);
/** A flower of four round petals between two crosses of bands. */
const knot = (t: Tiles) => {
  for (const s of [1, -1]) { t.at(s * 0.1, 0, 0, u => { for (const a of [0.72, -0.72]) u.at(0, 0, a, v => v.piece(box(-0.085, -0.008, 0.085, 0.008), TILE, 0.6, { from: -0.08, to: 0.08, wide: 0.004 })); u.piece(round(0, 0, 0.017), SKY, 0.66, { from: -0.02, to: 0.02, wide: 0.004 }); }); }
  for (let i = 0; i < 6; i++) t.at(0, 0, (i * Math.PI) / 3, u => u.piece(round(0.03, 0, 0.019), TILE, 0.72, { from: 0, to: 0.05, wide: 0.005 }));
  return t.ball(0, 0, 0.016, BLUE, 0.85);
};
/** A long plate with a vine on it, `half` metres to both sides. */
const vine = (t: Tiles, half: number) => {
  t.piece(c => { c.moveTo(-half, 0); c.quadraticCurveTo(-half + 0.01, 0.045, -half + 0.05, 0.044); c.lineTo(half - 0.05, 0.044); c.quadraticCurveTo(half - 0.01, 0.045, half, 0); c.quadraticCurveTo(half - 0.01, -0.045, half - 0.05, -0.044); c.lineTo(-half + 0.05, -0.044); c.quadraticCurveTo(-half + 0.01, -0.045, -half, 0); c.closePath(); }, WELL, 0.34, { from: -half, to: half, rim: SKY, wide: 0.009 });
  const n = Math.round(half / 0.068), wave = (x: number) => Math.sin((x / half) * Math.PI * n * 0.5) * 0.019, points = Array.from({ length: 41 }, (_, i): [number, number, number] => { const x = (i / 20 - 1) * (half - 0.045); return [x, wave(x), 0.0055]; });
  t.stem(points, VINE, 0.72);
  for (let i = -n; i <= n; i++) { const x = (i / n) * (half - 0.07), y = wave(x), s = i % 2 ? 1 : -1; if (i % 2) for (let k = 0; k < 5; k++) t.at(x, y, (k / 5) * 6.283, u => u.piece(round(0.011, 0, 0.0085), VINE, 0.85, { from: 0, to: 0.02, wide: 0.002 })); else t.at(x, y, s * 0.9, u => u.piece(leaf(0.042, 0.03, 0.01), VINE, 0.8, { to: 0.04, wide: 0.002 })).at(x, y, Math.PI - s * 0.7, u => u.piece(leaf(0.036, 0.026, -0.01), VINE, 0.8, { to: 0.036, wide: 0.002 })); }
};
/** The border from x = 0 on, its outer edge at y = 0. `plates`: where vines lie, `knots`: where flowers. */
function border(t: Tiles, long: number, plates: number[], knots: number[]) {
  const { band } = PANEL;
  plain(t, 0, 0, long, band, TILE, 0.55);
  for (const [y0, y1] of [[0.021, 0.065], [0.215, 0.25], [0.256, 0.308]]) plain(t, 0, y0, long, y1, WELL, 0.3);
  plain(t, 0, 0.087, long, 0.201, WELL, 0.22);
  for (const y of [0.0685, 0.2525]) plain(t, 0, y - 0.002, long, y + 0.002, BLUE, 0.35);
  for (const y of [0.078, 0.207]) plain(t, 0, y - 0.004, long, y + 0.004, SKY, 0.62);
  for (let x = 0.0285; x < long; x += 0.057) { bead(t, x, 0.043); bead(t, x, 0.2325, 0.016); }
  for (let x = 0.026; x < long; x += 0.052) { t.piece(box(x - 0.021, 0.261, x + 0.021, 0.303), TILE, 0.7, { from: x - 0.02, to: x + 0.02, wide: 0.004 }); for (const [a, b] of [[0.0135, 0.003], [0.003, 0.0135]]) plain(t, x - a, 0.282 - b, x + a, 0.282 + b, [BLUE[0], BLUE[0]], 0.3); }
  for (const x of plates) t.at(x, 0.144, 0, u => vine(u, 0.3));
  for (const x of knots) t.at(x, 0.144, 0, u => knot(u));
}
function frame(t: Tiles) {
  const { half, high, crest, band } = PANEL, { c } = t, part = (corners: [number, number][], draw: () => void) => { c.save(); c.beginPath(); corners.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip(); draw(); c.restore(); };
  // Up the left side, along the top and the bottom as far as the middle: each ends aslant in its corners.
  part([[-half, 0], [-half + band, band], [-half + band, crest - band], [-half, crest]], () => t.at(-half, crest, -Math.PI / 2, u => border(u, crest, [0.888, 1.81, 2.732, 3.654], [0.427, 1.349, 2.271, 3.193, 4.115])));
  part([[-half, 0], [-half + band, band], [0.05, band], [0.05, 0]], () => t.at(-half, 0, 0, u => border(u, half + 0.05, [0.9], [0.44, half])));
  part([[-half, crest], [-half + band, crest - band], [0.05, crest - band], [0.05, crest]], () => t.at(-half, crest, 0, u => border(u, half + 0.05, [0.9], [0.44, half]), 1, -1));
  for (const [y, s] of [[0, 1], [crest, -1]]) t.at(-half + 0.144, y + s * 0.144, 0, u => {
    u.piece(d => { d.moveTo(-0.045, -0.045); d.lineTo(0.17, -0.045); d.quadraticCurveTo(0.2, 0, 0.17, 0.045); d.lineTo(0.045, 0.045); d.lineTo(0.045, 0.17); d.quadraticCurveTo(0, 0.2, -0.045, 0.17); d.closePath(); }, WELL, 0.34, { from: -0.05, to: 0.2, rim: SKY, wide: 0.009 });
    u.stem([[0.16, 0, 0.005], [0.1, 0.016, 0.006], [0.04, -0.01, 0.006], [0, 0, 0.007], [-0.01, 0.04, 0.006], [0.016, 0.1, 0.006], [0, 0.16, 0.005]], VINE, 0.72);
    for (const [x, y0, a] of [[0.12, 0.01, 0.9], [0.07, 0, -0.9], [0, 0.07, 2.4], [0.01, 0.12, 0.7], [0.01, 0, 0.78]]) u.at(x, y0, a, v => v.piece(leaf(0.04, 0.03, 0.01), VINE, 0.82, { to: 0.04, wide: 0.002 }));
  }, 1, s);
  // The crest: half-moons, arches that curl at their feet, and over them pointed bulbs on cobalt.
  const wide = (half * 2) / 14;
  plain(t, -half, crest, 0.05, high, TILE, 0.5);
  for (let i = 0; i < 8; i++) t.at(-half + i * wide, crest, 0, u => {
    const w = wide / 2;
    plain(u, -w, 0.008, w, 0.058, WELL, 0.25);
    for (const x of [-w, 0]) for (let k = 0; k < 5; k++) u.at(x + w / 2, 0.01, 0.5 + k * 0.535, v => v.piece(petal(0.04, 0.02), k % 2 ? SKY : PLUM, 0.6, { to: 0.04, wide: 0.003 }));
    u.piece(box(-w, 0.118, w, 0.2), BLUE, 0.28, { from: -w, to: w, wide: 0.002 });
    for (const s of [0, Math.PI]) u.at(0, 0, s, v => { v.c.save(); v.c.beginPath(); v.c.rect(-0.002, 0, w + 0.002, 0.5); v.c.clip(); v.piece(c2 => { c2.moveTo(0, 0.066); c2.bezierCurveTo(w * 0.62, 0.064, w * 0.98, 0.1, w * 0.9, 0.15); c2.bezierCurveTo(w * 0.78, 0.19, w * 0.42, 0.172, w * 0.56, 0.14); c2.bezierCurveTo(w * 0.62, 0.12, w * 0.3, 0.094, 0, 0.1); c2.closePath(); }, TILE, 0.66, { from: 0, to: w, wide: 0.006 }); v.c.restore(); }, 1, s ? -1 : 1);
    u.ball(0, 0.142, 0.014, VINE, 0.85);
    u.piece(c2 => { c2.moveTo(-w, 0.2); c2.lineTo(w, 0.2); c2.lineTo(w, 0.348); c2.lineTo(-w, 0.348); c2.closePath(); }, TILE, 0.5, { from: -w, to: w, wide: 0.002 });
    u.piece(c2 => { c2.moveTo(0, 0.345); c2.bezierCurveTo(w * 0.3, 0.3, w * 0.98, 0.262, w * 0.92, 0.212); c2.bezierCurveTo(w * 0.86, 0.17, w * 0.3, 0.176, 0, 0.176); c2.bezierCurveTo(-w * 0.3, 0.176, -w * 0.86, 0.17, -w * 0.92, 0.212); c2.bezierCurveTo(-w * 0.98, 0.262, -w * 0.3, 0.3, 0, 0.345); c2.closePath(); }, BLUE, 0.35, { from: -w, to: w, wide: 0.006 });
    u.at(0, 0.184, Math.PI / 2, v => v.piece(petal(0.142, 0.142), TILE, 0.7, { to: 0.14, wide: 0.007 }).at(0.022, 0, 0, q => q.piece(petal(0.098, 0.09), WELL, 0.5, { to: 0.1, rim: TILE, wide: 0.006 })).at(0.056, 0, 0, q => { for (let k = 0; k < 5; k++) q.at(0, 0, (k / 5) * 6.283, z => z.piece(petal(0.026, 0.016), CREAM, 0.85, { to: 0.026, wide: 0.002 })); q.ball(0, 0, 0.007, BLUE, 0.9); }));
  });
  plain(t, -half, crest - 0.004, 0.05, crest + 0.004, TILE, 0.7);
  // Joints between the tiles.
  const joint = (x0: number, y0: number, x1: number, y1: number) => t.line(d => { d.moveTo(x0, y0); d.lineTo(x1, y1); }, JOINT, 0.0035, 0.12);
  for (let y = crest - 0.44; y > band; y -= 0.44) joint(-half, y, -half + band, y);
  for (let x = -half + 0.45; x < 0.05; x += 0.45) { joint(x, 0, x, band); joint(x, crest - band, x, crest); }
  for (let i = 0; i < 8; i++) { joint(-half + (i + 0.5) * wide, crest, -half + (i + 0.5) * wide, high); }
  joint(-half, crest, 0.05, crest);
}
const JOINT: Glaze = ['#1d3f38', '#1d3f38'];
/** A quarter of the ring: two rows of beads and between them a garland on white. */
function wreath(t: Tiles) {
  const [r0, r1] = PANEL.ring, { c } = t, belt = (a: number, b: number, glaze: Glaze, height: number) => { c.beginPath(); c.arc(0, 0, b, 0, Math.PI * 2); c.moveTo(a, 0); c.arc(0, 0, a, 0, Math.PI * 2, true); c.fillStyle = t.grey(height) ?? glaze[height > 0.4 ? 1 : 0]; c.fill(); };
  belt(r0 - 0.02, r1 + 0.02, TILE, 0.55);
  belt(r0 + 0.008, r0 + 0.044, WELL, 0.3);
  belt(r1 - 0.048, r1 - 0.008, WELL, 0.3);
  belt(r0 + 0.056, r1 - 0.06, CREAM, 0.25);
  for (const [r, n] of [[r0 + 0.026, 92], [r1 - 0.028, 108]]) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; bead(t, Math.cos(a) * r, Math.sin(a) * r, 0.0185); }
  const mid = (r0 + r1 - 0.004) / 2;
  for (let k = -1; k < 3; k++) {
    const from = (k * Math.PI) / 4, at = (s: number) => { const a = from + s * (Math.PI / 4), r = mid + Math.sin(s * Math.PI * 5) * 0.017; return [Math.cos(a) * r, Math.sin(a) * r, a] as const; };
    t.stem(Array.from({ length: 31 }, (_, i): [number, number, number] => { const [x, y] = at(0.07 + (i / 30) * 0.86); return [x, y, 0.005]; }), TILE, 0.6);
    for (let i = 0; i < 9; i++) { const [x, y, a] = at(0.14 + i * 0.09); t.at(x, y, a, u => { if (i % 2) for (let q = 0; q < 6; q++) u.at(0, 0, (q * Math.PI) / 3, v => v.piece(round(0.0145, 0, 0.0095), WHITE, 0.8, { from: 0, to: 0.024, wide: 0.003 })); else u.at(0, 0, 0.6, v => v.piece(box(-0.0165, -0.0165, 0.0165, 0.0165), VINE, 0.75, { from: -0.016, to: 0.016, wide: 0.004 })); u.ball(0, 0, 0.007, BLUE, 0.9); u.at(0, 0, i % 2 ? 2.2 : -0.9, v => v.at(0.02, 0, 0, w => w.piece(leaf(0.026, 0.016, 0.005), TILE, 0.55, { to: 0.026, wide: 0.002 }))); }); }
    t.at(0, 0, from + 0.07, u => u.line(d => { d.moveTo(r0, 0); d.lineTo(r1, 0); }, JOINT, 0.0035, 0.12));
    t.at(Math.cos(from) * mid, Math.sin(from) * mid, from, u => { u.piece(round(0, 0, 0.04), TILE, 0.6, { from: -0.04, to: 0.04, wide: 0.006 }); for (let q = 0; q < 4; q++) u.at(0, 0, (q * Math.PI) / 2, v => v.piece(petal(0.034, 0.026), SKY, 0.8, { to: 0.034, wide: 0.003 })); u.ball(0, 0, 0.01, BLUE, 0.9); });
  }
}
/** Outline of a cartouche, its left half from the apex in the middle to the apex below: [x, y] and, on its far side, scallops. */
export function plateLine(): [number, number][] {
  const [w, h] = PANEL.plate, half: [number, number][] = [[0, h], [-0.028, h - 0.032], [-0.062, h - 0.046], [-0.078, h - 0.07], [-0.112, h - 0.08], [-0.132, 0.228], [-0.648, 0.228], [-0.662, 0.252], [-0.668, 0.302], [-0.7, 0.308], [-0.742, 0.294], [-0.768, 0.262], [-0.806, 0.244], [-0.828, 0.206], [-0.862, 0.18], [-0.874, 0.138], [-0.902, 0.106], [-0.906, 0.062], [-0.92, 0.03], [-w, 0]];
  return [...half, ...half.slice(0, -1).reverse().map(([x, y]): [number, number] => [x, -y])];
}
function plate(t: Tiles) {
  const line = plateLine(), draw = (grow: number): Path => c => { line.forEach(([x, y], i) => { const k = [x * (1 - grow / 0.9) + (x < -0.5 ? 0 : 0), y * (1 - grow / 0.26)]; i ? c.lineTo(k[0], k[1]) : c.moveTo(k[0], k[1]); }); c.lineTo(0.1, -0.3); c.lineTo(0.1, 0.3); c.closePath(); };
  const even: Glaze = [TILE[1], TILE[1]];
  t.piece(draw(-0.01), even, 0.62, { wide: 0.002 });
  // The field lies deeper than its border of beads.
  t.piece(c => {
    const far: [number, number][] = [[-0.655, 0.156], [-0.692, 0.214], [-0.735, 0.196], [-0.752, 0.158], [-0.79, 0.132], [-0.802, 0.088], [-0.832, 0.056], [-0.852, 0]], near: [number, number][] = [[0.1, 0.19], [0, 0.238], [-0.036, 0.206], [-0.074, 0.19], [-0.1, 0.156]], half = [...near, ...far];
    [...half, ...half.slice(0, -1).reverse().map(([x, y]): [number, number] => [x, -y])].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }, even, 0.3, { wide: 0.006 });
  for (const s of [1, -1]) {
    for (let x = -0.155; x > -0.66; x -= 0.056) bead(t, x, s * 0.192, 0.02);
    for (const x of [-0.18, -0.4, -0.63]) t.line(c => { c.moveTo(x, s * 0.156); c.lineTo(x, s * 0.228); }, JOINT, 0.0025, 0.2);
    for (const [x, y] of [[0, 0.282], [-0.046, 0.246], [-0.095, 0.214], [-0.7, 0.262], [-0.748, 0.226], [-0.796, 0.19], [-0.83, 0.142], [-0.862, 0.09], [-0.882, 0.036]]) bead(t, x, s * y, 0.02);
  }
}
/** Letters of the cartouches, a hand of their own: strokes on a field ten high, as `wide|x,y x,y|…`; small ones are 6.6 high. */
const SCRIPT: Record<string, string> = {
  С: '5.2|5.2,8.4 4,10 1.4,10 0,8.4 0,1.6 1.4,0 4,0 5.2,1.6', И: '5.6|-0.7,10 0.5,8.8 0.5,1.6 1.9,0 3.9,0 5.6,1.8|5.6,10 5.6,0', Ф: '7|3.5,10.8 3.5,-2.4|3.5,9 1.3,9 0,7.4 0,3.2 1.3,1.8 5.7,1.8 7,3.2 7,7.4 5.7,9 3.5,9', Ш: '8|-0.6,10 0,9 0,1.6 1.2,0 2.9,0 4,1.4|4,10 4,1.4 5.2,0 6.9,0 8,1.4|8,10 8,0', Л: '5.8|-0.4,0.2 0.9,0.6 1.4,8.4 2.7,10 5.8,10 5.8,0', М: '7.6|0,0 0.7,10 3.8,4 6.9,10 7.6,0', Ҳ: '5.8|0,10 5.6,0.2 5.6,-2|5.6,10 0,0',
  а: '4.7|4.5,7.2 4.5,1 5.7,-0.4|4.5,5 3.1,6.6 1.5,6.6 0,4.8 0,1.8 1.5,0 2.7,0 4.5,2', б: '4.6|4.5,10 1.8,9.4 0,7 0,1.5 1.3,0 3.3,0 4.6,1.5 4.6,4.2 3.3,5.7 1.3,5.7 0,4.4', в: '4.3|0,0 0,6.6 2.9,6.6 4,5.5 4,4.4 2.9,3.5 0,3.5|2.9,3.5 4.3,2.4 4.3,1.2 3.1,0 0,0', д: '4.6|4.6,1.5 3.3,0 1.3,0 0,1.5 0,5 1.3,6.4 3.3,6.4 4.6,5|4.6,0.6 4.6,6.6 2.6,9.8 0.4,9.8', е: '4.4|0,3.3 4.4,3.3 4.4,5 3.1,6.6 1.3,6.6 0,5 0,1.5 1.3,0 4.2,0.2', ж: '6.8|3.4,6.6 3.4,0|0,6.6 2.3,3.3 0,0|6.8,6.6 4.5,3.3 6.8,0|2.3,3.3 4.5,3.3', и: '4.6|0,6.6 0,1.5 1.3,0 3.2,0 4.6,1.6|4.6,6.6 4.6,0',
  к: '4.4|0,6.6 0,0|4.2,6.6 1.5,3.3 0,3.3|1.5,3.3 4.4,0', л: '4.6|-0.3,0.1 0.8,0.5 1.1,5.2 2.3,6.6 4.6,6.6 4.6,0', н: '4.4|0,6.6 0,0|4.4,6.6 4.4,0|0,3.3 4.4,3.3', о: '4.6|0,1.5 0,5 1.3,6.6 3.3,6.6 4.6,5 4.6,1.5 3.3,0 1.3,0 0,1.5 0,2', р: '4.6|0,6.6 0,-2.8|0,5 1.3,6.6 3.3,6.6 4.6,5 4.6,1.5 3.3,0 1.3,0 0,1.5', с: '4|4,5 2.9,6.6 1.3,6.6 0,5 0,1.5 1.3,0 2.9,0 4,1.5', т: '4.6|0,6.6 4.6,6.6|2.3,6.6 2.3,0', у: '4.6|0,6.6 0,3 1.3,1.6 3.3,1.6 4.6,3|4.6,6.6 4.6,-1 3.2,-2.6 0.6,-2.6', ъ: '5|-0.4,6.6 1.1,6.6 1.1,0 3.8,0 5,1.2 5,2.6 3.8,3.8 1.1,3.8', ҳ: '4.6|0,6.6 4.4,0.2 4.4,-1.8|4.4,6.6 0,0', '-': '2.4|0,3.3 2.4,3.3', ' ': '2.6|',
};
const TITLES = ['Садди Искандарий', 'Сабъаи сайёр', 'Фарҳод ва Ширин', 'Лайли ва Мажнун', 'Ҳайратул-аброр'];
/** One title, its middle at (0, 0), capitals 15 cm high. */
function title(t: Tiles, text: string) {
  const s = 0.015, gap = 1.75, letters = [...text].map(l => { const [base, over] = l === 'й' ? ['и', 'й'] : l === 'ё' ? ['е', 'ё'] : [l, '']; const [wide, ...lines] = SCRIPT[base].split('|'); return { wide: Number(wide) * 0.84, over, lines: lines.filter(Boolean).map(line => line.split(' ').map(p => p.split(',').map(Number)).map(([a, b]) => [a * 0.84, b])) }; }), long = letters.reduce((sum, l) => sum + l.wide + gap, -gap);
  const { c } = t;
  c.lineJoin = 'miter';
  c.miterLimit = 3;
  for (const [css, wide, height, dx] of [['#4a9280', 0.034, 0.34, 0.004], [WHITE[0], 0.0295, 0.52, 0], [WHITE[1], 0.022, 0.55, 0]] as [string, number, number, number][]) {
    c.lineCap = 'butt';
    c.strokeStyle = t.grey(height) ?? css;
    c.fillStyle = c.strokeStyle;
    c.lineWidth = wide;
    let x = -long / 2;
    for (const { wide: w, over, lines } of letters) {
      for (const line of lines) { c.beginPath(); line.forEach(([a, b], i) => (i ? c.lineTo((x + a) * s + dx, (b - 5) * s - dx) : c.moveTo((x + a) * s + dx, (b - 5) * s - dx))); c.stroke(); }
      if (over === 'й') { c.beginPath(); c.moveTo((x + 0.6) * s, 0.058); c.lineTo((x + 2.3) * s, 0.044); c.lineTo((x + 4) * s, 0.058); c.stroke(); }
      if (over === 'ё') for (const a of [1, 3.4]) { c.beginPath(); c.arc((x + a) * s, 0.056, wide * 0.42, 0, 7); c.fill(); }
      x += w + gap;
    }
  }
}
function panelSheet(c: Pen, high: boolean) {
  const { size, scale, ring, plate: on, titles, title: [wide, tall, dense] } = SHEETS, t = new Tiles(c, high), part = (x: number, y: number, w: number, h: number, ox: number, oy: number, s: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(ox, oy); c.scale(s, -s); draw(); c.restore(); };
  c.fillStyle = high ? '#555' : TILE[1];
  c.fillRect(0, 0, ...size);
  part(0, 0, 570, size[1], PANEL.half * scale, PANEL.high * scale + 2, scale, () => frame(t));
  part(ring[0] - 6, ring[1] - 6, 1024 - ring[0] + 6, 426, ring[0], ring[1] + scale, scale, () => wreath(t));
  part(on[0] - 6, on[1] - 4, 1024 - on[0] + 6, 278, on[0] + PANEL.plate[0] * scale, on[1] + PANEL.plate[1] * scale, scale, () => plate(t));
  TITLES.forEach((text, i) => part(titles[0], titles[1] + i * tall * dense, wide * dense, tall * dense - 1, titles[0] + (wide / 2) * dense, titles[1] + (i + 0.5) * tall * dense, dense, () => { plain(t, -1, -1, 1, 1, [TILE[1], TILE[1]], 0.3); title(t, text); }));
}
export function panel() {
  const { canvas, c } = paper(...SHEETS.size);
  panelSheet(c, false);
  return canvas;
}
export const panelRelief = () => relief(c => panelSheet(c, true), SHEETS.size, { depth: 0.032, span: SHEETS.size[0] / SHEETS.scale, soft: 1 });


// The medallions: figures modelled in clay as a low relief, glazed pale blue and white, every line of them scratched in and filled with ink. What
// stands behind and before them is laid of pieces. Places from -1 to 1, y up; the picture is a disc of radius 1.
const INK: Tone = [66, 60, 104], FLESH: Tone = [224, 231, 226], MILK: Tone = [232, 237, 232], WATER: Tone = [158, 193, 199], LIME: Tone = [197, 199, 118], NIGHT: Tone = [66, 72, 142], MAUVE: Tone = [156, 132, 140], SAND: Tone = [205, 192, 150], SHADE: Tone = [132, 142, 176];
interface Scene { back(t: Tiles): unknown; clay(c: Clay): unknown; front?(t: Tiles): unknown }
type Spot = [x: number, y: number];
const css = ([r, g, b]: Tone, k = 1) => `rgb(${[r, g, b].map(v => Math.round(Math.min(255, v * k))).join()})`, pair = (tone: Tone): Glaze => [css(tone, 0.8), css(tone, 1.08)];
const MILKY = pair(MILK), WATERY = pair(WATER), LIMY = pair(LIME), NIGHTLY = pair(NIGHT), LINE: Glaze = [css(INK), css(INK)];
/** A scratched line through places. */
const scratch = (t: Tiles, points: Spot[], wide = 0.01, glaze = LINE) => t.line(c => points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))), [glaze[0], glaze[0]], wide, 0.2);
const slab = (t: Tiles, points: Spot[], glaze: Glaze, height: number, wide = 0.009) => t.piece(c => { points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, glaze, height, { from: Math.min(...points.map(p => p[0])), to: Math.max(...points.map(p => p[0])), rim: LINE, wide });
/** A strip with beads on it, as curtains and carpets have. */
const trim = (t: Tiles, x0: number, y0: number, x1: number, y1: number, glaze = LIMY, size = 0.014) => { const long = Math.hypot(x1 - x0, y1 - y0), n = Math.round(long / (size * 2.9)); scratch(t, [[x0, y0], [x1, y1]], size * 2.5, LINE); for (let i = 0; i <= n; i++) t.ball(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, size, glaze, 0.5); };

/** A soft line through places, or a closed one. */
function soft(p: Spot[], closed = false, n = 6): Spot[] {
  const at = (i: number) => p[closed ? (i + p.length) % p.length : Math.max(0, Math.min(p.length - 1, i))];
  return Array.from({ length: (p.length - (closed ? 0 : 1)) * n + (closed ? 0 : 1) }, (_, k) => { const i = Math.floor(k / n), t = (k % n) / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return [0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)) as Spot; });
}
/** Cloth, hair, a hat: what lies within a closed line, swollen towards its middle. */
function cloth(c: Clay, line: Spot[], z: number, swell: number, tone: Tone, edge = swell * 1.8) {
  const p = soft(line, true, 5), n = p.length, xs = Float64Array.from(p, q => q[0]), ys = Float64Array.from(p, q => q[1]), far = edge * edge;
  return c.add([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => {
    let inside = false, near = far;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = xs[j], ay = ys[j], by = ys[i], ex = xs[i] - ax, ey = by - ay, dx = x - ax, dy = y - ay, t = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (ex * ex + ey * ey || 1))), ox = dx - ex * t, oy = dy - ey * t, d = ox * ox + oy * oy;
      if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
      if (d < near) near = d;
    }
    return inside ? z + swell * Math.sqrt(1 - (1 - Math.sqrt(near) / edge) ** 2) : NaN;
  }, { tone, blend: 0 });
}
/** A stroke that is thin at both its ends. */
const ink = (c: Clay, points: Spot[], wide = 0.0042, tone = INK) => c.cut(soft(points), wide, 0.014, tone);
/** From the measures of a head, \`s\` half its height, into the picture. */
const from = (x: number, y: number, s: number, over = 1) => (a: number, b: number): Spot => [x + a * s * over, y + b * s];

/** A face as miniatures have them: softly modelled, and its brows, lids, nose and lips drawn with a pen. Gives back where its places lie: aside from the nose, up from the eyes. */
function face(c: Clay, x: number, y: number, s: number, way: number, { lean = 0, wide = 0.94, z = 0.06, ...look }: Head & { z?: number } = {}) {
  c.head(x, y, z, s, { way, lean, wide, tone: FLESH, ...look });
  const [p, q] = [Math.cos(lean), Math.sin(lean)], { stern = 0, smile = 0.2 } = look;
  const on = (f: number, b: number): Spot => { const v = (b - 0.05) / (b > 0.05 ? 0.93 : 1), half = (0.74 - 0.3 * ease(0.1, -0.95, b) ** 1.6) * wide, a = half * Math.sqrt(Math.max(0.05, 1 - v * v * 0.9)) * Math.sin(Math.asin(Math.max(-1, Math.min(1, f / 0.74))) + way); return [x + (a * p - b * q) * s, y + (a * q + b * p) * s]; };
  const k = Math.sign(way) || 1;
  for (const e of [-1, 1]) {
    if (Math.abs(Math.asin((e * 0.275) / 0.74) + way) > 1.2) continue;
    c.tint(...on(e * 0.28 + way * 0.06, 0.102), s * 0.05, s * 0.062, [44, 42, 78]);
    ink(c, [on(e * 0.08, 0.3 - stern * 0.05), on(e * 0.25, 0.385), on(e * 0.5, 0.29 + stern * 0.03)], s * 0.032);
    ink(c, [on(e * 0.11, 0.075), on(e * 0.2, 0.155), on(e * 0.33, 0.168), on(e * 0.48, 0.09)], s * 0.026);
    ink(c, [on(e * 0.15, 0.06), on(e * 0.28, 0.03), on(e * 0.42, 0.075)], s * 0.012);
  }
  ink(c, [on(k * 0.06, 0.24), on(k * 0.05, 0.02), on(k * 0.1, -0.15), on(k * 0.07, -0.235), on(-k * 0.02, -0.25), on(-k * 0.08, -0.215)], s * 0.016);
  ink(c, [on(-0.16, -0.425 + smile * 0.05), on(-0.05, -0.42), on(0, -0.437), on(0.05, -0.42), on(0.16, -0.425 + smile * 0.05)], s * 0.019);
  ink(c, [on(-0.07, -0.53), on(0, -0.545), on(0.07, -0.53)], s * 0.012);
  return on;
}
type On = ReturnType<typeof face>;
/** A beard of fine strokes, \`long\` in heads, and a moustache. */
function beard(c: Clay, on: On, s: number, long: number, tone: Tone, z = 0.1) {
  const root = (t: number) => on((t - 0.5) * 1.24, -0.2 - 0.42 * Math.sin(Math.PI * t) ** 0.7), tip = (t: number, r = 0.5): Spot => { const [a, b] = root(t), [m, n] = on(0, -1); return [a + (m - a) * 0.35 + (r - 0.5) * 0.05 * s, Math.min(b - 0.1 * s, b + (n - b) * 0.55 - long * s * Math.sin(Math.PI * (0.12 + t * 0.76)) ** 1.5)]; }, via = (t: number): Spot => { const [[a, b], [m, n]] = [root(t), tip(t)]; return [a * 0.62 + m * 0.38, b * 0.45 + n * 0.55]; };
  c.strands(44, root, via, tip, z, s * 0.05, { tone });
  for (let i = 0; i < 30; i++) { const t = (i + 0.5) / 30; ink(c, [root(t), via(t), tip(t, noise(i * 3.1, 7))], s * 0.011); }
  for (const e of [-1, 1]) { c.strands(7, t => on(e * 0.02, -0.3 - t * 0.05), () => on(e * 0.14, -0.315), t => on(e * 0.3, -0.42 - t * 0.05), z + 0.02, s * 0.03, { tone }); for (const d of [0, 0.03, 0.06]) ink(c, [on(e * 0.02, -0.3 - d), on(e * 0.15, -0.32 - d), on(e * 0.31, -0.45 - d * 0.5)], s * 0.013); }
}
/** Cloth wound about a head, its turns meeting over the brow on the side where it looks. */
function turban(c: Clay, x: number, y: number, s: number, way: number, { tone = MILK, cap }: { tone?: Tone; cap?: Tone } = {}) {
  const k = Math.sign(way) || 1, at = from(x, y, s, k);
  if (cap) { cloth(c, [at(-0.5, 1.2), at(-0.36, 1.56), at(0, 1.72), at(0.36, 1.56), at(0.5, 1.2), at(0, 1.1)], 0.08, 0.05, cap); for (const a of [-0.2, 0, 0.2]) ink(c, [at(a * 1.5, 1.3), at(a, 1.56), at(0, 1.72)]); }
  cloth(c, [at(-0.76, 0.34), at(-1.0, 0.6), at(-1.02, 0.95), at(-0.72, 1.28), at(-0.2, 1.44), at(0.3, 1.4), at(0.74, 1.2), at(0.96, 0.88), at(0.9, 0.56), at(0.74, 0.44), at(0.34, 0.6), at(-0.2, 0.6)], 0.14, 0.06, tone, 0.07);
  for (const line of [[[0.42, 0.6], [-0.1, 0.78], [-0.9, 0.62]], [[0.48, 0.62], [-0.05, 0.96], [-1.0, 0.86]], [[0.52, 0.64], [0.05, 1.16], [-0.9, 1.1]], [[0.56, 0.66], [0.25, 1.28], [-0.45, 1.38]], [[0.6, 0.64], [0.62, 0.95], [0.4, 1.36]], [[0.62, 0.6], [0.82, 0.8], [0.8, 1.14]], [[0.66, 0.56], [0.84, 0.64], [0.94, 0.8]]] as Spot[][]) ink(c, line.map(([a, b]) => at(a, b)));
}
/** Somebody from the shoulders down, in a robe open over a shirt. */
function robe(c: Clay, x: number, y: number, s: number, tone: Tone, { wide = 1, shirt = MILK, z = -0.1 }: { wide?: number; shirt?: Tone; z?: number } = {}) {
  const at = from(x, y, s), side: Spot[] = [[0.3, -1.05], [0.56, -1.36], [1.12, -1.62], [1.74, -2.02], [2.06, -2.8], [2.16, -4.0], [2.3, -5.4], [2.36, -7]].map(([a, b]) => [a > 0.5 ? a * wide : a, b]), all = [...side, ...[...side].reverse().map(([a, b]): Spot => [-a, b])];
  cloth(c, all.map(([a, b]) => at(a, b)), z, 0.11, tone, 0.16);
  c.limb([[...at(0, -0.5), z + 0.13, 0.37 * s * wide], [...at(0, -1.7), z + 0.11, 0.42 * s * wide]], { tone: FLESH, blend: 0.01 });
  cloth(c, [at(-0.5, -1.3), at(0, -1.62), at(0.5, -1.3), at(0.3, -2.0), at(0, -2.9), at(-0.3, -2.0)], z + 0.115, 0.03, shirt, 0.03);
  ink(c, [at(0, -2.9), at(-0.05, -4.4), at(0.02, -6.6)], 0.005);
  for (const e of [1, -1]) {
    ink(c, [at(e * 0.56, -1.3), at(e * 0.4, -2.0), at(0, -2.95)], 0.006);
    ink(c, [at(e * 0.76, -1.46), at(e * 0.62, -2.1), at(e * 0.16, -3.05), at(e * 0.14, -4.6), at(e * 0.2, -6.6)], 0.0045);
    // Folds run from the shoulder and the waist.
    for (const line of [[[1.0, -2.4], [0.86, -3.3], [0.9, -4.3]], [[1.3, -2.7], [1.16, -3.8], [1.26, -5.2]], [[0.6, -3.6], [0.66, -4.6], [0.52, -5.8]]] as Spot[][]) ink(c, line.map(([a, b]) => at(e * a * wide, b)));
  }
  return at;
}
/** From a shoulder over the elbow to a hand that points where \`turn\` says; the sleeve folds at the elbow. */
function arm(c: Clay, a: Spot, b: Spot, to: Spot, s: number, tone: Tone, turn: number, thumb: 1 | -1, { bent = 0.2, z = 0.12, cuff = LIME, full = 1 }: { bent?: number; z?: number; cuff?: Tone; /** Width of the sleeve. */ full?: number } = {}) {
  c.hand(to[0], to[1], z + 0.05, s * 0.6, turn, thumb, bent, { tone: FLESH });
  const end: Spot = [to[0] + Math.cos(turn) * s * 0.06, to[1] + Math.sin(turn) * s * 0.06], path: [number, number, number, number][] = [[...a, z - 0.1, s * 0.54 * full], [(a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3, z - 0.06, s * 0.55 * full], [...b, z, s * 0.48 * full], [(b[0] + end[0]) / 2, (b[1] + end[1]) / 2, z + 0.03, s * 0.42 * full], [...end, z + 0.05, s * 0.34]];
  c.limb(path, { tone, blend: 0.004 });
  const way = Math.sign((b[0] - a[0]) * (end[1] - b[1]) - (b[1] - a[1]) * (end[0] - b[0])) || 1, cross = (t: number, from_: number, to_: number, slip: number): Spot[] => { const i = Math.min(3, Math.floor(t)), f = t - i, [p, q] = [path[i], path[i + 1]], long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, [dx, dy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long], r = p[3] + (q[3] - p[3]) * f, [x, y] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; return [0, 0.5, 1].map(u => { const k = from_ + (to_ - from_) * u, m = slip * r * (u - 0.5 + 0.5 * Math.sin(Math.PI * u)); return [x - dy * way * r * k + dx * m, y + dx * way * r * k + dy * m]; }); };
  for (const [t, p, q, slip] of [[1.15, 0.9, -0.3, -0.9], [1.55, 0.95, -0.55, -0.5], [1.95, 0.95, -0.2, 0.1], [2.3, 0.95, -0.5, 0.6], [2.75, 0.9, 0, 0.8], [0.55, -0.9, 0.1, 0.7], [0.9, -0.95, -0.1, 0.5]]) ink(c, cross(t, p, q, slip));
  // The cuff.
  const hem: [number, number, number, number][] = [3.5, 3.95].map(t => { const [, m] = cross(t, 0.5, -0.5, 0); return [m[0], m[1], z + 0.055, s * (t > 3.9 ? 0.36 : 0.41) * (t > 3.9 ? 1 : 0.5 + full * 0.5)]; });
  c.limb(hem, { tone: cuff, blend: 0.002 });
  for (const t of [3.3, 3.62, 3.9]) ink(c, cross(t, 0.95, -0.95, 0.25), 0.0045);
}
/** Hair parted in the middle and drawn back to the ears. */
function tresses(c: Clay, x: number, y: number, s: number, way: number, tone: Tone, lean = 0) {
  const k = Math.sign(way) || 1, [p, q] = [Math.cos(lean), Math.sin(lean)], at = (a: number, b: number): Spot => [x + (a * k * p - b * q) * s, y + (a * k * q + b * p) * s];
  for (const line of [[[0.2, 0.98], [-0.35, 0.96], [-0.74, 0.62], [-0.86, 0.1], [-0.74, -0.34], [-0.6, -0.1], [-0.52, 0.28], [-0.24, 0.6], [0.16, 0.72]], [[0.14, 0.98], [0.5, 0.86], [0.72, 0.5], [0.76, 0.06], [0.68, 0.22], [0.5, 0.52], [0.18, 0.72]]] as Spot[][]) cloth(c, line.map(([a, b]) => at(a, b)), 0.13, 0.04, tone, 0.05);
  for (const line of [[[0.14, 0.86], [-0.3, 0.8], [-0.62, 0.4], [-0.72, -0.1]], [[0.12, 0.92], [-0.36, 0.88], [-0.7, 0.5], [-0.8, 0.02]], [[0.16, 0.8], [-0.24, 0.72], [-0.56, 0.32], [-0.66, -0.16]], [[0.2, 0.86], [0.5, 0.7], [0.7, 0.32]], [[0.18, 0.92], [0.54, 0.78], [0.74, 0.42]]] as Spot[][]) ink(c, line.map(([a, b]) => at(a, b)), 0.0032, [40, 40, 92]);
}
/** A plait that falls through places. */
function plait(c: Clay, path: [number, number, number][], r: number, tone: Tone) {
  c.limb(path.map(([a, b, z]) => [a, b, z, r]), { tone, blend: 0.002 });
  const line = soft(path.map(([a, b]): Spot => [a, b]), false, 8);
  for (let i = 1, run = 0; i < line.length; i++) { const [p, q] = [line[i - 1], line[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]); run += long; if (run < r * 1.25) continue; run = 0; const [dx, dy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]; for (const e of [1, -1]) ink(c, [[q[0] - dy * r * 0.95 * e - dx * r, q[1] + dx * r * 0.95 * e - dy * r], [q[0] - dy * r * 0.3 * e, q[1] + dx * r * 0.3 * e], [q[0] + dx * r * 0.5, q[1] + dy * r * 0.5]], 0.0036, [34, 34, 84]); }
}
const plume = (t: Tiles, x: number, y: number, size: number, lean: number) => { for (const a of [lean - 0.2, lean + 0.16]) t.at(x, y, a, u => { u.piece(leaf(size, size * 0.24, size * 0.26), MILKY, 0.72, { to: size, rim: LINE, wide: 0.005 }); for (let i = 1; i < 7; i++) scratch(u, [[size * i * 0.13, size * 0.02 * i], [size * (i * 0.13 + 0.1), size * (0.16 + 0.01 * i)]], 0.003); }); return t.ball(x, y, size * 0.1, NIGHTLY, 0.9).ball(x, y, size * 0.05, LIMY, 1); };
/** A crown of five leaves, its lower edge from one place to another. */
const crown = (t: Tiles, [x0, y0]: Spot, [x1, y1]: Spot, high: number) => { const turn = Math.atan2(y1 - y0, x1 - x0), long = Math.hypot(x1 - x0, y1 - y0); t.at(x0, y0, turn, u => { for (let i = 0; i < 5; i++) u.at((i + 0.5) * (long / 5), high * 0.3, Math.PI / 2, v => v.piece(petal(high * (i === 2 ? 0.95 : 0.7), (long / 5) * 0.95), LIMY, 0.95, { to: high, rim: LINE, wide: 0.005 }).ball(high * 0.28, 0, 0.011, NIGHTLY, 1)); u.piece(c => { c.moveTo(0, 0); c.quadraticCurveTo(long / 2, -high * 0.16, long, 0); c.lineTo(long * 1.02, high * 0.36); c.quadraticCurveTo(long / 2, high * 0.2, -long * 0.02, high * 0.36); c.closePath(); }, LIMY, 0.95, { from: 0, to: long, rim: LINE, wide: 0.006 }); for (let i = 0; i < 7; i++) u.ball(long * (0.08 + i * 0.14), high * 0.13 - Math.sin((i / 6) * Math.PI) * high * 0.07, 0.008, MILKY, 1); }); };
/** Beads on a soft line. */
const beads = (t: Tiles, line: Spot[], size = 0.01, glaze = LIMY, other = glaze) => { const p = soft(line, false, 24); let run = 0, n = 0; t.ball(...p[0], size, glaze, 0.95); for (let i = 1; i < p.length; i++) { run += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (run > size * 2.1) { run = 0; t.ball(...p[i], size, ++n % 2 ? other : glaze, 0.95); } } };
/** A small flower woven into cloth. */
const woven = (t: Tiles, places: Spot[], size = 0.018, glaze = LIMY) => places.forEach(([x, y], k) => t.at(x, y, k, u => { for (let i = 0; i < 5; i++) u.at(0, 0, (i * Math.PI) / 2.5, v => v.piece(petal(size, size * 0.6), glaze, 0.72, { to: size, wide: 0.0022 })); u.ball(0, 0, size * 0.24, NIGHTLY, 0.8); }));
/** Lattice of stars on a wall, between two places. */
const lattice = (t: Tiles, x0: number, y0: number, x1: number, y1: number, pitch = 0.12) => { t.c.save(); t.c.beginPath(); t.c.rect(x0, y0, x1 - x0, y1 - y0); t.c.clip(); plain(t, x0, y0, x1, y1, [css(WATER, 0.84), css(WATER, 0.9)], 0.24); for (let y = y0; y < y1 + pitch; y += pitch) for (let x = x0; x < x1 + pitch; x += pitch) for (const turn of [0, Math.PI / 4]) t.at(x, y, turn, u => u.line(box(-pitch * 0.31, -pitch * 0.31, pitch * 0.31, pitch * 0.31), LINE, 0.005, 0.2)); t.c.restore(); };
const bowl = (t: Tiles, x: number, y: number, size: number) => { t.piece(c => { c.moveTo(x - size, y + size * 0.5); c.lineTo(x + size, y + size * 0.5); c.bezierCurveTo(x + size * 0.95, y - size * 0.4, x + size * 0.5, y - size * 0.55, x + size * 0.28, y - size * 0.62); c.lineTo(x + size * 0.34, y - size * 0.95); c.lineTo(x - size * 0.34, y - size * 0.95); c.lineTo(x - size * 0.28, y - size * 0.62); c.bezierCurveTo(x - size * 0.5, y - size * 0.55, x - size * 0.95, y - size * 0.4, x - size, y + size * 0.5); c.closePath(); }, LIMY, 0.95, { from: x - size, to: x + size, rim: LINE, wide: 0.006 }); scratch(t, [[x - size * 0.94, y + size * 0.25], [x + size * 0.94, y + size * 0.25]], 0.005); for (let i = -3; i <= 3; i++) t.ball(x + i * size * 0.25, y + size * 0.05, size * 0.07, NIGHTLY, 1); };
/** A cloth over a low table, with fruit in a dish, a jug and a box on it. */
const table = (t: Tiles, y: number, half: number) => {
  t.piece(c => { c.moveTo(-half, y); c.lineTo(half, y); c.bezierCurveTo(half * 1.1, y - 0.16, half * 1.3, y - 0.34, half * 1.5, y - 0.8); c.lineTo(-half * 1.5, y - 0.8); c.bezierCurveTo(-half * 1.3, y - 0.34, -half * 1.1, y - 0.16, -half, y); c.closePath(); }, [css(WATER), css(MILK)], 0.66, { from: -half * 1.3, to: half * 1.3, rim: LINE, wide: 0.008 });
  // Scallops hang along its hem one under another, a ribbon winds between them.
  for (const [low, n, glaze] of [[0.03, 7, LIMY], [0.1, 9, WATERY]] as [number, number, Glaze][]) for (let i = 0; i < n; i++) { const w = (half * (2 + low)) / n, x = -half * (1 + low / 2) + (i + 0.5) * w; t.piece(c => { c.moveTo(x - w / 2, y - low + 0.02); c.quadraticCurveTo(x - w * 0.45, y - low - 0.05, x, y - low - 0.06); c.quadraticCurveTo(x + w * 0.45, y - low - 0.05, x + w / 2, y - low + 0.02); }, glaze, 0.72, { from: x - w / 2, to: x + w / 2, rim: LINE, wide: 0.005 }); t.ball(x, y - low - 0.024, 0.009, NIGHTLY, 0.9); }
  for (const e of [1, -1]) { t.stem(Array.from({ length: 24 }, (_, i): [number, number, number] => { const q = i / 23; return [e * q * half * 1.16, y - 0.25 + Math.sin(q * 9.4) * 0.035 - q * 0.05, 0.011]; }), LIMY, 0.76); for (let i = 0; i < 4; i++) t.at(e * half * (0.17 + i * 0.3), y - 0.33 - i * 0.012, Math.PI / 2, u => u.piece(petal(0.05, 0.034), WATERY, 0.75, { to: 0.05, rim: LINE, wide: 0.004 })); }
  trim(t, -half, y - 0.012, half, y - 0.012, MILKY, 0.009);
  for (let i = 0; i < 9; i++) t.ball(-0.235 + (i % 5) * 0.056 + (i > 4 ? 0.028 : 0), y + 0.115 + (i > 4 ? 0.046 : 0), 0.033, i % 3 ? LIMY : NIGHTLY, 0.9);
  t.piece(c => { c.moveTo(-0.3, y + 0.11); c.lineTo(0.06, y + 0.11); c.bezierCurveTo(0.03, y + 0.05, -0.02, y + 0.035, -0.06, y + 0.03); c.lineTo(-0.04, y); c.lineTo(-0.2, y); c.lineTo(-0.18, y + 0.03); c.bezierCurveTo(-0.22, y + 0.035, -0.27, y + 0.05, -0.3, y + 0.11); c.closePath(); }, MILKY, 0.85, { from: -0.3, to: 0.06, rim: LINE, wide: 0.006 });
  for (let i = 0; i < 6; i++) t.ball(-0.25 + i * 0.052, y + 0.075 - Math.sin((i / 5) * Math.PI) * 0.014, 0.008, NIGHTLY, 1);
  t.piece(c => { c.moveTo(0.14, y); c.bezierCurveTo(0.08, y + 0.08, 0.16, y + 0.13, 0.19, y + 0.19); c.lineTo(0.18, y + 0.33); c.lineTo(0.25, y + 0.33); c.lineTo(0.24, y + 0.19); c.bezierCurveTo(0.27, y + 0.13, 0.35, y + 0.08, 0.29, y); c.closePath(); }, LIMY, 0.9, { from: 0.1, to: 0.34, rim: LINE, wide: 0.007 });
  for (const [h, w] of [[0.05, 0.088], [0.1, 0.07], [0.2, 0.03], [0.26, 0.032]]) scratch(t, [[0.215 - w, y + h], [0.215, y + h - 0.008], [0.215 + w, y + h]], 0.004);
};
const curtain = (t: Tiles, x0: number, x1: number, y1 = 1, y0 = -0.5) => { plain(t, x0, y0, x1, y1, [css(MILK, 0.86), css(MILK, 0.96)], 0.42); const n = Math.round((x1 - x0) / 0.055); for (let i = 1; i < n; i++) scratch(t, [[x0 + ((x1 - x0) * i) / n, y1], [x0 + ((x1 - x0) * i) / n, y0]], 0.004); };

const SCENES: Scene[] = [
  // Saddi Iskandariy: the ruler and the builder over the model of a city.
  {
    back: t => { plain(t, -1.1, -1.1, 1.1, 1.1, [css(WATER, 1.06), css(WATER, 1.12)], 0.3); for (const s of [1, -1]) { curtain(t, Math.min(s * 0.2, s * 0.6), Math.max(s * 0.2, s * 0.6)); trim(t, s * 0.2, 1, s * 0.2, -0.4, MILKY, 0.011); trim(t, s * 0.6, 1, s * 0.6, -0.4, MILKY, 0.011); for (let y = -0.4; y < 0.9; y += 0.115) t.at(s * 0.78, y, 0.785, u => u.piece(box(-0.026, -0.026, 0.026, 0.026), LIMY, 0.5, { from: -0.03, to: 0.03, rim: LINE, wide: 0.005 })); for (const x of [0.71, 0.85]) scratch(t, [[s * x, 1], [s * x, -0.5]], 0.005); } },
    clay: c => {
      const at = robe(c, 0.47, 0.3, 0.165, MAUVE, { shirt: LIME, z: -0.14 });
      arm(c, at(1.72, -2.35), at(1.5, -4.5), at(-0.55, -3.3), 0.165, MAUVE, 2.55, 1, { bent: 0.45 });
      const on = face(c, 0.47, 0.3, 0.18, -0.42, { stern: 0.55, smile: 0.1, age: 0.3 });
      beard(c, on, 0.18, 0.16, SHADE);
      turban(c, 0.47, 0.3, 0.18, -0.42);
      const to = robe(c, -0.49, 0.22, 0.16, SAND, { shirt: MILK, z: -0.16 });
      arm(c, to(-1.7, -2.35), to(-1.55, -4.3), to(0.35, -3.9), 0.16, SAND, 0.35, -1, { bent: 0.2 });
      const ob = face(c, -0.49, 0.22, 0.175, 0.5, { stern: 0.15, smile: 0.15, age: 0.9 });
      beard(c, ob, 0.175, 0.7, MILK);
      turban(c, -0.49, 0.22, 0.175, 0.5, { cap: LIME });
    },
    front: t => {
      crown(t, [0.33, 0.43], [0.6, 0.45], 0.13);
      plume(t, 0.44, 0.58, 0.28, 1.35);
      beads(t, [[0.38, 0.04], [0.4, -0.06], [0.47, -0.19]], 0.011, LIMY);
      beads(t, [[0.56, 0.04], [0.54, -0.06], [0.47, -0.19]], 0.011, LIMY);
      for (const e of [1, -1]) beads(t, [[0.47 + e * 0.2, 0.01], [0.47 + e * 0.3, -0.05], [0.47 + e * 0.345, -0.2]], 0.008, MILKY, LIMY);
      // A plan in the hand of the builder.
      slab(t, [[-0.4, -0.44], [-0.13, -0.38], [-0.17, 0.02], [-0.44, -0.04]], MILKY, 0.9, 0.007);
      t.at(-0.4, -0.44, 0.1, u => { u.line(box(0.035, 0.035, 0.235, 0.36), NIGHTLY, 0.004, 0.3); for (const [x0, y0, x1, y1] of [[0.07, 0.07, 0.2, 0.07], [0.07, 0.07, 0.07, 0.2], [0.07, 0.2, 0.1, 0.24], [0.1, 0.24, 0.17, 0.24], [0.17, 0.24, 0.2, 0.2], [0.2, 0.2, 0.2, 0.07], [0.07, 0.135, 0.2, 0.135], [0.135, 0.07, 0.135, 0.24]]) scratch(u, [[x0, y0], [x1, y1]], 0.004, NIGHTLY); u.line(round(0.135, 0.3, 0.03), NIGHTLY, 0.004, 0.3); });
      // The city: a gate, domes, a tower, walls with merlons all round.
      slab(t, [[0.1, -0.44], [0.1, 0.0], [0.145, 0.04], [0.19, 0.0], [0.19, -0.44]], MILKY, 0.78, 0.006);
      for (const y of [-0.04, -0.1]) scratch(t, [[0.1, y], [0.19, y]], 0.004);
      for (const [x, y, r] of [[-0.24, -0.26, 0.07], [0.29, -0.24, 0.065]]) { t.piece(c => { c.moveTo(x - r, y); c.bezierCurveTo(x - r * 1.2, y + r * 0.9, x - r * 0.3, y + r * 1.25, x, y + r * 1.7); c.bezierCurveTo(x + r * 0.3, y + r * 1.25, x + r * 1.2, y + r * 0.9, x + r, y); c.closePath(); }, WATERY, 0.8, { from: x - r, to: x + r, rim: LINE, wide: 0.006 }); for (const k of [-0.5, 0, 0.5]) scratch(t, [[x + k * r * 1.2, y], [x + k * r * 1.1, y + r * 0.8], [x, y + r * 1.6]], 0.0035); slab(t, [[x - r, y], [x + r, y], [x + r, y - 0.24], [x - r, y - 0.24]], MILKY, 0.76, 0.006); scratch(t, [[x - r, y - 0.03], [x + r, y - 0.03]], 0.004); }
      slab(t, [[-0.15, -0.62], [-0.15, -0.1], [0.08, -0.1], [0.08, -0.62]], MILKY, 0.86, 0.007);
      t.line(box(-0.125, -0.62, 0.055, -0.125), LINE, 0.004, 0.3);
      t.piece(c => { c.moveTo(-0.1, -0.62); c.lineTo(-0.1, -0.32); c.quadraticCurveTo(-0.095, -0.22, -0.035, -0.17); c.quadraticCurveTo(0.025, -0.22, 0.03, -0.32); c.lineTo(0.03, -0.62); c.closePath(); }, WATERY, 0.66, { from: -0.1, to: 0.03, rim: NIGHTLY, wide: 0.009 });
      for (const [x0, x1, y] of [[-0.42, -0.15, -0.36], [0.08, 0.42, -0.38]]) { slab(t, [[x0, -0.66], [x0, y], [x1, y], [x1, -0.66]], MILKY, 0.8, 0.007); scratch(t, [[x0, y - 0.03], [x1, y - 0.03]], 0.004); for (let x = x0 + 0.03; x < x1 - 0.05; x += 0.08) t.piece(c => { c.moveTo(x, -0.62); c.lineTo(x, y - 0.12); c.quadraticCurveTo(x + 0.026, y - 0.05, x + 0.052, y - 0.12); c.lineTo(x + 0.052, -0.62); c.closePath(); }, WATERY, 0.68, { from: x, to: x + 0.05, rim: LINE, wide: 0.005 }); }
      const wall = (points: Spot[]) => { const low = [...points].reverse().map(([x, y]): Spot => [x, y - 0.17]); slab(t, [...points, ...low], MILKY, 0.95, 0.007); points.slice(1).forEach(([x1, y1], i) => { const [x0, y0] = points[i], n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.07); for (let k = 0; k < n; k++) { const q = (u: number, v: number): Spot => [x0 + ((x1 - x0) * (k + u)) / n, y0 + ((y1 - y0) * (k + u)) / n + v]; slab(t, [q(0.18, -0.01), q(0.18, 0.04), q(0.5, 0.066), q(0.82, 0.04), q(0.82, -0.01)], MILKY, 0.95, 0.005); } for (const d of [0.04, 0.066]) scratch(t, [[x0, y0 - d], [x1, y1 - d]], 0.004); }); };
      plain(t, -1.1, -1.1, 1.1, -0.8, [css(WATER, 0.96), css(WATER, 1.04)], 0.5);
      wall([[-1.02, -0.42], [-0.68, -0.5], [-0.42, -0.66], [0.42, -0.66], [0.68, -0.5], [1.02, -0.42]]);
      for (const y of [-0.855, -0.9]) { trim(t, -0.44, y, 0.44, y, WATERY, 0.009); for (const s of [1, -1]) trim(t, s * 0.44, y, s * 0.74, y + 0.18, WATERY, 0.009); }
    },
  },
  // Sab'ai sayyor: the king listens to a harp; seven planets go round over them.
  {
    back: t => { lattice(t, -1, -0.6, -0.5, 1); lattice(t, 0.5, -0.6, 1, 1); curtain(t, -0.5, 0.5); for (const x of [-0.5, 0.5]) trim(t, x, 1, x, -0.5, MILKY, 0.012); for (let i = 0; i < 7; i++) { const a = 0.62 + i * 0.318; t.at(Math.cos(a) * 0.84, Math.sin(a) * 0.84, a, u => { for (let k = 0; k < 8; k++) u.at(0, 0, (k * Math.PI) / 4, v => v.piece(petal(0.055, 0.026), LIMY, 0.6, { to: 0.055, rim: LINE, wide: 0.004 })); u.ball(0, 0, 0.018, NIGHTLY, 0.85); }); } },
    clay: c => {
      const at = robe(c, -0.5, 0.24, 0.165, WATER, { shirt: LIME, z: -0.14 });
      arm(c, at(-1.72, -2.35), at(-2.05, -4.4), at(0.1, -5.15), 0.165, MILK, 0.1, 1, { bent: 0.15 });
      arm(c, at(1.66, -2.4), at(2.1, -4.25), at(2.0, -2.35), 0.16, MILK, 1.7, -1, { bent: 0.6, z: 0.16 });
      const on = face(c, -0.5, 0.24, 0.18, 0.45, { stern: 0.35, smile: 0.35, age: 0.15 });
      for (const e of [-1, 1]) for (const d of [0, 0.03, 0.06]) ink(c, [on(e * 0.02, -0.31 - d * 0.6), on(e * 0.17, -0.35 - d), on(e * 0.34, -0.3 - d * 0.5), on(e * 0.42, -0.2)], 0.0034, NIGHT);
      turban(c, -0.5, 0.24, 0.18, 0.45);
      // The harp stands between them, its strings behind her hands.
      c.limb([[0.3, -0.52, 0.02, 0.026], [0.33, -0.2, 0.02, 0.036], [0.32, 0.18, 0.02, 0.036], [0.24, 0.44, 0.02, 0.032], [0.08, 0.62, 0.02, 0.028], [-0.08, 0.62, 0.02, 0.024], [-0.14, 0.52, 0.02, 0.02]], { tone: LIME, blend: 0.004 });
      c.limb([[0.02, -0.5, 0.02, 0.022], [0.32, -0.52, 0.02, 0.026]], { tone: LIME, blend: 0.004 });
      for (let i = 0; i < 13; i++) { const q = i / 12; c.limb([[0.045 + q * 0.24, -0.48, -0.1, 0.002], [-0.06 + q * 0.34, 0.59 - q * q * 0.34, -0.1, 0.002]], { tone: SHADE, blend: 0 }); }
      for (const [a, b] of [[0.315, -0.36], [0.33, -0.1], [0.33, 0.1], [0.29, 0.32], [0.17, 0.54], [0, 0.635]]) ink(c, [[a - 0.03, b - 0.012], [a, b + 0.008], [a + 0.03, b - 0.012]], 0.004);
      const to = robe(c, 0.6, 0.18, 0.15, MILK, { shirt: LIME, wide: 0.84, z: -0.12 });
      arm(c, to(1.35, -2.45), to(1.0, -4.5), to(-2.2, -3.6), 0.14, MILK, 2.85, -1, { bent: 0.25, z: 0.14, full: 0.9 });
      arm(c, to(-1.3, -2.4), to(-1.75, -4.0), to(-3.0, -2.35), 0.14, MILK, 2.5, 1, { bent: 0.2, z: 0.18, full: 0.9 });
      face(c, 0.58, 0.19, 0.165, -0.5, { lean: 0.08, smile: 0.4, age: 0, wide: 0.9 });
      tresses(c, 0.58, 0.19, 0.165, -0.5, NIGHT, 0.08);
      plait(c, [[0.71, 0.14, 0.02], [0.78, -0.1, 0.05], [0.84, -0.4, 0.06], [0.8, -0.66, 0.04]], 0.036, NIGHT);
    },
    front: t => {
      plume(t, -0.42, 0.44, 0.24, 1.5);
      beads(t, [[-0.62, 0.43], [-0.5, 0.38], [-0.36, 0.4]], 0.011, LIMY, NIGHTLY);
      for (const e of [1, -1]) beads(t, [[-0.5 + e * 0.1, 0.0], [-0.5 + e * 0.07, -0.1], [-0.5, -0.25]], 0.01, LIMY);
      for (const e of [1, -1]) beads(t, [[-0.5 + e * 0.17, -0.03], [-0.5 + e * 0.28, -0.1], [-0.5 + e * 0.34, -0.23]], 0.008, MILKY, LIMY);
      woven(t, [[-0.66, -0.24], [-0.62, -0.42], [-0.38, -0.36], [-0.4, -0.52], [-0.7, -0.64]], 0.02);
      bowl(t, -0.17, 0.02, 0.075);
      crown(t, [0.46, 0.33], [0.68, 0.35], 0.1);
      beads(t, [[0.5, -0.03], [0.55, -0.12], [0.62, -0.13], [0.68, -0.04]], 0.01, LIMY, NIGHTLY);
      beads(t, [[0.48, -0.06], [0.54, -0.2], [0.63, -0.21], [0.71, -0.07]], 0.008, MILKY);
      woven(t, [[0.6, -0.34], [0.7, -0.5], [0.58, -0.56], [0.72, -0.7]], 0.018, WATERY);
      // A tassel on the head of the harp.
      t.stem([[-0.14, 0.5, 0.008], [-0.14, 0.42, 0.006]], LIMY, 0.9).at(-0.14, 0.43, -Math.PI / 2, u => u.piece(petal(0.14, 0.05), MILKY, 0.9, { to: 0.14, rim: LINE, wide: 0.005 }));
      table(t, -0.6, 0.5);
    },
  },
  // Farhod va Shirin: at a window behind which the mountain stands that he is to cut through.
  {
    back: t => {
      plain(t, -1.1, -1.1, 1.1, 1.1, [css(WATER, 1.04), css(WATER, 1.1)], 0.3);
      for (const s of [1, -1]) { plain(t, Math.min(s * 0.4, s * 1.05), -0.5, Math.max(s * 0.4, s * 1.05), 1, [css(LIME, 0.96), css(LIME, 1.02)], 0.42); for (let i = 0; i < 28; i++) woven(t, [[s * (0.48 + (i % 4) * 0.13 + (Math.floor(i / 4) % 2) * 0.065), -0.35 + Math.floor(i / 4) * 0.19]], 0.02, WATERY); trim(t, s * 0.4, 1, s * 0.4, -0.5, MILKY, 0.012); scratch(t, [[s * 0.44, 1], [s * 0.44, -0.5]], 0.005); }
      t.piece(c => { c.moveTo(-0.35, -0.6); c.lineTo(-0.35, 0.48); c.quadraticCurveTo(-0.31, 0.74, 0, 0.93); c.quadraticCurveTo(0.31, 0.74, 0.35, 0.48); c.lineTo(0.35, -0.6); c.closePath(); }, [css(MILK, 0.92), css(MILK, 1)], 0.34, { from: -0.34, to: 0.34, rim: LINE, wide: 0.008 });
      t.piece(c => { c.moveTo(-0.29, -0.6); c.lineTo(-0.29, 0.46); c.quadraticCurveTo(-0.25, 0.68, 0, 0.84); c.quadraticCurveTo(0.25, 0.68, 0.29, 0.46); c.lineTo(0.29, -0.6); c.closePath(); }, WATERY, 0.24, { from: -0.3, to: 0.3, rim: LINE, wide: 0.008 });
      for (const [x, y, w, h] of [[0.15, -0.3, 0.14, 0.66], [-0.17, -0.3, 0.12, 0.5], [-0.01, -0.3, 0.17, 0.92]]) { slab(t, [[x - w, y], [x - w * 0.7, y + h * 0.5], [x - w * 0.34, y + h * 0.62], [x - w * 0.12, y + h], [x + w * 0.1, y + h * 0.93], [x + w * 0.38, y + h * 0.58], [x + w * 0.72, y + h * 0.42], [x + w, y]], [css(WATER, 0.98), css(MILK, 1)], 0.4, 0.006); for (const q of [-0.36, -0.12, 0.1, 0.34]) scratch(t, [[x + w * q, y + h * (0.84 - Math.abs(q))], [x + w * (q * 1.4 + 0.06), y + h * 0.42], [x + w * (q * 1.7 - 0.04), y + h * 0.06]], 0.0042); }
      // The water that he led through the rock.
      t.stem([[0.0, 0.34, 0.006], [-0.04, 0.16, 0.01], [0.03, 0.0, 0.015], [-0.03, -0.2, 0.022]], [css(SHADE, 1.1), css(MILK)], 0.5);
    },
    clay: c => {
      const at = robe(c, -0.52, 0.22, 0.15, MILK, { shirt: LIME, wide: 0.86, z: -0.14 });
      // A veil falls from her cap behind the shoulder.
      cloth(c, [[-0.62, 0.48], [-0.76, 0.34], [-0.82, 0.0], [-0.92, -0.4], [-0.9, -0.66], [-0.74, -0.68], [-0.7, -0.36], [-0.7, 0.0], [-0.64, 0.3]], 0.0, 0.05, MILK, 0.05);
      for (const d of [0, 0.03, 0.06]) ink(c, [[-0.69 - d * 0.3, 0.36], [-0.745 - d * 0.6, 0.0], [-0.79 - d, -0.36], [-0.79 - d, -0.64]]);
      arm(c, at(-1.35, -2.45), at(-1.15, -4.55), at(1.2, -4.5), 0.14, MILK, 0.25, 1, { bent: 0.15, full: 1.05 });
      arm(c, at(1.3, -2.4), at(1.75, -4.1), at(2.35, -2.2), 0.14, MILK, 1.35, -1, { bent: 0.55, z: 0.17, full: 1.05 });
      face(c, -0.5, 0.23, 0.165, 0.5, { lean: -0.12, smile: 0.45, age: 0, wide: 0.9 });
      tresses(c, -0.5, 0.23, 0.165, 0.5, NIGHT, -0.12);
      plait(c, [[-0.64, 0.14, 0.05], [-0.68, -0.1, 0.1], [-0.65, -0.4, 0.1], [-0.68, -0.62, 0.08]], 0.03, NIGHT);
      const to = robe(c, 0.53, 0.26, 0.165, WATER, { shirt: MILK, z: -0.14 });
      // His pick, over the shoulder.
      c.limb([[0.9, -0.62, 0.05, 0.02], [0.8, 0.6, 0.05, 0.02]], { tone: SAND, blend: 0.003 });
      cloth(c, [[0.58, 0.5], [0.72, 0.64], [0.84, 0.67], [0.95, 0.6], [1.02, 0.46], [0.92, 0.56], [0.82, 0.6], [0.72, 0.57]], 0.08, 0.03, SHADE, 0.03);
      arm(c, to(1.7, -2.35), to(1.95, -4.3), to(2.05, -2.75), 0.16, LIME, 1.6, -1, { bent: 0.9, z: 0.16, cuff: MILK });
      arm(c, to(-1.66, -2.35), to(-1.7, -4.4), to(0.35, -3.5), 0.16, LIME, 0.5, 1, { bent: 0.25, z: 0.14, cuff: MILK });
      const on = face(c, 0.53, 0.26, 0.18, -0.55, { stern: 0.2, smile: 0.25, age: 0.05 });
      for (const e of [-1, 1]) for (const d of [0, 0.03]) ink(c, [on(e * 0.02, -0.315 - d), on(e * 0.15, -0.34 - d), on(e * 0.3, -0.39 - d)], 0.0032, NIGHT);
      turban(c, 0.53, 0.26, 0.18, -0.55);
    },
    front: t => {
      // Her cap, tall and set with stones.
      t.at(-0.49, 0.37, -0.12, u => { u.piece(c => { c.moveTo(-0.16, -0.02); c.quadraticCurveTo(0, -0.06, 0.15, -0.01); c.lineTo(0.17, 0.13); c.quadraticCurveTo(0.02, 0.17, -0.17, 0.12); c.closePath(); }, LIMY, 0.95, { from: -0.16, to: 0.16, rim: LINE, wide: 0.007 }); for (let i = 0; i < 6; i++) u.ball(-0.13 + i * 0.053, 0.055 - Math.sin((i / 5) * Math.PI) * 0.012, 0.017, NIGHTLY, 1).ball(-0.13 + i * 0.053, 0.055 - Math.sin((i / 5) * Math.PI) * 0.012, 0.007, MILKY, 1); beads(u, [[-0.165, 0.005], [0, -0.032], [0.15, 0.01]], 0.0095, MILKY); beads(u, [[-0.165, 0.105], [0, 0.135], [0.16, 0.11]], 0.008, MILKY, NIGHTLY); });
      plume(t, -0.46, 0.5, 0.2, 2.2);
      for (const [r, glaze] of [[0.07, LIMY], [0.11, MILKY], [0.155, LIMY]] as [number, Glaze][]) beads(t, [[-0.52 - 0.075, 0.02], [-0.52 - r * 0.7, 0.02 - r * 1.1], [-0.52, -r * 1.5], [-0.52 + r * 0.7, 0.02 - r * 1.1], [-0.52 + 0.075, 0.02]], 0.0095, glaze, r > 0.1 ? glaze : NIGHTLY);
      woven(t, [[-0.62, -0.3], [-0.45, -0.36], [-0.56, -0.44], [-0.6, -0.62], [-0.48, -0.6]], 0.02);
      plume(t, 0.6, 0.5, 0.18, 1.3);
      for (const e of [1, -1]) beads(t, [[0.53 + e * 0.09, 0.02], [0.53 + e * 0.065, -0.08], [0.53, -0.22]], 0.009, LIMY);
      woven(t, [[0.67, -0.28], [0.68, -0.44], [0.54, -0.56], [0.72, -0.62]], 0.022);
      bowl(t, -0.17, -0.06, 0.075);
      table(t, -0.58, 0.48);
    },
  },
  // Layli va Majnun: in the desert under the stars, the gazelle that is his only friend between them.
  {
    back: t => { t.piece(round(0, 0, 1.2), [css(WATER, 0.98), css(MILK, 0.98)], 0.24, { from: -1.9, to: 1.5, wide: 0.002 }); for (const [x, y, r] of [[-0.3, 0.72, 0.055], [-0.06, 0.58, 0.07], [0.16, 0.76, 0.06], [0.02, 0.87, 0.04], [-0.5, 0.62, 0.042], [0.34, 0.62, 0.045], [0.15, 0.46, 0.05]]) t.at(x, y, 0.3, u => { for (let k = 0; k < 6; k++) u.at(0, 0, (k * Math.PI) / 3, v => v.piece(petal(r, r * 0.55), LIMY, 0.55, { to: r, rim: LINE, wide: 0.005 })); u.ball(0, 0, r * 0.26, LIMY, 0.8); }); for (const s of [1, -1]) for (const [x, h, w] of [[0.94, 1.05, 0.13], [0.82, 0.74, 0.1], [1.02, 0.66, 0.12]]) { slab(t, [[s * (x - w), -0.5], [s * (x - w * 0.86), -0.5 + h * 0.7], [s * (x - w * 0.2), -0.5 + h], [s * (x + w * 0.5), -0.5 + h * 0.86], [s * (x + w), -0.5]], [css(WATER, 0.84), css(WATER, 1.02)], 0.4, 0.006); for (const q of [-0.5, -0.1, 0.3]) scratch(t, [[s * (x + w * q), -0.5 + h * (0.8 - Math.abs(q + 0.2) * 0.4)], [s * (x + w * q * 1.3), -0.2 + h * 0.2], [s * (x + w * q * 1.2), -0.5]], 0.004); } },
    clay: c => {
      // Hills like waves, grass on them.
      for (const [x, y, rx, ry, k] of [[-0.75, -0.95, 0.6, 0.42, 0.9], [0.8, -0.95, 0.62, 0.45, 0.94], [0, -1.02, 0.66, 0.44, 1], [-0.42, -1.1, 0.5, 0.36, 0.86], [0.44, -1.12, 0.52, 0.36, 0.84]] as const) { c.ball(x, y, -0.34 + k * 0.1, rx, ry, 0.2, 0, { tone: [WATER[0] * k, WATER[1] * k, WATER[2] * k * 0.92], blend: 0 }); for (const q of [-0.7, -0.45, -0.2, 0.05, 0.3, 0.55]) ink(c, [[x + rx * q, y + ry * Math.sqrt(1 - q * q) * 0.92], [x + rx * (q + 0.06), y + ry * 0.55], [x + rx * (q * 0.8), y + ry * 0.2]], 0.0036); }
      // She reaches out a hand.
      const at = robe(c, -0.5, 0.2, 0.15, MILK, { shirt: LIME, wide: 0.86, z: -0.14 });
      cloth(c, [[-0.5, 0.45], [-0.66, 0.4], [-0.76, 0.14], [-0.84, -0.24], [-0.92, -0.62], [-0.78, -0.78], [-0.68, -0.5], [-0.7, -0.1], [-0.66, 0.16], [-0.6, 0.36]], 0.06, 0.05, MILK, 0.05);
      for (const d of [0, 0.03, 0.065]) ink(c, [[-0.66 - d * 0.4, 0.34], [-0.725 - d * 0.5, 0.0], [-0.74 - d, -0.4], [-0.77 - d, -0.7]]);
      arm(c, at(-1.3, -2.45), at(-1.05, -4.5), at(1.0, -5.0), 0.14, MILK, -0.1, 1, { bent: 0.1 });
      arm(c, at(1.3, -2.4), at(1.85, -3.95), at(1.75, -1.75), 0.14, MILK, 1.25, -1, { bent: 0.1, z: 0.15 });
      face(c, -0.48, 0.22, 0.165, 0.55, { smile: 0.25, age: 0, wide: 0.9, lean: -0.05 });
      tresses(c, -0.48, 0.22, 0.165, 0.55, NIGHT, -0.05);
      // He sits in a cloak of furs, his hair and beard have not been cut for years.
      const DARK: Tone = [104, 110, 152];
      for (const e of [1, -1]) cloth(c, [[0.5 + e * 0.06, 0.4], [0.5 + e * 0.19, 0.34], [0.5 + e * 0.25, 0.1], [0.5 + e * 0.3, -0.18], [0.5 + e * 0.17, -0.2], [0.5 + e * 0.14, 0.05]], -0.02, 0.05, DARK, 0.06);
      const to = robe(c, 0.51, 0.24, 0.16, FLESH, { shirt: FLESH, wide: 0.92, z: -0.15 });
      cloth(c, [[0.66, -0.06], [0.84, -0.14], [0.95, -0.42], [0.96, -0.8], [0.6, -0.86], [0.3, -0.84], [0.12, -0.78], [0.1, -0.66], [0.34, -0.66], [0.6, -0.6], [0.72, -0.42], [0.68, -0.22]], 0.06, 0.08, [126, 130, 158], 0.09);
      for (let i = 0; i < 46; i++) { const q = i / 45, [x, y]: Spot = q < 0.5 ? [0.74 + Math.sin(q * 6) * 0.14, -0.14 - q * 1.1] : [0.9 - (q - 0.5) * 1.5, -0.7 - Math.sin(q * 5) * 0.03 - (i % 3) * 0.03]; ink(c, [[x, y], [x + 0.016 + (i % 2) * 0.016, y - 0.035], [x + 0.014, y - 0.075]], 0.0042); }
      arm(c, to(-1.45, -2.4), to(-1.95, -4.1), to(-1.35, -2.5), 0.145, FLESH, 1.75, -1, { bent: 0.45, cuff: FLESH, full: 0.82 });
      const on = face(c, 0.51, 0.25, 0.175, -0.55, { stern: 0.15, smile: 0, age: 0.45 });
      beard(c, on, 0.175, 0.3, DARK);
      tresses(c, 0.51, 0.25, 0.178, -0.55, DARK);
      for (const e of [1, -1]) for (let k = 0; k < 4; k++) ink(c, [[0.51 + e * (0.14 + k * 0.016), 0.22 - k * 0.02], [0.51 + e * (0.17 + k * 0.022), 0.02], [0.51 + e * (0.19 + k * 0.03), -0.17]], 0.0036, [52, 54, 104]);
      // The gazelle lies between them and looks up at her.
      const fur: Tone = [216, 206, 168];
      cloth(c, [[-0.12, -0.5], [0.0, -0.42], [0.16, -0.42], [0.3, -0.48], [0.34, -0.6], [0.24, -0.68], [0.0, -0.7], [-0.12, -0.66], [-0.16, -0.58]], 0.16, 0.07, fur, 0.1);
      cloth(c, [[-0.14, -0.5], [-0.17, -0.36], [-0.16, -0.2], [-0.07, -0.2], [-0.05, -0.34], [0.04, -0.44], [-0.04, -0.56]], 0.24, 0.045, fur, 0.05);
      cloth(c, [[-0.09, -0.15], [-0.15, -0.14], [-0.22, -0.19], [-0.28, -0.24], [-0.26, -0.27], [-0.18, -0.26], [-0.11, -0.28], [-0.07, -0.22]], 0.28, 0.035, fur, 0.04);
      cloth(c, [[-0.07, -0.16], [0.0, -0.09], [0.05, -0.1], [0.0, -0.17], [-0.06, -0.2]], 0.29, 0.02, fur, 0.02);
      for (const a of [0, 0.045]) c.limb([[-0.12 + a, -0.15, 0.28, 0.011], [-0.08 + a, -0.05, 0.28, 0.009], [-0.1 + a * 1.5, 0.06, 0.28, 0.005]], { tone: NIGHT, blend: 0.001 });
      c.limb([[0.02, -0.66, 0.24, 0.03], [-0.2, -0.69, 0.24, 0.017], [-0.06, -0.72, 0.24, 0.013]], { tone: fur, blend: 0.002 }).limb([[0.27, -0.6, 0.22, 0.05], [0.14, -0.71, 0.24, 0.018], [0.0, -0.735, 0.24, 0.013]], { tone: fur, blend: 0.002 }).tint(-0.155, -0.19, 0.0115, 0.009, [30, 28, 50]);
      ink(c, [[-0.27, -0.245], [-0.235, -0.235]], 0.003);
      for (const [x, y] of [[0.06, -0.48], [0.13, -0.47], [0.2, -0.5], [0.1, -0.53], [0.24, -0.55]]) c.tint(x, y, 0.011, 0.009, [246, 244, 226]);
    },
    front: t => {
      // Her veil has a border of beads, a jewel hangs on the brow.
      beads(t, [[-0.52, 0.42], [-0.62, 0.28], [-0.68, 0.0], [-0.67, -0.4], [-0.73, -0.72]], 0.0095, LIMY, NIGHTLY);
      beads(t, [[-0.58, 0.4], [-0.46, 0.35], [-0.37, 0.36]], 0.0095, LIMY);
      t.ball(-0.415, 0.325, 0.014, NIGHTLY, 1).ball(-0.415, 0.3, 0.009, LIMY, 1);
      for (const [r, glaze] of [[0.07, LIMY], [0.115, MILKY]] as [number, Glaze][]) beads(t, [[-0.5 - 0.075, 0.0], [-0.5 - r * 0.7, -r * 1.1], [-0.5, -0.02 - r * 1.5], [-0.5 + r * 0.7, -r * 1.1], [-0.5 + 0.075, 0.0]], 0.0095, glaze, r > 0.1 ? glaze : NIGHTLY);
      woven(t, [[-0.6, -0.28], [-0.43, -0.34], [-0.55, -0.42], [-0.44, -0.52], [-0.56, -0.66]], 0.02);
      for (let k = 0; k < 9; k++) t.at(-0.8 + k * 0.2, -0.8 - Math.sin(k * 1.9) * 0.05, 0, u => { for (const a of [1.2, 1.57, 1.95]) u.at(0, 0, a, v => v.piece(petal(0.06, 0.014), LIMY, 0.7, { to: 0.06, wide: 0.003 })); });
    },
  },
  // Hayrat ul-abror has no heroes: a ring of arches on columns about a flower, like a hall seen from below.
  {
    back: t => {
      plain(t, -1.1, -1.1, 1.1, 1.1, [css(WATER), css(WATER, 1.1)], 0.3);
      for (let i = 0; i < 12; i++) t.at(0, 0, (i * Math.PI) / 6, u => {
        u.piece(c => { c.moveTo(0.44, -0.085); c.lineTo(0.78, -0.17); c.quadraticCurveTo(0.9, -0.15, 0.97, 0); c.quadraticCurveTo(0.9, 0.15, 0.78, 0.17); c.lineTo(0.44, 0.085); c.closePath(); }, [css(WATER, 0.94), css(MILK)], 0.45, { from: 0.4, to: 1, rim: LINE, wide: 0.012 });
        u.at(0.72, 0, 0, v => { for (const [r, glaze, h] of [[0.088, WATERY, 0.62], [0.062, MILKY, 0.74], [0.036, LIMY, 0.86]] as [number, Glaze, number][]) v.piece(round(0, 0, r), glaze, h, { from: -r, to: r, rim: LINE, wide: 0.008 }); v.ball(0, 0, 0.014, NIGHTLY, 1); });
        scratch(u, [[0.46, 0], [0.61, 0]], 0.008);
        scratch(u, [[0.82, 0], [0.96, 0]], 0.008);
      });
      for (let i = 0; i < 12; i++) t.at(0, 0, ((i + 0.5) * Math.PI) / 6, u => { u.stem([[0.44, 0, 0.022], [0.5, 0, 0.014], [0.76, 0, 0.014], [0.82, 0, 0.03]], MILKY, 0.85); for (const x of [0.5, 0.77]) u.ball(x, 0, 0.026, WATERY, 0.95); for (const s of [1, -1]) u.at(0.84, 0, s * 0.6, v => v.piece(leaf(0.11, 0.05, s * 0.03), MILKY, 0.85, { to: 0.11, rim: LINE, wide: 0.007 })); });
      t.piece(round(0, 0, 0.43), WATERY, 0.55, { from: -0.5, to: 0.5, rim: LINE, wide: 0.014 });
      for (let i = 0; i < 36; i++) t.ball(Math.cos((i * Math.PI) / 18) * 0.385, Math.sin((i * Math.PI) / 18) * 0.385, 0.022, MILKY, 0.9);
      t.piece(round(0, 0, 0.335), MILKY, 0.5, { from: -0.4, to: 0.4, rim: LINE, wide: 0.012 });
      for (let i = 0; i < 12; i++) t.at(0, 0, (i * Math.PI) / 6, u => u.at(0.08, 0, 0, v => v.piece(petal(0.24, 0.1), i % 2 ? LIMY : WATERY, 0.75, { to: 0.24, rim: LINE, wide: 0.008 })));
      for (let i = 0; i < 6; i++) t.at(0, 0, ((i + 0.5) * Math.PI) / 3, u => u.piece(petal(0.15, 0.08), NIGHTLY, 0.85, { to: 0.15, wide: 0.006 }));
      t.ball(0, 0, 0.05, LIMY, 1);
    },
    clay: () => {},
  },
  // For the gallery upstairs: a pomegranate under a net of scales, two ribbons about it.
  {
    back: t => {
      plain(t, -1.1, -1.1, 1.1, 1.1, [TILE[1], SKY[1]], 0.3);
      for (const [r, h] of [[0.97, 0.62], [0.9, 0.3]]) t.piece(round(0, 0, r), h > 0.5 ? TILE : [SKY[1], TILE[1]], h, { from: -1, to: 1, rim: NIGHTLY, wide: 0.014 });
      const skin = new Path2D('M0 0.66 C0.1 0.52 0.5 0.5 0.56 0.06 C0.58 -0.36 0.2 -0.5 0 -0.56 C-0.2 -0.5 -0.58 -0.36 -0.56 0.06 C-0.5 0.5 -0.1 0.52 0 0.66 Z');
      for (const e of [1, -1]) { t.at(0, -0.5, -Math.PI / 2 + e * 0.5, u => u.piece(leaf(0.34, 0.13, e * 0.06), TILE, 0.6, { to: 0.34, rim: NIGHTLY, wide: 0.012 })); t.at(e * 0.06, 0.56, Math.PI / 2 - e * 0.5, u => u.piece(leaf(0.26, 0.1, -e * 0.05), WATERY, 0.7, { to: 0.26, rim: NIGHTLY, wide: 0.012 })); }
      t.at(0, 0.5, Math.PI / 2, u => u.piece(petal(0.34, 0.12), WATERY, 0.75, { to: 0.34, rim: NIGHTLY, wide: 0.012 }));
      const { c } = t;
      c.save();
      c.fillStyle = t.grey(0.7) ?? css(WATER);
      c.fill(skin);
      c.clip(skin);
      for (let j = 0; j < 14; j++) for (let k = -6; k < 7; k++) { const [x, y] = [(k + (j % 2) / 2) * 0.11, 0.66 - j * 0.095]; t.piece(d => { d.moveTo(x - 0.055, y); d.quadraticCurveTo(x - 0.05, y - 0.08, x, y - 0.1); d.quadraticCurveTo(x + 0.05, y - 0.08, x + 0.055, y); }, [css(WATER, 0.9), css(WATER, 1.15)], 0.72, { from: x - 0.06, to: x + 0.06, rim: NIGHTLY, wide: 0.007 }); }
      c.restore();
      c.lineWidth = 0.018;
      c.strokeStyle = t.grey(0.5) ?? css(NIGHT);
      c.stroke(skin);
      for (const y of [0.13, -0.16]) { t.piece(d => { d.moveTo(-0.74, y + 0.02); d.quadraticCurveTo(-0.4, y + 0.12, 0, y + 0.06); d.quadraticCurveTo(0.4, y, 0.74, y + 0.08); d.lineTo(0.68, y); d.lineTo(0.74, y - 0.08); d.quadraticCurveTo(0.4, y - 0.14, 0, y - 0.08); d.quadraticCurveTo(-0.4, y - 0.02, -0.74, y - 0.12); d.lineTo(-0.68, y - 0.05); d.closePath(); }, MILKY, 0.9, { from: -0.7, to: 0.7, rim: NIGHTLY, wide: 0.012 }); scratch(t, soft(Array.from({ length: 9 }, (_, i): Spot => [-0.6 + i * 0.15, y + (i % 2 ? 0.03 : -0.05) + Math.sin(i * 0.75) * 0.02])), 0.01, NIGHTLY); }
    },
    clay: () => {},
  },
];
/** Points of one picture on the sheet, and how the pictures lie there. */
export const MEDALS = { size: 640, columns: 3, rows: 2 };
const waiting = new Map<Scene, Clay>();
/** The figures of a scene: modelled for its colours, and kept until its heights are asked for. */
function modelled(scene: Scene, size: number, last: boolean) {
  const clay = waiting.get(scene) ?? new Clay(size);
  if (!waiting.has(scene)) scene.clay(clay);
  if (last) waiting.delete(scene); else waiting.set(scene, clay);
  return clay;
}
/** One picture: its colours, or its heights. */
function picture(scene: Scene, size: number, high: boolean) {
  const { canvas, c } = paper(size, size), t = new Tiles(c, high), ready = () => { c.save(); c.translate(size / 2, size / 2); c.scale(size / 2 / 1.02, -size / 2 / 1.02); };
  c.fillStyle = high ? '#404040' : css(WATER, 1.12);
  c.fillRect(0, 0, size, size);
  ready();
  scene.back(t);
  c.restore();
  const model = modelled(scene, size, high);
  const { h } = model, tones = model.colours(), sheet = c.getImageData(0, 0, size, size), d = sheet.data, r = Math.max(1, Math.round(size / 300)), at = (i: number, j: number) => h[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i, v = h[k], [x, y] = [i / size, j / size];
    // Where something stands higher close by, its outline is scratched.
    let over = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const q = at(i + Math.round(a * r), j + Math.round(b * r)); if (q > -0.99) over += Math.max(0, Math.min(0.09, q - Math.max(v, -0.4))); }
    const line = ease(0.045, 0.16, over);
    if (v <= -0.99) { if (line > 0) for (let n = 0; n < 3; n++) d[k * 4 + n] += ((high ? 40 : INK[n]) - d[k * 4 + n]) * line; continue; }
    const sx = ((at(i + 1, j) <= -0.99 ? v : at(i + 1, j)) - (at(i - 1, j) <= -0.99 ? v : at(i - 1, j))) * size * 0.25, sy = ((at(i, j - 1) <= -0.99 ? v : at(i, j - 1)) - (at(i, j + 1) <= -0.99 ? v : at(i, j + 1))) * size * 0.25, lit = Math.max(0.62, Math.min(1.14, 0.98 + (-sx * 0.5 + sy * 0.55) * 0.3 / Math.hypot(1, sx, sy)));
    // Glaze runs: thin on what stands out, thick in the hollows, with clouds in it.
    const cloud = 0.86 + 0.17 * noise(x * 7, y * 7) + 0.1 * noise(x * 26, y * 26) + 0.05 * noise(x * 90, y * 90);
    for (let n = 0; n < 3; n++) { const tone = high ? Math.max(0, Math.min(255, 150 + v * 330)) : tones[k * 4 + n] * lit * cloud; d[k * 4 + n] = tone + ((high ? 70 : INK[n]) - tone) * line * (high ? 0.5 : 0.92); }
  }
  c.putImageData(sheet, 0, 0);
  ready();
  scene.front?.(t);
  c.restore();
  return canvas;
}
const gather = (c: Pen, high: boolean) => SCENES.forEach((scene, i) => c.drawImage(picture(scene, MEDALS.size, high) as CanvasImageSource, (i % MEDALS.columns) * MEDALS.size, Math.floor(i / MEDALS.columns) * MEDALS.size));
const BOOK: [number, number] = [MEDALS.size * MEDALS.columns, MEDALS.size * MEDALS.rows];
export function scenes() {
  const { canvas, c } = paper(...BOOK);
  c.fillStyle = css(WATER);
  c.fillRect(0, 0, ...BOOK);
  gather(c, false);
  return canvas;
}
export const sceneReliefs = () => relief(c => gather(c, true), BOOK, { depth: 0.03, span: 1.632 * MEDALS.columns, soft: 1 });

// The wall over the stairs: a star of twelve rays that grows into a square of straps with flowers between them, and hexagons about it. The
// right half of it, the left one is its reflection. The unit is the way from its middle to where two straps first cross, 1.1416 m.
export const GIRIH = { unit: 1.1416, half: 2.365, low: -2.14, top: 2.065, /** The corners are cut: [aside, up], from the top down. */ cut: [[2.1, 1.85], [2.365, 1.55]] as [Spot, Spot], field: 1.73, scale: 460, size: [1088, 1936] as [number, number] };
const STRAP: Glaze = ['#43353d', '#83707a'], SNOW: Glaze = ['#bcc3d2', '#dbe1ec'], BRONZE: Glaze = ['#5b563f', '#a5a182'], FIELD: Glaze = ['#2c3753', '#56698f'], FERN: Glaze = ['#3b5340', '#8aa584'], MINT: Glaze = ['#5f8f76', '#a9cdb0'], BRICK: Glaze = ['#5a2413', '#a9572f'];
function girihSheet(c: Pen, high: boolean) {
  const t = new Tiles(c, high), { half, low, top, cut, field, scale, size } = GIRIH, polar = (r: number, degrees: number): Spot => [Math.cos((degrees * Math.PI) / 180) * r, Math.sin((degrees * Math.PI) / 180) * r];
  c.fillStyle = high ? '#606060' : BRONZE[0];
  c.fillRect(0, 0, ...size);
  c.save();
  c.translate(0, top * scale);
  c.scale(scale, -scale);
  // Hexagons: blue fields with a flower in each, bands of beads between them.
  const [wide, tall] = [0.25, 0.2188];
  for (let j = -3; j < 19; j++) for (let i = -1; i < 11; i++) {
    const [x, y] = [i * wide + (j % 2 ? 0 : wide / 2), 1.584 - j * tall];
    if (x < field - 0.12 && Math.abs(y) < field - 0.1) continue;
    const hexagon = (r: number): Path => d => { for (let k = 0; k < 6; k++) { const [a, b] = polar(r, 30 + k * 60); k ? d.lineTo(x + a, y + b * 1.01) : d.moveTo(x + a, y + b * 1.01); } d.closePath(); }, cold = noise(i * 3.7, j * 2.9);
    t.piece(hexagon(0.126), BRONZE, 0.5, { from: x - 0.13, to: x + 0.13, wide: 0.008 }).piece(hexagon(0.102), cold > 0.35 ? FIELD : [FIELD[0], DEEP[0]], 0.2, { from: x - 0.1, to: x + 0.1, rim: BRONZE, wide: 0.007 });
    for (let k = 0; k < 6; k++) { t.at(x, y, (k * Math.PI) / 3 + 0.52, u => u.piece(petal(0.066, 0.046), cold > 0.7 ? FERN : MINT, 0.72, { to: 0.07, wide: 0.004 })).at(x, y, (k * Math.PI) / 3, u => { u.piece(petal(0.046, 0.03), cold > 0.7 ? GOLD : FERN, 0.8, { to: 0.046, wide: 0.003 }); for (const b of [-0.045, -0.015, 0.015, 0.045]) u.ball(0.125, b, 0.0095, PALE, 0.85); }); }
    t.ball(x, y, 0.014, GOLD, 0.95);
  }
  // Mouldings at its rim and about the field.
  const outline = (d: Pen, k: number) => { d.moveTo(-0.1, top - k); d.lineTo(cut[0][0] - k, top - k); d.lineTo(cut[0][0] - k, cut[0][1] - k * 0.4); d.lineTo(cut[1][0] - k, cut[1][1] - k * 0.4); d.lineTo(half - k, low + k); d.lineTo(-0.1, low + k); }, square = (d: Pen, k: number) => d.rect(-0.1, -field - k, field + k + 0.1, (field + k) * 2);
  for (const [k, w, glaze, height] of [[0.026, 0.056, [BRONZE[0], BRONZE[0]], 0.5], [0.012, 0.018, [FERN[0], '#5d7358'], 0.85], [0.042, 0.011, [FERN[0], '#5d7358'], 0.8]] as [number, number, Glaze, number][]) { t.line(d => outline(d as Pen, k), glaze, w, height); t.line(d => square(d as Pen, k + 0.004), glaze, w, height); }
  t.piece(box(-0.1, -field, field, field), SNOW, 0.3, { from: -0.5, to: 2.6, wide: 0.004 });
  c.beginPath();
  c.rect(-0.1, -field, field + 0.1, field * 2);
  c.clip();
  // Plaster under the glaze was pressed by hand.
  if (!high) for (let i = 0; i < 260; i++) { const [x, y] = [noise(i * 1.31, 4.2) * 2 - 0.1, noise(i * 2.17, 9.1) * 3.6 - 1.8]; c.fillStyle = i % 2 ? 'rgba(150,156,180,.10)' : 'rgba(245,247,255,.16)'; c.beginPath(); c.ellipse(x, y, 0.05 + noise(i, 3) * 0.12, 0.02 + noise(i, 7) * 0.05, noise(i, 5) * 6, 0, 7); c.fill(); }

  // Straps. In one eighth: from the tips of the star to the edge.
  const TIP = 1.232, tip = (k: number, s: number) => polar(TIP, k * 30 - s * 4), lines: Spot[][] = [], star: Spot[][] = [];
  for (let k = 0; k < 12; k++) for (const s of [1, -1]) star.push([polar(0.469, k * 30), tip(k + s, s)]);
  for (const line of [
    [polar(TIP, 4), [1.257, 0.593], [1.489, 0.664], [1.78, 0.755]],
    [polar(TIP, 26), [1.4, 0.182], [1.57, 0.222], [1.78, 0.27]],
    [polar(TIP, 34), [0.905, 0.905], [0.82, 1.135], [1.195, 1.53], [1.3, 1.625], [1.3, 1.78]],
    [[0.92, 1.78], [1.195, 1.53], [1.3, 1.435], [1.3, 0.765], [1.489, 0.664], [1.78, 0.515]],
    [[1.498, 0], [1.78, 0.47]],
  ] as Spot[][]) for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lines.push(line.map(([x, y]): Spot => [x * p, y * q]), line.map(([x, y]): Spot => [y * p, x * q]));
  // What grows between them, each piece with the sprigs that fill its cell.
  const grow = (places: [x: number, y: number, turn: number][], draw: (u: Tiles) => unknown, size = 1) => { for (const [x, y, turn] of places) t.at(x, y, (turn * Math.PI) / 180, draw, size); };
  const eight = (x: number, y: number, turn: number): [number, number, number][] => [[x, y, turn], [x, -y, -turn], [y, x, 90 - turn], [y, -x, turn - 90]], round12 = (r: number, off: number, turn = 0): [number, number, number][] => Array.from({ length: 12 }, (_, k) => [...polar(r, k * 30 + off), k * 30 + off + turn]);
  const twist = (u: Tiles, size: number, tone = FERN) => both(u, v => v.stem(curl(0.02, 0.01, 0.9, 0.2 * size, -1, 0.012 * size, 0.7), tone, 0.55).at(0.03 * size, 0.02 * size, 1.3, w => w.piece(leaf(0.07 * size, 0.034 * size, 0.012 * size), tone, 0.5, { to: 0.07 * size, wide: 0.004 })));
  grow(round12(0.69, 0), u => { u.at(-0.085, 0, 0, v => v.piece(heart(0.19, 0.2), FERN, 0.66, { to: 0.19, rim: DEEP, wide: 0.012 }).at(0.035, 0, 0, w => w.piece(heart(0.11, 0.1), MINT, 0.8, { to: 0.11, wide: 0.005 }))).ball(-0.075, 0, 0.022, BRICK, 0.8); u.at(0.12, 0, 0, v => twist(v, 0.55)); });
  grow(round12(1.02, 15), u => {
    for (const a of [0.75, -0.75, 2.4, -2.4]) u.at(0, 0, a, v => v.at(0.15, 0, 0, w => twist(w, 0.62)));
    for (let k = 0; k < 12; k++) u.at(0, 0, (k * Math.PI) / 6, v => v.piece(petal(0.15, 0.06), k % 3 ? FERN : BRICK, 0.55, { to: 0.15, rim: DEEP, wide: 0.006 }));
    for (let k = 0; k < 12; k++) u.at(0, 0, ((k + 0.5) * Math.PI) / 6, v => v.piece(round(0.082, 0, 0.026), FERN, 0.75, { from: 0.05, to: 0.11, rim: DEEP, wide: 0.004 }));
    for (let k = 0; k < 7; k++) u.at(0, 0, (k * Math.PI) / 3.5, v => v.piece(round(0.036, 0, 0.022), MINT, 0.9, { from: 0, to: 0.06, wide: 0.004 }));
    u.ball(0, 0, 0.018, DEEP, 1);
  });
  grow(round12(1.35, 0), u => { for (let k = 0; k < 4; k++) u.at(0, 0, (k * Math.PI) / 2 + 0.785, v => v.piece(box(0.04, -0.035, 0.1, 0.035), BRICK, 0.5, { from: 0.03, to: 0.1, wide: 0.004 })); for (let k = 0; k < 8; k++) u.at(0, 0, (k * Math.PI) / 4, v => v.piece(petal(0.112, 0.048), FERN, 0.7, { to: 0.112, rim: DEEP, wide: 0.006 })); u.ball(0, 0, 0.02, GOLD, 0.95); });
  grow(eight(1.12, 1.12, 225).slice(0, 2), u => u.at(-0.15, 0, 0, v => lotus(v, 0.74, { petals: FERN, gold: MINT, seed: DEEP }).ball(0, 0, 0.03, BRICK, 0.9)));
  grow(eight(1.505, 1.02, -90), u => { lotus(u, 0.72, { petals: FERN, gold: MINT, seed: DEEP }); u.ball(0, 0, 0.032, BRICK, 0.9).at(-0.02, 0, Math.PI, v => twist(v, 0.6)); });
  grow(eight(1.36, 0.44, 0), u => { for (const [a, l] of [[1.5, 0.13], [1.05, 0.19], [0.66, 0.24], [0.3, 0.28]]) both(u, v => v.at(0.03, 0, a, w => w.piece(leaf(l, 0.066, -0.02), FERN, 0.6, { to: l, rim: DEEP, wide: 0.007 }).at(l * 0.25, 0, 0, q => q.piece(leaf(l * 0.5, 0.02, -0.01), MINT, 0.7, { to: l * 0.5, wide: 0.003 })))); u.piece(petal(0.31, 0.07), FERN, 0.72, { to: 0.31, rim: DEEP, wide: 0.007 }).ball(0.01, 0, 0.03, BRICK, 0.9).at(-0.01, 0, Math.PI, v => twist(v, 0.75)); });
  for (const [x, y, r] of [[1.515, 1.545, 0.115], [1.515, -1.545, 0.115], [1.655, 0, 0.06], [0, 1.655, 0.06], [0, -1.655, 0.06]]) {
    if (r > 0.1) for (let k = 0; k < 8; k++) t.at(x, y, (k * Math.PI) / 4, u => u.at(0.1, 0, 0, v => v.piece(petal(k % 2 ? 0.13 : 0.085, 0.07), FERN, 0.55, { to: 0.12, rim: DEEP, wide: 0.006 }).ball(0.02, 0.045, 0.016, BRICK, 0.7)));
    t.at(x, y, 0, u => rosette(u, r, 10, r > 0.1 ? FERN : PLUM, null, MINT));
  }
  for (const [x, y, turn] of [...eight(1.17, 1.4, 250), ...eight(1.19, 1.655, 90), ...eight(0.655, 1.34, 270), ...eight(1.37, 1.215, 200)]) t.at(x, y, (turn * Math.PI) / 180, u => { for (const a of [0.8, -0.8, 0]) u.at(-0.03, 0, a, v => v.piece(petal(a ? 0.07 : 0.1, 0.036), a ? FERN : MINT, 0.6, { to: 0.1, rim: DEEP, wide: 0.004 })); });
  c.lineJoin = 'miter';
  c.miterLimit = 8;
  for (const [glaze, w, height] of [[[STRAP[0], STRAP[0]], 0.054, 0.5], [[STRAP[1], STRAP[1]], 0.043, 0.8], [[STRAP[0], STRAP[0]], 0.014, 0.6], [[GOLD[1], GOLD[1]], 0.0055, 0.66]] as [Glaze, number, number][]) for (const line of [...star, ...lines]) { c.lineCap = 'square'; t.line(d => line.forEach(([x, y], i) => (i ? d.lineTo(x, y) : d.moveTo(x, y))), glaze, w, height); }
  // The flower of the star: leaves, tulips two by two, petals over petals.
  for (let k = 0; k < 12; k++) t.at(0, 0, (k * Math.PI) / 6 + 0.262, u => { u.at(0.27, 0, 0, v => { both(v, w => w.at(0.02, 0.02, 0.5, q => q.piece(leaf(0.13, 0.055, 0.02), FERN, 0.6, { to: 0.13, rim: DEEP, wide: 0.006 }))); v.piece(petal(0.14, 0.06), MINT, 0.7, { to: 0.14, rim: DEEP, wide: 0.006 }); }).at(0.4, 0, 0, v => { for (const a of [0.7, -0.7, 0]) v.at(0, 0, a, w => w.piece(petal(0.055, 0.026), FERN, 0.55, { to: 0.055, rim: DEEP, wide: 0.004 })); }); });
  for (const [n, far, long, w, glaze, height, off] of [[12, 0.16, 0.17, 0.1, FERN, 0.62, 0], [12, 0.1, 0.15, 0.09, MINT, 0.72, 0.5], [12, 0.03, 0.14, 0.06, FERN, 0.82, 0], [8, 0, 0.08, 0.04, GOLD, 0.92, 0]] as [number, number, number, number, Glaze, number, number][]) for (let k = 0; k < n; k++) t.at(0, 0, ((k + off) * Math.PI * 2) / n, u => u.at(far, 0, 0, v => v.piece(petal(long, w), glaze, height, { to: long, rim: DEEP, wide: 0.005 })));
  t.ball(0, 0, 0.024, GOLD, 1);
  c.restore();
}
export function girih() {
  const { canvas, c } = paper(...GIRIH.size);
  girihSheet(c, false);
  return canvas;
}
export const girihRelief = () => relief(c => girihSheet(c, true), GIRIH.size, { depth: 0.045, span: (GIRIH.size[0] / GIRIH.scale) * GIRIH.unit, soft: 1 });
