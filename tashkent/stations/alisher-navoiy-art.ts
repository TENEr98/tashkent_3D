import { Clay, ease, type Head, noise, type Tone } from '../../engine/metro/clay.ts';
import { paper, type Pen, relief } from '../../engine/metro/relief.ts';

// Ornament and pictures of Alisher Navoiy: glazed pieces on domes, frames and panels. Drawings of our own in the manner and on the subjects of
// Muhamadjonov, Rahimov, Ahmarov and Shaymuradov.

/** Colours of the glaze: [in the hollows, where it is thin]. */
type Glaze = [string, string];
const LEAF: Glaze = ['#5f8a74', '#9fc0a8'], DEEP: Glaze = ['#2f6a5a', '#6ba58c'], NAVY: Glaze = ['#262c50', '#4c5688'], PLUM: Glaze = ['#433c60', '#71698f'], GOLD: Glaze = ['#8a5f1e', '#e0b75c'], RUST: Glaze = ['#6e2c1a', '#b3603a'], PALE: Glaze = ['#9db7ac', '#d3e0d6'], SAGE: Glaze = ['#34506a', '#82a08f'];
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
/** Two tendrils and a leaf between them. */
const sprig = (t: Tiles, size = 1, tone = LEAF) => t.at(0, 0, 0, u => both(u.stem([[0, 0, 0.011], [0.05, 0, 0.011]], tone, 0.5), v => v.stem(curl(0.04, 0.004, 0.75, 0.2, -1, 0.014, 0.6), tone, 0.55).at(0.035, 0.008, 1.25, w => w.piece(leaf(0.06, 0.028, 0.012), tone, 0.5, { to: 0.06, wide: 0.005 }))).at(0.045, 0, 0, v => v.piece(petal(0.075, 0.034), tone, 0.6, { to: 0.075, wide: 0.005 })), size);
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

/** A bough that winds itself up, leaves on its back and a bud at its end. */
const bough = (t: Tiles, turn: number, long: number, hand: number, tone = LEAF, bud = RUST) => {
  const way = curl(0, 0, turn, long, hand, 0.015, 0.72);
  for (const i of [3, 6, 9, 12]) { const [[x, y], [x1, y1]] = [way[i], way[i + 1]], a = Math.atan2(y1 - y, x1 - x), s = (long / 0.5) * (1 - i * 0.045); t.at(x, y, a - hand * 1.0, u => u.piece(leaf(0.11 * s, 0.062 * s, -hand * 0.03 * s), tone, 0.52, { to: 0.11 * s, wide: 0.005 })); if (i < 10) t.at(x, y, a + hand * 1.15, u => u.piece(leaf(0.06 * s, 0.035 * s, hand * 0.015 * s), tone, 0.5, { to: 0.06 * s, wide: 0.005 })); }
  return t.stem(way, tone, 0.6).ball(way[16][0], way[16][1], 0.024, bud, 0.85);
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
    (u: Tiles) => { both(u, v => v.at(0.17, 0.02, 0, w => bough(w, 1.15, 0.46, 1, DEEP, accent)).at(0.22, 0.01, 0, w => bough(w, 0.55, 0.4, -1, DEEP, RUST))); u.at(0.19, 0, Math.PI, v => palmette(v, 0.84, { leaves: DEEP, heartOf: LEAF, vein: RUST, bead: accent })); },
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
const LOOSE: Dome['net'] = [1.13, 1.37, 1.83, 3.2], TIGHT: Dome['net'] = [1.2, 1.47, 1.95, 2.92], EVEN: Dome['net'] = [1.16, 1.42, 1.89, 3.0];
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
const TILE: Glaze = ['#4a9481', '#8ed3bd'], WELL: Glaze = ['#3d7f6f', '#62a893'], SKY: Glaze = ['#5fadb9', '#a4dfe2'], BLUE: Glaze = ['#23278a', '#4b52c4'], VINE: Glaze = ['#6e6318', '#b9a63a'], CREAM: Glaze = ['#b9beb0', '#eceee2'], WHITE: Glaze = ['#cfcabb', '#f4f0e4'];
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
}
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
  for (const [css, wide, height, dx] of [['#4a9280', 0.03, 0.4, 0.004], [WHITE[0], 0.0255, 1, 0], [WHITE[1], 0.018, 1, 0]] as [string, number, number, number][]) {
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


// The medallions: figures modelled in clay as a low relief, glazed pale blue and white, their outlines scratched in and dark. What stands behind
// and before them is laid of pieces. Places from -1 to 1, y up; the picture is a disc of radius 0.98.
const INK: Tone = [70, 66, 104], FLESH: Tone = [222, 232, 226], MILK: Tone = [236, 242, 238], WATER: Tone = [150, 196, 204], LIME: Tone = [196, 204, 112], NIGHT: Tone = [62, 70, 140], MAUVE: Tone = [150, 124, 140], SAND: Tone = [206, 196, 150];
interface Scene { back(t: Tiles): unknown; clay(c: Clay): unknown; front?(t: Tiles): unknown }
const css = ([r, g, b]: Tone, k = 1) => `rgb(${[r, g, b].map(v => Math.round(Math.min(255, v * k))).join()})`, pair = (tone: Tone): Glaze => [css(tone, 0.8), css(tone, 1.08)];
const MILKY = pair(MILK), WATERY = pair(WATER), LIMY = pair(LIME), NIGHTLY = pair(NIGHT), LINE: Glaze = [css(INK), css(INK)];
/** A scratched line through places. */
const scratch = (t: Tiles, points: [number, number][], wide = 0.01, glaze = LINE) => t.line(c => points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))), [glaze[0], glaze[0]], wide, 0.2);
const slab = (t: Tiles, points: [number, number][], glaze: Glaze, height: number, wide = 0.009) => t.piece(c => { points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }, glaze, height, { from: Math.min(...points.map(p => p[0])), to: Math.max(...points.map(p => p[0])), rim: LINE, wide });
/** A strip with beads on it, as curtains and carpets have. */
const trim = (t: Tiles, x0: number, y0: number, x1: number, y1: number, glaze = LIMY, size = 0.014) => { const long = Math.hypot(x1 - x0, y1 - y0), n = Math.round(long / (size * 2.9)); scratch(t, [[x0, y0], [x1, y1]], size * 2.5, LINE); for (let i = 0; i <= n; i++) t.ball(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, size, glaze, 0.5); };

/** Somebody from the head to the waist: shoulders, a robe that falls in folds, a neck. `s`: half a head. */
function bust(c: Clay, x: number, y: number, s: number, tone: Tone, { wide = 1, shirt = MILK, z = 0 }: { wide?: number; shirt?: Tone; z?: number } = {}) {
  c.limb([[x - 1.5 * s * wide, y - 5.4 * s, z - 0.3, 1.5 * s], [x - 0.9 * s * wide, y - 3 * s, z - 0.2, 1.35 * s], [x - 0.1 * s, y - 1.95 * s, z - 0.16, 0.95 * s]], { tone, folds: 4, deep: 0.07, blend: 0.02 });
  c.limb([[x + 1.5 * s * wide, y - 5.4 * s, z - 0.3, 1.5 * s], [x + 0.9 * s * wide, y - 3 * s, z - 0.2, 1.35 * s], [x + 0.1 * s, y - 1.95 * s, z - 0.16, 0.95 * s]], { tone, folds: 4, deep: 0.07, blend: 0.02 });
  c.add([x - 0.5 * s, y - 2.5 * s, x + 0.5 * s, y - 1.1 * s], (px, py) => { const [a, b] = [Math.abs(px - x) / s, (py - y) / s]; return a > 0.46 * (b + 2.5) / 1.3 ? NaN : z + 0.32 * s; }, { tone: shirt, blend: 0 });
  return c.limb([[x, y - 0.6 * s, z + 0.1 * s, 0.34 * s], [x, y - 1.5 * s, z + 0.16 * s, 0.38 * s]], { tone: FLESH, blend: 0.01 });
}
/** From a shoulder over the elbow to a hand that points where `turn` says. */
function arm(c: Clay, from: [number, number], elbow: [number, number], to: [number, number], s: number, tone: Tone, turn: number, thumb: 1 | -1, { bent = 0.2, sleeve = 1, z = 0.1 }: { bent?: number; sleeve?: number; z?: number } = {}) {
  c.hand(to[0], to[1], z + 0.1, s * 0.62, turn, thumb, bent, { tone: FLESH });
  return c.limb([[...from, z - 0.05, s * 0.62], [...elbow, z + 0.02, s * 0.52 * sleeve], [to[0] - Math.cos(turn) * s * 0.05, to[1] - Math.sin(turn) * s * 0.05, z + 0.08, s * 0.33 * sleeve]], { tone, folds: 5, deep: 0.1, blend: 0.012 });
}
const turban = (c: Clay, x: number, y: number, s: number, way: number, tone = MILK, cap: Tone | null = null) => {
  if (cap) c.ball(x + way * 0.1 * s, y + 1.25 * s, 0.1, 0.46 * s, 0.4 * s, 0.3 * s, 0, { tone: cap, blend: 0.01 });
  for (const [dy, r, w, tip] of [[0.55, 0.24, 0.86, 0.1], [0.78, 0.25, 0.92, 0.14], [1.0, 0.22, 0.74, 0.18]]) c.limb([[x - w * s, y + (dy - 0.06) * s, 0.02, r * s * 0.75], [x - way * 0.2 * s, y + (dy + tip - 0.08) * s, 0.42 * s, r * s], [x + 0.4 * s, y + (dy + tip + 0.04) * s, 0.36 * s, r * s], [x + w * s, y + (dy + 0.04) * s, 0.02, r * s * 0.75]], { tone, folds: 6, deep: 0.1, blend: 0.008 });
  return c;
};
const whiskers = (c: Clay, x: number, y: number, s: number, way: number, long: number, tone: Tone = NIGHT) => {
  const q = x + way * 0.3 * s;
  c.strands(34, t => [q + (t - 0.5) * 1.05 * s, y - (0.3 + 0.34 * (1 - (2 * t - 1) ** 2)) * s], t => [q + (t - 0.5) * 1.1 * s, y - (0.75 + long * 0.3) * s], (t, r) => [q + (t - 0.5) * 0.5 * s + (r - 0.5) * 0.1 * s, y - (0.86 + long * (1 - Math.abs(t - 0.5))) * s], 0.66 * s, s * 0.05, { tone });
  return c.strands(12, t => [q + (t - 0.5) * 0.14 * s, y - 0.3 * s], t => [q + (t - 0.5) * 0.5 * s, y - 0.28 * s], (t, r) => [q + (t - 0.5) * 0.8 * s, y - (0.42 + r * 0.06) * s], 0.84 * s, s * 0.035, { tone });
};
/** Long hair that falls behind the shoulders. */
const locks = (c: Clay, x: number, y: number, s: number, long: number, side: 1 | -1 | 0, tone: Tone = NIGHT) => { for (const e of side ? [side] : [-1, 1]) c.strands(20, t => [x + e * (0.35 + t * 0.35) * s, y + (0.85 - t * 0.1) * s], t => [x + e * (0.95 + t * 0.2) * s, y - 0.3 * s], (t, r) => [x + e * (0.75 + t * 0.5) * s, y - (long + r * 0.25) * s], 0.02, s * 0.085, { tone }); return c; };
const plume = (t: Tiles, x: number, y: number, size: number, lean: number) => { for (const a of [lean - 0.22, lean + 0.2, lean]) t.at(x, y, a, u => u.piece(leaf(size, size * 0.26, size * 0.22), MILKY, 0.72, { to: size, rim: LINE, wide: 0.007 })); return t.ball(x, y, size * 0.12, NIGHTLY, 0.9); };
/** Lattice of stars on a wall, between two places. */
const lattice = (t: Tiles, x0: number, y0: number, x1: number, y1: number, pitch = 0.12) => { t.c.save(); t.c.beginPath(); t.c.rect(x0, y0, x1 - x0, y1 - y0); t.c.clip(); plain(t, x0, y0, x1, y1, [css(WATER, 0.86), css(WATER, 0.9)], 0.24); for (let y = y0; y < y1 + pitch; y += pitch) for (let x = x0; x < x1 + pitch; x += pitch) for (const turn of [0, Math.PI / 4]) t.at(x, y, turn, u => u.line(box(-pitch * 0.31, -pitch * 0.31, pitch * 0.31, pitch * 0.31), LINE, 0.006, 0.2)); t.c.restore(); };
/** A cloth over a low table, with a bowl of fruit and a jug on it. */
const table = (t: Tiles, y: number, half: number) => {
  t.piece(c => { c.moveTo(-half, y); c.lineTo(half, y); c.bezierCurveTo(half * 1.05, y - 0.3, half * 1.5, y - 0.5, half * 1.35, y - 0.8); c.lineTo(-half * 1.35, y - 0.8); c.bezierCurveTo(-half * 1.5, y - 0.5, -half * 1.05, y - 0.3, -half, y); c.closePath(); }, [css(WATER), css(MILK)], 0.66, { from: -half * 1.3, to: half * 1.3, rim: LINE, wide: 0.01 });
  for (const s of [0, Math.PI]) t.at(0, 0, s, u => { const e = 1; for (const [k, glaze] of [[1, LIMY], [0.62, WATERY]] as [number, Glaze][]) u.stem(Array.from({ length: 16 }, (_, i): [number, number, number] => { const q = i / 15; return [q * half * 1.16 * k, e * (y - 0.1 - 0.16 * k - Math.abs(Math.sin(q * 7)) * 0.13 * k - q * 0.08) * (s ? -1 : 1), 0.014]; }), glaze, 0.76); }, 1, s ? 1 : 1);
  trim(t, -half, y - 0.035, half, y - 0.035, MILKY, 0.011);
  for (let i = 0; i < 9; i++) t.ball(-0.2 + (i % 5) * 0.062 + (i > 4 ? 0.03 : 0), y + 0.13 + (i > 4 ? 0.05 : 0), 0.036, i % 3 ? LIMY : NIGHTLY, 0.9);
  slab(t, [[-0.28, y + 0.12], [0.1, y + 0.12], [0.02, y + 0.03], [0.05, y], [-0.23, y], [-0.2, y + 0.03]], MILKY, 0.85);
  t.piece(c => { c.moveTo(0.16, y); c.bezierCurveTo(0.1, y + 0.1, 0.2, y + 0.13, 0.215, y + 0.2); c.lineTo(0.205, y + 0.34); c.lineTo(0.275, y + 0.34); c.lineTo(0.265, y + 0.2); c.bezierCurveTo(0.28, y + 0.13, 0.38, y + 0.1, 0.32, y); c.closePath(); }, LIMY, 0.9, { from: 0.12, to: 0.36, rim: LINE, wide: 0.009 });
};
const curtain = (t: Tiles, x0: number, x1: number, y1 = 1, y0 = -0.5) => { plain(t, x0, y0, x1, y1, [css(MILK, 0.86), css(WATER, 1.16)], 0.42); const n = Math.round((x1 - x0) / 0.055); for (let i = 1; i < n; i++) scratch(t, [[x0 + ((x1 - x0) * i) / n, y1], [x0 + ((x1 - x0) * i) / n, y0]], 0.005); };

const SCENES: Scene[] = [
  // Saddi Iskandariy: the ruler and the builder over the model of a city.
  {
    back: t => { for (const s of [1, -1]) curtain(t, Math.min(s * 0.22, s * 0.56), Math.max(s * 0.22, s * 0.56)); for (const x of [-0.58, -0.2, 0.2, 0.58]) trim(t, x, 1, x, -0.4, MILKY, 0.013); for (const x of [-0.76, 0.76]) for (let y = -0.4; y < 0.9; y += 0.13) t.at(x, y, 0.785, u => u.piece(box(-0.032, -0.032, 0.032, 0.032), LIMY, 0.5, { from: -0.03, to: 0.03, rim: LINE, wide: 0.006 })); },
    clay: c => {
      bust(c, 0.5, 0.32, 0.17, MAUVE, { shirt: LIME });
      arm(c, [0.66, -0.05], [0.72, -0.36], [0.4, -0.2], 0.17, MAUVE, 2.5, 1, { bent: 0.35 });
      c.head(0.5, 0.32, 0.05, 0.19, { way: -0.3, stern: 0.5, smile: 0.1, age: 0.3, tone: FLESH });
      whiskers(c, 0.5, 0.32, 0.19, -0.3, 0.25);
      turban(c, 0.5, 0.33, 0.19, -0.3, MILK);
      bust(c, -0.52, 0.22, 0.165, SAND, { shirt: MILK });
      arm(c, [-0.68, -0.12], [-0.66, -0.42], [-0.36, -0.34], 0.165, SAND, 0.35, -1, { bent: 0.15 });
      c.head(-0.5, 0.24, 0.05, 0.18, { way: 0.6, stern: 0.2, smile: 0.15, age: 0.8, tone: FLESH });
      whiskers(c, -0.5, 0.24, 0.18, 0.6, 0.7, MILK);
      turban(c, -0.51, 0.25, 0.18, 0.5, MILK, LIME);
    },
    front: t => {
      // A crown about the turban and a feather on it.
      for (let i = -2; i <= 2; i++) t.at(0.46 + i * 0.062, 0.475 - Math.abs(i) * 0.012, Math.PI / 2, u => u.piece(petal(0.1, 0.07), LIMY, 0.95, { to: 0.1, rim: LINE, wide: 0.006 }));
      plume(t, 0.46, 0.58, 0.26, 1.25);
      // A plan in the hands of the builder.
      slab(t, [[-0.36, -0.3], [-0.1, -0.24], [-0.14, 0.14], [-0.4, 0.08]], MILKY, 0.9);
      for (const [a, b] of [[0.06, 0.04], [0.12, 0.1], [0.19, 0.12]]) scratch(t, [[-0.34, -0.26 + a * 1.4], [-0.15, -0.21 + a * 1.4]], 0.006, NIGHTLY), scratch(t, [[-0.3 + b, -0.25], [-0.32 + b, 0.04]], 0.005, NIGHTLY);
      // The city: a gate, domes, a tower, walls with merlons all round.
      slab(t, [[0.08, -0.44], [0.08, 0.02], [0.13, 0.06], [0.18, 0.02], [0.18, -0.44]], MILKY, 0.78);
      for (const [x, y, r] of [[-0.07, -0.16, 0.075], [0.28, -0.2, 0.065]]) { t.piece(c => { c.moveTo(x - r, y); c.bezierCurveTo(x - r * 1.2, y + r * 0.9, x - r * 0.3, y + r * 1.25, x, y + r * 1.7); c.bezierCurveTo(x + r * 0.3, y + r * 1.25, x + r * 1.2, y + r * 0.9, x + r, y); c.closePath(); }, WATERY, 0.8, { from: x - r, to: x + r, rim: LINE, wide: 0.008 }); slab(t, [[x - r, y], [x + r, y], [x + r, y - 0.24], [x - r, y - 0.24]], MILKY, 0.76); }
      slab(t, [[-0.17, -0.62], [-0.17, -0.1], [0.07, -0.1], [0.07, -0.62]], MILKY, 0.86);
      t.piece(c => { c.moveTo(-0.13, -0.62); c.lineTo(-0.13, -0.3); c.quadraticCurveTo(-0.12, -0.2, -0.05, -0.15); c.quadraticCurveTo(0.02, -0.2, 0.03, -0.3); c.lineTo(0.03, -0.62); c.closePath(); }, WATERY, 0.66, { from: -0.13, to: 0.03, rim: NIGHTLY, wide: 0.012 });
      for (const [x0, x1, y] of [[-0.42, -0.17, -0.3], [0.07, 0.42, -0.34]]) { slab(t, [[x0, -0.66], [x0, y], [x1, y], [x1, -0.66]], MILKY, 0.8); for (let x = x0 + 0.05; x < x1 - 0.04; x += 0.085) t.piece(c => { c.moveTo(x, -0.6); c.lineTo(x, y - 0.12); c.quadraticCurveTo(x + 0.026, y - 0.05, x + 0.052, y - 0.12); c.lineTo(x + 0.052, -0.6); c.closePath(); }, WATERY, 0.68, { from: x, to: x + 0.05, rim: LINE, wide: 0.006 }); }
      const wall = (points: [number, number][]) => { const low = [...points].reverse().map(([x, y]): [number, number] => [x, y - 0.2]); slab(t, [...points, ...low], MILKY, 0.95); points.slice(1).forEach(([x1, y1], i) => { const [x0, y0] = points[i], n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.085); for (let k = 0; k < n; k++) { const [a, b] = [(k + 0.2) / n, (k + 0.8) / n]; slab(t, [[x0 + (x1 - x0) * a, y0 + (y1 - y0) * a - 0.01], [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a + 0.055], [x0 + (x1 - x0) * ((a + b) / 2), y0 + (y1 - y0) * ((a + b) / 2) + 0.08], [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b + 0.055], [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b - 0.01]], MILKY, 0.95, 0.006); } for (const d of [0.05, 0.085]) scratch(t, [[x0, y0 - d], [x1, y1 - d]], 0.006); }); };
      plain(t, -1, -1, 1, -0.84, [css(WATER, 0.8), css(WATER, 0.95)], 0.5);
      wall([[-0.98, -0.42], [-0.66, -0.5], [-0.42, -0.66], [0.42, -0.66], [0.66, -0.5], [0.98, -0.42]]);
      trim(t, -0.42, -0.84, 0.42, -0.84, WATERY, 0.011);
    },
  },
  // Sab'ai sayyor: the king listens to a harp; seven planets go round over them.
  {
    back: t => { lattice(t, -1, -0.5, -0.5, 1); lattice(t, 0.5, -0.5, 1, 1); curtain(t, -0.5, 0.5); for (const x of [-0.5, 0.5]) trim(t, x, 1, x, -0.5, MILKY, 0.014); for (let i = 0; i < 7; i++) { const a = 0.62 + i * 0.318; t.at(Math.cos(a) * 0.82, Math.sin(a) * 0.82, a, u => { for (let k = 0; k < 8; k++) u.at(0, 0, (k * Math.PI) / 4, v => v.piece(petal(0.062, 0.03), LIMY, 0.6, { to: 0.06, wide: 0.004 })); u.ball(0, 0, 0.022, NIGHTLY, 0.85); }); } },
    clay: c => {
      bust(c, -0.5, 0.24, 0.17, WATER, { shirt: LIME });
      arm(c, [-0.32, -0.12], [-0.2, -0.42], [-0.16, -0.02], 0.17, LIME, 1.75, -1, { bent: 0.55 });
      arm(c, [-0.68, -0.12], [-0.8, -0.42], [-0.56, -0.56], 0.17, LIME, -0.15, 1, { bent: 0.2 });
      c.head(-0.5, 0.24, 0.05, 0.19, { way: 0.34, stern: 0.35, smile: 0.35, age: 0.15, tone: FLESH });
      whiskers(c, -0.5, 0.24, 0.17, 0.34, -0.35);
      turban(c, -0.5, 0.25, 0.19, 0.34, MILK);
      locks(c, 0.56, 0.2, 0.17, 3.6, 1);
      bust(c, 0.54, 0.18, 0.15, MILK, { shirt: LIME, wide: 0.86 });
      arm(c, [0.42, -0.14], [0.3, -0.36], [0.1, -0.08], 0.14, MILK, 2.6, 1, { bent: 0.3, sleeve: 0.9 });
      arm(c, [0.68, -0.16], [0.6, -0.42], [0.2, -0.3], 0.14, MILK, 2.9, -1, { bent: 0.3, sleeve: 0.9 });
      c.head(0.54, 0.2, 0.05, 0.17, { way: -0.42, smile: 0.4, age: 0, wide: 0.92, tone: FLESH });
      c.strands(26, t => [0.52 + (t - 0.5) * 0.06, 0.36], t => [0.54 + (t - 0.5) * 0.3, 0.37 - Math.abs(t - 0.5) * 0.08], t => [0.54 + (t - 0.5) * 0.34, 0.24 - Math.abs(t - 0.5) * 0.1], 0.13, 0.014, { tone: NIGHT });
    },
    front: t => {
      plume(t, -0.46, 0.5, 0.2, 1.9);
      t.piece(c => { c.moveTo(-0.25, 0.14); c.lineTo(-0.07, 0.14); c.bezierCurveTo(-0.07, 0.06, -0.11, 0.05, -0.13, 0.03); c.lineTo(-0.19, 0.03); c.bezierCurveTo(-0.21, 0.05, -0.25, 0.06, -0.25, 0.14); c.closePath(); }, LIMY, 0.95, { from: -0.25, to: -0.07, rim: LINE, wide: 0.008 });
      // A diadem and a veil of the musician.
      for (let i = -2; i <= 2; i++) t.at(0.5 + i * 0.05, 0.355 - Math.abs(i) * 0.014, Math.PI / 2, u => u.piece(petal(0.085, 0.055), LIMY, 0.95, { to: 0.085, rim: LINE, wide: 0.005 }));
      // The harp: a bow that bends forward at its top, a bar at the foot, strings between.
      const bow: [number, number, number][] = [[0.3, -0.46, 0.03], [0.34, -0.1, 0.036], [0.32, 0.28, 0.034], [0.2, 0.56, 0.03], [0.02, 0.66, 0.026], [-0.1, 0.58, 0.022], [-0.08, 0.5, 0.02]];
      for (let i = 0; i < 12; i++) { const q = i / 11; scratch(t, [[0.04 + q * 0.25, -0.42], [0.0 + q * 0.33, 0.63 - q * q * 0.5]], 0.0055, NIGHTLY); }
      t.stem(bow, LIMY, 0.9);
      for (const [x, y] of bow) t.ball(x, y, 0.017, NIGHTLY, 1);
      t.stem([[-0.02, -0.44, 0.024], [0.34, -0.46, 0.03]], LIMY, 0.9);
      table(t, -0.58, 0.5);
    },
  },
  // Farhod va Shirin: at a window behind which the mountain stands that he is to cut through.
  {
    back: t => {
      for (const s of [1, -1]) { plain(t, Math.min(s * 0.36, s * 1), -0.5, Math.max(s * 0.36, s * 1), 1, pair(LIME), 0.4); for (let i = 0; i < 24; i++) t.ball(s * (0.5 + (i % 4) * 0.13 + (Math.floor(i / 4) % 2) * 0.06), -0.35 + Math.floor(i / 4) * 0.22, 0.017, WATERY, 0.5); trim(t, s * 0.4, 1, s * 0.4, -0.5, MILKY, 0.015); }
      t.piece(c => { c.moveTo(-0.34, -0.6); c.lineTo(-0.34, 0.5); c.quadraticCurveTo(-0.3, 0.76, 0, 0.94); c.quadraticCurveTo(0.3, 0.76, 0.34, 0.5); c.lineTo(0.34, -0.6); c.closePath(); }, WATERY, 0.3, { from: -0.34, to: 0.34, rim: NIGHTLY, wide: 0.022 });
      for (const [x, y, w, h] of [[0.14, -0.3, 0.17, 0.72], [-0.17, -0.3, 0.14, 0.52], [0, -0.3, 0.2, 0.98]]) { slab(t, [[x - w, y], [x - w * 0.7, y + h * 0.5], [x - w * 0.34, y + h * 0.62], [x - w * 0.12, y + h], [x + w * 0.1, y + h * 0.93], [x + w * 0.38, y + h * 0.58], [x + w * 0.72, y + h * 0.42], [x + w, y]], [css(WATER, 0.9), css(MILK, 0.98)], 0.42); for (const q of [-0.3, 0.02, 0.34]) scratch(t, [[x + w * q, y + h * (0.84 - Math.abs(q))], [x + w * (q * 1.4 + 0.06), y + h * 0.42], [x + w * (q * 1.7 - 0.04), y + h * 0.06]], 0.006); }
      // The water that he led through the rock.
      t.stem([[0.02, 0.4, 0.01], [-0.03, 0.2, 0.014], [0.05, 0.04, 0.018], [-0.04, -0.16, 0.026]], MILKY, 0.55);
    },
    clay: c => {
      locks(c, -0.53, 0.24, 0.17, 3.8, -1);
      bust(c, -0.52, 0.22, 0.155, MILK, { shirt: LIME, wide: 0.88 });
      arm(c, [-0.38, -0.1], [-0.3, -0.38], [-0.14, -0.02], 0.145, MILK, 1.35, -1, { bent: 0.6, sleeve: 1.05 });
      c.head(-0.52, 0.24, 0.05, 0.175, { way: 0.42, lean: -0.1, smile: 0.45, age: 0, wide: 0.92, tone: FLESH });
      c.strands(26, t => [-0.5 + (t - 0.5) * 0.06, 0.4], t => [-0.52 + (t - 0.5) * 0.3, 0.41 - Math.abs(t - 0.5) * 0.08], t => [-0.52 + (t - 0.5) * 0.35, 0.27 - Math.abs(t - 0.5) * 0.1], 0.13, 0.015, { tone: NIGHT });
      bust(c, 0.53, 0.26, 0.17, WATER, { shirt: MILK });
      arm(c, [0.36, -0.1], [0.28, -0.4], [0.5, -0.22], 0.16, LIME, 0.65, 1, { bent: 0.3 });
      c.head(0.53, 0.28, 0.05, 0.185, { way: -0.55, stern: 0.15, smile: 0.25, age: 0.05, tone: FLESH });
      whiskers(c, 0.53, 0.28, 0.16, -0.55, -0.45);
      turban(c, 0.53, 0.29, 0.185, -0.5, MILK);
      // His pick, over the shoulder.
      c.limb([[0.84, -0.6, 0.02, 0.022], [0.74, 0.62, 0.02, 0.022]], { tone: SAND }).limb([[0.56, 0.56, 0.05, 0.016], [0.74, 0.64, 0.06, 0.036], [0.93, 0.5, 0.05, 0.012]], { tone: WATER });
    },
    front: t => {
      slab(t, [[-0.69, 0.4], [-0.35, 0.44], [-0.33, 0.56], [-0.5, 0.6], [-0.7, 0.53]], LIMY, 0.95);
      for (let i = 0; i < 5; i++) t.ball(-0.655 + i * 0.072, 0.47 + i * 0.008, 0.02, NIGHTLY, 1);
      trim(t, -0.69, 0.41, -0.35, 0.45, MILKY, 0.01);
      plume(t, -0.5, 0.6, 0.2, 2.3);
      t.stem([[-0.7, 0.5, 0.03], [-0.8, 0.2, 0.05], [-0.86, -0.2, 0.075], [-0.84, -0.62, 0.09]], MILKY, 0.8);
      plume(t, 0.56, 0.53, 0.15, 1.1);
      t.piece(c => { c.moveTo(-0.23, 0.2); c.lineTo(-0.05, 0.2); c.bezierCurveTo(-0.05, 0.12, -0.09, 0.11, -0.11, 0.09); c.lineTo(-0.17, 0.09); c.bezierCurveTo(-0.19, 0.11, -0.23, 0.12, -0.23, 0.2); c.closePath(); }, LIMY, 0.95, { from: -0.23, to: -0.05, rim: LINE, wide: 0.008 });
      for (let i = 0; i < 7; i++) t.ball(-0.6 + i * 0.027, -0.035 - Math.sin((i / 6) * Math.PI) * 0.06, 0.014, LIMY, 0.95);
      table(t, -0.56, 0.48);
    },
  },
  // Layli va Majnun: in the desert under the stars, the gazelle that is his only friend between them.
  {
    back: t => { const sky: Glaze = [css(WATER, 0.92), css(MILK, 0.96)]; t.piece(round(0, 0, 1.1), sky, 0.24, { from: -1.6, to: 1.4, wide: 0.002 }); for (const [x, y, r] of [[-0.3, 0.72, 0.06], [-0.06, 0.58, 0.075], [0.16, 0.76, 0.062], [0.02, 0.85, 0.045], [-0.5, 0.6, 0.045], [0.36, 0.64, 0.05], [0.17, 0.5, 0.05]]) t.at(x, y, 0.3, u => { for (let k = 0; k < 6; k++) u.at(0, 0, (k * Math.PI) / 3, v => v.piece(petal(r, r * 0.55), LIMY, 0.55, { to: r, rim: LINE, wide: 0.005 })); u.ball(0, 0, r * 0.26, LIMY, 0.8); }); for (const s of [1, -1]) for (const [x, h, w] of [[0.9, 1.05, 0.13], [0.78, 0.72, 0.1], [0.99, 0.66, 0.12]]) slab(t, [[s * (x - w), -0.5], [s * (x - w * 0.86), -0.5 + h * 0.7], [s * (x - w * 0.2), -0.5 + h], [s * (x + w * 0.5), -0.5 + h * 0.86], [s * (x + w), -0.5]], [css(WATER, 0.72), css(WATER, 0.98)], 0.4); },
    clay: c => {
      // Hills like waves.
      for (const [x, y, rx, ry, k] of [[-0.75, -0.95, 0.6, 0.42, 0.9], [0.8, -0.95, 0.62, 0.45, 0.94], [0, -1.02, 0.66, 0.44, 1], [-0.42, -1.1, 0.5, 0.36, 0.86], [0.44, -1.12, 0.52, 0.36, 0.84]] as const) c.ball(x, y, -0.34 + k * 0.1, rx, ry, 0.2, 0, { tone: [WATER[0] * k, WATER[1] * k, WATER[2] * k * 0.9], blend: 0 });
      // She reaches out a hand, he sits with bare shoulders and his hair down.
      bust(c, -0.5, 0.2, 0.155, MILK, { shirt: LIME, wide: 0.9 });
      arm(c, [-0.38, -0.12], [-0.26, -0.34], [-0.06, 0.0], 0.14, MILK, 1.0, -1, { bent: 0.05, sleeve: 0.9 });
      c.head(-0.5, 0.24, 0.05, 0.175, { way: 0.5, smile: 0.25, age: 0, wide: 0.92, tone: FLESH });
      c.strands(28, t => [-0.48 + (t - 0.5) * 0.06, 0.41], t => [-0.5 + (t - 0.5) * 0.31, 0.41 - Math.abs(t - 0.5) * 0.08], t => [-0.5 + (t - 0.5) * 0.36, 0.25 - Math.abs(t - 0.5) * 0.12], 0.13, 0.015, { tone: NIGHT });
      locks(c, 0.52, 0.24, 0.18, 2.5, 0, [88, 96, 150]);
      bust(c, 0.52, 0.22, 0.165, FLESH, { shirt: FLESH, wide: 0.94 });
      c.limb([[0.72, -0.16, 0.12, 0.13], [0.7, -0.5, 0.14, 0.17], [0.5, -0.76, 0.1, 0.16], [0.14, -0.72, 0.1, 0.1]], { tone: [126, 132, 160], folds: 6, deep: 0.14, blend: 0.01 });
      arm(c, [0.37, -0.1], [0.22, -0.32], [0.32, 0.0], 0.15, FLESH, 1.9, -1, { bent: 0.5, sleeve: 0.9 });
      c.head(0.52, 0.26, 0.05, 0.18, { way: -0.5, stern: 0.1, smile: 0, age: 0.35, tone: FLESH });
      whiskers(c, 0.52, 0.26, 0.17, -0.5, 0.1, [88, 96, 150]);
      c.strands(30, t => [0.5 + (t - 0.5) * 0.06, 0.44], t => [0.52 + (t - 0.5) * 0.34, 0.44 - Math.abs(t - 0.5) * 0.07], t => [0.52 + (t - 0.5) * 0.4, 0.2 - Math.abs(t - 0.5) * 0.16], 0.12, 0.017, { tone: [88, 96, 150] });
      // The gazelle lies between them and looks up at her.
      const fur: Tone = [214, 206, 166];
      c.ball(0.06, -0.52, 0.12, 0.24, 0.12, 0.1, 0.1, { tone: fur, blend: 0.02 }).limb([[-0.1, -0.46, 0.16, 0.07], [-0.17, -0.3, 0.18, 0.045], [-0.17, -0.2, 0.18, 0.045]], { tone: fur, blend: 0.02 }).limb([[-0.15, -0.16, 0.2, 0.05], [-0.25, -0.18, 0.2, 0.026]], { tone: fur, blend: 0.02 });
      for (const a of [0, 0.05]) c.limb([[-0.13 + a, -0.12, 0.2, 0.012], [-0.08 + a, -0.02, 0.2, 0.01], [-0.1 + a * 1.6, 0.07, 0.2, 0.006]], { tone: NIGHT });
      c.limb([[-0.02, -0.6, 0.2, 0.035], [-0.2, -0.63, 0.2, 0.022], [-0.05, -0.66, 0.2, 0.018]], { tone: fur }).ball(-0.17, -0.155, 0.25, 0.008, 0.008, 0.01, 0, { tone: INK, blend: 0 });
    },
    front: t => {
      // Her veil with its border, a jewel on the brow.
      t.stem([[-0.56, 0.42, 0.03], [-0.7, 0.26, 0.045], [-0.76, -0.1, 0.06], [-0.84, -0.5, 0.085], [-0.8, -0.72, 0.1]], MILKY, 0.82);
      for (let i = 0; i < 17; i++) { const q = i / 16; t.ball(-0.6 - q * 0.2 + Math.sin(q * 3) * 0.02, 0.38 - q * 1.06, 0.013, i % 2 ? LIMY : NIGHTLY, 0.9); }
      t.ball(-0.45, 0.4, 0.022, LIMY, 1).ball(-0.45, 0.355, 0.012, NIGHTLY, 1);
      for (let i = 0; i < 7; i++) t.ball(-0.58 + i * 0.028, -0.05 - Math.sin((i / 6) * Math.PI) * 0.06, 0.013, LIMY, 0.95);
      for (let k = 0; k < 9; k++) scratch(t, Array.from({ length: 9 }, (_, i): [number, number] => { const q = i / 8; return [-0.95 + k * 0.1 + q * 0.5, -0.94 + Math.sin(q * 3 + k) * 0.05 + (k % 3) * 0.05]; }), 0.006);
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
];
/** Points of one picture on the sheet, and how the pictures lie there. */
export const MEDALS = { size: 560, columns: 3, rows: 2 };
/** One picture: its colours, or its heights. */
function picture({ back, clay, front }: Scene, size: number, high: boolean) {
  const { canvas, c } = paper(size, size), t = new Tiles(c, high), ready = () => { c.save(); c.translate(size / 2, size / 2); c.scale(size / 2 / 1.02, -size / 2 / 1.02); };
  c.fillStyle = high ? '#404040' : css(WATER, 1.12);
  c.fillRect(0, 0, size, size);
  ready();
  back(t);
  c.restore();
  const model = new Clay(size);
  clay(model);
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
    const cloud = 0.95 + 0.09 * noise(x * 9, y * 9) + 0.05 * noise(x * 60, y * 60);
    for (let n = 0; n < 3; n++) { const tone = high ? Math.max(0, Math.min(255, 150 + v * 330)) : tones[k * 4 + n] * lit * cloud; d[k * 4 + n] = tone + ((high ? 70 : INK[n]) - tone) * line * (high ? 0.5 : 0.92); }
  }
  c.putImageData(sheet, 0, 0);
  ready();
  front?.(t);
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

const WHICH = [0, 1];
/** All of one dome, to look at while drawing. */
export function trial() {
  const { canvas, c } = paper(2400, 1200);
  c.fillStyle = '#c9cbd2';
  c.fillRect(0, 0, 2400, 1200);
  for (const [i, d] of [DOMES[WHICH[0]], DOMES[WHICH[1]]].entries()) {
    for (let k = 0; k < 12; k++) for (const s of [1, -1]) {
      c.save();
      c.translate(600 + i * 1200, 600);
      c.scale(600 / 2.9, 600 / 2.9);
      c.rotate((k * Math.PI) / 6);
      c.scale(1, s);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(3.2, 0);
      c.lineTo(3.2, 3.2 * Math.tan(Math.PI / 12) + 0.004);
      c.closePath();
      c.clip();
      dome(new Tiles(c, false), d);
      c.restore();
    }
  }
  return canvas;
}
