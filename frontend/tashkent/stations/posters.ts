import type * as THREE from 'three';
import { block, type StationKit } from '../../../engine/metro/kit.ts';
import type { Pen } from '../../../engine/metro/relief.ts';
import { signsOf, write } from '../../../engine/metro/signs.ts';

// Lit frames with posters, as they hang in most stations. Whatever they invite to is made up; there are no brands on them.

type Draw = (c: Pen, w: number, h: number) => void;
const disc = (c: Pen, x: number, y: number, rx: number, ry = rx, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); };
const fill = (c: Pen, css: string, w: number, h: number) => { c.fillStyle = css; c.fillRect(0, 0, w, h); };
const line = (c: Pen, css: string, thick: number, points: [number, number][]) => { c.strokeStyle = css; c.lineWidth = thick; c.lineCap = c.lineJoin = 'round'; c.beginPath(); points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
const words = (c: Pen, big: string, small: string, under: string, css: string, at = 0.12) => { write(c, big, at, 0.42, 0.25, css, { wide: 1.35, weight: 800 }); write(c, small, at, 0.68, 0.1, css, { wide: 1.3, weight: 500 }); write(c, under, at, 0.98, 0.075, `${css}c0`, { wide: 1.3, weight: 500 }); };

const POSTERS: Draw[] = [
  (c, w, h) => {
    fill(c, '#176f6c', w, h);
    c.fillStyle = '#1e8581'; disc(c, 1.85, 0.72, 0.62); c.fill();
    // A teapot and a bowl, white with a blue rim of cotton flowers.
    c.fillStyle = '#f4f1e8'; disc(c, 1.86, 0.74, 0.27, 0.24); c.fill();
    line(c, '#f4f1e8', 0.075, [[2.08, 0.72], [2.22, 0.62], [2.26, 0.5]]);
    c.strokeStyle = '#f4f1e8'; c.lineWidth = 0.05; c.beginPath(); c.ellipse(1.58, 0.72, 0.12, 0.15, 0, 1.2, 5.1); c.stroke();
    c.fillStyle = '#25458f'; disc(c, 1.86, 0.49, 0.1, 0.035); c.fill(); disc(c, 1.86, 0.445, 0.03); c.fill();
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; c.fillStyle = '#25458f'; disc(c, 1.86 - Math.cos(a) * 0.2, 0.76 + Math.sin(a) * 0.1, 0.022); c.fill(); }
    c.fillStyle = '#f4f1e8'; c.beginPath(); c.arc(1.52, 0.98, 0.11, 0, Math.PI); c.fill();
    words(c, 'Choyxona', 'Issiq choy, shirin suhbat', 'Горячий чай и беседа', '#fdf8ea');
  },
  (c, w, h) => {
    fill(c, '#f0c94a', w, h);
    c.fillStyle = '#e3a52c'; disc(c, 1.8, 0.68, 0.5, 0.33, -0.25); c.fill();
    c.save(); disc(c, 1.8, 0.68, 0.5, 0.33, -0.25); c.clip();
    for (let i = -8; i < 9; i++) { line(c, '#f5dc8c', 0.012, [[1.2 + i * 0.12, 0.2], [1.5 + i * 0.12, 1.2]]); line(c, '#f5dc8c', 0.012, [[1.8 + i * 0.12, 0.2], [1.4 + i * 0.12, 1.2]]); }
    c.restore();
    c.fillStyle = '#f7ecc9'; c.beginPath(); c.arc(2.02, 0.98, 0.2, 0, Math.PI); c.fill();
    c.fillStyle = '#7f9a3c'; c.fillRect(1.82, 0.965, 0.4, 0.03);
    words(c, 'Qovun sayli', 'Avgust, bozorlarda', 'Праздник дыни, август', '#5b3a10');
  },
  (c, w, h) => {
    fill(c, '#22365f', w, h);
    for (let i = 0; i < 26; i++) { c.fillStyle = '#ffe9a8'; disc(c, 1.35 + ((i * 37) % 97) / 97, 0.1 + ((i * 53) % 41) / 80, 0.007 + (i % 3) * 0.004); c.fill(); }
    // An open book with a town growing out of it.
    c.fillStyle = '#f5f0e2'; c.beginPath(); c.moveTo(1.35, 0.95); c.quadraticCurveTo(1.6, 0.82, 1.84, 0.95); c.quadraticCurveTo(2.08, 0.82, 2.32, 0.95); c.lineTo(2.32, 1.06); c.quadraticCurveTo(2.08, 0.94, 1.84, 1.06); c.quadraticCurveTo(1.6, 0.94, 1.35, 1.06); c.fill();
    for (const [x, y, s, css] of [[1.6, 0.9, 0.16, '#58a6b8'], [1.86, 0.92, 0.22, '#3f88a8'], [2.1, 0.9, 0.14, '#d9a441']] as const) { c.fillStyle = css; c.fillRect(x - s / 2, y - s * 1.1, s, s * 1.1); disc(c, x, y - s * 1.1, s / 2, s * 0.62); c.fill(); }
    words(c, 'Kitob bayrami', 'Har bir kitobda bir shahar', 'Праздник книги', '#f6efdc');
  },
  (c, w, h) => {
    fill(c, '#7c3f1d', w, h);
    c.fillStyle = '#93502a'; disc(c, 1.84, 0.6, 0.66); c.fill();
    for (const [x, y, r] of [[1.66, 0.52, 0.34], [2.02, 0.74, 0.31]] as const) {
      c.fillStyle = '#d98f3d'; disc(c, x, y, r); c.fill();
      c.fillStyle = '#edc27a'; disc(c, x, y, r * 0.66); c.fill();
      c.fillStyle = '#a96324';
      for (const [n, q] of [[14, 0.52], [9, 0.34], [5, 0.16]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; disc(c, x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, r * 0.032); c.fill(); }
    }
    words(c, 'Issiq non', 'Tong saharda, tandirdan', 'Горячий хлеб на рассвете', '#fff1d6');
  },
  (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    for (const [at, css] of [[0, '#0d1638'], [0.6, '#31305f'], [1, '#a4546a']] as const) sky.addColorStop(at, css);
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f7e9b8'; disc(c, 1.42, 0.28, 0.1); c.fill();
    // The television tower over the roofs.
    c.fillStyle = '#0a0e22';
    c.beginPath(); c.moveTo(1.9, 1.2); c.lineTo(2.0, 0.55); c.lineTo(2.02, 0.12); c.lineTo(2.04, 0.55); c.lineTo(2.14, 1.2); c.fill();
    c.fillRect(1.965, 0.5, 0.11, 0.07);
    for (let i = 0; i < 16; i++) { const x = 1.15 + i * 0.08, y = 0.9 + ((i * 29) % 13) / 70; c.fillStyle = '#0a0e22'; c.fillRect(x, y, 0.075, h - y); c.fillStyle = '#ffd37a'; for (let k = 0; k < 6; k++) if ((i * 7 + k * 5) % 3) c.fillRect(x + 0.012 + (k % 2) * 0.03, y + 0.03 + Math.floor(k / 2) * 0.05, 0.014, 0.018); }
    words(c, 'Tungi Toshkent', 'Shahar yuqoridan', 'Ночной Ташкент с высоты', '#fbf3df');
  },
  (c, w, h) => {
    fill(c, '#3c8a55', w, h);
    c.fillStyle = '#54a56c'; c.beginPath(); c.moveTo(1.1, h); c.quadraticCurveTo(1.8, 0.7, w, 0.95); c.lineTo(w, h); c.fill();
    for (const x of [1.56, 2.1]) { c.strokeStyle = '#fbf7ea'; c.lineWidth = 0.03; disc(c, x, 0.82, 0.2); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; line(c, '#fbf7ea90', 0.006, [[x - Math.cos(a) * 0.19, 0.82 - Math.sin(a) * 0.19], [x + Math.cos(a) * 0.19, 0.82 + Math.sin(a) * 0.19]]); } }
    line(c, '#f3b62f', 0.035, [[1.56, 0.82], [1.72, 0.5], [2.02, 0.5], [1.82, 0.82], [1.56, 0.82]]);
    line(c, '#f3b62f', 0.035, [[1.82, 0.82], [1.69, 0.42]]); line(c, '#f3b62f', 0.035, [[2.1, 0.82], [1.99, 0.38], [2.1, 0.34]]); line(c, '#22261f', 0.045, [[1.62, 0.42], [1.76, 0.42]]);
    words(c, 'Velosiped kuni', 'Yakshanba, soy bo‘ylab', 'День велосипеда', '#fdfbf0');
  },
];
export const KINDS = POSTERS.length;

/** A lit frame with a poster, 2.4 by 1.2 metres, its middle at the origin, seen from where z grows: `place` turns it and carries it to the wall. */
export function poster(k: StationKit, which: number, place: (g: THREE.BufferGeometry) => THREE.BufferGeometry, { node = 'hall', css = '#7d8185' }: { node?: string; css?: string } = {}) {
  const signs = signsOf(k), n = ((which % KINDS) + KINDS) % KINDS, frame = k.once('poster frame', 'Metal', { rough: 0.4, metal: 0.6 });
  const edge = (x0: number, y0: number, x1: number, y1: number) => block([x0, y0, -0.05], [x1, y1, 0.02], { bare: 'z-', fine: 1.3 });
  k.add(node, frame, [...edge(-1.24, 0.6, 1.24, 0.64), ...edge(-1.24, -0.64, 1.24, -0.6), ...edge(-1.24, -0.6, -1.2, 0.6), ...edge(1.2, -0.6, 1.24, 0.6)].map(place), css);
  k.add(node, signs.look, place(signs.face(`poster ${n}`, 2.4, 1.2, 168, (c, _, w, h) => POSTERS[n](c, w, h))), '#8a8a84');
}
