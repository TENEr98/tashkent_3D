import { paper, type Pen, relief } from '../../../engine/metro/relief.ts';

// G'afur G'ulom: glazed tiles of the columns, and the ceramic trees on the walls. Motifs of S. Sultanmuratov, drawing our own.

const grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`;
const random = (seed: number) => { let now = seed * 7919 + 13; return (a = 0, b = 1) => a + (b - a) * ((now = (now * 16807) % 2147483647) / 2147483647); };

/** Round a column, strip by strip, and as high as the drawing goes before it begins anew; metres. \`strips\`: widths of the tiles round the shaft. */
export const SHAFT = { high: 2.4, strips: Array.from({ length: 8 }, () => [0.087, 0.087, 0.0155, 0.084, 0.0155]).flat() };
export const ROUND = SHAFT.strips.reduce((a, b) => a + b, 0);
function tiles(c: Pen, wide: number, high: number) {
  const s = wide / ROUND, dice = random(4);
  c.fillStyle = grey(0.5);
  c.fillRect(0, 0, wide, high);
  let x = 0;
  SHAFT.strips.forEach((w, n) => {
    const x0 = x * s, x1 = (x += w) * s;
    if (w < 0.03) return;
    for (let y = -dice(0, 0.5); y < SHAFT.high;) {
      const tall = dice(0.38, 0.72), y0 = y * s, y1 = (y += tall) * s, lean = (dice() > 0.5 ? 1 : -1) * 0.75 * (x1 - x0), m = 0.011 * s;
      c.save();
      c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
      c.fillStyle = grey(0.42 + dice(0, 0.1));
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
      // Two slanting cuts leave a field between them, stamped with a net or with waves.
      const top = y0 + dice(0.05, 0.14) * s, low = y1 - dice(0.05, 0.14) * s, kind = dice();
      for (const [v, thick] of [[0.85, 0.014], [0, 0.007]]) for (const y2 of [top, low]) { c.strokeStyle = grey(v); c.lineWidth = thick * s; c.beginPath(); c.moveTo(x0, y2); c.lineTo(x1, y2 + lean); c.stroke(); }
      if (kind < 0.85) {
        c.beginPath(); c.moveTo(x0 + m, top + m * 2); c.lineTo(x1 - m, top + lean + m * 2); c.lineTo(x1 - m, low + lean - m * 2); c.lineTo(x0 + m, low - m * 2); c.closePath(); c.clip();
        c.strokeStyle = grey(0.95); c.lineWidth = Math.max(1, 0.0032 * s);
        const pitch = 0.0155 * s;
        for (let k = -40; k < 90; k++) {
          const y2 = y0 + k * pitch;
          if (kind < 0.45) { for (const t of [1, -1]) { c.beginPath(); c.moveTo(x0, y2); c.lineTo(x1, y2 + t * (x1 - x0) * 0.8); c.stroke(); } } else {
            c.beginPath();
            for (let i = 0; i <= 12; i++) { const t = i / 12; c[i ? 'lineTo' : 'moveTo'](x0 + (x1 - x0) * t, y2 * 1 + lean * t + (k % 2 ? Math.sin(t * 15) * pitch * 0.34 : 0)); }
            c.stroke();
          }
        }
      }
      c.restore();
      c.strokeStyle = grey(0); c.lineWidth = 0.011 * s; c.beginPath(); c.moveTo(x0, y1); c.lineTo(x1, y1); c.stroke();
    }
    if (n % 5 !== 0) { c.strokeStyle = grey(0); c.lineWidth = 0.012 * s; c.beginPath(); c.moveTo(x1, 0); c.lineTo(x1, high); c.stroke(); }
  });
}
export const shaft = () => relief(tiles, [1024, Math.round((1024 * SHAFT.high) / ROUND)], { depth: 0.006, span: ROUND, soft: 1 });

// ---------- trees of ceramics ----------

/** One tree: metres, its foot at y = 0; four of them lie side by side on a sheet. */
export const TREE = { wide: 3.6, high: 5.1, count: 4, heart: 3.3, disc: 0.82 };
export interface Tile { x: number; y: number; s: number; deep: number }
/** Squares of a tree, large ones in the middle and ever smaller ones to its edges: the builder makes blocks of them, the painter glazes them. */
export function tree(which: number): Tile[] {
  const dice = random(which + 3), found: Tile[] = [], big = 0.3;
  const inside = (x: number, y: number) => {
    const a = Math.atan2(y - TREE.heart, x), crown = Math.hypot(x / 1.52, (y - TREE.heart) / 1.5) / (1 + 0.1 * Math.sin(a * 4 + which * 2) + 0.08 * Math.sin(a * 9 + which)), trunk = y < 2.2 ? Math.abs(x + 0.08 * Math.sin(y * 2 + which)) / (0.5 + 0.06 * Math.sin(y * 5)) : 9;
    return Math.min(crown, trunk);
  };
  const split = (x: number, y: number, s: number) => {
    const far = inside(x + s / 2, y + s / 2), heart = Math.hypot(x + s / 2, y + s / 2 - TREE.heart) < TREE.disc * 0.92;
    if (s > 0.08 && !heart && (far > 0.84 ? s > 0.2 || dice() > 0.45 : dice() > (s > 0.2 ? 0.55 : 0.93))) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) split(x + (a * s) / 2, y + (b * s) / 2, s / 2); return; }
    if (far > 1 || (far > 0.92 && dice() > 0.6) || y < 0) return;
    found.push({ x, y, s, deep: heart ? 0.1 : 0.05 + dice(0, 0.12) * (s > 0.2 ? 0.7 : 1) });
  };
  for (let j = 0; j < 17; j++) for (let i = -6; i < 6; i++) split(i * big, j * big, big);
  // A few pieces have flown off and stand alone on the wall.
  for (let k = 0; k < 5; k++) { const side = k % 2 ? 1 : -1, x = side * dice(0.95, 1.45), y = dice(0.5, 1.7); let [i, j] = [0, 0]; const taken = new Set<string>(); for (let n = 0; n < 9; n++) { if (!taken.has(`${i},${j}`)) { taken.add(`${i},${j}`); found.push({ x: x + i * 0.15, y: y + j * 0.15, s: 0.15, deep: dice(0.04, 0.1) }); } if (dice() > 0.5) i += dice() > 0.5 ? 1 : -1; else j += dice() > 0.5 ? 1 : -1; } }
  return found;
}
const GLAZE = ['#39479a', '#4a5cb0', '#2c6b66', '#1f5a52', '#77789a', '#9aa0b0', '#c9cbd0', '#dcd8d2', '#5d5a66', '#3d3f4a', '#6d6f9f', '#b9a0a8'];
export function trees() {
  const wide = 2048, one = wide / TREE.count, s = one / TREE.wide, high = Math.round(TREE.high * s), { canvas, c } = paper(wide, high);
  c.fillStyle = '#4a4a52';
  c.fillRect(0, 0, wide, high);
  for (let n = 0; n < TREE.count; n++) {
    const dice = random(n * 31 + 5), X = (n + 0.5) * one, px = (x: number) => X + x * s, py = (y: number) => high - y * s;
    c.save(); c.beginPath(); c.rect(n * one, 0, one, high); c.clip();
    for (const { x, y, s: size } of tree(n)) {
      const [x0, y0, w] = [px(x), py(y + size), size * s], base = GLAZE[Math.floor(dice(0, GLAZE.length - 0.01))], other = GLAZE[Math.floor(dice(0, GLAZE.length - 0.01))], g = c.createLinearGradient(x0, y0, x0 + w * dice(-0.3, 1), y0 + w);
      g.addColorStop(0, base); g.addColorStop(0.55, dice() > 0.5 ? base : other); g.addColorStop(1, dice() > 0.5 ? '#26262e' : other);
      c.fillStyle = g; c.fillRect(x0, y0, w, w);
      const rim = c.createRadialGradient(x0 + w / 2, y0 + w / 2, w * 0.3, x0 + w / 2, y0 + w / 2, w * 0.75); rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(10,8,12,0.55)'); c.fillStyle = rim; c.fillRect(x0, y0, w, w);
      c.globalAlpha = 0.72;
      const kind = dice(0, 1.35), [mx, my] = [x0 + w / 2, y0 + w / 2];
      if (w > 9 && kind < 0.24) {
        // A knob in rings.
        for (const [r, css] of [[0.42, '#2b2b33'], [0.36, '#a9a6a0'], [0.28, '#33343d']] as const) { c.beginPath(); c.arc(mx, my, r * w, 0, 7); c.fillStyle = css; c.fill(); }
        const k = c.createRadialGradient(mx - w * 0.07, my - w * 0.08, 0, mx, my, w * 0.23); k.addColorStop(0, '#f2efe8'); k.addColorStop(0.5, dice() > 0.7 ? '#8a2f2a' : '#8c93b4'); k.addColorStop(1, '#22232b');
        c.beginPath(); c.arc(mx, my, w * 0.22, 0, 7); c.fillStyle = k; c.fill();
      } else if (w > 16 && kind < 0.42) {
        // An open book: a page that curls, lines on it.
        c.fillStyle = '#e4dfd4'; c.beginPath(); c.moveTo(x0 + w * 0.1, y0 + w * 0.2); c.quadraticCurveTo(x0 + w * 0.5, y0 - w * 0.02, x0 + w * 0.9, y0 + w * 0.24); c.lineTo(x0 + w * 0.82, y0 + w * 0.9); c.quadraticCurveTo(x0 + w * 0.45, y0 + w * 0.68, x0 + w * 0.06, y0 + w * 0.88); c.closePath(); c.fill();
        c.strokeStyle = '#4b4238'; c.lineWidth = Math.max(0.8, w * 0.03); for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x0 + w * 0.2, y0 + w * (0.36 + k * 0.11)); c.quadraticCurveTo(x0 + w * 0.5, y0 + w * (0.24 + k * 0.11), x0 + w * 0.8, y0 + w * (0.4 + k * 0.11)); c.stroke(); }
      } else if (w > 12 && kind < 0.58) {
        // A leaf, or the bark of a tree.
        c.strokeStyle = '#1f2026'; c.lineWidth = Math.max(0.8, w * 0.045);
        if (kind < 0.5) { c.beginPath(); c.moveTo(x0 + w * 0.2, y0 + w * 0.82); c.quadraticCurveTo(x0 + w * 0.12, y0 + w * 0.25, x0 + w * 0.82, y0 + w * 0.18); c.quadraticCurveTo(x0 + w * 0.85, y0 + w * 0.75, x0 + w * 0.2, y0 + w * 0.82); c.lineTo(x0 + w * 0.7, y0 + w * 0.3); c.stroke(); } else for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x0 + w * (0.12 + k * 0.15), y0 + w * 0.08); c.bezierCurveTo(x0 + w * (0.2 + k * 0.13), y0 + w * 0.35, x0 + w * (0.05 + k * 0.16), y0 + w * 0.6, x0 + w * (0.14 + k * 0.15), y0 + w * 0.94); c.stroke(); }
      }
      c.globalAlpha = 1;
    }
    heart(c, n, px(0), py(TREE.heart), TREE.disc * s);
    c.restore();
  }
  return canvas as OffscreenCanvas;
}
/** What every tree carries in its crown, within wide rings: a flame over reeds, two faces, a horse, a pomegranate beside a face. */
function heart(c: Pen, which: number, x: number, y: number, r: number) {
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(x + k * r * 0.018, y, r * (1 - k * 0.045), 0, 7); c.fillStyle = ['#3a332c', '#8f8576', '#4c4339', '#d6cfc0', '#5d5347', '#a79d8c', '#2f2a26', '#c7bfae', '#e3ddd0'][k]; c.fill(); }
  c.beginPath(); c.arc(x + r * 0.15, y, r * 0.63, 0, 7); c.clip();
  const soft = (from: string, to: string, tilt = 0.5) => { const g = c.createLinearGradient(x - r * 0.5, y - r * 0.5, x + r * tilt, y + r * 0.6); g.addColorStop(0, from); g.addColorStop(1, to); return g; };
  const shape = (points: [number, number][], css: string | CanvasGradient, line = '#2a2421') => { c.beginPath(); points.forEach(([a, b], i) => { const [p, q] = points[(i + 1) % points.length], [mx, my] = [x + ((a + p) / 2) * r, y - ((b + q) / 2) * r]; if (i) c.quadraticCurveTo(x + a * r, y - b * r, mx, my); else c.moveTo(mx, my); }); const [a, b] = points[0], [p, q] = points[1]; c.quadraticCurveTo(x + a * r, y - b * r, x + ((a + p) / 2) * r, y - ((b + q) / 2) * r); c.closePath(); c.fillStyle = css; c.fill(); c.strokeStyle = line; c.lineWidth = r * 0.014; c.stroke(); };
  const line = (points: [number, number, number][], css: string) => { c.strokeStyle = css; c.lineCap = 'round'; points.slice(1).forEach(([a, b, w], i) => { c.lineWidth = w * r; c.beginPath(); c.moveTo(x + points[i][0] * r, y - points[i][1] * r); c.lineTo(x + a * r, y - b * r); c.stroke(); }); };
  const face = (fx: number, fy: number, k: number, from: string, to: string) => {
    shape([[-0.24, 0.3], [0, 0.38], [0.24, 0.3], [0.25, 0], [0.16, -0.26], [0, -0.38], [-0.16, -0.26], [-0.25, 0]].map(([a, b]) => [fx + a * k, fy + b * k]), soft(from, to));
    for (const e of [-1, 1]) { line([[fx + (e * 0.12 - 0.07) * k, fy + 0.07 * k, 0], [fx + e * 0.12 * k, fy + 0.095 * k, 0.018 * k], [fx + (e * 0.12 + 0.07) * k, fy + 0.07 * k, 0.018 * k]], '#3a302a'); line([[fx + (e * 0.12 - 0.08) * k, fy + 0.15 * k, 0], [fx + (e * 0.12 + 0.08) * k, fy + 0.155 * k, 0.014 * k]], '#6b5d50'); }
    line([[fx + 0.01 * k, fy + 0.1 * k, 0], [fx - 0.035 * k, fy - 0.07 * k, 0.014 * k], [fx + 0.02 * k, fy - 0.08 * k, 0.014 * k]], '#8a7a69'); line([[fx - 0.07 * k, fy - 0.17 * k, 0], [fx, fy - 0.185 * k, 0.018 * k], [fx + 0.07 * k, fy - 0.17 * k, 0.018 * k]], '#7c4f45');
  };
  if (which === 0) {
    shape([[-0.42, 0.05], [-0.2, 0.42], [-0.12, 0.25], [0.02, 0.62], [0.12, 0.35], [0.3, 0.58], [0.36, 0.2], [0.62, 0.05], [0.3, -0.05], [0.05, -0.42], [-0.05, -0.1], [-0.25, -0.3]], soft('#e0542e', '#a8321c'), '#5e1c10');
    shape([[-0.1, 0.1], [0.05, 0.32], [0.2, 0.12], [0.1, -0.1]], '#f0a060', '#b0431f');
    for (let k = 0; k < 5; k++) line([[0.3 - k * 0.11, -0.2 - (k % 2) * 0.08, 0], [0.02 - k * 0.14, -0.72, 0.035]], k % 2 ? '#d9c27a' : '#efe6c8');
  } else if (which === 1) { face(0.36, -0.06, 0.95, '#cfc7ba', '#7e7468'); face(-0.06, 0.1, 1.15, '#f0ebe2', '#b9b0a4'); } else if (which === 2) {
    for (let k = 0; k < 7; k++) line(Array.from({ length: 7 }, (_, i) => [0.05 + i * 0.1 - k * 0.03, 0.55 - k * 0.07 - i * i * 0.014, 0.05] as [number, number, number]), k % 2 ? '#2e2824' : '#8c8274');
    shape([[-0.48, -0.16], [-0.5, -0.02], [-0.2, 0.16], [0.02, 0.34], [0.06, 0.46], [0.16, 0.34], [0.42, 0.2], [0.66, -0.3], [0.62, -0.7], [0.1, -0.7], [0.08, -0.22], [-0.16, -0.2], [-0.3, -0.24]], soft('#efe9de', '#9d9488'));
    shape([[-0.3, -0.02], [0.0, 0.1], [0.2, 0.02], [0.14, -0.2], [-0.1, -0.16]], soft('#f6f1e8', '#b5aa9b'), 'rgba(90,80,70,0.35)'); shape([[0.3, 0.12], [0.5, -0.1], [0.56, -0.5], [0.34, -0.45], [0.24, -0.1]], soft('#d8cfc2', '#857a6c'), 'rgba(60,50,45,0.3)');
    for (let k = 0; k < 9; k++) line([[0.1 + k * 0.05, 0.33 - k * 0.055, 0], [0.24 + k * 0.05, 0.22 - k * 0.075, 0.03], [0.34 + k * 0.045, 0.02 - k * 0.085, 0.022]], k % 2 ? '#2c2622' : '#6e6358');
    line([[-0.02, 0.16, 0], [0.04, 0.18, 0.04]], '#1f1b19'); line([[-0.45, -0.08, 0], [-0.42, -0.07, 0.03]], '#1f1b19'); line([[-0.48, -0.17, 0], [-0.32, -0.14, 0.016]], '#4b423a');
  } else {
    face(0.28, 0.12, 1.05, '#ece6dc', '#a79d92');
    c.beginPath(); c.arc(x - r * 0.24, y + r * 0.1, r * 0.3, 0, 7); c.fillStyle = soft('#d8cdb8', '#7a3a30'); c.fill(); c.strokeStyle = '#3a211d'; c.lineWidth = r * 0.02; c.stroke();
    for (let k = 0; k < 19; k++) { const a = k * 2.4, d = Math.sqrt(k / 19) * 0.2; c.beginPath(); c.arc(x + (-0.24 + Math.cos(a) * d) * r, y + (0.1 + Math.sin(a) * d) * r, r * 0.032, 0, 7); c.fillStyle = k % 3 ? '#9c2c30' : '#c65a52'; c.fill(); }
  }
  // Every square metre of it is laid of large tiles.
  c.restore();
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  c.strokeStyle = 'rgba(20,18,18,0.75)'; c.lineWidth = 1.4;
  for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x + k * 0.3 * (r / TREE.disc), y - r); c.lineTo(x + k * 0.3 * (r / TREE.disc), y + r); c.moveTo(x - r, y + k * 0.3 * (r / TREE.disc)); c.lineTo(x + r, y + k * 0.3 * (r / TREE.disc)); c.stroke(); }
  c.restore();
}
/** The ribbon with the name: glaze from dark blue to white and back, 4.6 by 0.5 metres, and a quill at its end. */
export function name() {
  const { canvas, c } = paper(1024, 112), g = c.createLinearGradient(0, 0, 1024, 0);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, ['#2b3f7e', '#c9d0dc', '#4a6a9a', '#e4e4e0', '#35508c'][i % 5]);
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 112);
  return canvas as OffscreenCanvas;
}
