import { foliage, paper, type Pen, relief, ribbon, scroll } from '../../../engine/metro/relief.ts';

// O'zbekiston: carved belts of the vault, the shells of the brackets, and two mosaics of stone over the stairs. Motifs as in life, drawing our own.

const grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`;

/** One repeat of a belt: along the arc, and across it with a fringe of flowers on both sides; metres. */
export const BELT = { long: 2.4, wide: 1.06, carved: 0.28, edge: 0.4 };
function band(c: Pen, wide: number, high: number) {
  const s = wide / BELT.long, mid = high / 2;
  // What is raised, and what is sunk between the scrolls.
  c.fillStyle = grey(0.5);
  c.fillRect(0, 0, wide, high);
  c.fillStyle = grey(0.1);
  c.fillRect(0, mid - BELT.carved * s, wide, BELT.carved * 2 * s);
  /** Drawn four times: to both sides of the rosette, and above and below. */
  const four = (draw: () => void) => { for (const x of [0, wide / 2, wide]) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.save(); c.beginPath(); c.rect(x === wide ? wide / 2 : 0, 0, x === 0 ? wide / 2 : wide, high); c.translate(x, mid); c.scale(a, b); draw(); c.restore(); } };
  const line = (path: [number, number, number][], tall = 1) => ribbon(c, path.map(p => p.map(v => v * s) as [number, number, number]), tall), dot = (x: number, y: number, r: number) => line([[x, y, r], [x + 0.001, y, r]], 0.95);
  const leaf = (x: number, y: number, turn: number, long: number, bend: number): [number, number, number][] => Array.from({ length: 10 }, (_, i) => { const t = i / 9, a = turn + bend * t; return [x + Math.cos(a) * long * t, y + Math.sin(a) * long * t, long * 0.17 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05)) + 0.002]; });
  four(() => {
    // From the rosette a pair of stems parts, winds into three scrolls and meets the next pair.
    for (const [x, y, turn, size, hand] of [[0.13, 0.04, 0.7, 0.3, -1], [0.34, 0.1, 0.35, 0.3, 1], [0.42, 0.06, -0.5, 0.26, 1], [0.62, 0.17, 0.3, 0.25, -1], [0.66, 0.02, 0.9, 0.3, -1], [0.95, 0.2, 2.9, 0.22, 1], [1.16, 0.06, 2.3, 0.26, 1]] as const) { const path = scroll(x, y, turn, size, hand, 0.1, 1.5); line(path); const [u, v] = path.at(-1)!; dot(u, v, 0.022); }
    line(Array.from({ length: 24 }, (_, i) => { const t = i / 23; return [0.1 + t * 1.1, 0.13 + 0.1 * Math.sin(t * 9.2), 0.014]; }));
    for (const [x, y, turn, long, bend] of [[0.16, 0.2, 0.2, 0.17, 0.9], [0.3, 0.23, -0.2, 0.16, -0.6], [0.5, 0.21, 0.5, 0.15, -1], [0.56, 0.05, 0, 0.16, 0.7], [0.82, 0.24, 2.9, 0.16, 0.7], [0.86, 0.06, 0.4, 0.17, -0.8], [1.06, 0.22, -0.3, 0.14, 0.9], [1.04, 0.02, 2.8, 0.15, -0.6]]) line(leaf(x, y, turn, long, bend), 0.9);
  });
  // The rosette: twelve petals on a round boss, once in a repeat.
  c.fillStyle = grey(0.35);
  c.beginPath(); c.arc(wide / 2, mid, 0.118 * s, 0, 7); c.fill();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ribbon(c, [[wide / 2 + Math.cos(a) * 0.035 * s, mid + Math.sin(a) * 0.035 * s, 0.014 * s], [wide / 2 + Math.cos(a) * 0.088 * s, mid + Math.sin(a) * 0.088 * s, 0.026 * s]], 1); }
  // Plain borders, a step, and the fringe: a wave that carries buds and flowers by turns.
  for (const k of [1, -1]) {
    c.fillStyle = grey(0.66);
    c.fillRect(0, mid + k * ((BELT.carved + BELT.edge) / 2) * s - ((BELT.edge - BELT.carved) / 2) * s, wide, (BELT.edge - BELT.carved) * s);
    const many = 18, step = BELT.long / many;
    for (let i = -1; i <= many; i++) {
      const x = (i + 0.5) * step, at = (a: number, b: number): [number, number] => [(x + a) * s, mid + k * (BELT.edge + b) * s];
      ribbon(c, Array.from({ length: 9 }, (_, j) => { const t = j / 8, [p, q] = at((t - 0.5) * step, 0.012 + 0.032 * Math.abs(Math.cos(t * Math.PI)) ** 1.5); return [p, q, 0.011 * s]; }), 0.95);
      for (const [a, b, r] of i % 2 ? [[0.5 * step, 0.062, 0.016], [0.5 * step - 0.018, 0.058, 0.011], [0.5 * step + 0.018, 0.058, 0.011], [0.5 * step, 0.088, 0.009]] : [[0.5 * step, 0.07, 0.014], [0.5 * step - 0.022, 0.07, 0.015], [0.5 * step + 0.022, 0.07, 0.015], [0.5 * step - 0.014, 0.093, 0.014], [0.5 * step + 0.014, 0.093, 0.014]]) { const [p, q] = at(a, b); ribbon(c, [[p, q, r * s], [p + 0.5, q, r * s]], 1); }
    }
  }
}
export const belt = () => relief(band, [1152, 509], { depth: 0.03, span: BELT.long, soft: 1 });

/** Leaves on the sides of the brackets: 1.6 metres square, goes on without end. */
export const shell = () => relief((c, wide, high) => { c.fillStyle = grey(0.2); c.fillRect(0, 0, wide, high); foliage(c, [0, 0, wide, high], wide * 0.22, 5); }, [512, 512], { depth: 0.03, span: 1.6, soft: 1 });

// ---------- mosaics of stone ----------

const BROWN = ['#5a3a30', '#6b4438', '#7a5346', '#4a302a', '#6f4f45', '#835f50'], SAND = ['#a98f66', '#bfa77c', '#97794f', '#cdbb95', '#8b6f4a'], OLIVE = ['#6d7040', '#838549', '#575c36', '#4d5a3c'], BLUE = ['#2b3670', '#35438a', '#4a6a8a', '#26305c'], LILAC = ['#8b8698', '#74707f', '#a19cab', '#5d5a66'], GREEN = ['#3c5444', '#4e6a55', '#33463c'];
/** Width and height of the field between the vault and the lintel, metres. */
export const FIELD = { wide: 12.4, high: 3.2 };
function mosaic(seed: number, heart: 'sun' | 'cotton') {
  const [W, H] = [2048, 530], s = W / FIELD.wide, { canvas, c } = paper(W, H);
  let now = seed;
  const dice = (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647), one = <T>(list: T[]) => list[Math.floor(dice(0, list.length - 0.001))];
  /** A stone with the thin dark joint about it. */
  const stone = (points: [number, number][], css: string) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = css; c.fill(); c.strokeStyle = '#1f1714'; c.lineWidth = 1.6; c.stroke(); };
  /** Breaks a field into shards: always the longest side. */
  const shards = (points: [number, number][], depth: number, tones: string[][]) => {
    const far = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }), i = far.indexOf(Math.max(...far));
    if (!depth || far[i] < 26) { stone(points, one(one(tones))); return; }
    const t = dice(0.35, 0.65), p = points[i], q = points[(i + 1) % points.length], m: [number, number] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], n = points.length, k = (i + 1 + Math.max(1, Math.round((n - 1) / 2))) % n;
    const first: [number, number][] = [m], second: [number, number][] = [m];
    for (let j = (i + 1) % n; ; j = (j + 1) % n) { first.push(points[j]); if (j === k) break; }
    for (let j = k; ; j = (j + 1) % n) { second.push(points[j]); if (j === i) break; }
    for (const part of [first, second]) if (part.length > 2) shards(part, depth - 1, tones);
  };
  const [X, Y] = [W / 2, H * 0.5];
  // The ground: bands that sweep from side to side, each of its own stones.
  const waves = 7, edge = (k: number, x: number) => H * (k / waves) + Math.sin(x / 260 + k * 1.7 + seed) * 34 * Math.sin((k / waves) * Math.PI);
  for (let k = 0; k < waves; k++) for (let x = -60; x < W; x += 120) shards([[x, edge(k, x)], [x + 120, edge(k, x + 120)], [x + 120, edge(k + 1, x + 120)], [x, edge(k + 1, x)]], 2 + (k % 2), k % 3 ? [BROWN, BROWN, SAND, LILAC] : [OLIVE, BROWN, GREEN, LILAC]);
  // Ribbons of blue and lilac to the left and to the right.
  for (const side of [1, -1]) for (const [far, tall, tones] of [[3.9, 0.5, BLUE], [4.6, 0.1, LILAC], [2.9, -0.55, LILAC]] as const) for (let i = 0; i < 9; i++) {
    const at = (t: number, off: number): [number, number] => { const a = t * 2.2 - 1.1; return [X + side * (far + Math.cos(a) * 0.9 + off * Math.cos(a)) * s, Y - (tall - Math.sin(a) * 1.05 - off * Math.sin(a)) * s]; };
    stone([at(i / 9, -0.16), at((i + 1) / 9, -0.16), at((i + 1) / 9, 0.16), at(i / 9, 0.16)], one([...tones]));
  }
  const disc = (x: number, y: number, r: number, css: string) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = css; c.fill(); c.strokeStyle = '#1f1714'; c.lineWidth = 1.6; c.stroke(); };
  const ring = (r0: number, r1: number, n: number, tones: string[][], skew = 0) => { for (let i = 0; i < n; i++) { const at = (k: number, r: number): [number, number] => { const a = ((k + (r - r0) * skew) / n) * Math.PI * 2; return [X + Math.cos(a) * r * s, Y + Math.sin(a) * r * s]; }; stone([at(i, r0), at(i + 1, r0), at(i + 1, r1), at(i + 0.5, r1 * 1.004), at(i, r1)], one(one(tones))); } };
  /** An open boll: four white lobes in a dark cup. */
  const boll = (x: number, y: number, r: number, turn: number) => { disc(x, y, r * 1.25, one(BROWN)); for (const a of [-0.75, 0, 0.75]) disc(x + Math.cos(turn + a) * r * 0.55, y + Math.sin(turn + a) * r * 0.55, r * 0.52, one(['#e5dfcd', '#d8d0bb', '#efeadb'])); };
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2, b = ((i + 1) / 44) * Math.PI * 2, r = dice(1.5, 2.5); stone([[X + Math.cos(a) * 1.25 * s, Y + Math.sin(a) * 1.25 * s], [X + Math.cos(b) * 1.25 * s, Y + Math.sin(b) * 1.25 * s], [X + Math.cos(b) * r * s, Y + Math.sin(b) * r * s], [X + Math.cos(a) * r * s, Y + Math.sin(a) * r * s]], one(one([SAND, SAND, BROWN]))); }
  if (heart === 'sun') {
    // A rising sun in rings of warm stone over mountains and water; houses and a tower beside it.
    ring(1.0, 1.28, 30, [SAND]); ring(0.7, 1.0, 22, [SAND, BROWN]); ring(0, 0.7, 20, [['#d9b65a', '#c99f45', '#e3c878', '#b98a3c']]);
    for (let i = 0; i < 6; i++) { const x = X + (i - 3) * 0.24 * s; stone([[x, Y + 0.42 * s], [x + 0.12 * s, Y + (0.05 + (i % 2) * 0.1) * s], [x + 0.24 * s, Y + 0.42 * s]], one(BLUE)); }
    for (const [x, floors, css] of [[-2.35, 8, SAND], [-2.0, 6, LILAC], [2.15, 7, SAND]] as const) for (let k = 0; k < floors; k++) for (const u of [0, 1]) stone([[X + (x + u * 0.15) * s, Y + (0.75 - k * 0.22) * s], [X + (x + 0.15 + u * 0.15) * s, Y + (0.75 - k * 0.22) * s], [X + (x + 0.15 + u * 0.15) * s, Y + (0.55 - k * 0.22) * s], [X + (x + u * 0.15) * s, Y + (0.55 - k * 0.22) * s]], one([...css]));
  } else {
    // A blue ribbon in twelve loops, a boll in every one of them, and a large one in the middle.
    const loops = 12;
    for (let i = 0; i < 144; i++) { const at = (k: number, w: number): [number, number] => { const a = (k / 144) * Math.PI * 2, r = 0.98 + Math.cos(a * loops) * 0.28 + w; return [X + Math.cos(a) * r * s, Y + Math.sin(a) * r * s]; }; stone([at(i, -0.1), at(i + 1, -0.1), at(i + 1, 0.1), at(i, 0.1)], one(BLUE)); }
    for (let i = 0; i < loops; i++) { const a = (i / loops) * Math.PI * 2; boll(X + Math.cos(a) * 0.98 * s, Y + Math.sin(a) * 0.98 * s, 0.1 * s, a); }
    ring(0.28, 0.5, 20, [SAND, ['#d8cba8']]); disc(X, Y, 0.29 * s, '#8a6a48'); boll(X, Y + 0.02 * s, 0.24 * s, -Math.PI / 2);
  }
  // A mulberry with cocoons on the left, a pomegranate on the right.
  for (const side of [-1, 1]) {
    const bush = X + side * 3.35 * s;
    for (let i = 0; i < 150; i++) { const a = dice(0, 6.28), r = Math.sqrt(dice()) * 0.95, x = bush + Math.cos(a) * r * 0.62 * s, y = Y + Math.sin(a) * r * 1.1 * s, t = dice(0, 6.28), l = dice(0.1, 0.17) * s; stone([[x, y], [x + Math.cos(t + 0.5) * l * 0.5, y + Math.sin(t + 0.5) * l * 0.5], [x + Math.cos(t) * l, y + Math.sin(t) * l], [x + Math.cos(t - 0.5) * l * 0.5, y + Math.sin(t - 0.5) * l * 0.5]], one(side < 0 ? GREEN : OLIVE)); }
    for (let i = 0; i < 15; i++) {
      const x = bush + Math.sin(i * 2.4) * 0.42 * s * (0.4 + (i % 4) * 0.2), y = Y + ((i / 14) * 2 - 1) * 0.85 * s;
      if (side > 0) { disc(x, y, 0.085 * s, one(['#7c3228', '#8f4234', '#6a2a24'])); disc(x + 3, y - 3, 0.03 * s, '#c98d6a'); } else { c.save(); c.translate(x, y); c.rotate(i * 1.3); c.beginPath(); c.ellipse(0, 0, 0.085 * s, 0.042 * s, 0, 0, 7); c.fillStyle = one(['#d8cdaa', '#c9b98e', '#e2dac0']); c.fill(); c.strokeStyle = '#1f1714'; c.stroke(); c.restore(); }
    }
  }
  return canvas as OffscreenCanvas;
}
export const sun = () => mosaic(7, 'sun');
export const cotton = () => mosaic(23, 'cotton');
