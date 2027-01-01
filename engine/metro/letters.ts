import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { net } from './kit.ts';

// Letters that stand out from a wall. Every one is a few strokes on a field ten high: lines as `x,y x,y`, parts of ovals as
// `@middle x,y radius x,y from,to` in degrees.

const LATIN: Record<string, string> = {
  A: '7|0,0 3.5,10 7,0|1.3,3.5 5.7,3.5', B: '6|0,0 0,10 2.8,10|@2.8,7.6,2.5,2.4,90,-90|0,5.2 2.8,5.2|@2.8,2.6,3,2.6,90,-90|0,0 2.8,0', C: '7.4|@4.4,5,4.4,5,48,312', D: '7|0,0 0,10 2.4,10|@2.4,5,4.6,5,90,-90|0,0 2.4,0',
  E: '5.4|5.4,10 0,10 0,0 5.4,0|0,5.2 4.6,5.2', F: '5.2|5.2,10 0,10 0,0|0,5.2 4.4,5.2', G: '7.8|@4.4,5,4.4,5,48,345|7.8,0.6 7.8,4.4 5,4.4', H: '6.6|0,0 0,10|6.6,0 6.6,10|0,5.2 6.6,5.2', I: '0|0,0 0,10', J: '4|4,10 4,2.6|@1.9,2.6,2.1,2.6,0,-170',
  K: '6.2|0,0 0,10|5.8,10 0,4.4|2,6.1 6.2,0', L: '5|0,10 0,0 5,0', M: '8|0,0 0.4,10 4,2.2 7.6,10 8,0', N: '6.8|0,0 0,10 6.8,0 6.8,10', O: '8.4|@4.2,5,4.2,5,0,360', P: '5.8|0,0 0,10 2.9,10|@2.9,7.3,2.9,2.7,90,-90|0,4.6 2.9,4.6', Q: '8.4|@4.2,5,4.2,5,0,360|5,2.6 8,-0.8',
  R: '6.2|0,0 0,10 2.9,10|@2.9,7.3,2.9,2.7,90,-90|0,4.6 2.9,4.6|3,4.6 6.2,0', S: '5.6|@2.8,7.45,2.6,2.55,30,270|@2.8,2.5,2.8,2.5,90,-150', T: '6.6|0,10 6.6,10|3.3,10 3.3,0', U: '6.6|0,10 0,3.3|@3.3,3.3,3.3,3.3,180,360|6.6,3.3 6.6,10', V: '7|0,10 3.5,0 7,10', W: '10|0,10 2.6,0 5,8.6 7.4,0 10,10',
  X: '6.6|0,0 6.6,10|0,10 6.6,0', Y: '6.8|0,10 3.4,4.8 6.8,10|3.4,4.8 3.4,0', Z: '6|0,10 6,10 0,0 6,0', "'": '0.8|0.9,10.4 0.1,8.2', '-': '3|0,4.6 3,4.6', '.': '0.4|0,0 0.4,0.4', ' ': '3.4',
  0: '6|@3,5,3,5,0,360', 1: '2.4|0,8 2.4,10 2.4,0', 2: '5.6|@2.8,7.3,2.7,2.7,160,-35|5,5.7 0,0 5.6,0', 3: '5.4|@2.5,7.5,2.5,2.5,150,-90|@2.5,2.6,2.9,2.6,90,-150', 4: '6|4.4,0 4.4,10 0,3 6,3', 5: '5.4|5,10 0.8,10 0.3,5.6|@2.4,3.1,3,3.1,115,-145', 6: '5.8|@2.9,3.1,2.9,3.1,0,360|0.3,4.6 3.6,10', 7: '5.4|0,10 5.4,10 1.8,0', 8: '5.6|@2.8,7.5,2.4,2.5,0,360|@2.8,2.5,2.8,2.5,0,360', 9: '5.8|@2.9,6.9,2.9,3.1,0,360|5.5,5.4 2.2,0',
};
const CYRILLIC: Record<string, string> = {
  А: LATIN.A, Б: '6|5.2,10 0,10 0,0 2.8,0|@2.8,2.9,3,2.9,90,-90|0,5.8 2.8,5.8', В: LATIN.B, Г: '5|0,0 0,10 5,10', Д: '8|1,1 2.6,10 6.6,10 6.6,1|0,-1.6 0,1 8,1 8,-1.6', Е: LATIN.E, Ж: '9|4.5,0 4.5,10|0,10 4.5,5 9,10|0,0 4.5,5 9,0', З: LATIN[3], И: '6.8|0,10 0,0 6.8,10 6.8,0', Й: '6.8|0,10 0,0 6.8,10 6.8,0|@3.4,12.4,1.5,1.2,200,340',
  К: LATIN.K, Л: '6.8|0,0 3.4,10 6.8,0', М: LATIN.M, Н: LATIN.H, О: LATIN.O, П: '6.6|0,0 0,10 6.6,10 6.6,0', Р: LATIN.P, С: LATIN.C, Т: LATIN.T, У: '6.6|0,10 3.4,3.6|6.6,10 2.4,0 0.6,0', Ф: '8.4|4.2,0 4.2,10|@4.2,5.4,4.2,3.1,0,360', Х: LATIN.X, Ц: '7.4|0,10 0,0 7.4,0 7.4,-1.8|6.4,0 6.4,10', Ч: '6|0,10 0,6.4|@3,6.4,3,2.2,180,290|6,4.9 6,4.9|6,10 6,0|3.8,4.3 6,4.9',
  Ш: '9|0,10 0,0 9,0 9,10|4.5,0 4.5,10', Щ: '10|0,10 0,0 10,0 10,-1.8|4.5,0 4.5,10|9,0 9,10', Ъ: '7|0,10 1.8,10 1.8,0 4,0|@4,2.8,3,2.8,90,-90|1.8,5.6 4,5.6', Ы: '8.4|0,10 0,0 2.4,0|@2.4,2.8,2.9,2.8,90,-90|0,5.6 2.4,5.6|8.4,0 8.4,10', Ь: '5.8|0,10 0,0 2.6,0|@2.6,2.8,3,2.8,90,-90|0,5.6 2.6,5.6', Э: '7.2|@2.8,5,4.4,5,132,-132|2.6,5 7.2,5', Ю: '10.6|0,0 0,10|0,5 2.4,5|@6.5,5,4.1,5,0,360', Я: '6.2|6.2,0 6.2,10 3.3,10|@3.3,7.3,2.9,2.7,90,270|3.3,4.6 6.2,4.6|3.2,4.6 0,0',
  Ў: '6.6|0,10 3.4,3.6|6.6,10 2.4,0 0.6,0|@3.3,12.4,1.5,1.2,200,340', Қ: '6.6|0,0 0,10|5.8,10 0,4.4|2,6.1 6,0 6.6,0 6.6,-1.8', Ғ: '5|0.6,0 0.6,10 5,10|-0.6,5 3,5', Ҳ: '7.2|0,0 6.6,10|0,10 6.4,0 7.2,0 7.2,-1.8',
};
const GLYPHS = { ...LATIN, ...CYRILLIC };
/** Strokes of a letter, as lists of points in tenths of its height, and how wide it is. */
function strokes(letter: string): { wide: number; lines: [number, number][][] } {
  const text = GLYPHS[letter] ?? GLYPHS[letter.toUpperCase()];
  if (text === undefined) throw new Error(`нет буквы «${letter}»`);
  const [wide, ...lines] = text.split('|');
  return {
    wide: Number(wide), lines: lines.map(line => {
      if (line[0] !== '@') return line.split(' ').map(p => p.split(',').map(Number) as [number, number]);
      const [x, y, a, b, from, to] = line.slice(1).split(',').map(Number), n = Math.max(4, Math.ceil(Math.abs(to - from) / 20));
      return Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(t) * a, y + Math.sin(t) * b]; });
    }),
  };
}

export interface Words { /** Height of a capital, width of its strokes and how far it stands out, metres. */ high: number; thick?: number; deep?: number; /** Between letters, or, when \`pitch\` is given, from the middle of one to the middle of the next. */ gap?: number; pitch?: number; /** Cross-strokes at the ends of lines. */ serif?: number }
/** Words in the plane z = 0 that are read from where z grows; their middle is over x = 0, their foot at y = 0. And how long they are. */
export function words(text: string, { high, thick = high * 0.1, deep = 0.02, gap = high * 0.3, pitch, serif = 0 }: Words) {
  const s = high / 10, half = thick / 2, letters = [...text].map(l => strokes(l)), long = pitch ? pitch * (letters.length - 1) : letters.reduce((sum, l) => sum + l.wide * s + gap, -gap), shapes: THREE.BufferGeometry[] = [];
  let x = -long / 2;
  for (const { wide, lines } of letters) {
    const left = pitch ? x - (wide * s) / 2 : x;
    for (const line of lines) {
      const p = line.map(([a, b]) => [left + a * s, b * s]), closed = p.length > 3 && Math.hypot(p[0][0] - p.at(-1)![0], p[0][1] - p.at(-1)![1]) < 1e-6, n = p.length - 1;
      // To both sides of the line, on the bisector at its corners.
      const sides = p.map((here, i) => {
        const [a, b] = [i ? p[i - 1] : closed ? p[n - 1] : null, i < n ? p[i + 1] : closed ? p[1] : null], to = (q: number[], r: number[]) => { const d = [r[0] - q[0], r[1] - q[1]], l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
        const [u, v] = [a ? to(a, here) : to(here, b!), b ? to(here, b) : to(a!, here)], m = [-(u[1] + v[1]), u[0] + v[0]], l = Math.hypot(m[0], m[1]) || 1, k = Math.min(2.2, 1 / Math.max(0.3, (-u[1] * m[0] + u[0] * m[1]) / l));
        const end = !a ? -1 : !b ? 1 : 0;
        return { x: here[0] + u[0] * half * end * 0.9, y: here[1] + u[1] * half * end * 0.9, nx: (m[0] / l) * half * k, ny: (m[1] / l) * half * k };
      });
      const rim = [1, -1].map(w => sides.map(q => [q.x + q.nx * w, q.y + q.ny * w]));
      shapes.push(net(n, 1, (i, j) => { const [a, b] = rim[j ? 0 : 1][i]; return [a, b, deep, a, b]; }, () => [0, 0, 1]));
      for (const w of [0, 1]) shapes.push(net(n, 1, (i, j) => { const [a, b] = rim[w][i]; return [a, b, (w ? 1 - j : j) * deep, a, b]; }, i => { const q = sides[i], l = Math.hypot(q.nx, q.ny) || 1, k = w ? -1 : 1; return [(q.nx / l) * k, (q.ny / l) * k, 0]; }));
      if (serif && !closed) for (const i of [0, n]) { const q = p[i], up = Math.abs(p[i ? n - 1 : 1][0] - q[0]) < Math.abs(p[i ? n - 1 : 1][1] - q[1]); if (up) shapes.push(net(1, 1, (a, b) => [q[0] + (a - 0.5) * serif, q[1] + (b - 0.5) * thick * 0.7, deep, a, b], () => [0, 0, 1])); }
    }
    x += pitch ?? wide * s + gap;
  }
  return { shape: mergeGeometries(shapes.map(front)), long };
}
/** Triangles as their normals want them. */
function front(g: THREE.BufferGeometry) {
  const [p, n, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.index!], [a, b, c, m] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i));
    b.fromBufferAttribute(p, index.getX(i + 1)).sub(a);
    c.fromBufferAttribute(p, index.getX(i + 2)).sub(a);
    if (b.cross(c).dot(m.fromBufferAttribute(n, index.getX(i))) < 0) { const t = index.getX(i + 1); index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, t); }
  }
  return g;
}
