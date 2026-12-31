import * as THREE from 'three';
import type { Design } from './stationDesigns.ts';

// Patterns for walls, floors and vaults, painted here from scratch. Everything is drawn in metres.

type C = CanvasRenderingContext2D;

/** The same station looks the same every time. */
function dice(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export function paint(w: number, h: number, draw: (c: C) => void, density = 110) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(w * density), Math.round(h * density)];
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / w, canvas.height / h);
  draw(c);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

const poly = (c: C, points: number[][], fill?: string, line?: string) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.stroke(); }
};
const disc = (c: C, x: number, y: number, r: number, fill?: string, line?: string) => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.stroke(); }
};
const star = (x: number, y: number, r: number, n = 8, inner = 0.72, turn = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const [a, d] = [turn + (i * Math.PI) / n, i % 2 ? r * inner : r];
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });

/** Courses of stone with thin joints and veins; the ends meet, so it can repeat. */
function blocks(c: C, w: number, h: number, colours: string[], bw = 0.8, bh = 0.4) {
  const next = dice(colours.length * 977 + Math.round(w * 31));
  const [nx, ny] = [Math.max(1, Math.round(w / bw)), Math.max(1, Math.round(h / bh))];
  [bw, bh] = [w / nx, h / ny];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const css = colours[Math.floor(next() * colours.length)];
      const shade = next() * 0.12 - 0.05;
      const vein = [next(), next(), next(), next()];
      for (const wrap of j % 2 && i === nx - 1 ? [0, -w] : [0]) {
        const x = (i + (j % 2) / 2) * bw + wrap;
        c.save();
        c.beginPath();
        c.rect(x, j * bh, bw, bh);
        c.clip();
        c.fillStyle = css;
        c.fillRect(x, j * bh, bw, bh);
        c.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`;
        c.fillRect(x, j * bh, bw, bh);
        c.strokeStyle = 'rgba(90,70,50,.16)';
        c.lineWidth = 0.012 + vein[3] * 0.03;
        c.beginPath();
        c.moveTo(x, (j + vein[0]) * bh);
        c.bezierCurveTo(x + bw * 0.3, (j + vein[1]) * bh, x + bw * 0.6, (j + vein[2]) * bh, x + bw, (j + vein[3]) * bh);
        c.stroke();
        c.strokeStyle = 'rgba(40,35,30,.28)';
        c.lineWidth = 0.012;
        c.strokeRect(x, j * bh, bw, bh);
        c.restore();
      }
    }
  }
}

/** Fine marble for columns, multiplied by their own colour. One tile is 2 m. */
export const marble = () => paint(2, 2, c => blocks(c, 2, 2, ['#ffffff', '#f1efec', '#f8f7f5', '#e6e3df'], 1, 0.5), 160);

const MOTIFS: Record<NonNullable<Design['wall']['motif']>, (c: C, w: number, h: number, stone: string[]) => void> = {
  // Glazed ribs from white below to the black of space above, with a pale belt for the name.
  cosmos(c, w, h) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    for (const [at, css] of [[0, '#07081a'], [0.22, '#141a5c'], [0.42, '#1d47a8'], [0.58, '#4f93cf'], [0.78, '#b3cfdf'], [1, '#e3dfe0']] as const) sky.addColorStop(at, css);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const next = dice(41);
    for (let y = 0; y < h; y += 0.085) {
      for (let x = -next() * 0.3; x < w; x += 0.3) {
        c.fillStyle = `rgba(${next() > 0.5 ? '255,255,255' : '10,20,70'},${next() * 0.13})`;
        c.fillRect(x, y, 0.29, 0.085);
      }
      c.fillStyle = 'rgba(0,0,20,.42)';
      c.fillRect(0, y, w, 0.02);
      c.fillStyle = 'rgba(255,255,255,.2)';
      c.fillRect(0, y + 0.032, w, 0.014);
    }
    c.fillStyle = '#6fb4d6';
    c.fillRect(0, h * 0.49, w, 0.3);
  },
  // Cotton flowers in long hexagons on teal smalt.
  cotton(c, w, h) {
    const [top, height] = [h * 0.17, h * 0.56];
    const middle = top + height / 2;
    c.fillStyle = '#2c5a60';
    c.fillRect(0, top, w, height);
    c.lineWidth = 0.05;
    c.strokeStyle = '#8fb8bd';
    c.strokeRect(-1, top + 0.08, w + 2, height - 0.16);
    const step = w / 4;
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) * step;
      const [a, b] = [step * 0.36, height * 0.4];
      for (const [dx, dy] of [[-0.5, -0.36], [-0.5, 0.36]]) {
        for (const r of [0.34, 0.24, 0.14]) disc(c, x + dx * step, middle + dy * height, r, undefined, '#8fb8bd');
        disc(c, x + dx * step, middle + dy * height, 0.07, '#d9a93c');
      }
      const ring = [[-a, -b * 0.45], [-a * 0.35, -b], [a * 0.35, -b], [a, -b * 0.45], [a, b * 0.45], [a * 0.35, b], [-a * 0.35, b], [-a, b * 0.45]].map(([u, v]) => [x + u, middle + v]);
      poly(c, ring, i % 2 ? '#27306a' : '#2f6f78', '#cfe0df');
      for (let k = 0; k < 8; k++) {
        c.save();
        c.translate(x, middle);
        c.rotate((k * Math.PI) / 4);
        c.beginPath();
        c.ellipse(b * 0.42, 0, b * 0.36, b * 0.15, 0, 0, Math.PI * 2);
        c.fillStyle = k % 2 ? '#d9a93c' : '#f3efe2';
        c.fill();
        c.restore();
      }
      disc(c, x, middle, b * 0.16, '#d9a93c');
    }
  },
  // Circles, arches and bundles of rods in clay.
  relief(c, w, h) {
    const next = dice(77);
    const [top, height] = [h * 0.12, h * 0.68];
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 2; j++) {
        const [x, y, s] = [(i * w) / 8, top + (j * height) / 2, Math.min(w / 8, height / 2)];
        const kind = Math.floor(next() * 4);
        c.fillStyle = ['#c9a777', '#d6bd92', '#b9925f'][Math.floor(next() * 3)];
        c.fillRect(x, y, w / 8, height / 2);
        c.lineWidth = 0.05;
        if (kind === 0) for (let r = s * 0.42; r > 0.05; r -= 0.13) disc(c, x + s / 2, y + s / 2, r, undefined, r > s * 0.3 ? '#7a563a' : '#e8d6b2');
        if (kind === 1) for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? '#5f8390' : '#8fa9ab'; c.fillRect(x + (k * w) / 72, y + s * 0.15, w / 90, s * 0.7); }
        if (kind === 2) for (let k = 0; k < 4; k++) poly(c, [[x + 0.1 + k * 0.1, y + s * 0.9], [x + s / 2, y + 0.1 + k * 0.14], [x + s - 0.1 - k * 0.1, y + s * 0.9]], undefined, k % 2 ? '#e8d6b2' : '#7a563a');
        if (kind === 3) for (const [u, v] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) { disc(c, x + u * s, y + v * s, s * 0.14, '#7a563a'); disc(c, x + u * s - 0.02, y + v * s - 0.03, s * 0.11, '#e0c598'); }
      }
    }
  },
  // Long blue and white waves of glazed tile.
  waves(c, w, h) {
    c.fillStyle = '#e8e6dc';
    c.fillRect(0, h * 0.35, w, h * 0.42);
    for (const [at, css, width] of [[0.42, '#2f4f9a', 0.2], [0.5, '#7fb0c8', 0.12], [0.58, '#27346e', 0.24], [0.67, '#a9c6cf', 0.1], [0.72, '#2f4f9a', 0.12]] as const) {
      c.strokeStyle = css;
      c.lineWidth = width;
      c.beginPath();
      for (let x = -0.1; x <= w + 0.1; x += 0.1) c.lineTo(x, h * at + Math.sin((x / w) * Math.PI * 4) * 0.16);
      c.stroke();
    }
  },
  // Broken marble.
  mosaic(c, w, h) {
    const next = dice(5);
    for (let i = 0; i < 420; i++) {
      const [x, y, r] = [next() * w, h * 0.2 + next() * h * 0.55, 0.08 + next() * 0.2];
      const shape = Array.from({ length: 5 }, (_, k) => [x + Math.cos(k * 1.257 + next()) * r, y + Math.sin(k * 1.257 + next()) * r]);
      c.lineWidth = 0.012;
      poly(c, shape, ['#e6dfd0', '#7d8a72', '#b39a80', '#5e5a50', '#cfc3ab'][Math.floor(next() * 5)], '#4a443a');
    }
  },
  pilasters(c, w, h) {
    c.fillStyle = '#6b3d34';
    c.fillRect(0, 0, 0.3, h);
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(0.3, 0, 0.03, h);
  },
  band(c, w, h, stone) {
    c.fillStyle = 'rgba(94,52,40,.9)';
    c.fillRect(0, h * 0.15, w, h * 0.13);
    c.strokeStyle = stone[0];
    c.lineWidth = 0.025;
    for (let x = 0; x < w; x += w / 32) poly(c, [[x, h * 0.215], [x + w / 64, h * 0.17], [x + w / 32, h * 0.215], [x + w / 64, h * 0.26]], undefined, stone[0]);
  },
  // White plaster over a stone base.
  dado(c, w, h) {
    c.fillStyle = '#e4e6e6';
    c.fillRect(0, 0, w, h * 0.42);
    c.fillStyle = 'rgba(0,0,0,.2)';
    c.fillRect(0, h * 0.42, w, 0.03);
  },
  // A dark carved belt under the vault.
  frieze(c, w, h) {
    c.fillStyle = '#3c3a33';
    c.fillRect(0, 0, w, h * 0.12);
    c.lineWidth = 0.03;
    for (let x = 0; x < w; x += w / 20) poly(c, star(x + w / 40, h * 0.06, h * 0.05), undefined, '#a48a58');
  },
};

export const wallArt = (w: number, h: number, wall: Design['wall']) =>
  paint(w, h, c => {
    blocks(c, w, h, wall.stone);
    if (wall.motif) MOTIFS[wall.motif](c, w, h, wall.stone);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(0,0,0,.3)');
    shade.addColorStop(0.14, 'rgba(0,0,0,0)');
    shade.addColorStop(0.8, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  });

/** One bay of the floor, `w` along the platform. The strip by the edge stays plain. */
export const floorArt = (w: number, h: number, { pattern, colours: [stone, dark, accent] }: Design['floor']) =>
  paint(w, h, c => {
    blocks(c, w, h, [stone, stone, accent], 0.8, 0.8);
    const [mx, my] = [w / 2, h / 2];
    const draw = {
      plain() {
        c.fillStyle = dark;
        for (const y of [h * 0.2, h * 0.78]) c.fillRect(0, y, w, h * 0.02);
      },
      stripes() {
        for (const y of [0.18, 0.72]) {
          c.fillStyle = accent;
          c.fillRect(0, h * y, w, h * 0.1);
          c.fillStyle = dark;
          for (const edge of [y - 0.015, y + 0.1]) c.fillRect(0, h * edge, w, h * 0.025);
        }
      },
      diamonds() {
        c.lineWidth = 0.6;
        for (const x of [0, w]) poly(c, [[x - mx, my], [x, my - h * 0.36], [x + mx, my], [x, my + h * 0.36]], undefined, dark);
        poly(c, [[mx - 1, my], [mx, my - 0.9], [mx + 1, my], [mx, my + 0.9]], accent, dark);
        for (const x of [0, w]) poly(c, [[x - 0.9, my], [x, my - 0.8], [x + 0.9, my], [x, my + 0.8]], dark);
      },
      stars() {
        c.lineWidth = 0.3;
        poly(c, star(mx, my, Math.min(mx, my) * 0.72, 8, 0.75, Math.PI / 8), accent, dark);
        for (const x of [0, w]) for (const y of [h * 0.08, h * 0.92]) poly(c, star(x, y, 0.8), dark);
      },
      zigzag() {
        c.strokeStyle = dark;
        c.lineWidth = 0.55;
        for (const [y, d] of [[h * 0.2, 1], [h * 0.8, -1]]) {
          c.beginPath();
          for (const [x, v] of [[-mx, 1], [0, 0], [mx, 1], [w, 0], [w + mx, 1]]) c.lineTo(x, y + d * v * 1.6);
          c.stroke();
        }
        c.fillStyle = accent;
        c.fillRect(0, my - 0.4, w, 0.8);
      },
      frames() {
        c.strokeStyle = dark;
        c.lineWidth = 0.36;
        for (const k of [0.92, 0.6, 0.28]) c.strokeRect(mx - mx * k, my - h * 0.27 * k, w * k, h * 0.54 * k);
        c.fillStyle = dark;
        for (const y of [h * 0.2, h * 0.77]) c.fillRect(0, y, w, h * 0.03);
      },
      cross() {
        c.strokeStyle = dark;
        c.lineWidth = 0.8;
        for (const s of [1, -1]) {
          c.beginPath();
          c.moveTo(0, my - s * h * 0.34);
          c.lineTo(w, my + s * h * 0.34);
          c.stroke();
        }
      },
    };
    draw[pattern]();
    c.strokeStyle = 'rgba(30,30,30,.22)';
    c.lineWidth = 0.012;
    for (let x = 0; x < w; x += w / 8) for (let y = 0; y < h; y += 0.8) c.strokeRect(x, y, w / 8, 0.8);
  }, 90);

/** The inside of a vault, `w` along the station and `h` along the arc. */
export const vaultArt = (w: number, h: number, css: string, skin?: 'straps' | 'lattice') =>
  paint(w, h, c => {
    c.fillStyle = css;
    c.fillRect(0, 0, w, h);
    if (skin === 'straps') {
      // Narrow blue ribbons knotted into eight-pointed stars.
      c.strokeStyle = '#8fa9bd';
      c.lineWidth = 0.09;
      for (const turn of [0, Math.PI / 4]) poly(c, Array.from({ length: 4 }, (_, i) => [w / 2 + Math.cos(turn + (i * Math.PI) / 2) * 1.9, h / 2 + Math.sin(turn + (i * Math.PI) / 2) * 1.9]), undefined, '#8fa9bd');
      for (const s of [1, -1]) {
        c.beginPath();
        for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * w, h / 2 + s * (1.9 + Math.sin((i / 40) * Math.PI * 2 + Math.PI / 2) ** 2 * (h / 2 - 2.4)));
        c.stroke();
        for (const x of [w * 0.22, w * 0.78]) poly(c, [[-0.9, 3.2], [-0.6, 1.6], [0.6, 1.6], [0.9, 3.2], [0.4, 4.2], [-0.4, 4.2]].map(([u, v]) => [x + u, h / 2 + s * (h / 2 - 4.6 + v)]), undefined, '#8fa9bd');
      }
      for (let i = 0; i < 7; i++) {
        const [x, y] = i ? [w / 2 + Math.cos((i * Math.PI) / 3) * 1.1, h / 2 + Math.sin((i * Math.PI) / 3) * 1.1] : [w / 2, h / 2];
        disc(c, x, y, 0.27, '#c2a878');
        poly(c, star(x, y, 0.22, 6, 0.5), '#5a4a34');
      }
    }
    if (skin === 'lattice') {
      c.lineWidth = 0.035;
      const s = w / Math.round(w / 1.05);
      for (let x = s / 2; x < w; x += s) {
        for (let y = s / 2; y < h; y += s) {
          if (Math.abs(y - h / 2) < 2.2) continue;
          c.fillStyle = '#3d444a';
          c.fillRect(x - s / 2, y - s / 2, s, s);
          poly(c, star(x, y, s * 0.5, 8, 0.6), css);
          disc(c, x, y, s * 0.22, '#3d444a', '#e2e6e8');
          poly(c, star(x, y, s * 0.17, 6, 0.5), css);
        }
      }
      for (const y of [h / 2 - 1.3, h / 2 + 1.3]) for (const x of [w * 0.25, w * 0.75]) { c.fillStyle = '#ffffff'; c.fillRect(x - 0.35, y - 0.35, 0.7, 0.7); }
    }
  }, 80);

/** Ornament along an arch, `h` long. */
export const ribArt = (w: number, h: number, art: 'ceramic' | 'lattice' | 'relief' | 'plain', css: string) =>
  paint(w, h, c => {
    c.fillStyle = css;
    c.fillRect(0, 0, w, h);
    const step = h / Math.round(h / w);
    c.lineWidth = 0.05;
    for (let y = step / 2; y < h; y += step) {
      if (art === 'ceramic') {
        poly(c, star(w / 2, y, w * 0.44, 4, 0.55), '#1f5a48', '#c9b98a');
        for (let k = 0; k < 6; k++) disc(c, w / 2 + Math.cos(k * 1.047) * w * 0.2, y + Math.sin(k * 1.047) * w * 0.2, w * 0.07, k % 2 ? '#c9b98a' : '#26449a');
        disc(c, w / 2, y, w * 0.09, '#e8dcb0');
      }
      if (art === 'lattice') for (const u of [0.2, 0.5, 0.8]) for (const v of [-0.25, 0.25]) poly(c, star(w * u, y + v * step, w * 0.15, 4, 0.8), '#1c1a18', '#a39a8c');
      if (art === 'relief') { disc(c, w / 2, y, w * 0.32, undefined, '#c4c0b2'); poly(c, star(w / 2, y, w * 0.24, 6, 0.45), '#d8d4c6'); }
    }
    if (art !== 'plain') {
      c.fillStyle = art === 'ceramic' ? '#c9b98a' : 'rgba(0,0,0,.25)';
      for (const x of [0, w - 0.06]) c.fillRect(x, 0, 0.06, h);
    }
  }, 120);

/** A dome seen from below, on a square of 2 x 2 with the dome in the middle. */
export const domeArt = (kind: 'flowers' | 'star', css: string) =>
  paint(2, 2, c => {
    c.fillStyle = css;
    c.fillRect(0, 0, 2, 2);
    c.translate(1, 1);
    c.lineWidth = 0.02;
    if (kind === 'flowers') {
      for (let i = 0; i < 24; i++) {
        c.save();
        c.rotate((i * Math.PI) / 12);
        // Blue lozenges with a small bush in each.
        poly(c, [[0.18, 0], [0.55, -0.085], [0.96, 0], [0.55, 0.085]], i % 2 ? '#c3d6dc' : '#dfe8ea', '#27427a');
        for (const [x, r] of [[0.4, 0.028], [0.56, 0.045], [0.75, 0.055]]) { disc(c, x, 0, r, i % 2 ? '#2f7a5a' : '#27427a'); disc(c, x + 0.045, 0.035, r * 0.6, '#5a3a5c'); disc(c, x + 0.045, -0.035, r * 0.6, '#5a3a5c'); }
        c.restore();
      }
      poly(c, star(0, 0, 0.24, 12, 0.7), '#27427a', '#dfe8ea');
      disc(c, 0, 0, 0.98, undefined, '#27427a');
    } else {
      for (let i = 0; i < 10; i++) {
        c.save();
        c.rotate((i * Math.PI) / 5);
        poly(c, [[0.22, 0], [0.5, -0.13], [0.85, 0], [0.5, 0.13]], '#20242a', '#f2f3f3');
        poly(c, [[0.9, 0.2], [0.68, 0.22], [0.75, 0.34]], '#20242a', '#f2f3f3');
        c.restore();
      }
      poly(c, star(0, 0, 0.2, 5, 0.5), '#fff7e0');
    }
  }, 256);

export function lettering(text: string, css: string, height: number) {
  const probe = document.createElement('canvas').getContext('2d')!;
  const font = '600 100px Georgia, "Times New Roman", serif';
  probe.font = font;
  probe.letterSpacing = '22px';
  const w = ((probe.measureText(text).width + 30) / 130) * height;
  const texture = paint(w, height, c => {
    c.scale(height / 130, height / 130);
    c.font = font;
    c.letterSpacing = '22px';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillText(text, 18, 70);
    c.fillStyle = css;
    c.fillText(text, 15, 66);
  }, 220);
  return { texture, w };
}

/** A hanging sign: the line in its colour, the name, and where the way out is. */
export const signArt = (latin: string, colour: string) =>
  paint(3, 0.6, c => {
    c.fillStyle = '#16181c';
    c.fillRect(0, 0, 3, 0.6);
    c.fillStyle = colour;
    c.fillRect(0, 0, 0.6, 0.6);
    c.scale(0.01, 0.01);
    c.fillStyle = '#fff';
    c.textBaseline = 'middle';
    c.font = '700 42px system-ui, sans-serif';
    c.fillText('M', 12, 32);
    c.font = '600 24px system-ui, sans-serif';
    c.fillText(latin, 72, 21, 220);
    c.fillStyle = '#f0c52e';
    c.font = '500 17px system-ui, sans-serif';
    c.fillText('Chiqish · Выход · Exit', 72, 45, 220);
  }, 220);

/** What stands out from the walls. Where the real ones show people, these show only ornament. */
export const PANELS: Record<NonNullable<Design['wall']['panels']>, { w: number; h: number; round?: true; frame: string; draw(c: C, n: number): void }> = {
  cosmos: { w: 1.9, h: 1.9, round: true, frame: '#2a2524', draw(c, n) {
    const next = dice(n * 91 + 7);
    const deep = c.createLinearGradient(0, 0, 0, 1.9);
    deep.addColorStop(0, '#20242e');
    deep.addColorStop(1, '#6a4c44');
    c.fillStyle = deep;
    c.fillRect(0, 0, 1.9, 1.9);
    c.lineWidth = 0.015;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.ellipse(0.95, 0.95, 0.25 + i * 0.075, 0.1 + next() * 0.6, next() * 3, 0, 4 + next() * 2);
      c.strokeStyle = `rgba(214,206,190,${0.25 + next() * 0.4})`;
      c.stroke();
    }
    for (let i = 0; i < 70; i++) disc(c, next() * 1.9, next() * 1.2, 0.004 + next() * 0.013, '#e6e2d4');
    disc(c, 0.95 + next() * 0.3 - 0.15, 0.95, 0.24, '#8d8478', '#d6cebe');
  } },
  friendship: { w: 1.5, h: 1.5, round: true, frame: '#b98f3a', draw(c, n) {
    c.fillStyle = '#4c5638';
    c.fillRect(0, 0, 1.5, 1.5);
    c.translate(0.75, 0.75);
    c.lineWidth = 0.02;
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3 + n);
      poly(c, star(0.42, 0, 0.17, 5 + (n % 4), 0.55), '#b08d4c', '#2a2c1c');
      disc(c, 0.42, 0, 0.06, '#5d6d49');
      poly(c, [[0.14, -0.05], [0.3, 0], [0.14, 0.05]], '#d0b070');
      c.restore();
    }
    poly(c, star(0, 0, 0.17, 8, 0.6), '#c9a24e', '#2a2c1c');
  } },
  poems: { w: 1.9, h: 3.2, frame: '#4fa596', draw(c, n) {
    blocks(c, 1.9, 3.2, ['#9a8f86', '#8a8078', '#a79c92']);
    c.lineWidth = 0.11;
    disc(c, 0.95, 1.05, 0.7, '#cfdcd4', '#4fa596');
    c.lineWidth = 0.02;
    disc(c, 0.95, 1.05, 0.7, undefined, '#c9a95a');
    for (let i = 0; i < 12; i++) {
      c.save();
      c.translate(0.95, 1.05);
      c.rotate((i * Math.PI) / 6 + n);
      poly(c, [[0.1, 0], [0.32, -0.09], [0.58, 0], [0.32, 0.09]], i % 2 ? '#7fb3b0' : '#b79a6a', '#3a5a60');
      c.restore();
    }
    poly(c, [[0.3, 2.45], [0.45, 2.28], [0.95, 2.2], [1.45, 2.28], [1.6, 2.45], [1.45, 2.62], [0.95, 2.7], [0.45, 2.62]], '#4fa596', '#dfeae2');
    c.fillStyle = '#26449a';
    for (let x = 0; x < 1.9; x += 0.19) poly(c, star(x + 0.095, 0.09, 0.08, 4, 0.5), '#26449a', '#bfe0d6');
  } },
  blue: { w: 2.4, h: 2.8, frame: '#27457a', draw(c, n) {
    c.fillStyle = '#5f86ad';
    c.fillRect(0, 0, 2.4, 2.8);
    const next = dice(n * 13 + 3);
    c.lineWidth = 0.02;
    for (let i = 0; i < 40; i++) {
      const [x, y, s] = [Math.floor(next() * 8) * 0.3, Math.floor(next() * 9) * 0.31, 0.14 + next() * 0.2];
      poly(c, [[x, y], [x + s, y - 0.06], [x + s, y + s], [x, y + s + 0.06]], ['#c3d5df', '#27457a', '#8fb0c8', '#dfe7ea'][i % 4], '#1c2f56');
    }
    c.lineWidth = 0.12;
    c.strokeStyle = '#dfe7ea';
    c.beginPath();
    c.moveTo(0.7, 2.8);
    c.lineTo(0.7, 1.1);
    c.arc(1.2, 1.1, 0.5, Math.PI, 0);
    c.lineTo(1.7, 2.8);
    c.fillStyle = '#3d659a';
    c.fill();
    c.stroke();
    poly(c, star(1.2, 1.35, 0.3, 8, 0.5), '#f3efe2', '#27457a');
    for (let i = 0; i < 5; i++) poly(c, star(0.85 + (i % 2) * 0.7, 1.9 + i * 0.16, 0.09, 5, 0.5), '#dfe7ea');
  } },
  gold: { w: 1.9, h: 2.3, frame: '#2b3a6a', draw(c, n) {
    c.fillStyle = '#e8e4da';
    c.fillRect(0, 0, 1.9, 2.3);
    c.fillStyle = '#a87a3c';
    c.fillRect(0.1, 0.1, 1.7, 2.1);
    const next = dice(n * 17 + 5);
    c.lineWidth = 0.03;
    for (let i = 0; i < 7; i++) {
      const [x, r] = [0.35 + i * 0.2, 0.3 + next() * 0.9];
      poly(c, [[x - 0.09, 2.1], [x - 0.09, 2 - r], [x, 1.85 - r], [x + 0.09, 2 - r], [x + 0.09, 2.1]], i % 2 ? '#c2975a' : '#8f642e', '#6a4720');
    }
  } },
  majolica: { w: 1.5, h: 2.3, frame: '#8f2f22', draw(c) {
    c.fillStyle = '#c94a2c';
    c.fillRect(0, 0, 1.5, 2.3);
    c.lineWidth = 0.02;
    for (const [y, css] of [[0, '#e0b62e'], [1.95, '#e0b62e']] as const) {
      c.fillStyle = css;
      c.fillRect(0, y, 1.5, 0.35);
      for (let x = 0.09; x < 1.5; x += 0.17) for (const v of [0.09, 0.26]) poly(c, star(x, y + v, 0.06, 4, 0.6), '#5a3a1a');
    }
    c.fillStyle = '#2f6a4c';
    for (const x of [0, 1.35]) c.fillRect(x, 0, 0.15, 2.3);
    c.fillStyle = '#6a3a22';
    c.fillRect(0.7, 1.1, 0.1, 0.85);
    for (const [x, y] of [[0.5, 0.75], [0.98, 0.78], [0.74, 0.62], [0.6, 1], [0.92, 1.02]]) { disc(c, x, y, 0.22, '#3d6b3a', '#24452a'); disc(c, x + 0.05, y, 0.06, '#e0b62e'); }
  } },
};
export const panelArt = (kind: keyof typeof PANELS, n: number) => paint(PANELS[kind].w, PANELS[kind].h, c => PANELS[kind].draw(c, n), 150);
