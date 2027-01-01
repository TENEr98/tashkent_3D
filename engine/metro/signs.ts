import * as THREE from 'three';
import { block, column, ring, type StationKit } from './kit.ts';
import { paper, type Pen } from './relief.ts';
import type { SkinMaterial } from './skin.ts';

// Signs of a station: boards that hang over the platform, the line on the wall behind a track, clocks over the tunnels. A station only
// says where they hang; where trains go, which way out lies ahead and where one changes they know by themselves.

/** What a station knows about its line while somebody is there. */
export interface Place {
  /** Stations of the line in their order, and which of them this is; `change`: other lines one can walk to from there. */
  stops: { uz: string; ru: string; change: { uz: string; colour: string }[] }[];
  here: number;
  colour: string;
}
type Draw = (c: Pen, place: Place, wide: number, high: number) => void;

const [INK, PALE, YELLOW] = ['#14181d', '#f3f1ea', '#f2c12e'], FONT = '"Helvetica Neue", Arial, sans-serif', SHEET = [2048, 1024];
/** Writes a line no wider than it may be, in metres; says how wide it is. */
export function write(c: Pen, text: string, x: number, y: number, high: number, css: string, { wide = Infinity, align = 'left', weight = 600 }: { wide?: number; align?: CanvasTextAlign; weight?: number } = {}) {
  // Letters of a hundredth of a unit are beyond what browsers draw: a hundred times larger on a paper a hundred times smaller.
  c.save();
  c.translate(x, y);
  c.scale(0.01, 0.01);
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = css;
  c.font = `${weight} ${high * 100}px ${FONT}`;
  const real = c.measureText(text).width / 100;
  if (real > wide) c.scale(wide / real, 1);
  c.fillText(text, 0, 0);
  c.restore();
  return Math.min(real, wide);
}
/** An arrow in a square of `size` about (x, y): `way` 0 right, 1 down, 2 left, 3 up. */
export function arrow(c: Pen, x: number, y: number, size: number, way: number, css: string) {
  c.save();
  c.translate(x, y);
  c.rotate((way * Math.PI) / 2);
  c.strokeStyle = css;
  c.lineWidth = size * 0.16;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-size * 0.42, 0);
  c.lineTo(size * 0.4, 0);
  c.moveTo(size * 0.06, -size * 0.32);
  c.lineTo(size * 0.4, 0);
  c.lineTo(size * 0.06, size * 0.32);
  c.stroke();
  c.restore();
}
/** A name in Uzbek, and smaller under it in Russian. */
function both(c: Pen, { uz, ru }: { uz: string; ru: string }, x: number, y: number, size: number, css: string, wide: number, align: CanvasTextAlign) {
  const same = uz.toLowerCase() === ru.toLowerCase();
  write(c, uz, x, y - size * 0.34, size, css, { wide, align, weight: 700 });
  if (!same) write(c, ru, x, y + size * 0.62, size * 0.62, `${css}c8`, { wide, align, weight: 500 });
}

/** All the signs of a station on one sheet, and the two lines of its clocks. */
export class Signs {
  readonly look: SkinMaterial;
  private clock: SkinMaterial | null = null;
  private digits: { c: CanvasRenderingContext2D; texture: THREE.CanvasTexture; said: string } | null = null;
  private jobs = new Map<string, { x: number; y: number; w: number; h: number; dense: number; draw: Draw }>();
  private shelf = { x: 0, y: 0, h: 0 };
  private kit: StationKit;
  constructor(kit: StationKit) {
    this.kit = kit;
    // Lit from behind: bright enough to be read in any hall.
    this.look = kit.skin('Glow', { rough: 0.35, glow: 0.5, thin: true, code: 'vec4 sheet = textureGrad(board, uv, dx, dy); tint = sheet.rgb; glow = 0.55 * sheet.a;', pictures: { board: Object.assign(() => this.paint(), { before: INK }) } });
  }
  /** A face of `w` by `h` metres that looks towards +z, its middle at (0, 0): `dense` points to a metre. What has the same `key` is drawn once. */
  face(key: string, w: number, h: number, dense: number, draw: Draw) {
    const [pw, ph] = [Math.min(SHEET[0], Math.round(w * dense)), Math.round(h * dense)], { shelf } = this;
    let job = this.jobs.get(key);
    if (!job) {
      if (shelf.x + pw > SHEET[0]) Object.assign(shelf, { x: 0, y: shelf.y + shelf.h, h: 0 });
      if (shelf.y + ph > SHEET[1]) throw new Error('на листе указателей нет места');
      this.jobs.set(key, job = { x: shelf.x, y: shelf.y, w: pw, h: ph, dense: pw / w, draw });
      shelf.x += pw + 2;
      shelf.h = Math.max(shelf.h, ph + 2);
    }
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (job.x + 0.5 + uv.getX(i) * (pw - 1)) / SHEET[0], 1 - (job.y + 0.5 + (1 - uv.getY(i)) * (ph - 1)) / SHEET[1]);
    return g;
  }
  /** The lines of the clock: `row` 0 and 1, for the two tracks. */
  dial(w: number, h: number, row: number) {
    this.clock ??= this.kit.skin('Glow', { rough: 0.3, glow: 0.4, thin: true, code: 'tint = textureGrad(digits, uv, dx, dy).rgb; glow = 1.5;', pictures: { digits: Object.assign(() => this.hours(), { before: '#050505' }) } });
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), (1 - row + uv.getY(i)) / 2);
    return { shape: g, look: this.clock };
  }
  private paint() {
    const { canvas, c } = paper(SHEET[0], SHEET[1]), { place } = this.kit;
    c.fillStyle = INK;
    c.fillRect(0, 0, SHEET[0], SHEET[1]);
    if (place) for (const { x, y, w, h, dense, draw } of this.jobs.values()) {
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(x, y);
      c.scale(dense, dense);
      draw(c, place, w / dense, h / dense);
      c.restore();
    }
    return Object.assign(new THREE.CanvasTexture(canvas as HTMLCanvasElement), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
  }
  private hours() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
    this.digits = { c: canvas.getContext('2d')!, texture: Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace }), said: '' };
    return this.digits.texture;
  }
  /** Once a frame: `hour` of the city, and how many seconds till a train stands at each platform, 0 while it does, null when none comes any more. */
  tick(hour: number, waits: (number | null)[]) {
    if (!this.digits) return;
    const s = Math.floor((((hour % 24) + 24) % 24) * 3600), two = (v: number) => String(v).padStart(2, '0'), time = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    const rows = waits.map(w => (w === null ? '-:--' : `${Math.floor(w / 60)}:${two(w % 60)}`)), said = `${time} ${rows.join(' ')}`, { digits } = this;
    if (said === digits.said) return;
    digits.said = said;
    const { c } = digits;
    c.fillStyle = '#060505';
    c.fillRect(0, 0, 512, 256);
    rows.slice(0, 2).forEach((left, row) => {
      lamps(c, time, 20, row * 128 + 35, 58, '#ff5a2a');
      lamps(c, left, 350, row * 128 + 35, 58, '#ffc23a');
    });
    digits.texture.needsUpdate = true;
  }
  drop() { this.digits?.texture.dispose(); }
}
/** Numbers as rows of lamps show them: seven strokes each. */
const STROKES: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd', '-': 'g' };
function lamps(c: CanvasRenderingContext2D, text: string, x: number, y: number, high: number, css: string) {
  const w = high * 0.48, h = high / 2, t = high * 0.13;
  c.lineWidth = t;
  c.lineCap = 'round';
  for (const letter of text) {
    if (letter === ':') {
      c.fillStyle = css;
      for (const k of [0.32, 0.7]) { c.beginPath(); c.arc(x + t, y + high * k, t * 0.6, 0, 7); c.fill(); }
      x += t * 2.6;
      continue;
    }
    for (const [name, x0, y0, x1, y1] of [['a', 0, 0, w, 0], ['b', w, 0, w, h], ['c', w, h, w, high], ['d', 0, high, w, high], ['e', 0, h, 0, high], ['f', 0, 0, 0, h], ['g', 0, h, w, h]] as const) {
      c.strokeStyle = STROKES[letter].includes(name) ? css : '#1c100c';
      const long = Math.hypot(x1 - x0, y1 - y0), [ux, uy] = [((x1 - x0) / long) * t * 0.75, ((y1 - y0) / long) * t * 0.75];
      c.beginPath();
      c.moveTo(x + x0 + ux, y + y0 + uy);
      c.lineTo(x + x1 - ux, y + y1 - uy);
      c.stroke();
    }
    x += w + t * 1.7;
  }
}

/** The signs of this station; made when the first of them is hung. */
export const signsOf = (kit: StationKit) => (kit.signs ??= new Signs(kit));
const dark = (kit: StationKit) => kit.once('board body', 'Metal', { rough: 0.5, metal: 0.4 });

/** A board across the platform on two rods: trains to the left and to the right, the way out ahead. Written on both sides. `top`: the ceiling over it. */
export function hang(kit: StationKit, x: number, { y = 2.95, top, wide = 3.7, high = 0.54, z = 0, css = '#1d2126' }: { y?: number; top: number; wide?: number; high?: number; z?: number; css?: string }) {
  const signs = signsOf(kit), body = dark(kit);
  kit.add('hall', body, block([x - 0.05, y - 0.03, z - wide / 2 - 0.03], [x + 0.05, y + high + 0.03, z + wide / 2 + 0.03], { fine: 1.5 }), css);
  for (const s of [1, -1]) kit.add('hall', body, column(ring(0.012, 6), [[y + high], [top]], { crease: 80, fine: 9 }).translate(x, 0, z + s * wide * 0.36), css);
  for (const way of [1, -1] as const) {
    // Going along `way`: on the right is the track where z has the same sign.
    const draw: Draw = (c, { stops, here, colour }, w, h) => {
      c.fillStyle = INK;
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(0, h - 0.035, w, 0.035);
      const last = stops.length - 1, side = w * 0.345, out = kit.exits[way];
      for (const right of [false, true]) {
        // The first track goes on along the line, the other one back.
        const forward = right === (way > 0), to = stops[forward ? last : 0], over = here === (forward ? last : 0), at = right ? w - 0.17 : 0.17;
        if (over) continue;
        arrow(c, at, h * 0.45, 0.2, right ? 0 : 2, PALE);
        both(c, to, right ? w - 0.34 : 0.34, h * 0.45, 0.125, PALE, side - 0.36, right ? 'right' : 'left');
      }
      if (out.length) {
        const size = 0.26, all = out.length * (size + 0.05) - 0.05, words = 0.42, from = w / 2 - (all + words + 0.33) / 2;
        arrow(c, from + 0.1, h * 0.45, 0.2, 3, YELLOW);
        out.forEach((n, i) => {
          const px = from + 0.26 + i * (size + 0.05);
          c.fillStyle = YELLOW;
          c.fillRect(px, h * 0.45 - size / 2, size, size);
          write(c, String(n), px + size / 2, h * 0.45 + 0.012, 0.21, INK, { align: 'center', weight: 700 });
        });
        both(c, { uz: 'Chiqish', ru: 'Выход' }, from + 0.26 + all + 0.07, h * 0.45, 0.115, YELLOW, words, 'left');
      }
    };
    kit.add('hall', signs.look, signs.face(`hang ${way} ${wide} ${high}`, wide, high, 330, draw).rotateY((-way * Math.PI) / 2).translate(x - way * 0.053, y + high / 2, z), '#3a3a3a');
  }
}

/** A box that shines, hung along the platform under a beam: both its faces say where the trains of the nearer track go. Older stations have them between the columns. */
export function lightbox(kit: StationKit, x: number, z: number, { y = 3.13, top, wide = 1.5, high = 0.64, deep = 0.2, css = '#8f9496' }: { y?: number; top: number; wide?: number; high?: number; deep?: number; css?: string }) {
  const signs = signsOf(kit), body = dark(kit), track = z > 0 ? 1 : -1;
  kit.add('hall', body, block([x - wide / 2, y, z - deep / 2], [x + wide / 2, y + high, z + deep / 2], { fine: 1.6 }), css);
  for (const s of [1, -1]) kit.add('hall', body, column(ring(0.011, 6), [[y + high], [top]], { crease: 80, fine: 9 }).translate(x + s * wide * 0.3, 0, z), css);
  for (const face of [1, -1]) {
    const draw: Draw = (c, { stops, here, colour }, w, h) => {
      const way = track > 0 ? 1 : -1, last = way > 0 ? stops.length - 1 : 0, next = stops[Math.max(0, Math.min(stops.length - 1, here + way))], right = face * track > 0;
      c.fillStyle = PALE;
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(0, 0, w, h * 0.2);
      write(c, stops[last].uz, w / 2, h * 0.105, h * 0.13, '#ffffff', { align: 'center', wide: w - 0.1, weight: 700 });
      arrow(c, right ? w - 0.17 : 0.17, h * 0.58, 0.22, right ? 0 : 2, INK);
      both(c, next, right ? 0.08 : w - 0.08, h * 0.56, 0.15, INK, w - 0.42, right ? 'left' : 'right');
    };
    kit.add('hall', signs.look, signs.face(`box ${track} ${face}`, wide - 0.06, high - 0.06, 170, draw).rotateY(face > 0 ? 0 : Math.PI).translate(x, y + high / 2, z + face * (deep / 2 + 0.003)), '#8a8a86');
  }
}

/**
 * The line with its stations on a wall. (x, y, z) is the middle of its lower edge, `turn` which way it looks, 0 towards +z. `side`: on the wall
 * behind that track it runs as its trains go, to the left for whoever stands before it, and what lies behind is grey; 0: all of the line.
 */
export function strip(kit: StationKit, { x, y, z, turn = 0 }: { x: number; y: number; z: number; turn?: number }, { side = 0, wide = 12, high = 0.72, css = '#8d9092' }: { side?: 1 | -1 | 0; wide?: number; high?: number; css?: string } = {}) {
  const signs = signsOf(kit), draw: Draw = (c, { stops, here, colour }, w, h) => {
    c.fillStyle = PALE;
    c.fillRect(0, 0, w, h);
    const last = stops.length - 1, left = side ? 0.75 : 0.55, pitch = (w - left - 0.55) / last, mid = h * 0.5, forward = side > 0;
    // Number k from the right is the k-th station on the way.
    const at = (i: number) => w - 0.55 - (forward ? i : last - i) * pitch, gone = (i: number) => !!side && (forward ? i < here : i > here);
    c.lineCap = 'butt';
    for (const [from, to, css2] of [[forward ? 0 : last, here, side ? '#b9bcbd' : colour], [here, forward ? last : 0, colour]] as const) {
      if (from === to) continue;
      c.strokeStyle = css2;
      c.lineWidth = 0.065;
      c.beginPath();
      c.moveTo(at(from), mid);
      c.lineTo(at(to), mid);
      c.stroke();
    }
    if (side) arrow(c, 0.3, mid, 0.32, 2, colour);
    stops.forEach((stop, i) => {
      const px = at(i), over = gone(i), up = i % 2 === 0;
      if (i === here) return;
      c.beginPath();
      c.arc(px, mid, stop.change.length ? 0.066 : 0.052, 0, 7);
      c.fillStyle = stop.change.length ? PALE : over ? '#b9bcbd' : colour;
      c.fill();
      if (stop.change.length) { c.lineWidth = 0.026; c.strokeStyle = over ? '#8f9395' : INK; c.stroke(); }
      const room = pitch * 1.72, edge = Math.min(room / 2, Math.min(px - 0.08, w - px - 0.06)), y0 = mid + (up ? -0.225 : 0.165);
      write(c, stop.uz, px, y0, 0.118, over ? '#8b9092' : INK, { align: 'center', wide: edge * 2, weight: 600 });
      if (stop.ru.toLowerCase() !== stop.uz.toLowerCase()) write(c, stop.ru, px, y0 + 0.09, 0.064, over ? '#9fa3a5' : '#50565a', { align: 'center', wide: edge * 2, weight: 500 });
      stop.change.forEach((to, k) => { c.fillStyle = to.colour; c.fillRect(px - 0.06, mid + (up ? 0.11 : -0.165) + k * 0.06, 0.12, 0.05); });
    });
    // This station: white on the colour of the line, in its own row, so that the changes beside it stay in sight.
    const { uz, change } = stops[here], px = at(here), up = here % 2 === 0, half = Math.min(pitch * 0.96, 0.08 + uz.length * 0.042), x0 = Math.max(0.56, Math.min(w - 0.06 - half * 2, px - half)), y0 = mid + (up ? -0.3 : 0.09);
    c.fillStyle = colour;
    c.fillRect(x0, y0, half * 2, 0.21);
    c.beginPath();
    c.arc(px, mid, 0.09, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(px, mid, 0.045, 0, 7);
    c.fillStyle = PALE;
    c.fill();
    write(c, uz, x0 + half, y0 + 0.11, 0.135, '#ffffff', { align: 'center', wide: half * 2 - 0.07, weight: 700 });
    change.forEach((to, k) => { c.fillStyle = to.colour; c.fillRect(px - 0.06, mid + (up ? 0.13 : -0.18) + k * 0.06, 0.12, 0.05); });
  };
  const put = (g: THREE.BufferGeometry) => g.rotateY(turn).translate(x, y, z);
  kit.add('hall', dark(kit), block([-wide / 2 - 0.03, -0.03, 0], [wide / 2 + 0.03, high + 0.03, 0.028], { fine: 2, bare: 'z-' }).map(put), css);
  kit.add('hall', signs.look, put(signs.face(`strip ${side} ${wide} ${high}`, wide, high, 2048 / wide, draw).translate(0, high / 2, 0.031)), '#3a3a3a');
}

/** Before the stairs to the street and to the platform: where every way out lies, and on the other side the trains. `x` along the hall upstairs, `turns` which way each of them goes: 0 right, 2 left, 3 straight on. */
export function upstairs(kit: StationKit, end: 1 | -1, outs: { number: number; turn: 0 | 2 | 3 }[], { x, y, top, high = 0.46, css = '#1d2126' }: { x: number; y: number; top: number; high?: number; css?: string }) {
  const signs = signsOf(kit), wide = 1.15 + outs.length * 0.78, body = dark(kit);
  kit.add('hall', body, block([x - 0.05, y - 0.03, -wide / 2 - 0.03], [x + 0.05, y + high + 0.03, wide / 2 + 0.03], { fine: 1.5 }), css);
  for (const s of [1, -1]) kit.add('hall', body, column(ring(0.012, 6), [[y + high], [top]], { crease: 80, fine: 9 }).translate(x, 0, s * wide * 0.36), css);
  const ways: Draw = (c, _, w, h) => {
    c.fillStyle = YELLOW;
    c.fillRect(0, 0, w, h);
    outs.forEach(({ number, turn }, i) => {
      const px = 0.1 + i * 0.78;
      arrow(c, px + 0.15, h / 2, 0.27, turn, INK);
      c.fillStyle = INK;
      c.fillRect(px + 0.36, h / 2 - 0.15, 0.3, 0.3);
      write(c, String(number), px + 0.51, h / 2 + 0.014, 0.24, YELLOW, { align: 'center', weight: 700 });
    });
    both(c, { uz: 'Chiqish', ru: 'Выход' }, w - 0.1, h / 2, 0.16, INK, 0.9, 'right');
  }, trains: Draw = (c, { stops, here, colour }, w, h) => {
    c.fillStyle = INK;
    c.fillRect(0, 0, w, h);
    c.fillStyle = colour;
    c.fillRect(0, h - 0.035, w, 0.035);
    arrow(c, 0.22, h * 0.46, 0.27, 1, PALE);
    both(c, { uz: stops[here].uz, ru: 'К поездам' }, 0.48, h * 0.46, 0.16, PALE, w - 0.58, 'left');
  };
  for (const way of [1, -1] as const) kit.add('hall', signs.look, signs.face(way === end ? `ways ${end}` : `trains ${wide}`, wide, high, 300, way === end ? ways : trains).rotateY((-way * Math.PI) / 2).translate(x - way * 0.053, y + high / 2, 0), way === end ? '#8a7a30' : '#3a3a3a');
}

/** A lit board along the hall that says to both sides where trains go: on two poles over a bench, from `foot` up, or `hung` from the ceiling at that height. */
export function stand(kit: StationKit, x: number, { z = 0, foot = 0.7, hung, y = 2.72, wide = 1.5, high = 0.4, css = '#6a6f72' }: { z?: number; foot?: number; hung?: number; y?: number; wide?: number; high?: number; css?: string } = {}) {
  const signs = signsOf(kit), body = dark(kit);
  for (const s of [1, -1]) kit.add('hall', body, column(ring(0.018, 6), hung ? [[y + high], [hung]] : [[foot], [y]], { crease: 80, fine: 1.2 }).translate(x + s * 0.42, 0, z), css);
  kit.add('hall', body, block([x - wide / 2 - 0.03, y - 0.03, z - 0.055], [x + wide / 2 + 0.03, y + high + 0.03, z + 0.055], { fine: 1.5 }), css);
  for (const look of [1, -1] as const) {
    // Whoever reads the side that looks to +z has the end of the line on the right.
    const draw: Draw = (c, { stops, here, colour }, w, h) => {
      c.fillStyle = PALE;
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(0, 0, w, 0.115);
      write(c, stops[here].uz, w / 2, 0.062, 0.085, '#ffffff', { align: 'center', wide: w - 0.2, weight: 700 });
      for (const right of [false, true]) {
        const to = stops[right === (look > 0) ? stops.length - 1 : 0];
        if (to === stops[here]) continue;
        arrow(c, right ? w - 0.11 : 0.11, 0.255, 0.13, right ? 0 : 2, colour);
        both(c, to, right ? w - 0.21 : 0.21, 0.255, 0.085, INK, w / 2 - 0.25, right ? 'right' : 'left');
      }
    };
    kit.add('hall', signs.look, signs.face(`stand ${look}`, wide, high, 330, draw).rotateY(look > 0 ? 0 : Math.PI).translate(x, y + high / 2, z + look * 0.058), '#5a5a58');
  }
}

/** The yellow plate behind the track that asks to keep away from the edge. `side` 1 or -1, `wall` how far from the axis. */
export function notice(kit: StationKit, x: number, side: 1 | -1, { wall, y = 1.45 }: { wall: number; y?: number }) {
  const [wide, high] = [0.98, 0.3], draw: Draw = (c, _, w, h) => {
    c.fillStyle = '#e9dc35';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = INK;
    c.lineWidth = 0.008;
    c.strokeRect(0.014, 0.014, w - 0.028, h - 0.028);
    // Somebody steps back from an edge.
    c.fillStyle = INK;
    c.beginPath(); c.arc(0.16, 0.082, 0.024, 0, 7); c.fill();
    c.lineWidth = 0.026;
    c.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[0.155, 0.12, 0.14, 0.175], [0.14, 0.175, 0.175, 0.235], [0.14, 0.175, 0.1, 0.235], [0.155, 0.125, 0.205, 0.155], [0.155, 0.125, 0.108, 0.15]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    c.fillRect(0.05, 0.25, 0.1, 0.014);
    write(c, 'Platformaning chetida turmang', 0.26, 0.115, 0.066, INK, { wide: w - 0.3, weight: 700 });
    write(c, 'Не стойте у края платформы', 0.26, 0.2, 0.052, INK, { wide: w - 0.3, weight: 500 });
  };
  kit.add('hall', signsOf(kit).look, signsOf(kit).face('notice', wide, high, 330, draw).rotateY(side > 0 ? Math.PI : 0).translate(x, y + high / 2, side * (wall - 0.012)), '#6a6420');
}

/** The clock over the mouth of a tunnel, where the train of track `track` leaves: the time, and how long until the next one. `x` the wall it hangs on. */
export function clock(kit: StationKit, track: 1 | -1, { x, y = 3.35, z, wide = 1.24, high = 0.31 }: { x: number; y?: number; z: number; wide?: number; high?: number }) {
  const { shape, look } = signsOf(kit).dial(wide, high, track > 0 ? 0 : 1), at = track * (x - 0.13);
  kit.add('hall', dark(kit), block([Math.min(at, track * x), y - 0.035, track * z - wide / 2 - 0.035], [Math.max(at, track * x), y + high + 0.035, track * z + wide / 2 + 0.035], { fine: 1.5 }), '#1b1d1f');
  kit.add('hall', look, shape.rotateY((-track * Math.PI) / 2).translate(at - track * 0.004, y + high / 2, track * z), '#201008');
}
