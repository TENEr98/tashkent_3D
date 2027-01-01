import * as THREE from 'three';
import { BED, tube } from './fittings.ts';
import { beyond, block, column, framed, lines, net, type Point, ring, sheet, type StationKit, steps, toward } from './kit.ts';
import { clock, strip, upstairs } from './signs.ts';
import { float, type Room, type SkinMaterial, slabs } from './skin.ts';

// What lies beyond the ends of a hall: the wall with the mouths of the tunnels, stairs up, a hall with turnstiles, stairs to the street.
// Built for the end where x grows and turned over for the other one.

export interface End {
  /** 1 where x grows, -1 at the other end. */
  end: 1 | -1;
  /** Where the platform ends, half the width of the stairs, the ceiling over the platform, the wall behind the tracks and the middle of a track. */
  half: number; stairs: number; top: number; wall: number; track: number;
  /** Floor of the upper hall over the platform, its length, half its width and its height. */
  floor?: number; long?: number; wide?: number; high?: number;
  /** Height of the opening to the stairs; where beyond the platform the upper hall begins; the landing between two flights, 0 for stairs in one run. With `wide` no more than `stairs` they lie in a hall of their own width. */
  door?: number; from?: number; landing?: number;
  /** The ceiling over the way to the stairs stays at the height of the opening as far as the upper hall, instead of rising with them. */
  level?: true;
  /** How many ways through the turnstiles when the usual number leaves too much room beside them; an odd one, so that the middle is open. */
  gates?: number;
  /** How high over the floor the boards upstairs hang, lower under a low ceiling. */
  boards?: number;
  /** Flat floor between the end of the platform and the first step; how high the landing lies when not half-way. */
  apron?: number; mid?: number;
  /** How high a step of these stairs is and how deep, where that was measured. */
  step?: [rise: number, goes: number];
  /** Tubes along the walls of the stairs, as bright as this: without them one sees a dark hole from the platform. */
  lit?: number;
  /** Numbers of the ways out, as on the map: stairs at the far end and at the sides. */
  exits: number[];
  looks: Partial<Record<'stone' | 'steps' | 'floor' | 'ceiling' | 'pillar' | 'rail' | 'plinth' | /** the wall round the mouths of the tunnels */ 'end', SkinMaterial>>;
  /** Anything of its own that this station has there. `put` adds shapes to the same end. */
  more?: (put: (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css?: string) => void, room: Room, at: { x0: number; x1: number; y: number }) => void;
}

/** Light stone in slabs, as most of these halls have on their walls. */
export const pale = (kit: StationKit, room: Room, css: [number, number] = [0.6, 0.3]) => kit.skin('Stone', { rough: 0.3, code: slabs({ size: css, shift: 0.5, kind: 'limestone', seam: 0.003, dark: 0.7, vary: 0.05 }) }, room);

/** `own`: looks and things that need the upper room to be there. */
export function finish(kit: StationKit, hall: Room, { end, half, stairs, top, wall, track, floor = 4.8, long = 30, wide = 8.6, high = 3.3, door = 3.2, from = 5.6, landing = 1.4, apron = 0.9, mid: flat, step: [rise, goes] = [0.16, 0.31], lit = 0, level, gates: ways, boards = 2.3, exits, looks }: End, own: { floor?: (room: Room) => SkinMaterial; stone?: (room: Room) => SkinMaterial; more?: End['more']; /** false: something of its own hangs over the stairs. */ line?: false } = {}) {
  const { more } = own;
  kit.exits[end] = exits;
  kit.upstairs = floor;
  const first = half + apron, risers = Math.round(floor / rise), mid = flat ?? floor / 2, [low, high_] = flat === undefined ? [risers / 2, risers / 2] : [mid, floor - mid].map(h => Math.round(h / 0.155)), run = low * goes, x0 = half + from, last = first + run + high_ * goes + landing, x1 = x0 + long, ceiling = floor + high;
  const room = kit.room(end > 0 ? [x0, floor, -wide] : [-x1, floor, -wide], end > 0 ? [x1, ceiling, wide] : [-x0, ceiling, wide]);
  const put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => void kit.add('hall', look, end > 0 ? shapes : beyond(shapes), css);
  const stone = own.stone?.(room) ?? looks.stone ?? pale(kit, room), base = looks.end ?? pale(kit, hall), dark = kit.skin('Plaster', { rough: 0.9, shine: 0.02 }, hall), white = looks.ceiling ?? kit.skin('Plaster', { rough: 0.6, code: 'tint *= 0.95 + 0.1 * grains(uv, 0.5).g;' }, room);
  const tread = looks.steps ?? kit.skin('Stone', { rough: 0.3, code: slabs({ size: [1.1, goes], shift: 0.37, kind: 'granite', drawn: 0.7, seam: 0.003 }) + `if (abs(n.y) > 0.5) { float nose = smoothstep(0.045, 0.03, fract((place.x - ${float(first)}) * sign(place.x) / ${float(goes)}) * ${float(goes)}); tint *= 1.0 - 0.35 * nose; }` }, room);
  const steel = kit.skin('Metal', { rough: 0.35, metal: 0.85 }, room), wood = looks.rail ?? kit.skin('Stone', { rough: 0.3, code: 'tint *= 0.75 + 0.45 * grains(uv * vec2(0.3, 3.0), 1.9).g;' }, room);

  // The end of the platform: mouths of the tunnels, the opening of the stairs.
  const mouth = [1, -1].map(s => ({ a: [Math.min(s * (track - 1.8), s * (track + 1.8)), Math.max(s * (track - 1.8), s * (track + 1.8))] as [number, number], b: [BED - 0.3, 2.95] as [number, number] }));
  put(base, toward(framed([-wall, wall], [BED - 0.3, top + 0.8], [...mouth, { a: [-stairs, stairs], b: [0, door] }], (z, y) => [half, y, z]), [-1, 0, 0]), '#cbbd9f');
  for (const s of [1, -1]) {
    const [a, b] = [s * track - 1.8, s * track + 1.8];
    put(dark, toward(sheet([[a, 2.95], [b, 2.95]], [half, half + 0.4]), [0, -1, 0]), '#3a3630');
    for (const [z, to] of [[a, 1], [b, -1]] as const) put(dark, toward(net(2, 3, (i, j) => [half + i * 0.2, BED - 0.3 + j * 1.55, z, i * 0.2, j * 1.55]), [0, 0, to]), '#3a3630');
  }
  // Floor before the stairs, two flights with a landing, walls that go up with them, the slope over them.
  const turn = first + run;
  put(tread, [steps(first, turn, 0, mid, -stairs, stairs, low), steps(turn + landing, last, mid, floor, -stairs, stairs, high_), ...toward(sheet([[stairs, 0], [-stairs, 0]], lines(half, first, 0.5)), [0, 1, 0]), ...(landing ? toward(sheet([[stairs, mid], [-stairs, mid]], lines(turn, turn + landing, 0.5)), [0, 1, 0]) : [])], '#8f8b84');
  const over = (x: number) => (level ? door : Math.min(Math.max(door, door + (x - first - 0.5) * (mid / run) * 0.98), Math.max(door, ceiling))), under = (x: number) => (x < first ? 0 : x < turn ? ((x - first) / run) * mid : x < turn + landing ? mid : Math.min(floor, mid + ((x - turn - landing) / (high_ * goes)) * (floor - mid)));
  // Walls and ceiling both bend where it begins to rise, and the walls keep up with it to its end. Halls with the usual opening were lit before
  // that was seen to: their shapes stay, with a dark corner over the stairs.
  const bend = door === 3.2 ? [] : [first + 0.5].filter(x => x < x0 - 0.01), end_ = door === 3.2 ? [] : [x0 - 0.001];
  for (const s of [1, -1]) {
    // Beside the stairs: up to the slope, and beyond the edge of the upper floor only to that floor.
    const xs = lines(half, last, 0.6, [...new Set([x0, first, turn, turn + landing, ...bend, ...end_])]);
    put(stone, toward(net(xs.length - 1, 5, (i, j) => { const x = xs[i], y0 = under(x) - 0.1, y1 = x < x0 - 1e-6 ? over(x) : floor; return [x, y0 + ((y1 - y0) * j) / 5, s * stairs, x, y0 + ((y1 - y0) * j) / 5]; }), [0, 0, -s]), '#d6c9ad');
    for (const [lift, r] of [[0.92, 0.036], [0.62, 0.022]] as const) for (const [a, b] of [[first - 0.1, turn], [turn + landing, last + 0.1]]) {
      const [p, q] = [under(a) + lift, under(b) + lift], angle = Math.atan2(q - p, b - a), rod = column(ring(r, 8), [[0], [Math.hypot(b - a, q - p)]], { crease: 60, fine: 0.8 }).rotateZ(-Math.PI / 2 + angle).translate(a, p, s * (stairs - 0.09));
      put(lift > 0.8 ? wood : steel, rod, lift > 0.8 ? '#6d4326' : '#b9bcbe');
    }
  }
  put(white, toward(sheet([[-stairs, 0], [stairs, 0]], lines(half, x0, 0.6, bend)).map(g => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, over(p.getX(i))); g.computeVertexNormals(); return g; }), [0, -1, 0]), '#dcdad4');

  // The upper hall. Ways out: the first straight on, the next ones to the sides at the far end.
  const out = exits.map((number, i) => ({ number, side: i === 0 ? 0 : i % 2 ? 1 : -1 })), gate = { half: 2.1, high: 2.5 }, turned = { a: [x1 - 5.2, x1 - 1] as [number, number], b: [floor, floor + gate.high] as [number, number] };
  put(stone, toward(framed([-wide, wide], [floor, ceiling], out.some(o => !o.side) ? [{ a: [-gate.half, gate.half], b: [floor, floor + gate.high] }] : [], (z, y) => [x1, y, z]), [-1, 0, 0]), '#d6c9ad');
  for (const s of [1, -1]) put(stone, toward(framed([x0, x1], [floor, ceiling], out.some(o => o.side === s) ? [turned] : [], (x, y) => [x, y, s * wide]), [0, 0, -s]), '#d6c9ad');
  // Over the stairs: the wall from whose foot one sees the platform.
  put(stone, toward(framed([-wide, wide], [floor - 0.9, ceiling], [{ a: [-wide, -stairs], b: [floor - 0.9, floor] }, { a: [stairs, wide], b: [floor - 0.9, floor] }, { a: [-stairs, stairs], b: [floor - 0.9, over(x0)] }], (z, y) => [x0, y, z]), [1, 0, 0]), '#d6c9ad');
  const ground = own.floor?.(room) ?? looks.floor ?? kit.skin('Stone', { rough: 0.14, mirror: true, code: slabs({ size: [0.9, 0.45], shift: 0.5, kind: 'granite', seam: 0.003 }) }, room);
  put(ground, toward(framed([x0, x1], [-wide, wide], [{ a: [x0, last], b: [-stairs, stairs] }], (x, z) => [x, floor, z], 0.6), [0, 1, 0]), '#5a5a5c');
  // A parapet round the well of the stairs.
  if (lit) {
    const lamp = kit.skin('Glow', { rough: 0.5, glow: lit }, room), count = Math.max(2, Math.round((last - first) / 2.2));
    for (const s of [1, -1]) for (let i = 0; i < count; i++) { const x = first + ((i + 0.5) / count) * (last - first), y = Math.min(under(x) + 2.35, x > x0 - 0.7 ? floor - 0.35 : 99); if (y > under(x) + 1.3) put(lamp, tube(x - 0.58, x + 0.58, y, s * (stairs - 0.05), 0.019), '#f4f6ff'); }
  }
  // Where the upper hall begins over the last step there is no well to go round.
  const beside = wide > stairs + 0.3 && last > x0 + 0.5;
  if (beside) for (const s of [1, -1]) {
    put(stone, block([x0, floor, s > 0 ? stairs : -stairs - 0.16], [last - 0.3, floor + 0.92, s > 0 ? stairs + 0.16 : -stairs], { bare: 'y-x-' }), '#d6c9ad');
    put(wood, block([x0, floor + 0.92, s * (stairs + 0.08) - 0.1], [last - 0.25, floor + 0.98, s * (stairs + 0.08) + 0.1], { fine: 1 }), '#6d4326');
  }

  // Stairs to the street, as far as the daylight.
  for (const { number, side } of out) {
    const n = 20, rise = 0.16, goes = 0.31, far = 2.4, w = gate.half;
    // In their own axes: `a` along the way out, `b` across it.
    const at = (a: number, b: number): [number, number] => (side ? [x1 - 3.1 + b * -side, side * (wide + a)] : [x1 + a, b]), lift = (a: number) => floor + Math.max(0, Math.min(n, Math.floor((a - far) / goes + 1e-6) + (a >= far - 1e-6 ? 1 : 0))) * rise, all = far + n * goes + 1.2, topmost = floor + n * rise;
    const roof = (a: number) => floor + gate.high + Math.max(0, a - far + 0.4) * (rise / goes), inner = toward(net(6, 1, (i, j) => { const [x, z] = at((far * i) / 6, (j * 2 - 1) * w); return [x, floor, z, x, z]; }), [0, 1, 0]);
    put(ground, inner, '#5a5a5c');
    const flight: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const a = far + i * goes, y = floor + i * rise;
      flight.push(...toward(net(4, 1, (p, q) => { const [x, z] = at(a, (p / 2 - 1) * w); return [x, y + q * rise, z, side ? x : z, y + q * rise]; }), side ? [0, 0, -side] : [-1, 0, 0]), ...toward(net(4, 1, (p, q) => { const [x, z] = at(a + q * goes, (p / 2 - 1) * w); return [x, y + rise, z, side ? x : z, side ? z : x]; }), [0, 1, 0]));
    }
    put(tread, [...flight, ...toward(net(2, 2, (i, j) => { const [x, z] = at(far + n * goes + i * 0.6, (j - 1) * w); return [x, topmost, z, x, z]; }), [0, 1, 0])], '#8f8b84');
    for (const s of [1, -1]) put(stone, toward(net(14, 4, (i, j) => { const a = (all * i) / 14, [x, z] = at(a, s * w), y = Math.min(topmost, lift(a)) - 0.1 + ((roof(a) - lift(a) + 0.1) * j) / 4; return [x, y, z, side ? z : x, y]; }), side ? [s * side, 0, 0] : [0, 0, -s]), '#d6c9ad');
    put(white, toward(net(14, 3, (i, j) => { const a = (all * i) / 14, [x, z] = at(a, ((j * 2) / 3 - 1) * w); return [x, roof(a), z, x, z]; }), [0, -1, 0]), '#dcdad4');
    const sky = kit.once('daylight', 'Glow', { rough: 1, glow: 1.1 }, room), [sx, sz] = at(all, 0);
    put(sky, toward(net(1, 1, (i, j) => { const [x, z] = at(all, (i * 2 - 1) * w); return [x, topmost + j * (roof(all) - topmost), z, i, j]; }), side ? [0, 0, -side] : [-1, 0, 0]), '#dfeaf5');
    const lamp = kit.once('stair lamp', 'Glow', { rough: 1, glow: 22 }, room);
    for (const a of [1.2, 4, 6.6]) put(lamp, toward(net(1, 1, (i, j) => { const [x, z] = at(a + i * 0.3, (j - 0.5) * 1.3); return [x, roof(a + i * 0.3) - 0.03, z, i, j]; }), [0, -1, 0]), '#fff3df');
    const walk = (a0: number, a1: number, y0: number, y1: number) => { const [p, q] = [at(a0, -w), at(a1, w)]; if (side) kit.climb(end * Math.min(p[0], q[0]), end * Math.max(p[0], q[0]), p[1], q[1], y0, y1); else kit.walk(end * p[0], end * q[0], -w, w, y0, y1); };
    walk(-0.02, far, floor, floor);
    walk(far, far + n * goes, floor, topmost);
    walk(far + n * goes, all, topmost, topmost);
    kit.mark(`exit_${number}`, end * sx - (side ? 0 : end * 0.75), topmost, sz - side * 0.75);
  }

  // Turnstiles: a row of cabinets across the hall, a pace apart.
  const line = x1 - 7.5, cabinet = kit.skin('Metal', { rough: 0.38, metal: 0.8, code: 'tint *= 0.92 + 0.14 * grains(uv * vec2(0.1, 2.0), 1.3).a;' }, room), panel = kit.skin('Glow', { rough: 0.3, glow: 1.2 }, room), glass = kit.skin('Glass', { rough: 0.05, clear: 0.82, both: true }, room);
  // An odd number of ways through: the middle of the hall is open.
  const gates = ways ?? Math.floor((wide * 2 - 0.6) / 0.95 / 2 - 0.5) * 2 + 1, pace = ways ? Math.min(0.95, (wide * 2 - 0.3) / ways) : 0.95;
  for (let i = 0; i <= gates; i++) {
    const z = (i - gates / 2) * pace;
    put(cabinet, [...block([line - 0.75, floor, z - 0.11], [line + 0.75, floor + 0.94, z + 0.11], { bare: 'y-y+', fine: 1 }), ...block([line - 0.8, floor + 0.94, z - 0.13], [line + 0.8, floor + 0.99, z + 0.13], { fine: 1.7 })], '#b9bec2');
    put(panel, toward(net(1, 1, (a, b) => [line - 0.66 + a * 0.2, floor + 0.995, z + (b - 0.5) * 0.16, a, b]), [0, 1, 0]), i % 3 ? '#2f9d57' : '#3a78c8');
    if (i < gates) for (const s of [0, 1]) put(glass, net(1, 1, (a, b) => [line + 0.05, floor + 0.3 + b * 0.62, z + 0.12 + s * 0.38 + a * 0.33, a, b], () => [-1, 0, 0]), '#a9d4e6');
    kit.post(end * line, z, 1.5, 0.22, floor, 1);
  }

  // Signs: the clock where the train leaves, the line over the stairs down, and before the turnstiles the ways out.
  clock(kit, end, { x: half, z: track });
  const long_ = Math.min(wide * 2 - 1.2, 12);
  if (own.line !== false) strip(kit, { x: end * (x0 + 0.002), y: floor + 1.55, z: 0, turn: (end * Math.PI) / 2 }, { wide: long_, high: long_ * 0.06 });
  upstairs(kit, end, out.map(({ number, side }) => ({ number, turn: !side ? 3 : side === end ? 0 : 2 })), { x: end * (line - 2.6), y: floor + boards, top: ceiling });

  // Where one walks.
  kit.walk(end * half, end * first, -stairs, stairs).walk(end * first, end * turn, -stairs, stairs, 0, mid);
  if (landing) kit.walk(end * turn, end * (turn + landing), -stairs, stairs, mid);
  kit.walk(end * (turn + landing), end * last, -stairs, stairs, mid, floor);
  kit.walk(end * last, end * x1, -wide, wide, floor);
  if (beside) for (const s of [1, -1]) { const [a, b] = s > 0 ? [stairs, wide] : [-wide, -stairs]; kit.walk(end * x0, end * last, a, b, floor).post(end * ((x0 + last) / 2 - 0.15), s * (stairs + 0.08), last - x0 - 0.3, 0.3, floor, 1); }
  more?.(put, room, { x0, x1, y: floor });
  return { room, put, x0, x1, last, floor, ceiling, wide };
}

/** Square pillars in two rows and beams over them, with a shining ceiling between: `step` metres from beam to beam. */
export function beams(kit: StationKit, { put, room, x0, x1, floor, ceiling, wide, last }: ReturnType<typeof finish>, end: 1 | -1, { step = 5.2, row = 3.9, size = 0.56, looks }: { step?: number; row?: number; size?: number; looks: { beam: SkinMaterial; pillar: SkinMaterial; sky: SkinMaterial; foot: SkinMaterial } }) {
  const n = Math.round((x1 - x0) / step), real = (x1 - x0) / n, low = ceiling - 0.42;
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * real;
    if (i < n) put(looks.sky, toward(sheet([[-wide, ceiling - 0.12], [wide, ceiling - 0.12]], lines(x, x + real, 0.9), { fine: 0.9 }), [0, -1, 0]));
    put(looks.beam, block([Math.max(x0, x - 0.3), low, -wide], [Math.min(x1, x + 0.3), ceiling, wide], { bare: 'z-z+y+', fine: 0.8 }), '#d9d7d0');
    if (i < 1 || i === n || x < last - 0.5) continue;
    for (const s of [1, -1]) {
      const h = size / 2, c: Point[] = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]];
      put(looks.pillar, column(c.map(([a, b]) => [a, b]), [[floor + 0.12], [low]], { crease: 10, fine: 0.6 }).translate(x, 0, s * row), '#3c3630');
      put(looks.foot, [...block([x - h - 0.03, floor, s * row - h - 0.03], [x + h + 0.03, floor + 0.12, s * row + h + 0.03], { bare: 'y-', fine: 0.7 })], '#151515');
      for (const a of [-h, h]) for (const b of [-h, h]) put(looks.foot, column(ring(0.045, 8), [[floor + 0.12], [low]], { crease: 60, fine: 0.9 }).translate(x + a, 0, s * row + b), '#6f6a62');
      kit.post(end * x, s * row, size + 0.06, size + 0.06, floor);
    }
  }
  void room;
}

/** A level ceiling with round lamps let into it, and pillars of any outline in two rows: the upper hall of a station of which no photograph was found. */
export function rounds(kit: StationKit, { put, room, x0, x1, floor, ceiling, wide, last }: ReturnType<typeof finish>, end: 1 | -1, { step = 5, row = 4, r = 0.42, glow = 14, section, looks, css = {} }: { step?: number; row?: number; r?: number; glow?: number; section: Point[]; looks: { ceiling: SkinMaterial; pillar: SkinMaterial; foot: SkinMaterial; rim: SkinMaterial }; css?: { ceiling?: string; pillar?: string; foot?: string; rim?: string; lamp?: string } }) {
  const n = Math.round((x1 - x0) / step), real = (x1 - x0) / n, lamp = kit.once(`round lamp ${glow}`, 'Glow', { rough: 0.6, glow, code: 'glow *= 0.72 + 0.4 * smoothstep(0.5, 0.2, length(uv));' }, room), size = Math.max(...section.map(([a, b]) => Math.max(Math.abs(a), Math.abs(b)))) * 2;
  put(looks.ceiling, toward(sheet([[-wide, ceiling], [wide, ceiling]], lines(x0, x1, 0.9), { fine: 0.9 }), [0, -1, 0]), css.ceiling ?? '#dcdad4');
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * real;
    for (const z of [-wide + (wide - row) / 2, 0, wide - (wide - row) / 2]) {
      const edge = ring(1, 20);
      put(lamp, toward(net(20, 2, (a, b) => { const q = r * (1 - b / 2); return [x + edge[a][0] * q, ceiling - 0.05 - b * 0.012, z + edge[a][1] * q, edge[a][0] * q, edge[a][1] * q]; }), [0, -1, 0]), css.lamp ?? '#fff4e2');
      put(looks.rim, column(edge.map(([a, b]): Point => [a * (r + 0.05), b * (r + 0.05)]), [[ceiling - 0.07], [ceiling]], { crease: 50, fine: 1 }).translate(x, 0, z), css.rim ?? '#b9b6ae');
      put(looks.rim, toward(net(20, 1, (a, b) => { const q = r + b * 0.05; return [x + edge[a][0] * q, ceiling - 0.07, z + edge[a][1] * q, a * 0.1, b]; }), [0, -1, 0]), css.rim ?? '#b9b6ae');
    }
    // Pillars stand between the lamps, past the well of the stairs.
    const at = x0 + i * real;
    if (i < 1 || at < last - 0.5) continue;
    for (const s of [1, -1]) {
      put(looks.pillar, column(section, [[floor + 0.14], [ceiling]], { crease: 20, fine: 0.6 }).translate(at, 0, s * row), css.pillar);
      put(looks.foot, column(section.map(([a, b]): Point => [a * 1.1, b * 1.1]), [[floor], [floor + 0.14]], { crease: 20, fine: 1 }).translate(at, 0, s * row), css.foot ?? '#1c1a19');
      kit.post(end * at, s * row, size + 0.06, size + 0.06, floor);
    }
  }
}

/** A black ceiling of open cells with square lamps in it, as halls got when they were rebuilt; `from`: lamps over the stairs too, from there on. */
export function cells(kit: StationKit, { put, room, x0, x1, ceiling, wide }: ReturnType<typeof finish>, { from = x0, half = wide, pitch = 1.2, glow = 60 }: { from?: number; /** Half the width over the stairs. */ half?: number; pitch?: number; glow?: number } = {}) {
  const black = cellSkin(kit, room), lamp = kit.once(`cell lamp ${glow}`, 'Glow', { rough: 0.5, glow }, room);
  for (const [a, b, w] of [[x0, x1, wide], [from, x0, half]]) {
    if (b - a < 0.1) continue;
    // Over the stairs finish() lays the ceiling itself: give it cellSkin() among its looks.
    if (a === x0) put(black, toward(sheet([[-w, ceiling], [w, ceiling]], lines(a, b, 0.9), { fine: 0.9 }), [0, -1, 0]), '#ffffff');
    const [nx, nz] = [Math.max(1, Math.floor((b - a) / pitch)), Math.max(1, Math.floor((w * 2 - 0.6) / pitch))];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = a + ((i + 0.5) * (b - a)) / nx, z = (j - (nz - 1) / 2) * pitch; put(lamp, toward(net(1, 1, (p, q) => [x + (p - 0.5) * 0.13, ceiling - 0.012, z + (q - 0.5) * 0.13, p, q]), [0, -1, 0]), '#f4f7ff'); }
  }
}
/** What such a ceiling is made of: thin slats a hand apart, and the dark over them. */
export const cellSkin = (kit: StationKit, room?: Room) => kit.once('cells', 'Plaster', { rough: 0.6, shine: 0.02, code: 'vec2 q = abs(fract(uv / 0.1) - 0.5) * 0.1; float slat = max(1.0 - smoothstep(0.004, 0.0055 + point * 0.6, 0.05 - q.x), 1.0 - smoothstep(0.004, 0.0055 + point * 0.6, 0.05 - q.y)); tint = mix(vec3(0.006, 0.0065, 0.008), vec3(0.16, 0.165, 0.18), slat * mix(0.35, 1.0, 1.0 - smoothstep(0.02, 0.08, point)));' }, room);
