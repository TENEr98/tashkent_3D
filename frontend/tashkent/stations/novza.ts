import * as THREE from 'three';
import { finish } from '../../../engine/metro/ends.ts';
import { BED, tracks } from '../../../engine/metro/fittings.ts';
import { across, beyond, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { notice, signsOf, strip, write } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { barrel } from '../../../engine/metro/vault.ts';
import { art, shared } from './art.ts';
import { mast } from './boards.ts';
import { FIELD, GANCH, HAMZA } from './novza-art.ts';
import { poster } from './posters.ts';

// Novza, 1977, Hamza until 2015: one grey vault, and under it honeycombs that shine, ten groups of nineteen cells. Architects A. Loshkaryov,
// A. Khurshudov and G. Chernov, artists Sh. Abdurashidov and A. Bukharbayev. Measured from five photographs solved together: the whole vault is
// one honeycomb, its rows 1.6 m apart along the hall. Groups go in pairs, thin arcs of bronze between the two come down to the walls.
// Photographs looked at, none is in the repository:
// https://commons.wikimedia.org/wiki/File:Novza_station_of_Chilanzar_Line_of_Tashkent_Metro_in_Tashkent_Uzbekistan.jpg: along the platform
// https://themarathonsnail.blogspot.com/2023/01/the-tashkent-metro.html: along the platform, the floor
// https://adventuresoflilnicki.com/tashkent-metro-uzbekistan/: along the platform, both walls
// https://en.wikipedia.org/wiki/File:Novza_metro_bekati.jpg: a group of cells from below
// https://uzbek-travel.com/about-uzbekistan/facts/tashkent-metro/: the hall aslant, the cells near by, the hall in 2008
// https://hook.report/2022/12/ne-transport-a-muzey-kakoy-to/: the mosaic upstairs

const STEP = 19.2, COUNT = 5, HALF = 51;
/** Edge of the platform, the middle of a track; the wall: its marble, the slabs over the belt, the face of the belt, of a pilaster. */
const [EDGE, TRACK, WALL, OVER, BELT, FRONT] = [5, 6.45, 8.74, 8.76, 8.68, 8.57];
/** Heights on the wall: where black stone ends, the belt, the slabs over it, the foot of the vault. */
const [PLINTH, LOW, HIGH, CAP, FOOT] = [-0.42, 1.105, 1.46, 1.925, 2.095];
const TOP = 6.17, LAST = 10.28, lie = barrel({ top: TOP, wide: 13.27, turn: 0.56, sides: 5.6 });
/** Side of a cell, from row to row along the hall, from cell to cell along the arch. */
const A = STEP / 18, ROW = A * 1.5, NEXT = A * Math.sqrt(3);
/** Bars of bronze between the cells: how far they hang into the hall, how deep they are, half their width, and the glass: from its middle to a corner. */
const BAR = { out: 0.12, deep: 0.055, half: 0.07 }, GLASS = 0.878;
/** The insert between two arcs: a cell like the others, so far down the arch. */
const INSERT = 8.47;

/** A corner of a cell of radius r: number 0 where x grows, going towards larger s. */
const corner = (i: number, r: number): [x: number, s: number] => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r];
type Spot = [x: number, y: number, z: number, u: number, v: number];
/** A place on the vault; its uv are metres from (cx, cs). */
const on = (x: number, s: number, out: number, cx = 0, cs = 0): Spot => { const { y, z } = lie(s, out); return [x, y, z, x - cx, s - cs]; };
/** Six pieces round a cell, from radius r0 at `out0` to r1 at `out1`; each is flat. */
function round(cx: number, cs: number, r0: number, out0: number, r1: number, out1: number, look: (i: number) => [number, number, number]) {
  return Array.from({ length: 6 }, (_, i) => toward(net(1, 1, (p, q) => { const [a, b] = corner(i + p, q ? r1 : r0); return on(cx + a, cs + b, q ? out1 : out0, cx, cs); }), look(i))[0]);
}
/** The way from the middle of a cell to the middle of its side i. */
const side = (i: number, s: number, sign = 1): [number, number, number] => { const a = ((i + 0.5) * Math.PI) / 3, { along } = lie(s); return [Math.cos(a) * sign, along[1] * Math.sin(a) * sign, along[2] * Math.sin(a) * sign]; };

export default function novza(k: StationKit) {
  const room = k.room([-HALF, BED, -8.95], [HALF, TOP, 8.95], { step: STEP, heart: [4.8, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  /** What goes along the whole hall: five bays, and the three metres that are left at either end. */
  const along = (look: THREE.Material, make: (x0: number, x1: number) => THREE.BufferGeometry[], css: string) => { k.add('bay', look, make(-STEP / 2, STEP / 2), css); for (const s of [1, -1]) k.add('hall', look, make(s > 0 ? 48 : -HALF, s > 0 ? HALF : -48), css); };

  // The floor: grey granite, and on it a long ring of red between every two benches, its ends stepped and notched.
  const floor = k.skin('Stone', {
    rough: 0.16, mirror: true, code: `
    float d = abs(mod(place.x + 9.6, 19.2) - 9.6), v = abs(place.z), row = floor(place.x / 0.4923077), n_ = floor(d / 0.4923077), soft = max(point, 0.002);
    vec2 red = n_ < 4.0 ? vec2(9.0) : n_ < 5.0 ? vec2(0.7, 1.4) : n_ < 6.0 ? vec2(-1.0, 2.2) : n_ < 7.0 ? vec2(-1.0, 3.0) : n_ < 8.0 ? vec2(0.72, 3.0) : vec2(1.5, 3.0);
    float warm = smoothstep(-soft, soft, v - red.x) * (1.0 - smoothstep(-soft, soft, v - red.y));
    // Slabs lie across the hall; where the colour changes there is a joint, between them rows are shifted anyhow.
    bool edge_ = v > 4.05;
    float long_ = edge_ ? 0.95 : 0.75, aside = v < 1.5 && n_ > 7.0 || v > 3.0 ? floor(dice(vec2(row, 3.0)) * 4.0) * 0.25 : 0.0, rows = edge_ ? 0.9846154 : 0.4923077;
    row = floor(place.x / rows);
    vec2 cell = vec2(place.z / long_ + aside, row), id = floor(cell), at = vec2(fract(cell.x) * long_, place.x - row * rows), from = min(at, vec2(long_, rows) - at);
    float line = max(max(seam(from.x, 0.002), seam(from.y, 0.002)), seam(abs(v - 4.05), 0.004));
    tint = mix(vec3(0.165, 0.185, 0.175), vec3(0.235, 0.255, 0.24), dice(id));
    tint = mix(tint, mix(vec3(0.235, 0.128, 0.092), vec3(0.30, 0.172, 0.128), dice(id + 4.0)), warm) * (0.95 + 0.1 * dice(id + 9.0)) * mix(1.0, granite(quarry(at, id)), 0.8);
    tint = mix(tint, tint * vec3(1.08, 1.0, 0.86), edge_ ? 1.0 : 0.0);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    rough = mix(0.15, 0.24, grains(place.xz, 0.19).g) + (edge_ ? 0.16 : 0.0);
    tint *= 1.0 - 0.42 * line;
    gloss *= 1.0 - line;
    // One cover of cast iron, in the first ring.
    vec2 q = place.xz - vec2(-34.25, 1.42); float far = length(q), iron = 1.0 - smoothstep(0.27 - soft, 0.27 + soft, far);
    float cast_ = max(smoothstep(0.225, 0.232, far), step(0.5, fract(q.x * 22.0)) * step(0.5, fract(q.y * 22.0)));
    tint = mix(tint, vec3(0.05, 0.052, 0.055) * mix(0.55, 1.5, cast_), iron); rough = mix(rough, 0.5, iron);
    float yellow = smoothstep(4.415 - soft, 4.415 + soft, v) * (1.0 - smoothstep(4.505 - soft, 4.505 + soft, v));
    tint = mix(tint, vec3(0.70, 0.43, 0.045) * (0.8 + 0.3 * grains(place.xz, 1.3).a), yellow); rough = mix(rough, 0.5, yellow);`,
  });
  along(floor, (x0, x1) => { const fx = lines(x0, x1, 0.8), fz = lines(EDGE, -EDGE, 0.8); return [net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0])]; }, '#ffffff');
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, STEP);
  for (const s of [1, -1]) tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, HALF - 48, 'hall', s * (48 + HALF) / 2);

  walls(k, both, along);
  vault(k, along, both);

  // Posters hang under the belt.
  const posters: [x: number, s: 1 | -1][] = [[-42.75, -1], [-36.5, -1], [-23.55, -1], [-17.3, -1], [-4.35, -1], [1.95, -1], [14.85, -1], [21.1, -1], [34.05, -1], [40.3, -1], [-41.9, 1], [-28.1, 1], [-22.9, 1], [-3.7, 1], [4.6, 1], [15.5, 1], [23.8, 1], [34.7, 1]];
  posters.forEach(([x, s], i) => poster(k, i * 5 + (s > 0 ? 2 : 0), g => (s > 0 ? g.rotateY(Math.PI) : g).translate(x, 0.43, s * (WALL - 0.03))));
  for (const x of [-STEP, 0, STEP]) bench(k, x);
  // Names in white light on both walls, under the belt the yellow plates that ask to keep away from the edge.
  const signs = signsOf(k), tray = k.once('tray', 'Metal', { rough: 0.5, metal: 0.4 });
  for (const s of [1, -1] as const) for (let i = -2; i <= 2; i++) {
    const x = i * STEP - 3.6, turn = (g: THREE.BufferGeometry) => (s > 0 ? g.rotateY(Math.PI) : g);
    k.add('hall', tray, block([x - 0.67, 1.72, s > 0 ? OVER - 0.13 : -OVER], [x + 0.67, 1.995, s > 0 ? OVER : 0.13 - OVER], { fine: 1.4 }), '#232a4a');
    k.add('hall', signs.look, turn(signs.face('name', 1.32, 0.255, 300, (c, { stops, here }, w, h) => { c.fillStyle = '#fbfcff'; c.fillRect(0, 0, w, h); write(c, stops[here].uz.toUpperCase().split('').join('\u200a'), w / 2, h * 0.53, 0.21, '#4a4fb0', { align: 'center', wide: w - 0.22, weight: 400 }); })).translate(x, 1.857, s * (OVER - 0.134)), '#ffffff');
    notice(k, x + 1.9, s, { wall: WALL, y: 0.79 });
  }

  // The ends: brown marble, stairs, and upstairs a vault as white as the one here is grey.
  const grey = `tint *= vec3(0.80, 0.77, 0.71) * (0.8 + 0.4 * grains(vec2(uv.x * 1.3, uv.y * 0.6), 0.5).g);`, stairs = 3;
  for (const end of [1, -1] as const) {
    const stone = k.skin('Stone', { rough: 0.4, code: slabs({ size: [0.6, 0.9], shift: 0.5, kind: 'marble', drawn: 0.5, vary: 0.12, seam: 0.003, dark: 0.55 }) + grey + `gloss *= 1.0 - smoothstep(${HALF + 0.1}, ${HALF + 0.3}, abs(place.x));` });
    const wide = 6.2, upper = finish(k, room, { end, half: HALF, stairs, top: TOP - 0.6, wall: 9.1, track: TRACK, door: 3.5, lit: 18, exits: end > 0 ? [3, 4] : [1, 2], floor: 5.9, long: 27, wide, high: 4.5, looks: { end: stone } }, {
      line: false,
      stone: r => k.skin('Stone', { rough: 0.3, code: slabs({ size: [0.6, 0.9], shift: 0.5, kind: 'marble', drawn: 0.5, vary: 0.12, seam: 0.003, dark: 0.55 }) + grey + 'gloss *= smoothstep(5.4, 5.9, place.y);' }, r),
      floor: r => k.skin('Stone', { rough: 0.15, mirror: true, code: slabs({ size: [0.75, 0.4923], shift: 'wild', kind: 'granite', seam: 0.003, vary: 0.12 }) + 'tint *= vec3(1.9, 2.0, 1.9);' }, r),
    });
    lobby(k, upper, end);
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT, half: HALF };
}

type Put = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css?: string) => unknown;
type Along = (look: THREE.Material, make: (x0: number, x1: number) => THREE.BufferGeometry[], css: string) => void;

/** Both walls from the bed of the tracks to the foot of the vault. */
function walls(k: StationKit, both: Put, along: Along) {
  // Marble of the colour of sand and of tea roses, in rows; over the belt the slabs stand upright.
  const TONES = 'mix(mix(vec3(0.60, 0.465, 0.30), vec3(0.53, 0.385, 0.265), smoothstep(0.25, 0.75, dice(id + 2.0))), vec3(0.47, 0.43, 0.35), smoothstep(0.55, 0.95, dice(id + 5.0)))', MARBLE = `
    float way = dice(id + 3.0) * 3.1416; vec2 run = vec2(cos(way) * at.x + sin(way) * at.y, cos(way) * at.y - sin(way) * at.x) + dice(id) * 9.0;
    tint *= ${TONES} * (0.68 + 0.64 * grains(vec2(run.x * 1.5, run.y * 0.3), 0.5).g) * mix(1.0, marble(quarry(at, id)), 0.35) * (0.9 + 0.2 * dice(id + 9.0));
    lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 4.0) - 0.5)) * 0.008;
    float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
    tint *= 1.0 - 0.5 * line; gloss *= 1.0 - line;`;
  const rows = k.skin('Stone', { rough: 0.3, code: `
    float row = floor((place.y - ${PLINTH.toFixed(2)}) / 0.5083), on = place.x + dice(vec2(row, sign(place.z))) * 1.9, pair = 1.9, first = 0.65 + 0.6 * dice(vec2(floor(on / pair), row)), in_ = mod(on, pair), second = step(first, in_);
    vec2 id = vec2(floor(on / pair) * 2.0 + second, row + sign(place.z) * 40.0), at = vec2(in_ - second * first, place.y - ${PLINTH.toFixed(2)} - row * 0.5083), full = vec2(mix(first, pair - first, second), 0.5083), from = min(at, full - at);${MARBLE}` });
  const upright = k.skin('Stone', { rough: 0.3, code: `
    float cell = floor(place.x / 0.4571), high_ = step(${CAP.toFixed(3)}, place.y); vec2 id = vec2(cell + high_ * 400.0, sign(place.z) * 7.0), at = vec2(place.x - cell * 0.4571, uv.y), from = vec2(min(at.x, 0.4571 - at.x), 1.0);${MARBLE} tint *= vec3(0.94, 1.0, 1.06);` });
  const granite = k.skin('Stone', { rough: 0.2, code: slabs({ size: [0.9, 0.9], kind: 'granite', drawn: 0.6, vary: 0.2, lean: 0.006, seam: 0.005, dark: 1.9 }) }), dark = k.skin('Plaster', { rough: 0.95, shine: 0.01 }), brown = k.skin('Stone', { rough: 0.35, code: 'tint *= 0.75 + 0.5 * grains(vec2(uv.x * 2.0, uv.y * 0.4), 0.6).g;' });
  const wall = (look: THREE.Material, profile: Point[], css: string, fine = 0.5) => along(look, (x0, x1) => { const g = sheet(profile, lines(x0, x1, 0.8), { fine, crease: 20 }); return [...g, ...across(g)]; }, css);
  wall(upright, [[lie(LAST, -0.02).z + 0.02, FOOT], [OVER + 0.03, CAP], [OVER, CAP], [OVER, HIGH + 0.025]], '#ffffff', 0.3);
  wall(dark, [[OVER, HIGH + 0.025], [OVER + 0.05, HIGH + 0.02], [OVER + 0.05, LOW - 0.015], [WALL, LOW - 0.015]], '#1a1613');
  wall(rows, [[WALL, LOW - 0.015], [WALL, PLINTH]], '#ffffff', 0.5);
  wall(granite, [[WALL, PLINTH], [WALL - 0.02, PLINTH], [WALL - 0.02, -1.27]], '#1b1b1d', 0.45);

  // The belt: blocks of brown stone side by side, on each of them a plate with a slit and a waisted post with two rings, as if turned.
  const PITCH = STEP / 51, carved = k.skin('Stone', { rough: 0.55, shine: 0.03, code: `
    float cell = floor(place.x / ${PITCH.toFixed(7)} + 0.0005); vec2 id = vec2(cell, sign(place.z));
    tint *= mix(vec3(1.0, 0.95, 0.88), vec3(0.84, 0.83, 0.82), dice(id)) * (0.84 + 0.34 * grains(place.xy, 0.9).g) * (dice(id + 6.0) > 0.95 ? vec3(1.15, 0.78, 0.62) : vec3(1.0));
    // The slit: one foot of the plate stands back from its head.
    float slit = step(uv.x, 0.9) * smoothstep(0.0, 0.006, uv.x - 0.075) * smoothstep(0.008, 0.004, abs(uv.y - 1.368));
    // Thin grooves that follow the post.
    float groove = step(0.9, uv.x) * smoothstep(0.006, 0.002, abs(abs(uv.x - 1.0) - abs(uv.y - 1.335) * 0.3));
    tint *= (1.0 - 0.8 * slit) * (1.0 - 0.45 * groove); gloss *= 1.0 - slit;` });
  const put = (z: number, x0: number) => belt(x0, z, OVER + 0.05);
  for (let i = -26; i <= 24; i++) if (i !== -1 && i !== 0) both('bay', carved, put(BELT, i * PITCH), '#8b7f70');
  for (const end of [1, -1]) for (let i = 0; i < 8; i++) both('hall', carved, put(BELT, end > 0 ? 48 + i * PITCH : -HALF + 0.02 + i * PITCH), '#8b7f70');

  // Under the arcs a pilaster comes out of the wall: two blocks of the belt go round it, a wedge holds it from below.
  const H = PITCH;
  both('bay', upright, [...block([-H, HIGH + 0.025, FRONT], [H, 1.9, OVER], { bare: 'x-x+z+y-y+', fine: 0.3 }), ...block([-H, 1.935, FRONT - 0.005], [H, FOOT, OVER], { bare: 'x-x+z+y-', fine: 0.3 })]);
  both('bay', brown, [...block([-H, HIGH + 0.025, FRONT], [H, FOOT, lie(LAST).z], { bare: 'z-z+y-y+', fine: 0.3 }), ...block([-H - 0.03, 1.9, FRONT - 0.03], [H + 0.03, 1.935, OVER], { bare: 'z+', fine: 0.5 })], '#5d4a38');
  both('bay', dark, block([-H + 0.02, LOW - 0.015, FRONT + 0.03], [H - 0.02, HIGH + 0.025, OVER], { bare: 'z+x-x+', fine: 0.5 }), '#1a1613');
  both('bay', carved, [-H, 0].flatMap(x => belt(x, BELT - 0.19, FRONT + 0.03)), '#8b7f70');
  for (const s of [1, -1]) both('bay', brown, toward(net(2, 2, (i, j) => [s * H, LOW + ((HIGH - LOW) * j) / 2, BELT - 0.19 + i * 0.13, i * 0.13, j * 0.17]), [s, 0, 0]), '#4b3d30');
  const wedge: Point[] = [[FRONT, LOW - 0.015], [WALL - 0.055, 0.72]];
  both('bay', rows, toward(net(1, 2, (i, j) => { const t = j / 2; return [(i * 2 - 1) * (H - 0.01), wedge[0][1] + (wedge[1][1] - wedge[0][1]) * t, wedge[0][0] + (wedge[1][0] - wedge[0][0]) * t, i, t]; }), [0, -0.3, -1]));
  for (const s of [1, -1]) both('bay', brown, toward(net(1, 2, (i, j) => { const t = j / 2, z = wedge[0][0] + (wedge[1][0] - wedge[0][0]) * t; return [s * (H - 0.01), wedge[0][1] + (wedge[1][1] - wedge[0][1]) * t, i ? WALL : z, i * 0.2, t * 0.4]; }), [s, 0, 0]), '#4b3d30');
  both('bay', brown, block([-H - 0.03, 0.67, WALL - 0.06], [H + 0.03, 0.72, WALL], { bare: 'z+', fine: 0.5 }), '#6f5138');

  // Half-way between two pilasters a slab of brown stone goes from the belt to the foot.
  for (const s of [1, -1]) both('bay', brown, [net(1, 3, (i, j) => [s * (STEP / 2 - (i ? 0.45 : 0)), PLINTH + ((LOW - 0.015 - PLINTH) * j) / 3, WALL - 0.02, i * 0.45, j * 0.5])].flatMap(g => toward(g, [0, 0, -1])), '#6a563d');
  for (const s of [1, -1]) both('bay', brown, toward(net(1, 3, (i, j) => [s * (STEP / 2 - 0.45), PLINTH + ((LOW - 0.015 - PLINTH) * j) / 3, WALL - 0.02 + i * 0.02, i, j]), [-s, 0, 0]), '#3d3226');
}
/** One block of the belt: it begins at x0, its face at z, the dark behind it at `back`. */
function belt(x0: number, z: number, back: number) {
  const shapes: THREE.BufferGeometry[] = [], [a, b] = [x0 + 0.012, x0 + 0.212], c = x0 + 0.282, waist = 1.335;
  const face = (p: [number, number][], at: number, u: number) => toward(net(1, 1, (i, j) => { const [x, y] = p[j * 2 + i]; return [x, y, at, x - u, y]; }), [0, 0, -1])[0];
  const cheek = (p: [number, number], q: [number, number], at: number, way: number, u: number) => toward(net(1, 1, (i, j) => { const [x, y] = j ? q : p; return [x, y, i ? back : at, u + i * 0.02, y]; }), [way, 0, 0])[0];
  shapes.push(face([[a, LOW], [b, LOW], [a, waist], [b, waist]], z, x0), face([[a, waist], [b, waist], [a, HIGH], [b + 0.008, HIGH]], z, x0), cheek([a, LOW], [a, HIGH], z, -1, 0.02), cheek([b, LOW], [b, HIGH], z, 1, 0.02));
  shapes.push(toward(net(1, 1, (i, j) => [i ? b : a, HIGH, j ? back : z, 0.02, 1.2]), [0, 1, 0])[0]);
  shapes.push(toward(net(1, 1, (i, j) => [i ? c + 0.07 : b, j ? HIGH : LOW, z + 0.05, 0.03 + i * 0.03, 1.2 + j * 0.3]), [0, 0, -1])[0]);
  // The post, a thumb behind the plate.
  const d = z + 0.022;
  shapes.push(face([[c - 0.066, LOW], [c + 0.066, LOW], [c - 0.02, waist], [c + 0.02, waist]], d, c - 1), face([[c - 0.02, waist], [c + 0.02, waist], [c - 0.062, HIGH], [c + 0.062, HIGH]], d, c - 1));
  for (const s of [1, -1]) shapes.push(cheek([c + s * 0.066, LOW], [c + s * 0.02, waist], d, s, 0.96), cheek([c + s * 0.02, waist], [c + s * 0.062, HIGH], d, s, 0.96));
  for (const y of [waist - 0.022, waist + 0.006]) shapes.push(face([[c - 0.048, y], [c + 0.048, y], [c - 0.048, y + 0.014], [c + 0.048, y + 0.014]], z + 0.006, c - 3));
  return shapes;
}

/** The vault, two groups of cells under it in every bay, and the arcs that go down from them in its middle. */
function vault(k: StationKit, along: Along, both: Put) {
  const plaster = k.skin('Plaster', { rough: 0.45, shine: 0.04, code: 'vec4 g = grains(uv, 0.16); tint *= 0.92 + 0.1 * g.g + 0.05 * g.a; tint *= mix(vec3(1.0), vec3(0.94, 0.91, 0.87), smoothstep(8.6, 10.2, abs(uv.y)) * 0.7);' });
  const cells = [-2, -1, 0, 1, 2].flatMap(r => Array.from({ length: 5 - Math.abs(r) }, (_, i) => ({ r, x: r * ROW, s: (i - (4 - Math.abs(r)) / 2) * NEXT }))), groups = [-1, 1].map(s => s * STEP / 4);
  const within = (x: number, s: number) => Math.abs(x) < (COUNT * STEP) / 2 && groups.some(g => cells.some(c => { const [p, q] = [Math.abs(((x - g - c.x + 1.5 * STEP) % STEP) - STEP / 2), Math.abs(s - c.s)]; return q < NEXT / 2 - 1e-4 && p * (Math.sqrt(3) / 2) + q / 2 < NEXT / 2 - 1e-4; }));
  along(plaster, (x0, x1) => [shell(x0, x1, within)], '#c4c1bd');

  // Bars of bronze hang under the glass, a hand below it: light comes out between them.
  const bronze = k.skin('Metal', { rough: 0.36, metal: 0.72, code: `
    float turn = floor(atan(uv.y, uv.x) / 1.0472), a = (turn + 0.5) * 1.0472; vec2 q = vec2(dot(uv, vec2(cos(a), sin(a))), dot(uv, vec2(-sin(a), cos(a))));
    // Sleeves where pieces meet, one in the middle of a bar and two by its corners.
    float sleeve = min(abs(q.y), abs(abs(q.y) - 0.4)), cut = smoothstep(0.045, 0.041, sleeve);
    tint *= (0.9 + 0.2 * grains(uv, 0.6).g) * (1.0 + 0.16 * cut) * (1.0 - 0.45 * seam(abs(sleeve - 0.043), 0.004)); rough -= 0.08 * cut;` });
  const trim = k.skin('Metal', { rough: 0.6, metal: 0.2, code: 'tint *= 0.8 + 0.35 * grains(uv, 0.8).g;' });
  const glass = k.skin('Glow', { rough: 0.35, glow: 3.4, code: `
    float r = length(uv), a = mod(atan(uv.y, uv.x), 1.0472) - 0.5236, x_ = cos(a) * r, y_ = sin(a) * r, soft = max(point * 0.8, 0.003);
    // Six panes with round corners: how far a place lies within its own one.
    vec2 in_ = vec2(0.752 - x_, x_ * 0.5 - abs(y_) * 0.866 - 0.009); float deep = min(in_.x, in_.y), turn = 0.05 - length(max(vec2(0.05) - in_, 0.0)); if (in_.x < 0.05 && in_.y < 0.05) deep = turn;
    float pane = smoothstep(-soft, soft, deep), which = floor(atan(uv.y, uv.x) / 1.0472);
    // Two lamps stand behind each pane, their light is softer between them and by the edges.
    float lamp = exp(-dot(vec2(x_ - 0.47, abs(y_) - 0.13), vec2(x_ - 0.47, abs(y_) - 0.13)) * 16.0);
    glow *= pane * (0.21 + 0.33 * lamp) * mix(0.72, 1.0, smoothstep(0.0, 0.08, deep)) * (0.9 + 0.2 * dice(vec2(which, floor(place.x / 1.6) + floor(place.z))));
    float hub = smoothstep(0.072 + soft, 0.072 - soft, max(abs(uv.y), abs(uv.x) * 0.866 + abs(uv.y) * 0.5)); glow *= 1.0 - hub;
    tint = mix(vec3(0.05, 0.043, 0.035), tint, max(pane - hub, 0.0));` });
  const carved = shared(art('novza', 'ganch')), ganch = k.skin('Relief', { rough: 0.7, shine: 0.03, pictures: { ganch: carved }, code: `vec2 at = uv / ${GANCH.toFixed(1)} + 0.5; carve(ganch, at, dx / ${GANCH.toFixed(1)}, dy / ${GANCH.toFixed(1)}, 1.25, n, shade); tint *= 0.72 + 0.34 * textureGrad(ganch, at, dx / ${GANCH.toFixed(1)}, dy / ${GANCH.toFixed(1)}).a;` });
  const mid = (cs: number) => lie(cs).inwards, edge = A - BAR.half / Math.cos(Math.PI / 6), shapes: Record<'bars' | 'trim' | 'glass' | 'ganch', THREE.BufferGeometry[]> = { bars: [], trim: [], glass: [], ganch: [] };
  /** Corners of the outline of a group, each with the ways out of the two sides that meet there. */
  const rim = new Map<string, { at: [number, number]; out: [number, number] }>(), key = (x: number, s: number) => `${Math.round(x * 500)} ${Math.round(s * 500)}`, outline: [string, string, number, number][] = [];
  for (const c of cells) {
    shapes.bars.push(...round(c.x, c.s, A, BAR.out, edge, BAR.out, () => mid(c.s)), ...round(c.x, c.s, edge, BAR.out, edge, BAR.out - BAR.deep, i => side(i, c.s, -1)));
    const middle = !c.r && !c.s, pane = (r: number, out: number) => facing(net(6, 2, (i, j) => { const [x, s] = corner(i, r * (1 - j / 2)); return on(c.x + x, c.s + s, out, c.x, c.s); }, () => mid(c.s)));
    if (middle) shapes.ganch.push(pane(A, 0)); else { shapes.glass.push(pane(GLASS, 0)); shapes.trim.push(...round(c.x, c.s, A, 0.004, GLASS, 0.004, () => mid(c.s))); }
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) * Math.PI) / 3, way: [number, number] = [Math.cos(a), Math.sin(a)];
      if (cells.some(o => Math.hypot(o.x - c.x - way[0] * NEXT, o.s - c.s - way[1] * NEXT) < 0.01)) continue;
      const ends = [i, i + 1].map(n => { const [x, s] = corner(n, A), at: [number, number] = [c.x + x, c.s + s], id = key(...at), have = rim.get(id) ?? { at, out: [0, 0] as [number, number] }; rim.set(id, { at, out: [have.out[0] + way[0], have.out[1] + way[1]] }); return id; });
      outline.push([ends[0], ends[1], a, c.s]);
    }
  }
  const off = (id: string): [number, number] => { const { at, out } = rim.get(id)!, far = Math.hypot(...out), t = BAR.half / Math.cos(Math.PI / 6) / far; return [at[0] + out[0] * t, at[1] + out[1] * t]; };
  for (const [p, q, a, cs] of outline) {
    const [w, t] = [[p, q].map(id => rim.get(id)!.at), [p, q].map(off)], { along: up } = lie(cs), way: [number, number, number] = [Math.cos(a), up[1] * Math.sin(a), up[2] * Math.sin(a)], uv = (n: number, far: number): [number, number] => [Math.cos(a) * far - Math.sin(a) * (n - 0.5) * A, Math.sin(a) * far + Math.cos(a) * (n - 0.5) * A];
    shapes.bars.push(...toward(net(1, 1, (i, j) => { const [x, s] = (j ? t : w)[i]; return [...on(x, s, BAR.out).slice(0, 3), ...uv(i, 0.93 + j * 0.07)] as Spot; }), mid(cs)), ...toward(net(1, 1, (i, j) => { const [x, s] = t[i]; return [...on(x, s, BAR.out - j * BAR.deep).slice(0, 3), ...uv(i, 1 + j * 0.05)] as Spot; }), way));
  }
  const looks = { bars: [bronze, '#8d7146'], trim: [trim, '#857d72'], glass: [glass, '#f4f6ff'], ganch: [ganch, '#cbc3b4'] } as const;
  for (const part of ['bars', 'trim', 'glass', 'ganch'] as const) for (const g of groups) k.add('bay', looks[part][0], shapes[part].map(s => s.clone().translate(g, 0, 0)), looks[part][1]);

  // In the middle of a bay four arcs come down on each side: the inner ones to an insert of carved ganch, the outer ones past it to the wall.
  const soft = (points: [number, number][], n: number): [number, number][] => new THREE.CatmullRomCurve3(points.map(([x, s]) => new THREE.Vector3(x, s, 0)), false, 'centripetal').getPoints(n).map(p => [p.x, p.y]);
  // They lie on the vault below and leave it on the way to the bars.
  const lift = (s: number) => 0.065 + (BAR.out - 0.065) * Math.max(0, Math.min(1, (7.6 - s) / 3.2)), WIDTH = 0.125;
  const arc = (path: [number, number][]) => {
    const n = path.length - 1, way = (i: number): [number, number] => { const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(n, i + 1)]], far = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / far, (b[1] - a[1]) / far]; };
    const runs = path.reduce((all, [x, s], i) => [...all, i ? all[i - 1] + Math.hypot(x - path[i - 1][0], s - path[i - 1][1]) : 0], [] as number[]), at = (i: number, e: number): [number, number] => { const [dx, ds] = way(i); return [path[i][0] - ds * e * (WIDTH / 2), path[i][1] + dx * e * (WIDTH / 2)]; };
    return [
      facing(net(n, 1, (i, j) => { const [x, s] = at(i, j * 2 - 1); return [...on(x, s, lift(s)).slice(0, 3), runs[i], j * WIDTH] as Spot; }, i => lie(path[i][1]).inwards)),
      ...[1, -1].map(e => facing(net(n, 1, (i, j) => { const [x, s] = at(i, e); return [...on(x, s, lift(s) - j * 0.05).slice(0, 3), runs[i], j * 0.05] as Spot; }, i => { const [dx, ds] = way(i), { along: up } = lie(path[i][1]); return [-ds * e, up[1] * dx * e, up[2] * dx * e]; }))),
    ];
  };
  const strips = k.skin('Metal', { rough: 0.5, metal: 0.35, code: 'tint *= (0.8 + 0.35 * grains(uv, 0.7).g) * (1.0 - 0.4 * seam(abs(fract(uv.x / 1.3) - 0.5) * 1.3, 0.005));' });
  const quarter = [
    ...arc(soft([[0.995, LAST - 0.06], [1.84, 9], [2.51, 8], [3.155, 7], [3.75, 6], [4.11, 5.2], [STEP / 4 - A / 2, NEXT * 2.5]], 14)),
    ...arc(soft([[A / 2 + 0.01, INSERT - NEXT / 2 - 0.02], [1.4, 6.3], [2.03, 5.3], [2.46, 4.4], [STEP / 4 - ROW - A / 2, NEXT * 2]], 10)),
    ...arc([[A / 2 + 0.01, INSERT + NEXT / 2 - 0.02], [0.8, (INSERT + NEXT / 2 + LAST - 0.06) / 2], [0.995, LAST - 0.06]]),
  ];
  both('bay', strips, [...quarter, ...beyond(quarter)], '#54432f');
  const ro = A + 0.055, ri = A - 0.105;
  both('bay', strips, [...round(0, INSERT, ro, 0.085, ri, 0.085, () => mid(INSERT)), ...round(0, INSERT, ri, 0.085, ri, 0.01, i => side(i, INSERT, -1)), ...round(0, INSERT, ro, 0.085, ro, -0.02, i => side(i, INSERT))], '#54432f');
  const thicket = k.skin('Relief', { rough: 0.75, shine: 0.03, pictures: { thicket: shared(art('novza', 'thicket')) }, code: 'carve(thicket, uv, dx, dy, 1.3, n, shade); tint *= 0.5 + 1.1 * textureGrad(thicket, uv, dx, dy).a;' });
  both('bay', thicket, facing(net(6, 2, (i, j) => { const [x, s] = corner(i, ri * (1 - j / 2)); return on(x, INSERT + s, 0.014, 0, INSERT); }, () => mid(INSERT))), '#efe9dc');
}
/** The vault in triangles that lie on the same honeycomb as the cells, without those that a cell covers. */
function shell(x0: number, x1: number, covered: (x: number, s: number) => boolean) {
  const [step, high] = [A / 2, (A * Math.sqrt(3)) / 4], rows = Math.ceil(LAST / high), [p, n, uv, index]: number[][] = [[], [], [], []], known = new Map<string, number>();
  const end = Math.abs(x1) > 50 || Math.abs(x0) > 50, spot = (x: number, s: number) => {
    const at = [end ? Math.max(x0 < -50 ? x0 : -Infinity, Math.min(x1 > 50 ? x1 : Infinity, x)) : x, Math.max(-LAST, Math.min(LAST, s))], id = at.map(v => v.toFixed(4)).join(' ');
    if (!known.has(id)) { const { y, z, inwards } = lie(at[1], -0.008); known.set(id, p.length / 3); p.push(at[0], y, z); n.push(...inwards); uv.push(...at); }
    return known.get(id)!;
  };
  for (let m = -rows; m < rows; m++) for (let i = Math.floor(x0 / step) - 2; i <= x1 / step + 2; i++) for (const up of [0, 1]) {
    // Every second row is moved by half a step; between two rows triangles stand on their foot and on their head by turns.
    const [lower, upper] = [m, m + 1].map(r => (((r % 2) + 2) % 2 ? 0.5 : 0)), three: [number, number][] = up ? [[i + lower, m], [i + 1 + lower, m], [i + lower + 0.5, m + 1]] : [[i + upper, m + 1], [i + 1 + upper, m + 1], [i + upper + 0.5, m]], [cx, cs] = [0, 1].map(a => three.reduce((sum, v) => sum + v[a], 0) / 3);
    const last = three.every(v => v[0] * step >= x1) || three.every(v => v[0] * step <= x0);
    if ((x0 < -50 ? last : cx * step < x0 - 1e-6) || (x1 > 50 ? last : cx * step >= x1 - 1e-6) || covered(cx * step, cs * high)) continue;
    const ids = three.map(([x, r]) => spot(x * step, r * high));
    if (new Set(ids).size === 3) index.push(...ids);
  }
  return facing(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index));
}

/** A bench with six corners, like the cells: a foot of black stone, a seat of marble and wood, a tapering back, and a lit mast that grows out of it. */
function bench(k: StationKit, x: number) {
  const marble = k.once('bench stone', 'Stone', { rough: 0.25, code: 'tint *= (0.7 + 0.5 * grains(uv * vec2(0.6, 1.6), 0.9).g) * marble(uv * 1.4);' }), black = k.once('bench foot', 'Stone', { rough: 0.15 }), wood = k.once('bench top', 'Stone', { rough: 0.28, code: 'tint *= 0.7 + 0.5 * grains(uv * vec2(0.35, 2.6), 1.6).g;' });
  const plate = (r0: number, r1: number, y: number, up: number) => toward(net(6, 1, (i, j) => { const [a, b] = ring(j ? r1 : r0, 6)[i]; return [x + a, y, b, a, b]; }), [0, up, 0]), drum = (r: number, y0: number, y1: number, r1 = r) => column(ring(r, 6), [[y0], [y1, r1 / r]], { crease: 10, fine: 0.5 }).translate(x, 0, 0);
  k.add('hall', black, drum(0.52, 0, 0.27), '#17181a');
  k.add('hall', marble, [drum(1.01, 0.27, 0.45), ...plate(0.52, 1.01, 0.27, -1)], '#b39a78');
  k.add('hall', wood, [drum(1.02, 0.45, 0.48), ...plate(0.46, 1.02, 0.48, 1), drum(0.48, 0.48, 1.05, 0.4)], '#85502a');
  k.add('hall', marble, plate(0, 0.4, 1.05, 1), '#c9bda6');
  k.post(x, 0, 1.75);
  mast(k, x, 1.05);
}

/** The hall upstairs: a low white vault from wall to wall, and at its end over the stairs the mosaic of stone. Only the mosaic and the curve of the vault are known from photographs. */
function lobby(k: StationKit, { room, put, x0, x1, floor, wide }: ReturnType<typeof finish>, end: 1 | -1) {
  const spring = 2.62, rise = 1.85, R = (wide * wide + rise * rise) / (2 * rise), high = (z: number) => floor + spring + rise - R + Math.sqrt(R * R - z * z), zs = lines(-wide, wide, 0.8);
  const white = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.95 + 0.08 * grains(uv, 0.4).g;' }, room), lamp = k.skin('Glow', { rough: 0.5, glow: 22 }, room), rim = k.skin('Metal', { rough: 0.45, metal: 0.45 }, room);
  put(white, sheet(zs.map((z): Point => [z, high(z)]), lines(x0, x1, 0.9), { fine: 1, crease: 60 }), '#e2e1de');
  // Plain lamps in two rows.
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) {
    const x = x0 + 1.6 + (i * (x1 - x0 - 3.2)) / 8, z = s * 2.6, y = high(2.75) - 0.06;
    put(lamp, block([x - 0.62, y, z - 0.17], [x + 0.62, y + 0.1, z + 0.17], { bare: 'y+', fine: 1.3 }), '#fff6e8');
    put(rim, block([x - 0.64, y + 0.1, z - 0.19], [x + 0.64, y + 0.13, z + 0.19], { bare: 'y-', fine: 1.3 }), '#8f7f63');
  }
  strip(k, { x: end * (x0 + 12), y: floor + 1.5, z: end * (wide - 0.002), turn: end > 0 ? Math.PI : 0 }, { wide: 9, high: 0.54 });
  const stones = k.skin('Stone', { rough: 0.2, pictures: { [HAMZA]: art('novza', HAMZA, '#7a5f48') }, code: `
    vec2 m = uv * vec2(${FIELD.wide.toFixed(1)}, ${FIELD.high.toFixed(1)}); vec4 p = textureGrad(${HAMZA}, uv, dx, dy), g = grains(m, 0.9), f = grains(m.yx * vec2(1.0, 1.7), 2.1);
    // Every stone has veins of its own, and lies a hair askew.
    float id = dice(floor(p.rg * 61.0) + floor(p.b * 37.0));
    tint = p.rgb * (0.74 + 0.5 * mix(g.g, f.g, id)) * (1.0 - 0.3 * g.b) + vec3(0.06) * smoothstep(0.55, 1.0, f.b) * step(0.5, id);
    // The panels it was brought in.
    vec2 q = abs(fract(m / vec2(0.62, 0.66)) - 0.5) * vec2(0.62, 0.66); float line = max(seam(0.31 - q.x, 0.002), seam(0.33 - q.y, 0.003));
    tint *= 1.0 - 0.55 * line; gloss *= 1.0 - line; lean += (across * (id - 0.5) + up * (dice(vec2(id, 3.0)) - 0.5)) * 0.012;` }, room);
  const z1 = wide - 0.02, across_ = lines(-z1, z1, 0.5);
  k.add('hall', stones, toward(net(across_.length - 1, 6, (i, j) => { const z = across_[i], y = floor + ((high(z) - 0.01 - floor) * j) / 6; return [end * (x0 + 0.03), y, z, 0.5 - (end * z) / FIELD.wide, (y - floor) / FIELD.high]; }), [end, 0, 0]), '#ffffff');
}
