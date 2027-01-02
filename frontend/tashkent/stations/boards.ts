import type * as THREE from 'three';
import { block, column, ring, type StationKit } from '../../../engine/metro/kit.ts';
import { arrow, signsOf, write } from '../../../engine/metro/signs.ts';
import { poster } from './posters.ts';

/**
 * The board over the stairs, hung at x beyond the middle of the hall: who comes down reads where the trains go from here, on both sides of it lit
 * posters. `white`: as they look since 2025, the two ways on the sides and the poster between them.
 */
export function overStairs(k: StationKit, end: 1 | -1, x: number, { top, y = 3.25, white }: { top: number; y?: number; white?: true }) {
  const signs = signsOf(k), body = k.once('board', 'Metal', { rough: 0.5, metal: 0.3 }), [w, h] = [3.02, white ? 0.66 : 0.6];
  k.add('hall', body, block([end * x - 0.06, y, -w / 2], [end * x + 0.06, y + h, w / 2], { fine: 0.8 }), '#1c1a1b');
  for (const z of [-0.42, 0.42]) k.add('hall', body, column(ring(0.02, 6), [[y + h], [top]], { crease: 80, fine: 9 }).translate(end * x, 0, z), '#1c1a1b');
  for (const way of [1, -1]) {
    const to = (g: THREE.BufferGeometry, z: number) => g.translate(z, 0, 0).rotateY((way * Math.PI) / 2).translate(end * x + way * 0.072, y + h / 2, 0); // a centimetre before the board: nearer they flicker from the far end of the hall
    if (white) {
      // Looking along `-way`, the first track is on the left when way > 0.
      for (const s of [1, -1]) k.add('hall', signs.look, to(signs.face(`portal ${s * way}`, 0.98, 0.61, 330, (c, { stops, here, colour }, a, b) => {
        c.fillStyle = '#f3f5f8'; c.fillRect(0, 0, a, b);
        const left = s < 0, onwards = s * way < 0, list = onwards ? stops.slice(here + 1) : stops.slice(0, here).reverse(), at = (v: number) => (left ? v : a - v), align = left ? 'left' : 'right';
        arrow(c, at(0.075), 0.085, 0.085, left ? 2 : 0, '#1d2c52');
        c.fillStyle = colour; c.beginPath(); c.arc(at(0.175), 0.085, 0.04, 0, 7); c.fill();
        write(c, stops[here].uz, at(0.235), 0.088, 0.075, '#1d2c52', { align, wide: a - 0.3, weight: 600 });
        if (!list.length) write(c, 'Oxirgi bekat', at(0.06), 0.22, 0.05, '#5a678c', { align, weight: 500 });
        list.slice(0, 10).forEach((stop, i) => write(c, stop.uz, left ? 0.06 + Math.floor(i / 5) * 0.46 : a - 0.06 - Math.floor(i / 5) * 0.46, 0.2 + (i % 5) * 0.082, 0.05, '#33415f', { align, wide: 0.42, weight: 500 }));
      }), s * 1.0), '#c9d0dc');
      poster(k, way > 0 ? 3 : 0, g => to(g.scale(0.41, 0.5, 0.3), 0));
      continue;
    }
    k.add('hall', signs.look, to(signs.face('portal', 0.94, 0.56, 330, (c, { stops, here }, a, b) => {
      c.fillStyle = '#31241f'; c.fillRect(0, 0, a, b);
      c.fillStyle = '#f0c81e'; c.fillRect(0.14, 0.03, a - 0.28, 0.13); c.fillRect(0.015, 0.03, 0.11, 0.13); c.fillRect(a - 0.125, 0.03, 0.11, 0.13);
      write(c, stops[here].uz.toUpperCase(), a / 2, 0.098, 0.09, '#1d1712', { align: 'center', wide: a - 0.32, weight: 700 });
      arrow(c, 0.07, 0.095, 0.08, 2, '#1d1712'); arrow(c, a - 0.07, 0.095, 0.08, 0, '#1d1712');
      c.fillStyle = '#f0c81e'; c.fillRect(a / 2 - 0.004, 0.19, 0.008, b - 0.22);
      // The first track goes on along the line, the other one back; looking from the hall they change sides.
      [stops.slice(0, here).reverse(), stops.slice(here + 1)].forEach((list, i) => {
        const right = (i === 1) === (way < 0);
        if (!list.length) { write(c, 'Poyezdga chiqilmaydi', right ? a - 0.03 : 0.03, 0.23, 0.036, '#f0c81e', { align: right ? 'right' : 'left', wide: a / 2 - 0.06 }); write(c, 'Посадки нет', right ? a - 0.03 : 0.03, 0.28, 0.036, '#f0c81e', { align: right ? 'right' : 'left', wide: a / 2 - 0.06 }); }
        list.slice(0, 9).forEach((stop, n) => write(c, stop.uz.toUpperCase(), right ? a - 0.03 : 0.03, 0.215 + n * 0.037, 0.031, '#f0c81e', { align: right ? 'right' : 'left', wide: a / 2 - 0.06 }));
      });
    }), 0), '#5a4a30');
    for (const s of [1, -1]) poster(k, (s > 0 ? 1 : 4) + (way > 0 ? 0 : 1), g => to(g.scale(0.41, 0.46, 0.3), s * 0.985));
  }
}

/** A mast on a bench, from `foot` up: a lamp with the line on all four sides, and a wider box over it that greets two ways and says the other two when trains come. */
export function mast(k: StationKit, x: number, foot: number) {
  const signs = signsOf(k), steel = k.once('mast', 'Metal', { rough: 0.4, metal: 0.5 });
  const turned = (g: THREE.BufferGeometry, way: number, y: number, off: number) => g.rotateY((way * Math.PI) / 2).translate(x + (way % 2 ? (way > 2 ? -off : off) : 0), y, way % 2 ? 0 : way ? -off : off);
  k.add('hall', steel, [column(ring(0.05, 8), [[foot], [1.45, 1]], { crease: 10, fine: 0.5 }).translate(x, 0, 0), ...block([x - 0.28, 1.45, -0.28], [x + 0.28, 2.69, 0.28], { fine: 0.7 }), ...block([x - 0.62, 2.69, -0.62], [x + 0.62, 3.24, 0.62], { fine: 0.7 })], '#b9bcc0');
  for (const way of [0, 1, 2, 3]) {
    k.add('hall', signs.look, turned(signs.face('mast', 0.52, 1.18, 260, (c, { stops, here, colour }, w, h) => {
      c.fillStyle = '#f2f5f8'; c.fillRect(0, 0, w, h);
      c.fillStyle = colour; c.fillRect(0, 0, w, 0.2);
      write(c, stops[here].uz, w / 2, 0.105, 0.085, '#ffffff', { align: 'center', wide: w - 0.05, weight: 700 });
      const near = stops.slice(Math.max(0, here - 8), here + 9).slice(-9), gap = (h - 0.3) / near.length;
      c.fillRect(0.075, 0.28, 0.012, gap * (near.length - 1));
      near.forEach((stop, i) => { const y = 0.28 + i * gap, mine = stop === stops[here]; c.fillStyle = colour; c.beginPath(); c.arc(0.081, y, mine ? 0.022 : 0.013, 0, 7); c.fill(); write(c, stop.uz, 0.125, y, mine ? 0.048 : 0.04, '#1c2733', { wide: w - 0.15, weight: mine ? 700 : 500 }); });
    }), way, 2.07, 0.283), '#dfe4ea');
    // Two sides greet, on the other two lines of light run by.
    k.add('hall', signs.look, turned(signs.face(way % 2 ? 'mast board' : 'mast lines', 1.18, 0.49, 220, (c, { stops, here }, w, h) => {
      c.fillStyle = '#0d1a2c'; c.fillRect(0, 0, w, h);
      if (way % 2) {
        c.strokeStyle = '#2b62b0'; c.lineWidth = 0.012; c.strokeRect(0.025, 0.025, w - 0.05, h - 0.05);
        write(c, 'XUSH KELIBSIZ', w / 2, h * 0.34, 0.125, '#4aa6ff', { align: 'center', wide: w - 0.14, weight: 700 });
        write(c, stops[here].uz.toUpperCase(), w / 2, h * 0.7, 0.125, '#4aa6ff', { align: 'center', wide: w - 0.14, weight: 700 });
      } else [stops[0], stops.at(-1)!].forEach((stop, i) => { write(c, `${stop.uz}`, 0.06, h * (0.3 + i * 0.4), 0.1, '#ff9a3a', { wide: w - 0.4, weight: 600 }); write(c, i ? '5 min' : '2 min', w - 0.06, h * (0.3 + i * 0.4), 0.1, '#ff9a3a', { align: 'right', wide: 0.3, weight: 600 }); });
    }), way, 2.965, 0.625), '#22406a');
  }
}
