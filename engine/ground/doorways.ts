// Ten entrances of Tashkent houses, built of boxes on the wall. The kinds follow the age and height of the house.

/** A box on the wall: at is its middle along the wall from the middle of the door, y its bottom, depth how far it sticks out, from how far it stands off the wall. Metres. */
export interface Slab { at: number; y: number; w: number; h: number; depth: number; from?: number; css: string; shines?: number }
export interface House { hash: number; floors: number; /** Year, when known. */ year?: number }

/** Scrambles a number: hashes of neighbouring houses are too regular to pick from directly. */
const mix = (n: number) => {
  let x = Math.imul((n ^ (n >>> 16)) + 1, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
};

/** 1 to 10, as listed in issue #281. */
export function kindOf({ hash, floors, year }: House): number {
  if (year && year >= 2016) return 10;
  if (year && year > 2005) return 9;
  if (floors <= 3) return 1;
  // Two of five have been done up since they were built, the rest are as their decade left them.
  const pair = floors === 4 ? [2, 3] : floors <= 6 ? [4, 5] : [6, 7];
  const pick = mix(hash) % 5;
  return pick === 4 ? 8 : pair[pick % 2];
}

interface Look {
  /** Wall round the door: it also hides the window the facade texture paints in this column. */
  wall: string;
  /** Height of the porch floor. */
  floor: number;
  /** Where the door and the things beside it are: the wall, or the front of a vestibule. */
  face: number;
  /** Half width of the doorway. */
  half: number;
  doors: string[];
  bench: [at: number, from: number];
  /** The bench can only stand on this side. */
  side?: 1 | -1;
}

const LOOKS: Look[] = [
  { wall: '#d9b98a', floor: 0.3, face: 0.05, half: 0.75, doors: ['#8a5a32', '#6e4426', '#9b6b3d'], bench: [1.55, 0.3] },
  { wall: '#b9876a', floor: 0.15, face: 0.05, half: 0.65, doors: ['#6b4030', '#57352a', '#7d4c36'], bench: [1.7, 0.3] },
  { wall: '#cfc8b8', floor: 0.15, face: 0.05, half: 0.65, doors: ['#5f4a3e', '#76695c', '#6d3f33'], bench: [1.65, 0.2], side: -1 },
  { wall: '#d6cdbb', floor: 0.51, face: 0.05, half: 0.7, doors: ['#6a4a38', '#4f5b63', '#7b3f34'], bench: [1.75, 0.4] },
  { wall: '#c7c2b6', floor: 0.15, face: 0.05, half: 0.65, doors: ['#3f7a55', '#34699a', '#2f5f49'], bench: [1.65, 0.3] },
  { wall: '#b8b5ab', floor: 0.15, face: 1.6, half: 0.85, doors: ['#555d63', '#6b4a3a', '#3f5c6e'], bench: [1.75, 0.5], side: 1 },
  { wall: '#c9c4b7', floor: 0.36, face: 0.05, half: 0.8, doors: ['#6e7479', '#4a6272', '#7a5140'], bench: [1.7, 0.2], side: 1 },
  { wall: '#dfe7e4', floor: 0.2, face: 0.05, half: 0.65, doors: ['#7a2f2a', '#3c4650', '#2f5a44'], bench: [1.7, 0.4] },
  { wall: '#e8e6e0', floor: 0.15, face: 1.3, half: 1, doors: ['#4f7686', '#5f8694', '#456a7c'], bench: [1.75, 0.4] },
  { wall: '#33373b', floor: 0, face: 0.08, half: 0.8, doors: ['#4a5056', '#5a5148', '#3f4a52'], bench: [1.7, 0.25] },
];

const CONCRETE = '#a9a59b';
const STEP = '#8f8b82';
const METAL = '#3d4246';
const WHITE = '#efebe0';
const GLASS = '#7fa3b4';

/** Segments of a digit, top, upper right, lower right, bottom, lower left, upper left, middle. */
const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'];

/** White seven-segment figures of a house number, w by h with strokes t: `at` from the middle of the plate (growing to the reader's left), y from its bottom. */
export function figures(number: number, w: number, h: number, t: number, pitch: number) {
  const bars: Record<string, [at: number, y: number, w: number, h: number]> = {
    a: [0, h - t, w, t], d: [0, 0, w, t], g: [0, (h - t) / 2, w, t],
    b: [-(w - t) / 2, h / 2, t, h / 2], c: [-(w - t) / 2, 0, t, h / 2],
    f: [(w - t) / 2, h / 2, t, h / 2], e: [(w - t) / 2, 0, t, h / 2],
  };
  const digits = [...String(number)].map(Number);
  return digits.flatMap((digit, i) => [...DIGITS[digit]].map(s => {
    const [at, y, bw, bh] = bars[s];
    return [((digits.length - 1) / 2 - i) * pitch + at, y, bw, bh];
  }));
}

export function doorway(house: House, number: number): Slab[] {
  const kind = kindOf(house);
  const look = LOOKS[kind - 1];
  const { floor, face, half } = look;
  const seed = mix(house.hash + 7);
  const out: Slab[] = [];
  // `at` grows to the left of somebody who faces the door.
  const add = (at: number, y: number, w: number, h: number, depth: number, css: string, from = 0, shines = 0) => {
    out.push({ at, y, w, h, depth, css, ...(from && { from }), ...(shines && { shines }) });
  };
  const sides = [-1, 1];
  const door = look.doors[(seed + number) % look.doors.length];
  const lamp = (y: number, from: number, w = 0.3) => add(0, y, w, 0.1, 0.14, '#fff2c4', from, 0.3);
  const step = (top: number, w: number, depth: number, css = STEP) => add(0, 0, w, top, depth, css);

  // Inside a vestibule the wall behind is never seen.
  if (face < 1) add(0, 0, 2.7, kind === 10 ? 2.75 : 2.6, face, look.wall);

  switch (kind) {
    case 1: { // Two wooden leaves with little windows under a moulded cornice.
      step(0.15, 2.3, 0.95);
      step(0.3, 1.95, 0.6, CONCRETE);
      for (const s of sides) {
        add(s * 0.36, floor, 0.7, 2, 0.05, door, face);
        add(s * 0.36, 1.55, 0.42, 0.55, 0.02, GLASS, face + 0.05);
        add(s * 0.36, 1.82, 0.42, 0.04, 0.01, door, face + 0.07);
        add(s * 0.36, 0.5, 0.46, 0.75, 0.02, '#a87a4c', face + 0.05);
        add(s * 0.08, 1.3, 0.05, 0.16, 0.04, '#d8b45a', face + 0.05);
        add(s * 0.86, floor, 0.22, 2.02, 0.12, WHITE, face);
        add(s * 0.86, 2.2, 0.3, 0.12, 0.16, WHITE, face);
      }
      add(0, 2.32, 2.05, 0.1, 0.14, WHITE, face);
      for (let i = -2; i <= 2; i++) add(i * 0.42, 2.42, 0.1, 0.09, 0.22, WHITE, face);
      add(0, 2.51, 2.3, 0.08, 0.3, WHITE, face);
      add(0, 2.59, 2.5, 0.07, 0.38, '#f6f2e8', face);
      lamp(2.21, face + 0.14, 0.2);
      break;
    }
    case 2: { // Concrete canopy on two thin posts, brown iron door.
      step(floor, 2.7, 1.55, CONCRETE);
      add(0, floor, 1.3, 2.15, 0.06, door, face);
      for (const y of [0.55, 1.85]) add(0, y, 1.1, 0.05, 0.02, '#2e1d16', face + 0.06);
      add(-0.45, 1.15, 0.06, 0.2, 0.05, '#c9ccce', face + 0.06);
      for (const s of sides) add(s * 1.25, floor, 0.09, 2.45, 0.09, METAL, 1.4);
      add(0, 2.6, 2.9, 0.16, 1.6, CONCRETE);
      add(0, 2.63, 2.95, 0.09, 0.03, '#8d897f', 1.6);
      lamp(2.5, 0.5);
      break;
    }
    case 3: { // Flat slab canopy, a lattice screen on one side as tall as the door.
      step(floor, 2.6, 1.1, CONCRETE);
      add(0, floor, 1.3, 2.1, 0.06, door, face);
      add(0, 1.6, 0.5, 0.4, 0.02, GLASS, face + 0.06);
      add(0.42, 1.15, 0.06, 0.2, 0.05, '#c9ccce', face + 0.06);
      add(0, 2.5, 3.2, 0.2, 1.25, '#b7b2a6');
      const [x, from] = [1.32, 1.05];
      for (const dx of [-0.5, -0.17, 0.17, 0.5]) add(x + dx, 0, 0.07, 2.5, 0.04, WHITE, from);
      for (let y = 0.1; y < 2.5; y += 0.34) add(x, y, 1.07, 0.07, 0.04, WHITE, from + 0.01);
      for (let i = 0; i < 7; i++) add(x + (i % 2 ? 0.33 : i % 4 ? 0 : -0.33), 0.22 + i * 0.34, 0.14, 0.14, 0.04, WHITE, from + 0.02);
      lamp(2.4, 0.4);
      break;
    }
    case 4: { // Cheek walls carry the canopy, three steps and rails.
      step(0.17, 2.15, 1.95);
      step(0.34, 2.15, 1.6, CONCRETE);
      step(floor, 2.15, 1.25);
      add(0, floor, 1.4, 1.95, 0.06, door, face);
      for (const s of sides) {
        add(s * 0.35, 1.5, 0.36, 0.75, 0.02, GLASS, face + 0.06);
        add(s * 0.1, 1.2, 0.05, 0.25, 0.05, '#c9ccce', face + 0.06);
        add(s * 1.22, 0, 0.3, 2.55, 1.3, '#c4a58a');
        for (const [from, y] of [[1.25, 0.51], [1.84, 0.17]]) add(s * 0.98, y, 0.05, 0.9, 0.05, '#2f6a8f', from);
        for (const [from, y] of [[1.28, 1.33], [1.47, 1.2], [1.66, 1.08]]) add(s * 0.98, y, 0.07, 0.11, 0.2, '#2f6a8f', from);
      }
      add(0, 2.55, 2.95, 0.22, 1.5, CONCRETE);
      lamp(2.45, 0.3);
      break;
    }
    case 5: { // Corrugated sheet on angle irons, painted iron door.
      step(floor, 2.2, 0.9, CONCRETE);
      add(0, floor, 1.3, 2.1, 0.06, door, face);
      for (const y of [0.42, 0.58]) add(0, y, 0.7, 0.04, 0.02, '#1f2a28', face + 0.06);
      add(0.42, 1.15, 0.06, 0.2, 0.05, '#c9ccce', face + 0.06);
      for (let i = 0; i < 5; i++) add(0, 2.72 - i * 0.07, 2.6, 0.08, 0.3, i % 2 ? '#8d969a' : '#a3acaf', i * 0.27);
      for (let i = -4; i <= 4; i++) add(i * 0.3, 2.4, 0.15, 0.09, 0.03, '#c3cacc', 1.37);
      for (const s of sides) for (let i = 0; i < 4; i++) add(s * 1.15, 1.85 + i * 0.16, 0.07, 0.19, 0.3, '#4a3328', i * 0.28);
      lamp(2.38, 0.12);
      break;
    }
    case 6: { // Deep vestibule with two doors, the refuse chamber beside it.
      add(0, 0, 2.6, 2.65, face, look.wall);
      add(0, 2.65, 2.85, 0.16, 1.72, '#8c897f');
      step(floor, 2.2, 1.9, CONCRETE);
      for (const s of sides) {
        add(s * 0.43, floor, 0.8, 2.05, 0.05, door, face);
        add(s * 0.43, 1.5, 0.4, 0.45, 0.02, GLASS, face + 0.05);
        add(s * 0.12, 1.15, 0.05, 0.25, 0.05, '#c9ccce', face + 0.05);
      }
      add(-1.68, 0, 0.72, 1.85, 1.1, '#9a968b');
      for (const s of sides) add(-1.68 + s * 0.16, 0.1, 0.3, 1.5, 0.02, '#3f6450', 1.1);
      for (const y of [1.25, 1.36, 1.47]) add(-1.68, y, 0.5, 0.05, 0.01, '#1d241f', 1.12);
      add(-1.68, 1.85, 0.8, 0.1, 1.2, '#6f6c64');
      lamp(2.35, face);
      break;
    }
    case 7: { // Four-metre canopy, a ramp with rails along the wall.
      add(0, 0, 1.9, floor, 1.45, CONCRETE);
      step(0.18, 1.9, 1.85);
      add(0, floor, 1.6, 2.1, 0.06, door, face);
      for (const s of sides) {
        add(s * 0.4, 1.3, 0.5, 0.9, 0.02, GLASS, face + 0.06);
        add(s * 0.1, 1.2, 0.05, 0.25, 0.05, '#c9ccce', face + 0.06);
        add(s * 1.9, 0, 0.11, 2.65, 0.11, METAL, 1.55);
      }
      // The ramp climbs to the porch from the right.
      for (let i = 0; i < 7; i++) add(-1.04 - i * 0.175, 0, 0.18, floor * (1 - i / 7), 1.35, '#c9c5b8', 0.1);
      for (const [at, y] of [[-1, 0.36], [-2.12, 0.04]]) add(at, y, 0.07, 0.9, 0.07, '#e0b43a', 1.42);
      for (let i = 0; i < 5; i++) add(-1.09 - i * 0.245, 1.23 - i * 0.075, 0.26, 0.11, 0.07, '#e0b43a', 1.42);
      add(0, 2.65, 4.2, 0.2, 1.7, CONCRETE);
      add(0, 2.69, 4.25, 0.11, 0.03, '#a65a3c', 1.7);
      lamp(2.55, 0.5, 0.6);
      break;
    }
    case 8: { // Arched polycarbonate, tiles, a door with an intercom panel.
      step(floor, 2.3, 1.1, '#a5715c');
      for (const x of [-0.9, 0.9]) add(x, floor, 0.02, 2.35, 0.01, '#9fb3b0', face);
      for (let y = 0.7; y < 2.4; y += 0.55) add(0, y, 2.7, 0.02, 0.01, '#9fb3b0', face);
      add(0, floor, 1.3, 2.1, 0.08, door, face);
      add(0, 1.55, 0.3, 0.5, 0.02, GLASS, face + 0.08);
      add(-0.42, 1.15, 0.2, 0.3, 0.04, '#c9ccce', face + 0.08);
      add(-0.42, 1.32, 0.12, 0.08, 0.01, '#1d2a30', face + 0.12);
      const arch = (x: number) => 2.25 + 0.6 * Math.sqrt(Math.max(0, 1 - (x / 1.55) ** 2));
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.33;
        const y = arch(x);
        // As tall as the drop to the next strip, so the arc has no gaps.
        const h = Math.max(0.07, y - arch(Math.abs(x) + 0.33) + 0.03);
        add(x, y - h, 0.34, h, 1.35, '#4fa8bd');
        add(x, y - h - 0.03, 0.34, h + 0.03, 0.04, '#e9eef0', 1.35);
      }
      for (const s of sides) add(s * 1.45, floor, 0.06, 2.2 - floor, 0.06, '#d5dadc', 1.2);
      lamp(2.42, face);
      break;
    }
    case 9: { // Glass vestibule with wide doors and a lamp on each side.
      add(0, 0, 2.7, 2.6, face, GLASS, 0, 1);
      add(0, 2.6, 3, 0.22, 1.5, WHITE);
      step(floor, 2.7, 1.75, CONCRETE);
      for (const x of [-1.33, -1.03, 1.03, 1.33]) add(x, floor, 0.07, 2.45, 0.04, WHITE, face);
      add(0, 2.3, 2.7, 0.08, 0.04, WHITE, face);
      add(0, floor, 2, 2.12, 0.02, door, face);
      for (const x of [-1, 0, 1]) add(x, floor, 0.07, 2.15, 0.03, WHITE, face + 0.02);
      add(0, floor, 2.05, 0.18, 0.03, '#c9ccce', face + 0.02);
      for (const s of sides) {
        add(s * 0.14, 0.9, 0.05, 0.7, 0.06, '#e4e7e8', face + 0.05);
        add(s * 1.18, 1.85, 0.16, 0.36, 0.12, '#fff2c4', face + 0.04, 0.3);
      }
      lamp(2.4, face, 0.7);
      break;
    }
    default: { // Level with the ground, dark metal, one long line of light.
      add(0, 0, 1.7, 0.03, 1.1, '#6d7175');
      add(0, 0, 1.6, 2.3, 0.04, door, face);
      add(0.42, 0.25, 0.45, 1.85, 0.01, GLASS, face + 0.04);
      add(-0.1, 0.8, 0.05, 1.1, 0.07, '#d5dadc', face + 0.04);
      add(-0.58, 0, 0.42, 2.3, 0.01, '#a0734a', face + 0.04);
      add(0, 2.62, 3, 0.14, 0.8, '#24272a');
      add(0, 2.44, 2.6, 0.08, 0.1, '#fff6dc', face, 0.3);
    }
  }

  // The number in seven-segment figures on a plate to the right of the door.
  const count = String(number).length;
  const big = kind === 10 ? 1.7 : 1;
  const [w, h, t] = [0.13 * big, 0.26 * big, 0.035 * big];
  const pitch = w + 0.05 * big;
  const centre = -Math.min(Math.max(half + 0.32, (count * pitch) / 2 + half + 0.1), 1.2);
  const front = face + 0.09;
  const y = 1.6;
  add(centre, y - 0.06, count * pitch + 0.08, h + 0.12, 0.02, kind === 10 ? '#24272a' : '#245a8c', front);
  for (const [dx, dy, bw, bh] of figures(number, w, h, t, pitch)) add(centre + dx, y + dy, bw, bh, 0.01, '#ffffff', front + 0.02);

  // What differs from one staircase to the next: neighbours never share the door colour, the bench or the board.
  if (kind !== 1 && kind !== 8) {
    add(-(half + 0.14), 1.15, 0.12, 0.2, 0.03, '#2c3236', face);
    add(-(half + 0.14), 1.28, 0.07, 0.04, 0.01, '#7fd08a', face + 0.03);
  }
  const boardAt = Math.min(half + 0.42, 1.12);
  if ((seed + number) % 2) { // Notice board with blank leaflets.
    add(boardAt, 1.05, 0.56, 0.75, 0.04, '#7a5b3a', face);
    add(boardAt + 0.12, 1.44, 0.2, 0.28, 0.01, '#f4f1e6', face + 0.04);
    add(boardAt - 0.12, 1.15, 0.2, 0.5, 0.01, '#f2df8a', face + 0.04);
  } else { // Letter boxes.
    add(boardAt, 1.1, 0.52, 0.55, 0.09, '#3f6d94', face);
    for (const row of [0, 1, 2]) add(boardAt, 1.2 + row * 0.17, 0.4, 0.035, 0.01, '#1c2b38', face + 0.09);
  }
  if ((seed + number) % 2 === 0 || kind === 1) {
    const side = look.side ?? ((seed >> 3) % 2 ? 1 : -1);
    const [x, from] = [side * look.bench[0], look.bench[1]];
    const paint = ['#8fb04a', '#c8792e', '#2f8fb0', '#9a3f56'][(seed + number) % 4];
    add(x, 0.4, 0.7, 0.07, 0.38, paint, from);
    add(x, 0.62, 0.7, 0.22, 0.05, paint, from);
    for (const s of sides) add(x + s * 0.27, 0, 0.07, 0.62, 0.07, METAL, from);
  }
  const pots = (seed + number) % 3;
  for (let i = 0; i < pots; i++) {
    // In front of the things on the wall, clear of the way in.
    const x = (i ? -1 : 1) * Math.min(half + 0.12, 0.95);
    const from = face + 0.06;
    add(x, floor, 0.24, 0.26, 0.24, '#a8573a', from);
    add(x, floor + 0.26, 0.32, 0.22, 0.3, ['#47743c', '#6a8f3a', '#3d6b55'][(seed + i) % 3], from - 0.03);
  }
  const mat = (seed + number) % 4;
  if (mat) add(0, floor, 0.85, kind === 10 ? 0.045 : 0.025, 0.3, ['#7a2f2a', '#3f4a3a', '#5a4632'][mat - 1], face + 0.04);
  if (kind !== 10 && kind !== 8 && mix(seed + number * 31) % 3 === 0) { // Somebody's air conditioner above the canopy.
    add(0.85, 2.9, 0.8, 0.32, 0.28, '#e9ebea');
    add(0.67, 2.94, 0.26, 0.24, 0.01, '#8b9092', 0.28);
  }
  return out;
}
