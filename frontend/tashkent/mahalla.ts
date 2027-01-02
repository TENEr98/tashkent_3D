// How a street of private houses looks in Tashkent: six walls and eight gates, drawn after what one sees in the mahallas. Which house has which is made up.
import type { Color } from 'three';
import { BRICK, PLASTER } from '../../engine/ground/kit.ts';
import { ALL, BACK, type Draw, ENDS, type Fencing, FRONT, paint, type Point, type Stretch, TOP, UNDER } from '../../engine/ground/lots.ts';

/** Three shades of every kind of wall; the last kind, sheet metal, is painted in four. */
const SHADES = [
  ['#c49c70', '#b58c62', '#cfab80'],
  ['#e9e5d9', '#dde3e3', '#eee4c8'],
  ['#d8b46a', '#cda65c', '#e0c183'],
  ['#b4b0a5', '#a6a49c', '#c1bbab'],
  ['#86493a', '#3f6a56', '#5f7687', '#8b9094'],
  ['#dcc49c', '#d2b4a4', '#c6c9b6'],
];

function paintWall({ quad, tri, box, flat, ridge, rhombus }: Draw, look: number, { l, r, h, css, luck: rnd, fine }: Stretch) {
  const size = r - l;
  const sparse = fine ? 1 : 1.5;
  /** Equal parts of about `step` metres. */
  const parts = (step: number, each: (a: number, b: number, i: number) => void) => {
    const n = Math.max(1, Math.round(size / (step * sparse)));
    for (let i = 0; i < n; i++) each(l + (size * i) / n, l + (size * (i + 1)) / n, i);
  };
  /** Posts at both ends and between the parts. */
  const posts = (step: number, each: (u: number, i: number) => void) => {
    const n = Math.max(1, Math.round(size / (step * sparse)));
    for (let i = 0; i <= n; i++) each(Math.min(r - 0.2, Math.max(l + 0.2, l + (size * i) / n)), i);
  };
  const body = (a: number, b: number, top: number, tint: Color, from = 0) => box(a, b, from, top, -0.11, 0.11, tint, FRONT | BACK | (a === l || b === r ? ENDS : 0), look === 2 ? BRICK : PLASTER);

  if (look === 0) { // Clay: humped, patched, a rounded cap.
    parts(1.7, (a, b, i) => {
      const top = h - 0.16 + (rnd(i) - 0.5) * 0.12;
      body(a, b, top, paint(css, 0.92 + rnd(i + 40) * 0.16));
      ridge(a, b, top, 0.19, 0.17, paint(css, 0.74 + rnd(i + 80) * 0.1));
      // Where the top coat has fallen off.
      if (fine && rnd(i + 120) < 0.6) {
        const u = a + 0.3 + rnd(i + 160) * (b - a - 0.8), y = 0.55 + rnd(i + 200) * (h - 1.4);
        const corner = (du: number, dy: number, k: number): Point => [u + du * (0.6 + rnd(i + k) * 0.8), y + dy * (0.6 + rnd(i + k + 7) * 0.8), 0.113];
        const tint = paint(css, 0.86);
        tri(corner(-0.25, 0, 240), corner(0.3, 0.04, 280), corner(0.05, -0.16, 260), tint);
        tri(corner(-0.25, 0, 240), corner(0, 0.2, 300), corner(0.3, 0.04, 280), tint);
      }
    });
    box(l, r, 0, 0.3, -0.11, 0.17, paint('#8a7358'), FRONT | TOP, PLASTER);
    posts(3.6, u => box(u - 0.2, u + 0.2, 0, h - 0.3, -0.11, 0.2, paint(css, 0.88), FRONT | TOP | ENDS, PLASTER));
  } else if (look === 1) { // Whitewash under tiles.
    parts(3.5, (a, b, i) => body(a, b, h - 0.2, paint(css, 0.95 + rnd(i) * 0.07)));
    box(l, r, 0, 0.55, -0.11, 0.135, paint('#76878f'), FRONT | TOP);
    parts(0.7, (a, b, i) => ridge(a, b, h - 0.22 + (i % 2) * 0.025, 0.24, 0.2, paint('#a4513a', i % 2 ? 0.8 : 1.1), a === l || b === r));
    posts(3.5, u => box(u - 0.13, u + 0.13, 0, h - 0.2, -0.11, 0.16, paint(css, 0.9), FRONT | ENDS, PLASTER));
  } else if (look === 2) { // Yellow brick.
    body(l, r, h - 0.1, paint(css));
    box(l, r, 0, 0.45, -0.11, 0.14, paint('#a39c90'), FRONT | TOP, PLASTER);
    box(l, r, h - 0.1, h, -0.16, 0.16, paint('#9b5a3c'), ALL);
    posts(3.2, u => {
      box(u - 0.2, u + 0.2, 0, h + 0.06, -0.14, 0.17, paint(css, 0.9), FRONT | ENDS, BRICK);
      box(u - 0.24, u + 0.24, h + 0.06, h + 0.14, -0.18, 0.21, paint('#9b5a3c'), ALL);
    });
  } else if (look === 3) { // Cast concrete slabs with rhombi, between posts.
    parts(3.2, (a, b, i) => {
      const tint = paint(css, 0.94 + rnd(i) * 0.1);
      body(a, b, h - 0.08, tint);
      const light = paint(css, 1.14), dark = paint(css, 0.7);
      // The seam between the two courses of slabs, and the sunk field with three rhombi.
      flat(a, b, 0.62, 0.66, 0.113, dark);
      flat(a + 0.22, b - 0.22, h - 0.3, h - 0.24, 0.113, light);
      flat(a + 0.22, b - 0.22, 0.8, 0.86, 0.113, dark);
      const w = (b - a - 0.7) / 6;
      for (let k = 0; k < 3; k++) rhombus(a + 0.35 + w * (2 * k + 1), (h + 0.56) / 2, w * 0.92, (h - 1.4) / 2, 0.115, 0.07, light);
    });
    box(l, r, h - 0.08, h, -0.14, 0.14, paint(css, 0.8), ALL);
    posts(3.2, u => box(u - 0.09, u + 0.09, 0, h + 0.08, -0.14, 0.17, paint(css, 0.82), FRONT | TOP | ENDS, PLASTER));
  } else if (look === 4) { // Profiled sheet on steel posts.
    const n = Math.max(1, Math.round(size / (0.48 * sparse)));
    for (let i = 0; i < n; i++) {
      const a = l + (size * i) / n, c = l + (size * (i + 1)) / n, b = (a + c) / 2;
      quad([a, 0.22, 0], [a, h, 0], [b, h, 0.07], [b, 0.22, 0.07], paint(css, 1.15));
      quad([b, 0.22, 0.07], [b, h, 0.07], [c, h, 0], [c, 0.22, 0], paint(css, 0.82));
    }
    box(l, r, 0.22, h, -0.01, -0.01, paint(css, 0.7), BACK);
    box(l, r, 0, 0.22, -0.1, 0.1, paint('#8f8b82'), FRONT | BACK | TOP | ENDS);
    box(l, r, h, h + 0.05, -0.04, 0.1, paint('#4a4d50'), FRONT | TOP | ENDS | BACK);
    posts(3, u => box(u - 0.04, u + 0.04, 0, h + 0.14, -0.04, 0.11, paint('#4a4d50'), FRONT | TOP | ENDS));
  } else { // Rough stone below, plaster above.
    body(l, r, h - 0.08, paint(css), 0.85);
    body(l, r, 0.85, paint('#6f675c'));
    for (let row = 0; row < 2; row++) {
      for (let u = l, i = 0; u < r - 0.1; i++) {
        const next = Math.min(r, u + 0.55 + rnd(row * 50 + i) * 0.55);
        const top = 0.42 + row * 0.42 + (rnd(row * 60 + i) - 0.5) * 0.08;
        flat(u + 0.03, next - 0.02, row ? 0.45 : 0.03, top, 0.14, paint(['#a39a8b', '#8f8577', '#b4a48d'][i % 3], 0.9 + rnd(i) * 0.25));
        u = next;
      }
    }
    box(l, r, 0.85, 0.93, -0.14, 0.17, paint('#8f8577'), FRONT | TOP | ENDS);
    box(l, r, h - 0.08, h + 0.02, -0.17, 0.17, paint('#7c5a48'), ALL);
    posts(3.5, u => box(u - 0.17, u + 0.17, 0, h + 0.02, -0.11, 0.16, paint(css, 0.86), FRONT | ENDS, PLASTER));
  }
}

const GOLD = '#d9ae45';
const GATE_PAINT = ['#2f5c43', '#2b5f92', '#7a2c38', '#5f3e29', '#232528', '#3b7fae', '#4a7354', '#2a2a2e'];

/** The two iron leaves; the right one may stand open. */
function paintLeaves(on: Draw, look: number, l: number, r: number, H: number, right: Draw) {
  const css = GATE_PAINT[look];
  const iron = paint(css), raised = paint(css, 1.45), sunk = paint(css, 0.6), gold = paint(GOLD);
  const middle = (l + r) / 2, arched = look === 1 || look === 6 || look === 7;
  const rise = arched ? 0.3 : 0;
  const O = 0.06;
  /** The top edge at u: the two leaves make one arch. */
  const top = (u: number) => H - rise + rise * Math.sqrt(Math.max(0, 1 - ((u - middle) / ((r - l) / 2)) ** 2));
  // A lath behind the slit between them, or the sky would shine through.
  if (right === on) on.box(middle - 0.03, middle + 0.03, 0.08, H - 0.02, -0.01, 0, sunk, FRONT | BACK);
  [[l, middle - 0.012], [middle + 0.012, r]].forEach(([a, b], leaf) => {
    const { box, flat, rhombus, bow } = leaf ? right : on;
    const w = b - a, mid = (a + b) / 2;
    box(a, b, 0.08, H - rise, 0, O, iron, FRONT | BACK | TOP | (right === on ? 0 : ENDS));
    if (arched) {
      const edge = (t: number) => top(a + w * t);
      bow(a, b, () => H - rise, edge, O, iron);
      bow(a, b, t => edge(t) - 0.07, edge, O + 0.008, look === 7 ? gold : raised);
    }
    if (look === 0) { // Two rhombi in a raised frame.
      for (const y of [0.3, H - 0.24]) flat(a + 0.1, b - 0.1, y - 0.035, y + 0.035, O + 0.006, raised);
      for (const u of [a + 0.13, b - 0.13]) flat(u - 0.03, u + 0.03, 0.34, H - 0.28, O + 0.006, raised);
      for (const y of [(H + 0.1) * 0.3, (H + 0.1) * 0.7]) rhombus(mid, y, w * 0.28, H * 0.17, O, 0.07, raised);
    } else if (look === 1) { // Arcs under the arched top, upright bars below them.
      bow(a + 0.12, b - 0.12, t => H - rise - 0.5 + 0.2 * Math.sin(Math.PI * t), t => H - rise - 0.43 + 0.2 * Math.sin(Math.PI * t), O + 0.01, raised);
      for (let i = 1; i <= 3; i++) flat(a + (w * i) / 4 - 0.025, a + (w * i) / 4 + 0.025, 0.25, H - rise - 0.55, O + 0.008, raised);
      flat(a + 0.08, b - 0.08, 0.2, 0.28, O + 0.012, raised);
    } else if (look === 2) { // Six overlaid panels.
      const hh = (H - 0.3) / 3;
      for (let i = 0; i < 6; i++) {
        const u = a + 0.09 + ((i % 2) * (w - 0.12)) / 2, y = 0.2 + Math.floor(i / 2) * hh;
        box(u, u + (w - 0.3) / 2, y, y + hh - 0.14, O, O + 0.04, raised, FRONT | TOP);
        rhombus(u + (w - 0.3) / 4, y + hh / 2 - 0.07, 0.07, 0.09, O + 0.042, 0.03, iron);
      }
    } else if (look === 3) { // Upright boards of iron with rows of studs.
      const n = Math.round(w / 0.2);
      for (let i = 1; i < n; i++) flat(a + (w * i) / n - 0.012, a + (w * i) / n + 0.012, 0.1, H - 0.03, O + 0.004, sunk);
      for (const y of [0.4, H / 2, H - 0.35]) {
        flat(a + 0.04, b - 0.04, y - 0.06, y + 0.06, O + 0.008, raised);
        for (let i = 0; i < 3; i++) flat(a + (w * (i + 0.5)) / 3 - 0.035, a + (w * (i + 0.5)) / 3 + 0.035, y - 0.035, y + 0.035, O + 0.012, gold);
      }
    } else if (look === 4) { // Black with a great gold rhombus.
      rhombus(mid, H * 0.52, w * 0.4, H * 0.3, O, 0.04, gold);
      rhombus(mid, H * 0.52, w * 0.24, H * 0.18, O + 0.03, 0.04, iron);
      rhombus(mid, H * 0.52, w * 0.1, H * 0.08, O + 0.06, 0.03, gold);
      for (const y of [0.22, H - 0.2]) {
        flat(a + 0.07, b - 0.07, y - 0.025, y + 0.025, O + 0.006, gold);
        for (let i = 0; i < 3; i++) rhombus(a + (w * (i + 0.5)) / 3, y + (y < 1 ? 0.14 : -0.14), 0.05, 0.05, O, 0.03, gold);
      }
    } else if (look === 6) { // A tall arched panel in each leaf.
      const [x, y, deep] = [a + 0.13, b - 0.13, H - rise - 0.45];
      box(x, y, 0.3, deep, O, O + 0.035, raised, FRONT | ENDS | UNDER);
      bow(x, y, () => deep, t => deep + 0.3 * Math.sin(Math.PI * (0.08 + t * 0.84)), O + 0.035, raised);
      flat(x + 0.1, y - 0.1, 0.42, deep - 0.08, O + 0.04, sunk);
      rhombus(mid, deep * 0.6, 0.12, 0.22, O + 0.042, 0.03, raised);
    } else if (look === 7) { // Gold spears above, a gold band and a plate below.
      for (let i = 0; i < 3; i++) {
        const u = a + (w * (i + 0.5)) / 3, y = top(u) - 0.18;
        flat(u - 0.018, u + 0.018, H * 0.55, y, O + 0.006, gold);
        rhombus(u, y + 0.02, 0.045, 0.08, O + 0.008, 0.02, gold);
      }
      flat(a + 0.04, b - 0.04, H * 0.5, H * 0.55, O + 0.01, gold);
      box(a + 0.14, b - 0.14, 0.25, H * 0.42, O, O + 0.03, raised, FRONT | TOP | ENDS | UNDER);
      rhombus(mid, (0.25 + H * 0.42) / 2, 0.14, 0.2, O + 0.032, 0.03, gold);
    }
    // Handles by the middle.
    const u = leaf ? a + 0.09 : b - 0.09;
    flat(u - 0.025, u + 0.025, 0.98, 1.18, O + 0.05, paint('#c9ccce'));
  });
  if (look === 5) { // A rising sun across both leaves.
    const y = H * 0.55, far = Math.min((r - l) / 2 - 0.1, H - y - 0.08);
    const point = (angle: number, d: number): Point => [middle + Math.cos(angle) * d, y + Math.sin(angle) * d, O + 0.012];
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * (i + 0.5)) / 7;
      on.tri(point(a + 0.11, 0.3), point(a, far), point(a - 0.11, 0.3), gold);
      on.quad(point(a + 0.22, 0), point(a + 0.22, 0.24), point(a - 0.22, 0.24), point(a - 0.22, 0), paint('#e8c66a'));
    }
    on.flat(l + 0.06, r - 0.06, y - 0.07, y, O + 0.014, gold);
    for (let i = 1; i < 8; i++) on.flat(l + ((r - l) * i) / 8 - 0.02, l + ((r - l) * i) / 8 + 0.02, 0.18, y - 0.14, O + 0.006, raised);
  }
}

export const MAHALLA: Fencing = {
  walls: SHADES.map((shades, look) => ({ shades, thin: look === 4, brick: look === 2, paint: (on, stretch) => paintWall(on, look, stretch) })),
  gates: GATE_PAINT.map((colour, look) => ({ colour, brick: look === 2 || look === 4, gilt: look === 7 ? GOLD : undefined, paint: (on, l, r, H, right) => paintLeaves(on, look, l, r, H, right) })),
};
