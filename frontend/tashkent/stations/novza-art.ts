import { foliage, paper, relief, ribbon, scroll } from '../../../engine/metro/relief.ts';

// Novza: the carved cell in the middle of a group, the inserts between the arcs, and the mosaic of stone upstairs after the works of Hamza.
// Places, sizes, stone and subjects as in life, the drawing is our own.

const grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`;
type Path = [number, number, number][];

/** What the picture of the carved cell takes across, metres; its field reaches 0.8 m from the middle to a corner. */
export const GANCH = 2.2;
/** A star of eight rays in a wreath, six pairs of scrolls with a flower in each, six palmettes towards the corners: one twelfth is drawn, the rest is its reflection. */
export const ganch = () => relief((c, W) => {
  const s = W / GANCH, hex = (r: number) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
  c.fillStyle = grey(0.62); c.fillRect(0, 0, W, W);
  c.translate(W / 2, W / 2);
  const line = (path: Path, tall = 1) => ribbon(c, path.map(([x, y, r]): [number, number, number] => [x * s, y * s, r * s]), tall), dot = (x: number, y: number, r: number, tall = 0.95) => line([[x, y, r], [x + 0.0006, y, r]], tall);
  // The border: a cord between two fillets, then the sunken field.
  for (const [r, v] of [[0.885, 0.78], [0.865, 0.4], [0.83, 0.78], [0.808, 0.12]] as const) { c.fillStyle = grey(v); hex(r * s); c.fill(); }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 17; k++) { const [a, b] = [(i * Math.PI) / 3, ((i + 1) * Math.PI) / 3], t = (k + 0.5) / 17, r = 0.847; dot(r * (Math.cos(a) * (1 - t) + Math.cos(b) * t), r * (Math.sin(a) * (1 - t) + Math.sin(b) * t), 0.019, 0.8); }
  const leaf = (x: number, y: number, turn: number, long: number, bend: number): Path => Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = turn + bend * t; return [x + Math.cos(a) * long * t, y + Math.sin(a) * long * t, long * 0.19 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.06)) + 0.0015]; });
  const flower = (x: number, y: number, r: number, turn: number) => { for (let i = 0; i < 5; i++) { const a = turn + (i / 5) * Math.PI * 2; line([[x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, r * 0.17], [x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, r * 0.34]], 0.97); } dot(x, y, r * 0.24, 1); };
  for (let i = 0; i < 6; i++) for (const way of [1, -1]) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.scale(1, way);
    // Towards a corner: a stem with a palmette.
    line([[0.17, 0, 0.011], [0.34, 0, 0.012], [0.5, 0, 0.01], [0.58, 0, 0.008]]);
    line(leaf(0.56, 0, 0, 0.17, 0), 1); line(leaf(0.555, 0.004, 0.55, 0.15, 0.5), 0.95); line(leaf(0.53, 0.006, 1.1, 0.12, 0.8), 0.9);
    line(leaf(0.36, 0.008, 0.9, 0.13, -0.9), 0.9); line(leaf(0.24, 0.008, 0.75, 0.1, 0.9), 0.9);
    // A scroll that winds round a flower half-way to the side, a smaller one over it.
    const big = scroll(0.2, 0.045, 0.5, 0.235, 1, 0.07, 1.35); line(big);
    const [u, v] = big.at(-1)!; flower(u, v, 0.062, 0.4);
    const small = scroll(0.5, 0.11, 0.35, 0.155, 1, 0.075, 1.3); line(small, 0.95);
    const [p, q] = small.at(-1)!; flower(p, q, 0.036, 0.9);
    for (const [x, y, turn, long, bend] of [[0.3, 0.1, -0.2, 0.1, -0.7], [0.4, 0.17, 0.2, 0.11, -0.9], [0.43, 0.27, 1.1, 0.1, -0.8], [0.33, 0.32, 1.9, 0.09, 0.8], [0.58, 0.2, 0.9, 0.09, 0.8], [0.65, 0.1, 0.2, 0.08, 0.9], [0.5, 0.33, 0.5, 0.1, 0.7], [0.2, 0.18, 1.4, 0.08, 0.7]]) line(leaf(x, y, turn, long, bend), 0.85);
    c.restore();
  }
  // The heart: a star over a wreath of round petals.
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; line([[Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.009], [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.02]], 0.9); }
  c.fillStyle = grey(0.3); c.beginPath(); c.arc(0, 0, 0.105 * s, 0, 7); c.fill();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line([[0, 0, 0.024], [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.017], [Math.cos(a) * 0.098, Math.sin(a) * 0.098, 0.003]], 1); }
}, [1024, 1024], { depth: 0.03, span: GANCH, soft: 1 });

/** The dense carving of the inserts: small leaves and curls, a metre to a picture, without end. */
export const thicket = () => relief((c, W, H) => { c.fillStyle = grey(0.1); c.fillRect(0, 0, W, H); foliage(c, [0, 0, W, H], W * 0.13, 11); }, [512, 512], { depth: 0.022, span: 1 });

// ---------- the mosaic ----------

/** The page with the mosaic, and the wall that it covers, metres: its corners lie behind the vault. */
export const HAMZA = 'hamza', FIELD = { wide: 12.4, high: 4.5 };
type P = [x: number, y: number];
// Marbles, each with a few pieces of it that differ.
const OCHRE = ['#a87c3c', '#9a6d30', '#b98d4a', '#8a5f2a'], SAND = ['#b7a078', '#a58d66', '#c6b38e', '#96805c'], ROSE = ['#8f6252', '#9d7160', '#805446', '#aa8070'], MAROON = ['#4d2420', '#5b2d27', '#401c19'], OLIVE = ['#666a3c', '#777b48', '#555a33'], TEAL = ['#3d6460', '#4b7671', '#335350', '#5a8580'], SLATE = ['#5b5f74', '#6c7086', '#4a4e62'], PLUM = ['#43303f', '#523c4c', '#382833'], BLACK = ['#1e1b22', '#28242c', '#17151a'], WHITE = ['#cfc9ba', '#bfb9aa', '#dcd7ca'], GREEN = ['#98a35c', '#7f8b4a', '#b0ba78'], BLUE = ['#2f4582', '#3d5596', '#263869'], SKIN = ['#c79a66', '#bd8f5b'], SHADE = ['#99693f', '#8b5d36'];

/** A teacher with an open book before the sun; on the left a school where letters are learnt, on the right people who have risen, a banner over them; a town and a field of cotton at the sides. */
export const hamza = () => {
  const W = 2048, H = Math.round((W * FIELD.high) / FIELD.wide), s = W / FIELD.wide, { canvas, c } = paper(W, H);
  let now = 4711;
  const dice = (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647), one = (list: string[]) => list[Math.floor(dice(0, list.length - 0.001))];
  c.setTransform(s, 0, 0, -s, (FIELD.wide / 2) * s, FIELD.high * s);
  c.lineJoin = 'round';
  const path = (shape: P[]) => { c.beginPath(); shape.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
  /** Fills an outline with pieces of one marble, laid in rows that lean by `turn`; a thin dark joint goes round it. */
  const lay = (shape: P[], tones: string[], size = 0.3, turn = 0, joint = 0.012) => {
    const [xs, ys] = [0, 1].map(i => shape.map(p => p[i])), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], far = Math.hypot(x1 - x0, y1 - y0) / 2 + size;
    c.save();
    path(shape); c.clip();
    c.translate((x0 + x1) / 2, (y0 + y1) / 2); c.rotate(turn);
    c.strokeStyle = 'rgba(24,17,14,0.45)'; c.lineWidth = 0.005;
    for (let y = -far; y < far;) {
      const h = size * dice(0.6, 1.2);
      for (let x = -far - dice(0, size); x < far;) { const w = size * dice(0.5, 1.5), k = dice(-0.18, 0.18) * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w + k, y + h); c.lineTo(x + k, y + h); c.closePath(); c.fillStyle = one(tones); c.fill(); c.stroke(); x += w; }
      y += h;
    }
    c.restore();
    if (joint) { path(shape); c.strokeStyle = '#1c1411'; c.lineWidth = joint; c.stroke(); }
  };
  const moved = (shape: P[], x: number, y: number, k = 1, flip = 1): P[] => shape.map(([a, b]) => [x + a * k * flip, y + b * k]);
  /** An arm or a pole: places with half its width there. */
  const limb = (way: [x: number, y: number, r: number][], tones: string[], size = 0.16, turn = 0.6) => {
    const edge = (e: number): P[] => way.map(([x, y, r], i) => { const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]], far = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / far) * r * e, y + ((b[0] - a[0]) / far) * r * e]; });
    lay([...edge(1), ...edge(-1).reverse()], tones, size, turn);
  };
  const oval = (x: number, y: number, rx: number, ry = rx, n = 28, from = 0, to = Math.PI * 2): P[] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  /** Cloth falls in folds: narrow wedges of a darker or a lighter stone from a place downwards. */
  const folds = (list: [x0: number, y0: number, x1: number, y1: number, wide: number][], tones: string[]) => { for (const [x0, y0, x1, y1, w] of list) lay([[x0, y0], [x1 - w / 2, y1], [x1 + w / 2, y1]], tones, 0.2, 1.4, 0.005); };
  /** A head, `h` high, that looks a little to the side `way`: planes of light and shade, as such pictures have them. */
  const head = (x: number, y: number, h: number, way: 1 | -1, { hair = BLACK, lip = false, beard = false }: { hair?: string[]; lip?: boolean; beard?: boolean } = {}) => {
    const put = (shape: P[], tones: string[], joint = 0.006) => lay(moved(shape, x, y, h, way), tones, 0.3, 0.3, joint), line = (shape: P[], css: string) => { path(moved(shape, x, y, h, way)); c.fillStyle = css; c.fill(); };
    put([[-0.16, -0.72], [0.2, -0.72], [0.17, -0.3], [-0.2, -0.3]], SHADE);
    put([[-0.36, 0.42], [0.34, 0.42], [0.4, 0.1], [0.36, -0.2], [0.2, -0.46], [0.02, -0.5], [-0.2, -0.4], [-0.35, -0.14], [-0.4, 0.1]], SKIN, 0.01);
    put([[-0.36, 0.42], [-0.12, 0.42], [-0.19, 0.12], [-0.13, -0.16], [-0.08, -0.46], [-0.2, -0.4], [-0.35, -0.14], [-0.4, 0.1]], SHADE, 0);
    put([[0.1, 0.16], [0.02, -0.12], [0.07, -0.15], [0.19, -0.13]], SHADE, 0);
    for (const [a, w] of [[-0.06, 0.13], [0.27, 0.11]] as const) {
      line([[a - w, 0.08], [a, 0.135], [a + w, 0.08], [a, 0.035]], '#d8cdb8'); line(oval(a + 0.02, 0.085, 0.045, 0.05, 10), '#1c1512');
      line([[a - w * 1.2, 0.17], [a, 0.235], [a + w * 1.25, 0.19], [a + w, 0.16], [a, 0.19], [a - w, 0.145]], '#1e1613');
    }
    line([[0.0, -0.27], [0.1, -0.245], [0.22, -0.27], [0.11, -0.325]], '#7c3f31');
    if (lip) line([[-0.06, -0.23], [0.1, -0.15], [0.27, -0.23], [0.24, -0.25], [0.1, -0.2], [-0.03, -0.25]], '#1e1613');
    if (beard) put([[-0.3, -0.1], [-0.18, -0.25], [0.08, -0.36], [0.3, -0.25], [0.36, -0.1], [0.3, -0.4], [0.06, -0.6], [-0.2, -0.46]], hair, 0);
    put([[-0.41, 0.1], [-0.44, 0.5], [-0.2, 0.66], [0.2, 0.66], [0.42, 0.48], [0.39, 0.22], [0.3, 0.42], [-0.1, 0.44], [-0.3, 0.3]], hair);
  };
  /** A skullcap with white almonds on it. */
  const cap = (x: number, y: number, h: number) => { lay(moved([[-0.42, 0.34], [0.42, 0.36], [0.35, 0.68], [-0.34, 0.68]], x, y, h), BLACK, 0.3, 0); for (const a of [-0.27, 0, 0.27]) { path(oval(x + a * h, y + 0.5 * h, 0.075 * h, 0.1 * h, 10, 0, Math.PI)); c.fillStyle = '#d6d0c2'; c.fill(); } };
  const hand = (x: number, y: number, k: number, turn: number, open = false) => { c.save(); c.translate(x, y); c.rotate(turn); lay([[-0.07 * k, -0.08 * k], [0.07 * k, -0.08 * k], [0.085 * k, 0.07 * k], [-0.08 * k, 0.08 * k]], SKIN, 0.2, 0, 0.007); for (let i = 0; i < 4; i++) lay(moved([[-0.018, 0], [0.018, 0], [0.014, open ? 0.12 : 0.05], [-0.014, open ? 0.12 : 0.05]], (-0.06 + i * 0.041) * k, 0.07 * k, k), SKIN, 0.2, 0, 0.005); lay(moved([[0, 0], [0.05, 0.075], [0.025, 0.09], [-0.025, 0.03]], 0.08 * k, -0.01 * k, k), SKIN, 0.2, 0, 0.005); c.restore(); };
  const book = (x: number, y: number, k: number, turn = 0) => { c.save(); c.translate(x, y); c.rotate(turn); for (const e of [1, -1]) { lay([[0, -0.15 * k], [e * 0.27 * k, -0.09 * k], [e * 0.27 * k, 0.2 * k], [0, 0.13 * k]], WHITE, 0.4, 0); c.strokeStyle = 'rgba(60,50,46,0.7)'; c.lineWidth = 0.007; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(e * 0.05 * k, (0.07 - i * 0.055) * k); c.lineTo(e * 0.23 * k, (0.125 - i * 0.055) * k); c.stroke(); } } c.restore(); };

  // The ground: bands that sweep over the whole wall, warm by the sun and cool behind the school and the people.
  const wave = (k: number, x: number) => k * 0.62 - 0.4 + Math.sin(x * 0.62 + k * 0.9) * 0.34 + 0.045 * x * (k % 2 ? 1 : -1);
  [SLATE, ROSE, SAND, OCHRE, ROSE, SAND, SLATE, ROSE, OCHRE, MAROON].forEach((tones, k) => lay([...Array.from({ length: 41 }, (_, i): P => [-6.3 + i * 0.315, wave(k, -6.3 + i * 0.315)]), ...Array.from({ length: 41 }, (_, i): P => [6.3 - i * 0.315, wave(k + 1, 6.3 - i * 0.315) + 0.02])], tones, 0.42, (k % 3) * 0.3 - 0.2));
  for (const [r, tones] of [[1.5, ROSE], [1.28, OCHRE], [1.06, SAND]] as const) lay(oval(0.05, 2.95, r, r, 48), tones, 0.28, r * 2);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; lay([[0.05 + Math.cos(a - 0.05) * 1.3, 2.95 + Math.sin(a - 0.05) * 1.3], [0.05 + Math.cos(a) * 1.48, 2.95 + Math.sin(a) * 1.48], [0.05 + Math.cos(a + 0.05) * 1.3, 2.95 + Math.sin(a + 0.05) * 1.3]], MAROON, 0.3, a, 0.006); }

  // The town on the left: a minaret, a dome with ribs, a portal.
  lay([[-6.15, 0.2], [-5.82, 0.2], [-5.87, 2.35], [-6.1, 2.35]], SAND, 0.16, 0); lay([[-6.16, 2.3], [-5.81, 2.3], [-5.85, 2.5], [-6.12, 2.5]], BLUE, 0.14, 0);
  lay([[-5.75, 0.2], [-4.75, 0.2], [-4.75, 1.5], [-5.75, 1.5]], SAND, 0.2, 0); lay([...oval(-5.25, 1.5, 0.5, 0.78, 20, 0, Math.PI)], TEAL, 0.16, 1.5);
  for (let i = -3; i <= 3; i++) lay([...oval(-5.25, 1.5, Math.abs(i) * 0.15 + 0.02, 0.77, 10, i < 0 ? Math.PI / 2 : 0, i < 0 ? Math.PI : Math.PI / 2), ...oval(-5.25, 1.5, Math.abs(i) * 0.15, 0.74, 10, i < 0 ? Math.PI : Math.PI / 2, i < 0 ? Math.PI / 2 : 0)], BLUE, 0.2, 0, 0);
  lay([[-5.52, 0.2], [-4.98, 0.2], [-4.98, 0.85], [-5.25, 1.18], [-5.52, 0.85]], BLACK, 0.3, 0); lay([[-5.43, 0.2], [-5.07, 0.2], [-5.07, 0.82], [-5.25, 1.04], [-5.43, 0.82]], BLUE, 0.2, 0);

  // The school: a board with the first letters, a teacher, a girl with braids, a boy.
  lay([[-4.0, 1.72], [-2.02, 1.84], [-2.02, 3.28], [-4.0, 3.2]], BLACK, 0.5, 0.06, 0.03);
  lay([[-4.06, 1.64], [-1.96, 1.77], [-1.96, 1.85], [-4.06, 1.72]], OCHRE, 0.3, 0.06);
  c.save(); c.translate(-3.52, 2.74); c.rotate(0.05); c.scale(0.01, -0.01); c.font = '700 46px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c9c1b2'; ['А', 'Б', 'В'].forEach((t, i) => c.fillText(t, i * 46, 0)); c.restore();
  for (let i = 0; i < 3; i++) lay([[-3.72, 2.34 - i * 0.15], [-2.72, 2.4 - i * 0.15], [-2.72, 2.422 - i * 0.15], [-3.72, 2.362 - i * 0.15]], WHITE, 0.4, 0, 0);
  lay([[-4.85, 0.25], [-3.98, 0.25], [-4.1, 1.2], [-4.12, 1.86], [-4.28, 1.98], [-4.5, 1.98], [-4.66, 1.84], [-4.66, 1.2]], GREEN, 0.17, 0.5); folds([[-4.52, 1.5, -4.62, 0.27, 0.16], [-4.36, 1.4, -4.36, 0.27, 0.12], [-4.24, 1.3, -4.12, 0.27, 0.13]], TEAL);
  lay([[-4.62, 1.9], [-4.16, 1.9], [-4.16, 1.28], [-4.62, 1.28]], ROSE, 0.2, 0);
  head(-4.38, 2.28, 0.4, 1); cap(-4.38, 2.28, 0.4); for (const e of [-1, 1]) limb([[-4.38 + e * 0.19, 2.3, 0.03], [-4.38 + e * 0.23, 1.95, 0.035], [-4.38 + e * 0.2, 1.45, 0.02]], BLACK, 0.06, 0.8);
  limb([[-4.6, 1.8, 0.09], [-4.58, 1.42, 0.085], [-4.3, 1.42, 0.07]], GREEN); limb([[-4.18, 1.8, 0.09], [-4.08, 1.46, 0.085], [-4.24, 1.4, 0.07]], GREEN); book(-4.26, 1.5, 0.78);
  lay([[-3.5, 0.25], [-2.92, 0.25], [-2.88, 1.05], [-2.98, 1.42], [-3.14, 1.5], [-3.32, 1.5], [-3.46, 1.4], [-3.54, 1.05]], PLUM, 0.2, 0.2); lay([[-3.3, 1.5], [-3.14, 1.5], [-3.14, 0.26], [-3.27, 0.26]], SAND, 0.16, 0);
  head(-3.22, 1.78, 0.35, 1); limb([[-3.46, 1.34, 0.08], [-3.5, 1.02, 0.075], [-3.26, 0.98, 0.06]], PLUM); limb([[-2.98, 1.34, 0.08], [-2.9, 1.04, 0.075], [-3.12, 0.98, 0.06]], PLUM); book(-3.19, 1.05, 0.68);
  lay([[-2.3, 0.2], [-1.1, 0.2], [-1.3, 1.0], [-1.44, 1.72], [-1.34, 2.3], [-1.5, 2.46], [-1.76, 2.46], [-1.94, 2.3], [-1.84, 1.72], [-2.0, 1.0]], OCHRE, 0.16, 1.1); folds([[-1.78, 1.68, -2.12, 0.22, 0.22], [-1.66, 1.6, -1.74, 0.22, 0.16], [-1.54, 1.66, -1.34, 0.22, 0.2]], ROSE); folds([[-1.7, 1.5, -1.94, 0.22, 0.1], [-1.58, 1.5, -1.54, 0.22, 0.1]], SAND);
  lay([[-1.9, 1.76], [-1.38, 1.76], [-1.4, 1.64], [-1.88, 1.64]], MAROON, 0.2, 0);
  head(-1.64, 2.78, 0.42, -1); lay(moved([[-0.44, 0.0], [-0.52, 0.5], [-0.22, 0.74], [0.24, 0.74], [0.46, 0.52], [0.42, 0.3], [0.1, 0.46], [-0.24, 0.4], [-0.34, -0.1], [-0.3, -0.62], [-0.56, -0.5]], -1.64, 2.78, 0.42, -1), SLATE, 0.16, 0.7);
  limb([[-1.86, 2.3, 0.1], [-2.18, 2.34, 0.085], [-2.44, 2.56, 0.06]], OCHRE); hand(-2.5, 2.62, 0.95, 0.75, true); limb([[-1.42, 2.28, 0.1], [-1.24, 1.96, 0.09], [-1.46, 1.84, 0.065]], OCHRE); hand(-1.52, 1.84, 0.9, 1.5);

  // People who have risen, a banner of dark red stone over them.
  lay([[1.55, 3.05], [1.95, 3.5], [2.55, 3.72], [3.2, 3.42], [3.85, 3.3], [4.5, 3.5], [4.62, 2.95], [4.05, 2.72], [3.4, 2.85], [2.7, 3.12], [2.1, 2.98], [1.7, 2.62]], MAROON, 0.34, 0.3, 0.018); folds([[2.0, 3.45, 2.3, 3.0, 0.2], [2.9, 3.55, 3.1, 2.98, 0.24], [3.9, 3.28, 4.12, 2.78, 0.2]], ROSE);
  limb([[4.58, 0.5, 0.028], [4.53, 3.66, 0.028]], OCHRE, 0.3, 1.5);
  const riser = (x: number, tall: number, coat: string[], legs: string[], sash: string[], way: 1 | -1, more: { lip?: boolean; beard?: boolean; cap?: boolean; wrap?: string[] }) => {
    const k = tall / 2.6, at = (shape: P[]) => moved(shape, x, 0.2, k);
    lay(at([[-0.34, 0], [-0.04, 0], [0, 0.55], [0.06, 0], [0.38, 0], [0.34, 1.1], [-0.32, 1.1]]), legs, 0.2, 1.4); for (const e of [-0.2, 0.22]) lay(at([[e - 0.17, 0], [e + 0.18, 0], [e + 0.15, 0.42], [e - 0.14, 0.42]]), BLACK, 0.2, 1.5);
    lay(at([[-0.46, 0.78], [0.46, 0.78], [0.4, 1.3], [0.46, 1.84], [0.2, 2.0], [-0.2, 2.0], [-0.46, 1.84], [-0.4, 1.3]]), coat, 0.18, 1.3); folds(([[-0.25, 1.24, -0.32, 0.8, 0.13], [0.02, 1.2, 0.02, 0.8, 0.1], [0.24, 1.24, 0.3, 0.8, 0.13]] as [number, number, number, number, number][]).map(([a, b, d, e, w]) => [x + a * k, 0.2 + b * k, x + d * k, 0.2 + e * k, w * k]), BLACK);
    lay(at([[-0.12, 2.0], [0.13, 2.0], [0.02, 1.62]]), WHITE, 0.2, 0); lay(at([[-0.42, 1.24], [0.42, 1.24], [0.42, 1.38], [-0.42, 1.38]]), sash, 0.14, 0);
    head(x, 0.2 + 2.3 * k, 0.43 * k, way, more); if (more.cap) cap(x, 0.2 + 2.3 * k, 0.43 * k); if (more.wrap) { lay(moved([[-0.46, 0.26], [0.46, 0.28], [0.5, 0.5], [0.3, 0.72], [-0.3, 0.72], [-0.5, 0.48]], x, 0.2 + 2.3 * k, 0.43 * k), more.wrap, 0.1, 0.25); }
  };
  riser(3.98, 2.42, SLATE, OLIVE, ROSE, -1, {});
  riser(2.3, 2.5, OLIVE, SAND, MAROON, -1, { cap: true, beard: true });
  limb([[2.02, 2.0, 0.1], [1.86, 1.62, 0.09], [2.1, 1.44, 0.07]], OLIVE); limb([[1.75, 0.5, 0.026], [2.72, 2.72, 0.024]], OCHRE, 0.3, 1.2); lay([[2.58, 2.66], [2.9, 2.5], [2.98, 2.66], [2.74, 2.86]], SLATE, 0.3, 0); hand(2.14, 1.44, 0.95, 1.2);
  riser(3.14, 2.72, TEAL, PLUM, SAND, -1, { lip: true, wrap: BLUE });
  limb([[2.78, 2.1, 0.06], [3.02, 1.72, 0.06], [3.4, 1.42, 0.06]], OCHRE, 0.07, 1);
  limb([[3.5, 0.75, 0.05], [3.5, 1.5, 0.036], [3.5, 2.6, 0.014], [3.5, 2.95, 0.008]], BLACK, 0.3, 1.5); limb([[3.5, 0.55, 0.075], [3.5, 1.25, 0.045]], OCHRE, 0.2, 1.5);
  limb([[3.5, 2.06, 0.11], [3.7, 1.72, 0.1], [3.54, 1.6, 0.075]], TEAL); hand(3.5, 1.62, 0.95, 1.5); limb([[2.78, 2.04, 0.11], [2.76, 1.6, 0.1], [3.3, 1.36, 0.075]], TEAL); hand(3.42, 1.34, 0.95, -1.4);
  limb([[4.28, 1.94, 0.095], [4.5, 1.72, 0.085], [4.54, 1.9, 0.06]], SLATE); hand(4.55, 1.96, 0.9, 0);

  // Cotton in the corner on the right.
  for (const [x, tall] of [[5.0, 1.5], [5.45, 2.1], [5.92, 1.7]] as const) {
    limb([[x - 0.05, 0.1, 0.03], [x + 0.03, tall * 0.5, 0.024], [x - 0.02, tall, 0.014]], BLACK, 0.2, 1.5);
    for (let i = 0; i < 4; i++) { const y = tall * (0.3 + i * 0.22), e = i % 2 ? 1 : -1; lay(moved([[0, 0], [0.13, 0.11], [0.34, 0.1], [0.27, -0.03], [0.12, -0.07]], x, y - 0.1, 1, e), i % 2 ? OLIVE : GREEN, 0.14, 0.4); }
    for (let i = 0; i < 3; i++) { const [a, b] = [x + (i % 2 ? 0.17 : -0.15), tall * (0.42 + i * 0.27)]; lay(oval(a, b, 0.13, 0.12, 12), ROSE, 0.2, 0); for (const t of [0.5, 1.57, 2.64]) lay(oval(a + Math.cos(t) * 0.07, b + 0.02 + Math.sin(t) * 0.07, 0.068, 0.068, 12), WHITE, 0.3, 0, 0.007); }
  }

  // In the middle the teacher: a striped coat over a white shirt, a book in one hand, the other one raised.
  for (const [x, e] of [[-0.14, 1], [0.34, 1]] as const) lay(moved([[-0.17, 0], [0.2 * e, 0], [0.15, 0.24], [0.13, 0.86], [-0.15, 0.86], [-0.13, 0.28]], x, 0.14), BLACK, 0.24, 1.5);
  lay([[-0.34, 0.92], [0, 0.92], [0.08, 1.4], [0.18, 0.92], [0.5, 0.92], [0.46, 1.8], [-0.3, 1.8]], SLATE, 0.2, 1.3); folds([[-0.1, 1.6, -0.2, 0.95, 0.1], [0.28, 1.6, 0.36, 0.95, 0.1]], BLACK);
  lay([[-0.2, 2.76], [0.34, 2.76], [0.36, 1.62], [-0.22, 1.62]], WHITE, 0.24, 1.4); lay([[0.0, 2.8], [0.15, 2.8], [0.08, 2.46]], SKIN, 0.3, 0);
  for (const e of [1, -1]) {
    const coat = moved([[0.06, 2.8], [0.3, 2.84], [0.52, 2.68], [0.55, 2.0], [0.66, 0.92], [0.34, 0.84], [0.22, 1.8], [0.2, 2.4]], 0.07, 0, 1, e);
    lay(coat, TEAL, 0.17, 1.45);
    for (const u of [0.0, 1]) lay(moved([[0.26 + u * 0.14, 2.72 - u * 0.04], [0.31 + u * 0.14, 2.72 - u * 0.04], [0.47 + u * 0.13, 0.9 + u * 0.02], [0.41 + u * 0.13, 0.89 + u * 0.02]], 0.07, 0, 1, e), u ? OLIVE : OCHRE, 0.2, 1.5, 0.006);
  }
  lay([[-0.2, 1.72], [0.34, 1.72], [0.34, 1.9], [-0.2, 1.9]], MAROON, 0.14, 0); lay([[0.06, 1.74], [0.2, 1.74], [0.26, 1.3], [0.12, 1.28]], MAROON, 0.14, 1.4);
  limb([[-0.36, 2.66, 0.13], [-0.76, 2.56, 0.115], [-0.88, 2.98, 0.09]], TEAL); limb([[-0.87, 2.95, 0.085], [-0.89, 3.06, 0.07]], WHITE, 0.2, 0); hand(-0.9, 3.15, 1.25, 0.08, true);
  limb([[0.5, 2.64, 0.13], [0.86, 2.24, 0.115], [0.66, 1.98, 0.09]], TEAL); book(0.56, 2.16, 1.15, 0.06); hand(0.62, 1.98, 1.15, 1.35);
  head(0.08, 3.12, 0.5, 1, { lip: true }); cap(0.08, 3.12, 0.5);
  return canvas as OffscreenCanvas;
};
