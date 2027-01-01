import * as THREE from 'three';
import { finish, rounds } from '../../engine/metro/ends.ts';
import { BED, tracks, tube } from '../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../engine/metro/kit.ts';
import { arrow, notice, signsOf, write } from '../../engine/metro/signs.ts';
import { slabs } from '../../engine/metro/skin.ts';
import { poster } from './posters.ts';

// Do'stlik, 1987: one smooth vault, and across it eight belts of stamped metal with lamps burning behind every other cell. Architects
// O. Aydinova, A. Dashkevich and B. Kurbanxo'jayev. Measured from two photographs solved together; the vault drawn from them lay on a third one
// to the width of a hand. Arrows and diamonds of the floor lie under the belts, benches between them.

const STEP = 12, COUNT = 8, HALF = 51;
const [EDGE, TRACK, WALL] = [5, 6.45, 8.46];
/** The vault: how high, the radius of its top and as far as how many radians, the radius of its sides. */
const [TOP, WIDE, TURN, SIDES] = [5.88, 12.2, 0.5585, 6];
/** Length of a cell along the arch, and how many of them from the top to the wall; a row of them along the hall; half the width of a belt. */
const CELL = 0.4528, CELLS = 24, ROW = 0.8, BELT = 2.35;
/** The eye in a cell: half as long, half as high; how far the metal between two eyes bends into the hall, and where it begins; how deep its lips go in, closer together there. */
const EYE = { long: 0.345, high: 0.2, bend: 0.16, low: -0.16, deep: 0.12 };
/** Rows burn by turns as far as the eleventh cell. */
const burns = (row: number, cell: number) => cell <= 10 && (cell + row) % 2 === 1;
/** The cornice over the track: where it stands, from where to where it goes up. */
const [SHELF, LOW, HIGH] = [8.33, 0.45, 0.93];

/** A place on the vault: metres along the arch from its top, towards z > 0 when more than 0, and how far it stands out into the hall. */
function lie(s: number, out = 0) {
  const a = Math.abs(s), side = s < 0 ? -1 : 1, upper = a < WIDE * TURN, t = upper ? a / WIDE : TURN + (a - WIDE * TURN) / SIDES, r = (upper ? WIDE : SIDES) - out;
  const [cz, cy] = upper ? [0, TOP - WIDE] : [(WIDE - SIDES) * Math.sin(TURN), TOP - WIDE + (WIDE - SIDES) * Math.cos(TURN)];
  return { y: cy + r * Math.cos(t), z: side * (cz + r * Math.sin(t)), inwards: [0, -Math.cos(t), -side * Math.sin(t)] as [number, number, number], along: [0, -Math.sin(t) * side, Math.cos(t)] as [number, number, number] };
}
const LAST = CELL * CELLS;

export default function dostlik(k: StationKit) {
  const room = k.room([-HALF, BED, -9], [HALF, TOP + 0.05, 9], { step: STEP, heart: [3.2, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  /** What goes along the whole hall: eight times under the belts, and the three metres that are left at either end. */
  const along = (look: THREE.Material, make: (x0: number, x1: number) => THREE.BufferGeometry[], css: string) => { k.add('bay', look, make(-STEP / 2, STEP / 2), css); for (const s of [1, -1]) k.add('hall', look, make(s > 0 ? 48 : -HALF, s > 0 ? HALF : -48), css); };
  const arch = lines(-LAST, LAST, CELL);

  // The floor: under every belt a diamond between two arrows, all of it at forty-five degrees.
  const floor = k.skin('Stone', {
    rough: 0.14, mirror: true, code: `
    float u = mod(place.x, 12.0) - 6.0, a = abs(u), v = abs(place.z), soft = max(point, 0.002);
    float gem = (1.48 - v - a) * 0.7071, frame_ = smoothstep(-soft, soft, gem) * (1.0 - smoothstep(0.345 - soft, 0.345 + soft, gem));
    float body = min((v - 1.5 - a) * 0.7071, 1.465 - a), band = smoothstep(-soft, soft, (v - 2.9 - a) * 0.7071) * (1.0 - smoothstep(-soft, soft, (v - 3.4 - a) * 0.7071));
    float dark_ = max(frame_, smoothstep(-soft, soft, body) * (1.0 - band));
    float black = smoothstep(-soft, soft, 1.46 - v - (6.0 - a)) * (1.0 - step(40.0, abs(place.x)));
    // Slabs lie across the hall, each row shifted by itself.
    float row = floor(place.x / 0.5), shift_ = dice(vec2(row, 3.0));
    vec2 cell = vec2(place.z / 0.4 + shift_, row), id = floor(cell), at = vec2(fract(cell.x) * 0.4, place.x - row * 0.5), from = min(at, vec2(0.4, 0.5) - at);
    float line = max(seam(from.x, 0.002), seam(from.y, 0.002));
    tint = mix(vec3(0.295, 0.285, 0.235), vec3(0.405, 0.385, 0.315), dice(id)) * (0.94 + 0.12 * dice(id + 9.0));
    tint = mix(tint, vec3(0.064, 0.069, 0.076) * (0.9 + 0.2 * dice(id)), dark_);
    tint = mix(tint, vec3(0.016, 0.017, 0.019), black) * mix(1.0, granite(quarry(at, id)), 0.8);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    rough = mix(mix(0.14, 0.22, grains(place.xz, 0.19).g), 0.05, black) + (v > 4.53 ? 0.16 : 0.0);
    tint *= mix(vec3(1.0), vec3(1.06, 0.95, 0.84), step(4.53, v)) * (1.0 - 0.4 * line);
    gloss *= 1.0 - line;
    // A yellow sticker on every arrow: do not cross the line.
    vec2 q = vec2(u, v - 2.765);
    float note = step(abs(q.x), 0.265) * step(abs(q.y), 0.1), ink = step(abs(q.x + 0.17), 0.055) * step(abs(q.y), 0.065) + step(abs(q.x - 0.06), 0.17) * step(abs(abs(q.y) - 0.035), 0.016) * step(0.3, dice(floor(q * 70.0)));
    tint = mix(tint, mix(vec3(0.80, 0.63, 0.04), vec3(0.30, 0.12, 0.05), min(ink, 1.0)), note);
    float yellow = smoothstep(4.42 - soft, 4.42 + soft, v) * (1.0 - smoothstep(4.53 - soft, 4.53 + soft, v)), strip_ = smoothstep(4.32 - soft, 4.32 + soft, v) * (1.0 - smoothstep(4.42 - soft, 4.42 + soft, v));
    tint = mix(mix(tint, vec3(0.085, 0.09, 0.105), strip_), vec3(0.78, 0.55, 0.05) * (0.85 + 0.25 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, max(yellow, note));`,
  });
  along(floor, (x0, x1) => { const fx = lines(x0, x1, 0.8), fz = lines(EDGE, -EDGE, 0.8, [4.4, -4.4]); return [net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0])]; }, '#ffffff');
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL + 0.02 }, STEP);
  for (const s of [1, -1]) tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL + 0.02 }, HALF - 48, 'hall', s * (48 + HALF) / 2);

  // The wall: rows of marble of every tone, and on it a cornice as deep as an arm.
  const marble = k.skin('Stone', { rough: 0.34, code: `${slabs({ size: [0.52, 0.327], shift: 'wild', kind: 'marble', drawn: 1, vary: 0.24, seam: 0.004, dark: 0.5, lean: 0.005 })}
    float line_ = floor(uv.y / 0.327); vec2 slab = vec2(floor(uv.x / 0.52 + dice(vec2(line_, 7.0))), line_); float way = dice(slab + 3.0) * 3.1416;
    vec2 run = vec2(cos(way) * uv.x + sin(way) * uv.y, cos(way) * uv.y - sin(way) * uv.x);
    tint *= 0.62 + 0.75 * grains(vec2(run.x * 2.6, run.y * 0.3) + dice(slab) * 9.0, 0.5).g;
    tint *= mix(vec3(1.06, 0.97, 0.90), vec3(0.94, 1.0, 1.04), dice(slab + 4.0));` });
  const cornice = k.skin('Stone', { rough: 0.24, code: `${slabs({ size: [0.46, 0.6], shift: 0.5, kind: 'marble', drawn: 0.9, vary: 0.16, seam: 0.003, dark: 0.55, lean: 0.003 })} tint *= vec3(0.93, 0.98, 1.05) * (0.7 + 0.6 * grains(vec2(uv.x * 2.2, uv.y * 0.3), 0.6).g);` });
  const ledge = k.skin('Plaster', { rough: 0.8, code: 'tint *= 0.75 + 0.45 * grains(uv, 0.8).g;' });
  const foot = lie(LAST, -0.05), wall = (look: THREE.Material, profile: Point[], css: string, fine = 0.5) => along(look, (x0, x1) => { const g = sheet(profile, lines(x0, x1, 0.8), { fine, crease: 20 }); return [...g, ...across(g)]; }, css);
  wall(ledge, [[foot.z + 0.05, HIGH + 0.005], [SHELF + 0.02, HIGH]], '#8d7b68');
  wall(cornice, [[SHELF + 0.02, HIGH], [SHELF, HIGH - 0.02], [SHELF, LOW]], '#77797d', 0.3);
  wall(marble, [[SHELF, LOW], [WALL, LOW]], '#2c2b2a');
  wall(marble, [[WALL, LOW], [WALL, -1.25]], '#756c65', 0.33);

  // The vault between the belts, white with the faintest blue.
  const plaster = k.skin('Plaster', { rough: 0.3, shine: 0.06, code: 'vec4 g = grains(uv, 0.23); tint *= 0.95 + 0.07 * g.g + 0.03 * g.a; tint *= mix(vec3(1.0), vec3(0.95, 0.94, 0.90), smoothstep(2.0, 0.95, place.y));' });
  const shell = (x0: number, x1: number) => { const xs = lines(x0, x1, 0.62); return facing(net(xs.length - 1, arch.length - 1, (i, j) => { const p = lie(arch[j], -0.05); return [xs[i], p.y, p.z, xs[i], arch[j]]; }, (_, j) => lie(arch[j]).inwards)); };
  const SKY = '#c3d2e0';
  k.add('bay', plaster, [shell(-STEP / 2, -BELT), shell(BELT, STEP / 2)], SKY).add('hall', plaster, [shell(48, HALF), shell(-HALF, -48)], SKY);
  belt(k);

  // Posters hang before the cornice; where one was taken down its iron is left.
  const iron = k.skin('Metal', { rough: 0.6, metal: 0.4 });
  const hang = (i: number, x: number, s: 1 | -1) => poster(k, i, g => (s > 0 ? g.rotateY(Math.PI) : g).translate(x, 0.74, s * (SHELF - 0.09)));
  [-11.5, -7.6, -3.7, 0.2, 4, 9.6, 29, 35].forEach((x, i) => hang(i, x, 1));
  [-35, -29, -18.2, -11.8, 7.2, 13.2, 19.4].forEach((x, i) => hang(i + 3, x, -1));
  for (const [x, s] of [[-23, 1], [-25.2, 1], [25.6, -1], [27.8, -1]]) k.add('hall', iron, block([x - 0.02, HIGH - 0.3, s * (SHELF - 0.05) - 0.03], [x + 0.02, HIGH + 0.32, s * (SHELF - 0.05) + 0.03], { fine: 1 }), '#15161a');
  for (const s of [1, -1] as const) for (const x of [-44, -26, 24.5, 44]) notice(k, x, s, { wall: SHELF, y: 0.52 });

  // Round benches on black diamonds: a mast with lit sides on the first and the last, a board with the line on the next ones.
  for (let i = -3; i <= 3; i++) bench(k, i * STEP, Math.abs(i) === 3 ? 'mast' : Math.abs(i) === 2 ? 'board' : undefined);

  const dusk = (size: [number, number]) => slabs({ size, shift: 'wild', kind: 'marble', drawn: 0.9, vary: 0.22, seam: 0.003, dark: 0.55, lean: 0.003 }) + 'tint *= vec3(0.31, 0.345, 0.43);';
  const PORTAL = { half: 3.03, spring: 4.49, rise: 0.38, deep: 1.25, top: 5.95 };
  for (const end of [1, -1] as const) {
    const stone = k.skin('Stone', { rough: 0.26, code: dusk([0.62, 0.42]) + `gloss *= 1.0 - smoothstep(${HALF + 0.1}, ${HALF + 0.3}, abs(place.x));` });
    const upper = finish(k, room, { end, half: HALF, stairs: PORTAL.half, top: TOP - 0.7, wall: WALL + 0.5, track: TRACK, door: PORTAL.top, apron: 2.8, from: 8.2, lit: 18, exits: end > 0 ? [3] : [1, 2], floor: 5.9, long: 27, wide: 8.4, high: 3.3, looks: { end: stone } }, {
      // On the stairs, below its floor, the upper hall is not to be seen in the stone.
      stone: r => k.skin('Stone', { rough: 0.26, code: dusk([0.62, 0.42]) + 'tint *= vec3(1.15, 1.25, 1.4); gloss *= smoothstep(5.4, 5.9, place.y);' }, r),
      floor: r => k.skin('Stone', { rough: 0.14, mirror: true, code: slabs({ size: [0.4, 0.5], shift: 'wild', kind: 'granite', seam: 0.003, vary: 0.1 }) + 'tint *= vec3(3.9, 3.85, 3.6);' }, r),
    });
    rounds(k, upper, end, { glow: 34, section: ([[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3], [-0.3, -0.3]] as Point[]), looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, upper.room), pillar: k.skin('Stone', { rough: 0.25, code: dusk([0.3, 0.84]) + 'tint *= 1.25;' }, upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.35, metal: 0.8 }, upper.room) }, css: { foot: '#1b1b1c', rim: '#9a9ca0', lamp: '#f6f8ff', ceiling: '#dddfe2' } });
    // The opening to the stairs is a flat arch: what it leaves of the square one, and its underside.
    const high = (z: number) => PORTAL.spring + PORTAL.rise * Math.sqrt(1 - (z / PORTAL.half) ** 2 * 0.9999), zs = lines(-PORTAL.half, PORTAL.half, 0.34);
    for (const [x, way] of [[HALF, -end], [HALF + PORTAL.deep, end]] as const) k.add('hall', stone, toward(net(zs.length - 1, 2, (i, j) => { const y = high(zs[i]) + ((PORTAL.top + 0.01 - high(zs[i])) * j) / 2; return [end * x, y, zs[i], zs[i], y]; }), [way, 0, 0]), '#cbbd9f');
    k.add('hall', stone, toward(net(2, zs.length - 1, (i, j) => [end * (HALF + (i * PORTAL.deep) / 2), high(zs[j]), zs[j], i * 0.62, zs[j]]), [0, -1, 0]), '#cbbd9f');
    board(k, end, HALF + 0.55, high(1));
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT, half: HALF };
}

/** One belt in the middle of a bay: plates of stone on both sides, between them four rows of eyes in bent metal, five tubes along the rows. */
function belt(k: StationKit) {
  const plates = k.skin('Plaster', { rough: 0.55, shine: 0.05, code: `float cut = abs(fract(uv.y / ${CELL} + 0.5) - 0.5) * ${CELL}; vec4 g = grains(uv, 0.35); tint *= 0.86 + 0.2 * g.g + 0.08 * dice(vec2(floor(uv.y / ${CELL}), sign(uv.x))); tint *= mix(vec3(1.0), vec3(0.86, 0.74, 0.6), smoothstep(0.72, 0.9, g.a) * 0.5); float inner = smoothstep(1.76, 1.68, abs(uv.x)); tint *= (1.0 - 0.62 * seam(cut, 0.005)) * (1.0 - 0.5 * inner); gloss *= (1.0 - seam(cut, 0.005)) * (1.0 - inner);` });
  const arch = lines(-LAST, LAST, CELL);
  for (const s of [1, -1]) {
    const line: [x: number, out: number][] = [[BELT, -0.07], [BELT, 0], [BELT - 0.05, 0.012], [1.8, 0.02], [1.69, 0], [1.63, -0.06], [1.615, -0.16], [1.615, -0.42]];
    // Two heights at the corner by the vault keep it sharp.
    for (const part of [line.slice(0, 2), line.slice(1)]) k.add('bay', plates, arch.slice(1).map((_, j) => toward(net(part.length - 1, 1, (i, v) => { const q = arch[j + v], p = lie(q, part[i][1]); return [s * part[i][0], p.y, p.z, s * part[i][0], q]; }), part.length === 2 ? [s, 0, 0] : lie(arch[j] + CELL / 2).inwards)[0]), '#867f6e');
  }
  // Metal between the eyes: from one eye to the next, wide at the tubes and a finger wide in the middle, where it bends towards the hall. In its
  // corners stars of three rays are cut, and the cut pieces bent out.
  const metal = k.skin('Metal', {
    rough: 0.5, metal: 0.12, code: `
    float w = abs(fract(uv.x / ${ROW}) - 0.5) * ${ROW}, v = (fract(uv.y / ${CELL} + 0.5) - 0.5) * ${CELL}, near = 1.0 - smoothstep(0.008, 0.03, point);
    vec2 p = vec2(w - 0.275, v);
    float turn = floor(atan(p.y, p.x) / 2.0944 + 0.5) * 2.0944, far = length(p), lean_ = atan(p.y, p.x) - turn;
    vec2 q = vec2(cos(lean_), sin(lean_)) * far, way = vec2(cos(turn), sin(turn));
    float gem = smoothstep(0.034, 0.031, q.x), hole = smoothstep(0.0, 0.004, min(q.x - 0.042, (0.09 - q.x) * 0.62 - abs(q.y))), flap = smoothstep(0.0, 0.004, min(q.x - 0.045, (0.105 - q.x) * 0.7 - abs(q.y - 0.02))) * (1.0 - hole);
    n += (across * way.x * sign(fract(uv.x / ${ROW}) - 0.5) + up * way.y) * (gem * 0.55 - flap * 0.7) * near;
    tint *= (0.86 + 0.25 * grains(uv, 0.7).g) * (1.0 - 0.93 * hole * mix(0.45, 1.0, near)) * (1.0 + 0.5 * flap * near);
    gloss *= 1.0 - hole;
    // The gutter beside the tubes.
    float gutter = smoothstep(0.345, 0.355, w); tint *= 1.0 - 0.93 * gutter; gloss *= 1.0 - gutter;`,
  });
  const lip = k.skin('Metal', { rough: 0.5, metal: 0.1, code: 'tint *= 0.92 + 0.14 * grains(uv, 0.9).g;' }), inside = k.skin('Plaster', { rough: 0.7, code: 'tint *= 0.7 + 0.5 * grains(uv, 0.5).g;' });
  const { long, high, bend, low, deep } = EYE, N = 8, open = (u: number) => high * (1 - (u / long) ** 2), out = (u: number) => (Math.abs(u) >= long ? low : low + bend * (1 - (u / long) ** 2));
  const us = [-ROW / 2, ...Array.from({ length: N + 1 }, (_, i) => -long + (2 * long * i) / N), ROW / 2];
  const sheets: THREE.BufferGeometry[] = [], lips: THREE.BufferGeometry[] = [], lamps: THREE.BufferGeometry[] = [], walls: THREE.BufferGeometry[] = [];
  for (let row = 0; row < 4; row++) {
    const x = (1.5 - row) * ROW, at = (u: number, s: number, o: number, v = s): [number, number, number, number, number] => { const p = lie(s, o); return [x + u, p.y, p.z, x + u + ROW * 4, v]; };
    for (let j = -CELLS; j <= CELLS; j++) {
      // The strip between eye j - 1 and eye j; at the walls only half of it.
      const post = j * CELL, [from, to] = [j > -CELLS ? -1 : 0, j < CELLS ? 1 : 0], edge = (u: number) => CELL / 2 - (Math.abs(u) >= long ? 0 : open(u));
      sheets.push(toward(net(us.length - 1, 1, (i, t) => at(us[i], post + (t ? to : from) * edge(us[i]), out(us[i]))), lie(post).inwards)[0]);
      if (j === CELLS) continue;
      const mid = (j + 0.5) * CELL, cell = j < 0 ? -j - 1 : j;
      const { along, inwards } = lie(mid);
      // The back of each cell by itself: a dark one takes no light from its neighbour.
      walls.push(...toward(net(1, 1, (i, t) => at((i - 0.5) * ROW * 0.98, mid + (t - 0.5) * CELL * 0.98, -0.42)), inwards));
      for (const side of [1, -1]) {
        lips.push(toward(net(N, 1, (i, t) => { const u = us[i + 1]; return at(u * (1 - 0.14 * t), mid + side * open(u) * (1 - 0.34 * t), out(u) - t * deep * (1 - 0.55 * (u / long) ** 2)); }), along.map(c => -side * c) as [number, number, number])[0]);
      }
      if (!burns(row, cell)) continue;
      const p = lie(mid, -0.16);
      lamps.push(...tube(x - 0.27, x + 0.27, p.y, p.z, 0.026));
      // Walls round a burning cell, seen from both sides: its light does not get to the next ones.
      for (const gap of [0.006, -0.006]) for (const way of [1, -1]) {
        const u = way * (ROW / 2 - gap), q = way * (CELL / 2 - gap), turn = Math.sign(gap) * -way;
        walls.push(...toward(net(1, 1, (i, t) => at(u, mid + (i - 0.5) * CELL, -0.17 - t * 0.25)), [turn, 0, 0]), ...toward(net(2, 1, (i, t) => at((i / 2 - 0.5) * ROW, mid + q, t ? -0.42 : out((i / 2 - 0.5) * ROW) - 0.015)), along.map(c => turn * c) as [number, number, number]));
      }
    }
  }
  k.add('bay', metal, sheets, '#85817a').add('bay', lip, lips, '#c6c4be').add('bay', k.skin('Glow', { rough: 0.5, glow: 110 }), lamps, '#e6eeff');
  // What is seen through the eyes, and the tubes, with a place in the middle of every cell: beside a burning one they shine.
  const mids = [-LAST, ...Array.from({ length: CELLS * 2 }, (_, i) => (i - CELLS + 0.5) * CELL), LAST];
  k.add('bay', inside, walls, '#4a433b');
  const round = [-1.45, -0.5, 0.5, 1.45].map(a => [Math.sin(a) * 0.045, Math.cos(a) * 0.045]);
  for (let i = -2; i <= 2; i++) k.add('bay', lip, facing(net(3, mids.length - 1, (a, j) => { const p = lie(mids[j], -0.1 + round[a][1]); return [i * ROW + round[a][0], p.y, p.z, a * 0.05, mids[j]]; }, (a, j) => { const [, y, z] = lie(mids[j]).inwards, c = round[a][1] / 0.045; return [round[a][0] / 0.045, y * c, z * c]; })), '#a8a49b');
}

/** A round bench of marble and wood with a wooden cone; out of some of them a mast grows. */
function bench(k: StationKit, x: number, top?: 'mast' | 'board') {
  const signs = signsOf(k), stone = k.once('bench stone', 'Stone', { rough: 0.25, code: slabs({ size: [0.33, 0.4], kind: 'marble', drawn: 0.9, vary: 0.15, seam: 0.004, dark: 0.5 }) }), dark = k.once('bench foot', 'Stone', { rough: 0.15 }), wood = k.once('bench top', 'Stone', { rough: 0.3, code: 'tint *= 0.7 + 0.5 * grains(uv * vec2(3.0, 0.3), 1.9).g;' }), steel = k.once('mast', 'Metal', { rough: 0.4, metal: 0.5 });
  const disc = (r0: number, r1: number, y: number, up: number, n = 28) => toward(net(n, 1, (i, j) => { const [a, b] = ring(1, n)[i], r = j ? r1 : r0; return [x + a * r, y, b * r, a * r, b * r]; }), [0, up, 0]), drum = (r: number, y0: number, y1: number, n = 28, r1 = r) => column(ring(r, n), [[y0], [y1, r1 / r]], { crease: n > 8 ? 30 : 10, fine: 0.5 }).translate(x, 0, 0);
  k.add('hall', dark, drum(0.53, 0, 0.35, 20), '#17181a');
  k.add('hall', stone, [drum(0.865, 0.35, 0.47), ...disc(0.53, 0.865, 0.35, -1)], '#77767a');
  k.add('hall', wood, [drum(0.875, 0.47, 0.51), ...disc(0.3, 0.875, 0.51, 1), drum(0.32, 0.51, 0.99, 8, 0.235), ...disc(0, 0.235, 0.99, 1, 8)], '#8a5526');
  k.post(x, 0, 1.5);
  if (!top) return;
  const turned = (g: THREE.BufferGeometry, way: number, y: number, off: number) => g.rotateY((way * Math.PI) / 2).translate(x + (way % 2 ? (way > 2 ? -off : off) : 0), y, way % 2 ? 0 : way ? -off : off);
  if (top === 'mast') {
    k.add('hall', steel, [drum(0.05, 0.99, 1.45, 8), ...block([x - 0.28, 1.45, -0.28], [x + 0.28, 2.69, 0.28], { fine: 0.7 }), ...block([x - 0.62, 2.69, -0.62], [x + 0.62, 3.24, 0.62], { fine: 0.7 })], '#b9bcc0');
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
    return;
  }
  k.add('hall', steel, [drum(0.045, 0.99, 2.9, 8), ...block([x - 0.07, 2.44, -0.68], [x + 0.07, 2.9, 0.68], { fine: 0.7 })], '#a8abb0');
  for (const way of [1, 3]) k.add('hall', signs.look, turned(signs.face('yellow line', 1.24, 0.38, 260, (c, { stops, here }, w, h) => {
    c.fillStyle = '#5a3d10'; c.fillRect(0, 0, w, h);
    for (const [row, list] of [stops.slice(0, here), stops.slice(here + 1)].entries()) {
      const y = h * (row ? 0.76 : 0.24);
      c.fillStyle = '#f2b417';
      if (list.length) list.forEach((stop, i) => write(c, stop.uz, 0.05 + ((i + 0.5) * (w - 0.1)) / list.length, y, 0.05, '#ffc42e', { align: 'center', wide: (w - 0.16) / list.length, weight: 600 }));
      else write(c, 'Oxirgi bekat', w / 2, y, 0.07, '#ffc42e', { align: 'center', weight: 600 });
    }
    c.fillStyle = '#f2b417'; c.fillRect(0.04, h * 0.4, w - 0.08, h * 0.2);
    write(c, stops[here].uz.toUpperCase(), w / 2, h * 0.505, 0.066, '#3a2506', { align: 'center', weight: 800 });
  }), way, 2.67, 0.073), '#8a6420');
}

/** The board over the stairs: who comes down reads where the trains go from here; on both sides of it lit posters. */
function board(k: StationKit, end: 1 | -1, x: number, top: number) {
  const signs = signsOf(k), body = k.once('board', 'Metal', { rough: 0.5, metal: 0.3 }), [y, w, h] = [3.25, 3.02, 0.6];
  k.add('hall', body, block([end * x - 0.06, y, -w / 2], [end * x + 0.06, y + h, w / 2], { fine: 0.8 }), '#1c1a1b');
  for (const z of [-0.42, 0.42]) k.add('hall', body, column(ring(0.02, 6), [[y + h], [top]], { crease: 80, fine: 9 }).translate(end * x, 0, z), '#1c1a1b');
  for (const way of [1, -1]) {
    const to = (g: THREE.BufferGeometry, z: number) => g.translate(z, 0, 0).rotateY((way * Math.PI) / 2).translate(end * x + way * 0.063, y + h / 2, 0);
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
