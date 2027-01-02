import { arch, type Model, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';

// Small town houses from a few facts about them: size from the map, floors, walls, roof, what is over the door.

export interface House {
  /** Front, depth, floors and height of a floor, metres. */
  w: number;
  d: number;
  floors?: number;
  storey?: number;
  wall: Look;
  trim?: Look;
  plinth?: Look;
  /** Colour of a hipped roof; flat with a parapet without it. */
  roof?: Look;
  glass?: Look;
  /** Windows along the front; the other sides follow. */
  bays?: number;
  /** Bay of the front with the door, from the left; -1 without a door. */
  door?: number;
  over?: 'gable' | 'slab' | 'columns' | 'none';
  arched?: boolean;
  /** Share of a bay taken by its window. */
  wide?: number;
}

const rect = (x: number, y: number, w: number, h: number): XZ[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];

/** A house in the middle of its axes, the front at +z. */
export function house(m: Model, { w, d, floors = 1, storey = 3.3, wall, trim = '#efebe0', plinth = 'stone#8b8780', roof, glass = 'sash', bays = Math.max(2, Math.round(w / 3.4)), door = Math.floor(bays / 2), over = 'none', arched = false, wide = 0.42 }: House) {
  const base = 0.5;
  const top = base + floors * storey + 0.3;
  m.box(plinth, w + 0.24, base, d + 0.24);
  m.box(wall, w - 0.5, top - base, d - 0.5, 0, base);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, side) => {
    const front = side === 2;
    const n = front ? bays : Math.max(1, Math.round((length * bays) / w));
    const step = length / n;
    const [ww, wh] = [Math.min(step * wide, 2.4), storey * 0.55];
    const holes: XZ[][] = [];
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const [x, y] = [(i - (n - 1) / 2) * step, base + f * storey + storey * 0.27];
      if (front && !f && i === door) { holes.push(rect(x, base + 0.02, 1.5, 2.5)); continue; }
      holes.push(arched ? arch(ww, wh + 0.2, undefined, true).map(([a, b]): XZ => [a + x, b + y]) : rect(x, y, ww, wh));
      m.pane(glass, ww, wh + (arched ? 0.2 : 0), x, y, -0.18);
      m.fine(() => {
        m.box(trim, ww + 0.3, 0.1, 0.2, x, y - 0.1, 0.06);
        if (arched) return;
        m.box(trim, ww + 0.3, 0.14, 0.12, x, y + wh, 0.03);
        for (const s of [-1, 1]) m.box(trim, 0.13, wh, 0.1, x + s * (ww / 2 + 0.07), y, 0.02);
      });
    }
    m.pierced(wall, rect(0, base, length, top - base), holes, 0, 0.22);
    m.box(trim, length + 0.5, 0.28, 0.5, 0, top - 0.1, 0);
    if (floors > 1) m.box(trim, length + 0.1, 0.12, 0.14, 0, base + storey, 0.02);
    if (front && door >= 0) m.within((door - (n - 1) / 2) * step, 0, 0, () => porch(m, over, trim, base));
  });
  if (!roof) return m.box('#a19c92', w - 0.4, 0.25, d - 0.4, 0, top);
  // Hipped roof with eaves.
  const [a, b, y, h] = [w / 2 + 0.6, d / 2 + 0.6, top + 0.12, Math.min(w, d) * 0.24];
  const ridge = Math.max(0, a - b);
  const across = Math.max(0, b - a);
  m.plate(roof, [[-a, y, b], [a, y, b], [ridge, y + h, across], [-ridge, y + h, across]]);
  m.plate(roof, [[a, y, -b], [-a, y, -b], [-ridge, y + h, -across], [ridge, y + h, -across]]);
  m.plate(roof, [[a, y, b], [a, y, -b], [ridge, y + h, -across], [ridge, y + h, across]]);
  m.plate(roof, [[-a, y, -b], [-a, y, b], [-ridge, y + h, across], [-ridge, y + h, -across]]);
}

/** A carved door, steps and what shelters them. */
export function porch(m: Model, over: House['over'], trim: Look, base = 0.5) {
  m.box('wood', 1.5, 2.5, 0.12, 0, base, -0.14);
  for (let i = 0; i < 3; i++) m.box('stone#a7a299', 2.6, (base / 3) * (3 - i), 0.34, 0, 0, 0.35 + i * 0.34);
  if (over === 'slab') m.box(trim, 3, 0.22, 1.5, 0, base + 2.9, 0.75);
  if (over === 'gable') {
    m.within(0, 0.7, 90, () => m.gable('#8f3b2a', 1.7, 0.75, 2.7), base + 2.75);
    for (const s of [-1, 1]) m.bar('shine#8f3b2a', [s * 1.15, 0, 1.35], [s * 1.15, base + 2.8, 1.35], 0.05, 0.05, 6);
  }
  if (over === 'columns') {
    for (const s of [-1, 1]) { m.cylinder(trim, 0.26, 0.3, 3, s * 1.45, base, 0.7, 14); m.box(trim, 0.75, 0.16, 0.75, s * 1.45, base + 3, 0.7); }
    m.box(trim, 4.4, 0.55, 1.5, 0, base + 3.16, 0.55);
  }
}
/** Dark plate with golden words by the door. */
export function plaque(m: Model, lines: string[], x: number, y: number, z: number, w = 1.1) {
  m.box('shine#23262a', w, 0.24 * lines.length + 0.16, 0.05, x, y, z);
  lines.forEach((text, i) => m.sign(text, w * 0.88, 0.17, x, y + 0.24 * (lines.length - i) - 0.05, z + 0.04, '#d9b660'));
}
