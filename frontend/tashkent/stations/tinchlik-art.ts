import { paper, type Pen, relief } from '../../../engine/metro/relief.ts';

// Tinchlik: the small square tiles of its walls, sixteen kinds on one sheet. Motifs of R. Mukhamadjonov and A. Kayumov, drawing our own.

/** Kinds of tiles in the order they lie on the sheet, four in a row. */
export const KINDS = ['plain', 'reeds', 'steps', 'gulls', 'stars', 'leaves', 'waves', 'woven', 'rope', 'cubesA', 'cubesB', 'facets', 'roots', 'cotton', 'vine', 'wheat'] as const;
export type Kind = (typeof KINDS)[number];
const SIZE = 1024, ONE = SIZE / 4;

const grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`;
const random = (seed: number) => { let now = seed * 7919 + 13; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };
/** Fills with a colour on the coloured sheet, and with a height on the other one. */
type Ink = (css: string, high: number) => string;
const [CLAY, BROWN, BLUE, TEAL, PALE] = ['#dcc9a5', '#6d4a34', '#5583ad', '#6da3a6', '#b8c3c8'];
const shape = (c: Pen, css: string, points: [number, number][]) => { c.fillStyle = css; c.beginPath(); points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
const bow = (c: Pen, css: string, thick: number, [x0, y0, x1, y1, x2, y2]: number[]) => { c.strokeStyle = css; c.lineWidth = thick; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };
const ball = (c: Pen, ink: Ink, x: number, y: number, r: number, css: string) => { for (let i = 5; i >= 0; i--) { c.fillStyle = ink(i > 3 ? BROWN : css, 0.45 + 0.5 * Math.sqrt(1 - (i / 5.2) ** 2)); c.beginPath(); c.arc(x - (5 - i) * r * 0.03, y - (5 - i) * r * 0.05, (r * (i + 0.6)) / 5.6, 0, 7); c.fill(); } };

const DRAW: Record<Kind, (c: Pen, ink: Ink) => void> = {
  plain: () => {},
  reeds: (c, ink) => { for (let i = 0; i < 5; i++) { const x = i * 0.2; shape(c, ink(BLUE, 0.25), [[x + 0.005, 0], [x + 0.105, 0], [x + 0.105, 1], [x + 0.005, 1]]); shape(c, ink(BROWN, 0.5), [[x + 0.105, 0], [x + 0.13, 0], [x + 0.13, 1], [x + 0.105, 1]]); shape(c, ink(CLAY, 0.8), [[x + 0.13, 0], [x + 0.2, 0], [x + 0.2, 1], [x + 0.13, 1]]); } },
  // The same, but some of the reeds step aside on their way.
  steps: (c, ink) => {
    DRAW.reeds(c, ink);
    for (const [x, y, way] of [[0.13, 0.55, 1], [0.53, 0.3, 1], [0.73, 0.68, -1]]) {
      const w = 0.07, to = x + way * 0.1;
      shape(c, ink(BLUE, 0.25), [[Math.min(x, to) - 0.005, y - 0.16], [Math.max(x, to) + w + 0.02, y - 0.16], [Math.max(x, to) + w + 0.02, 1], [Math.min(x, to) - 0.005, 1]]);
      shape(c, ink(CLAY, 0.8), [[x, y - 0.17], [x + w, y - 0.17], [x + w, y - 0.1], [to + w, y], [to + w, 1], [to, 1], [to, y], [x, y - 0.1]]);
      shape(c, ink(BROWN, 0.95), [[to, y - 0.01], [to + w / 2, y - 0.07], [to + w, y - 0.01], [to + w / 2, y + 0.06]]);
    }
  },
  gulls: (c, ink) => {
    const sky = c.createRadialGradient(0.5, 0.5, 0.05, 0.5, 0.5, 0.65); sky.addColorStop(0, ink(PALE, 0.4)); sky.addColorStop(1, ink(CLAY, 0.4)); c.fillStyle = sky; c.fillRect(0, 0, 1, 1);
    for (const [x, y, s, turn] of [[0.44, 0.4, 0.38, -0.5], [0.72, 0.78, 0.24, 0.3], [0.2, 0.82, 0.16, 0.9]]) {
      c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s);
      shape(c, ink('#4d6f92', 0.9), [[-0.05, -0.12], [-0.55, -0.5], [-1.1, -0.28], [-0.55, -0.2], [-0.08, 0.1]]); shape(c, ink('#7d8fa3', 0.75), [[0.05, -0.12], [0.5, -0.55], [1.1, -0.4], [0.62, -0.22], [0.1, 0.12]]);
      shape(c, ink(BROWN, 1), [[0, -0.55], [0.12, 0], [0, 0.62], [-0.12, 0]]);
      c.restore();
    }
  },
  stars: (c, ink) => {
    const dice = random(5);
    for (const [x, y, s] of [[0.34, 0.36, 0.32], [0.74, 0.7, 0.27], [0.78, 0.2, 0.15], [0.2, 0.82, 0.15]]) { const a0 = dice(0, 6); for (let i = 0; i < 6; i++) { const a = a0 + (i / 6) * Math.PI * 2, far = s * dice(0.8, 1.15), at = (t: number, r: number): [number, number] => [x + Math.cos(t) * r, y + Math.sin(t) * r]; shape(c, ink(i % 2 ? '#5a7795' : '#8f8a86', 0.95), [[x, y], at(a - 0.5, s * 0.3), at(a, far)]); shape(c, ink(BROWN, 0.6), [[x, y], at(a + 0.5, s * 0.3), at(a, far)]); } }
  },
  leaves: (c, ink) => {
    for (const [dx, dy, s] of [[0, 0, 1], [0.3, 0.26, 0.72]]) {
      const half = (css: string, h: number, a: number, b: number) => { c.fillStyle = ink(css, h); c.beginPath(); c.moveTo(0.06 + dx * 0.4, 0.96); c.bezierCurveTo(a + dx, 0.75 + dy * 0.4, a + dx + 0.05, 0.3 + dy, 0.62 * s + 0.3 * (1 - s) + dx, 0.03 + dy * 1.3); c.bezierCurveTo(b + dx, 0.35 + dy, b + dx - 0.05, 0.72 + dy * 0.5, 0.06 + dx * 0.4, 0.96); c.fill(); };
      half(BROWN, 0.2, 0.1, 0.72); half(TEAL, 0.9, 0.12, 0.42); half('#8b7355', 0.65, 0.42, 0.66); half(CLAY, 0.8, 0.5, 0.6);
    }
  },
  waves: (c, ink) => { for (let i = 0; i < 5; i++) { const y = i * 0.2; c.fillStyle = ink(BROWN, 0.25); c.beginPath(); c.moveTo(0, y + 0.02); c.quadraticCurveTo(0.25, y + 0.22, 0.5, y + 0.02); c.quadraticCurveTo(0.75, y + 0.22, 1, y + 0.02); c.lineTo(1, 1); c.lineTo(0, 1); c.fill(); c.fillStyle = ink(['#56789a', '#8aa3ae', '#5f7f9b', '#a9b3ac', '#4f7090'][i], 0.55 + i * 0.08); c.beginPath(); c.moveTo(0, y + 0.045); c.quadraticCurveTo(0.25, y + 0.25, 0.5, y + 0.045); c.quadraticCurveTo(0.75, y + 0.25, 1, y + 0.045); c.lineTo(1, 1); c.lineTo(0, 1); c.fill(); } },
  woven: (c, ink) => { const dice = random(11); for (let j = 0; j < 7; j++) for (let x = 0; x < 1;) { const w = dice(0.05, 0.17); shape(c, ink([BLUE, '#8f7f95', '#5c86ab', CLAY, '#4a6484'][Math.floor(dice(0, 5))], dice(0.35, 0.95)), [[x, j / 7 + 0.008], [Math.min(1, x + w - 0.008), j / 7 + 0.008], [Math.min(1, x + w - 0.008), (j + 1) / 7 - 0.008], [x, (j + 1) / 7 - 0.008]]); x += w; } },
  rope: (c, ink) => { c.fillStyle = ink('#7f7766', 0.3); c.fillRect(0, 0, 1, 1); for (let j = 0; j < 11; j++) { c.strokeStyle = ink(j % 2 ? '#6b6c68' : '#9a8f78', 0.85); c.lineWidth = 0.05; c.beginPath(); for (let i = 0; i <= 20; i++) c[i ? 'lineTo' : 'moveTo'](i / 20, (j + 0.5) / 11 + Math.sin(i * 0.95 + j) * 0.014); c.stroke(); } },
  // Boxes that seem to stand out: two tiles make one piece of the pattern.
  cubesA: (c, ink) => { shape(c, ink('#46688f', 0.45), [[0, 0], [0.5, 0.25], [0.5, 0.75], [0, 0.5]]); shape(c, ink('#a5713f', 0.6), [[0.5, 0.25], [1, 0], [1, 0.5], [0.5, 0.75]]); shape(c, ink('#b7bcc2', 0.9), [[0, 0], [0.5, 0.25], [1, 0]]); shape(c, ink('#b7bcc2', 0.9), [[0, 0.5], [0.5, 0.75], [0, 1]]); shape(c, ink('#a5713f', 0.6), [[1, 0.5], [1, 1], [0.5, 1], [0.5, 0.75]]); shape(c, ink('#46688f', 0.45), [[0.5, 0.75], [0.5, 1], [0, 1]]); },
  cubesB: (c, ink) => { shape(c, ink('#a5713f', 0.6), [[0, 0], [0.5, 0.25], [0.5, 0.75], [0, 0.5]]); shape(c, ink('#46688f', 0.45), [[0.5, 0.25], [1, 0], [1, 0.5], [0.5, 0.75]]); shape(c, ink('#b7bcc2', 0.9), [[0, 0], [0.5, 0.25], [1, 0]]); shape(c, ink('#b7bcc2', 0.9), [[1, 0.5], [0.5, 0.75], [1, 1]]); shape(c, ink('#46688f', 0.45), [[0, 0.5], [0, 1], [0.5, 1], [0.5, 0.75]]); shape(c, ink('#a5713f', 0.6), [[0.5, 0.75], [0.5, 1], [1, 1]]); },
  facets: (c, ink) => { for (const [css, a, b] of [['#d8d6cf', [0, 0], [1, 0]], ['#8a6338', [1, 0], [1, 1]], ['#3c74a8', [1, 1], [0, 1]], ['#b6a98e', [0, 1], [0, 0]]] as [string, [number, number], [number, number]][]) { const g = c.createLinearGradient((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.5, 0.5); g.addColorStop(0, ink(css, 0.2)); g.addColorStop(1, ink(css, 1)); c.fillStyle = g; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(0.5, 0.5); c.fill(); } },
  roots: (c, ink) => { c.fillStyle = ink('#9fb0b4', 0.15); c.fillRect(0, 0, 1, 1); const dice = random(23); for (let i = 0; i < 15; i++) { const x = dice(-0.1, 1.1), y = dice(0.5, 1.2), line = [x, y, x + dice(-0.3, 0.3), y - 0.4, x + dice(-0.5, 0.5), y - dice(0.5, 1.1)], w = dice(0.03, 0.075), h = dice(0.45, 1); bow(c, ink(BROWN, h * 0.6), w + 0.02, line); bow(c, ink(i % 3 ? '#a98a63' : '#8c6d4d', h), w, line); } },
  cotton: (c, ink) => { c.fillStyle = ink('#c9b48d', 0.2); c.fillRect(0, 0, 1, 1); for (const line of [[0.5, 1, 0.45, 0.6, 0.6, 0.1], [0.49, 0.75, 0.3, 0.6, 0.2, 0.35], [0.5, 0.6, 0.7, 0.55, 0.85, 0.4], [0.49, 0.85, 0.75, 0.85, 0.85, 0.75]]) { bow(c, ink(BROWN, 0.5), 0.055, line); bow(c, ink('#8f7350', 0.75), 0.035, line); } for (const [x, y, r] of [[0.6, 0.13, 0.11], [0.19, 0.32, 0.12], [0.84, 0.38, 0.1], [0.83, 0.74, 0.1], [0.3, 0.72, 0.09]]) { ball(c, ink, x, y, r, '#e5e2d6'); for (const a of [-0.9, 0, 0.9]) bow(c, ink('#7b8a5c', 0.95), 0.025, [x, y + r * 0.9, x + Math.sin(a) * r, y + r * 0.7, x + Math.sin(a) * r * 1.3, y - r * 0.1]); } },
  vine: (c, ink) => { c.fillStyle = ink('#c4ae86', 0.2); c.fillRect(0, 0, 1, 1); for (const line of [[0.15, 1, 0.9, 0.75, 0.4, 0.45], [0.4, 0.45, 0.1, 0.25, 0.6, 0.02], [0.62, 0.72, 0.95, 0.6, 0.85, 0.35]]) { bow(c, ink(BROWN, 0.45), 0.05, line); bow(c, ink('#93805a', 0.75), 0.03, line); } for (const [x, y, a] of [[0.2, 0.78, 0.4], [0.72, 0.9, 2.2], [0.18, 0.5, -0.5], [0.75, 0.2, 0.7], [0.3, 0.14, -0.8]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = ink('#7f8f66', 0.85); c.beginPath(); c.ellipse(0, 0, 0.06, 0.14, 0, 0, 7); c.fill(); bow(c, ink(BROWN, 0.5), 0.012, [0, -0.13, 0.01, 0, 0, 0.13]); c.restore(); } for (const [x, y, r] of [[0.48, 0.3, 0.09], [0.6, 0.55, 0.11], [0.86, 0.5, 0.07]]) ball(c, ink, x, y, r, '#c69a5c'); },
  wheat: (c, ink) => { for (let i = 0; i < 7; i++) { const x = 0.08 + i * 0.14; bow(c, ink('#8c6d4d', 0.6), 0.02, [x, 1, x + 0.02, 0.6, x + (i - 3) * 0.02, 0.3]); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { c.fillStyle = ink(k % 2 ? '#c79a55' : '#a87f45', 0.9); c.beginPath(); c.ellipse(x + (i - 3) * 0.02 + s * 0.028, 0.08 + k * 0.075, 0.02, 0.045, s * 0.4, 0, 7); c.fill(); } } },
};
function lay(c: Pen, ink: Ink) {
  c.fillStyle = ink(CLAY, 0.4);
  c.fillRect(0, 0, SIZE, SIZE);
  KINDS.forEach((kind, i) => { c.save(); c.translate((i % 4) * ONE, Math.floor(i / 4) * ONE); c.beginPath(); c.rect(0, 0, ONE, ONE); c.clip(); c.scale(ONE, ONE); DRAW[kind](c, ink); c.restore(); });
}
export const colours = () => { const { canvas, c } = paper(SIZE, SIZE); lay(c, css => css); return canvas; };
export const heights = () => relief(c => lay(c, (_, high) => grey(high)), [SIZE, SIZE], { depth: 0.014, span: 4 * 0.305, soft: 1 });
