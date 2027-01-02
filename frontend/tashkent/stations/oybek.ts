import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { bench, BED, tracks } from '../../../engine/metro/fittings.ts';
import { soft } from '../../../engine/metro/frieze.ts';
import { across, block, column, facing, framed, lines, net, type Point, ring, sheet, type StationKit, steps, toward } from '../../../engine/metro/kit.ts';
import { arrow, notice, signsOf, write } from '../../../engine/metro/signs.ts';
import { float, type Room, slabs, SUNK } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { PANEL, panelClay, STRIP } from './oybek-art.ts';
import { poster } from './posters.ts';

// Oybek, 1984. Architect F. Muzaffarova, ceramics by M. Mamajonov, two panels of chamotte over the stairs by the sculptor Ozad Khabibullin: shown
// here by reliefs of our own on the same subjects. Measured from five photographs solved together (tools/metro/solve.py), 1.45 points of error at
// a width of 1500; the step of the columns, 6 m, is the scale, and the squares of the floor come out square with it.
// Photographs looked at, none is in the repository:
// https://commons.wikimedia.org/wiki/File:Aybek.jpg: along the platform over the stairs down, CC0
// https://commons.wikimedia.org/wiki/File:Oybek_metro_stansiyasi.jpg: a column near by, the wall, the vaults, CC BY-SA 4.0
// https://commons.wikimedia.org/wiki/File:Oybek_metro_stansiyasidagi_barelyef.jpg: the stairs under the writer, CC BY-SA 4.0
// https://blog.danaejonesphotography.com/2026/03/metro-stations-of-tashkent-uzbekistan-new-tashkent/: across the hall, the railing, the ceramics
// https://uzbloknot.com/2021/02/05/tashkent-metro-a-repository-of-soviet-aesthetics/: both panels, by Boris Zhukovsky for hook.report
// http://uzbekistan85.blogspot.com/2016/02/metro-tashkenta-foto-stancii-2015.html: the stairs under the scenes of the novels

const STEP = 6, COUNT = 15, HALF = (STEP * COUNT) / 2;
/** Edge of the platform, middle of a row of columns, wall, middle of a track. */
const [EDGE, ROW, WALL, TRACK] = [5.05, 2.98, 8.33, 6.45];
/** Half a column, half of its ceramic strip, its black foot, where it meets the beam. */
const [THICK, HEAD, FOOT] = [0.33, 3.654, 0.097], HALF_STRIP = STRIP.wide / 2;
/** How far the hollow with the lamps round the head of a column goes up into the beam. */
const HOLLOW = 0.12;
/** The beam: its inner and outer lower edge; the lip that leans over the hall and hides the lamps. */
const BEAM = { inner: 2.425, outer: 3.58, lip: [2.109, 4.022] as Point };
/** The vault over the middle from its crown to its foot behind the lip: at the joints, which lie every three metres; between them it is a little higher. */
const VAULT: Point[] = [[0, 5.47], [0.46, 5.436], [0.97, 5.325], [1.48, 5.135], [1.86, 4.943], [2.09, 4.72], [2.25, 4.545], [2.36, 4.37], [2.46, 4.13]], RISE = 0.075;
/** Over the track: level from the beam, then round and down; it turns back a little before it meets the marble. */
const SIDE: Point[] = [[3.68, 4.4], [5.2, 4.4], [6.7, 4.395], [7.04, 4.363], [7.3, 4.29], [7.58, 4.178], [7.9, 3.94], [8.1, 3.71], [8.25, 3.48], [8.42, 3.14], [8.52, 2.83], [8.555, 2.56], [8.52, 2.35], [8.44, 2.2], [WALL, 2.129]];
/** Courses of the wall: the upper one, the dark one under it, the lower ones, the foot of steel. */
const [TOP, DARK, BODY, LOW] = [2.129, 1.65, 1.404, -0.52];
/** The stairs in the middle of the platform: from their first step to the wall at the far end; half their width, and with the kerb; its height. Down there the passage is wider and ends at a door. */
const WELL = { from: 19.455, to: 12.84, open: 19.5, half: 1.04, out: 1.33, end: 12.55, kerb: 0.29, steps: 33, rise: 0.14, goes: 0.317, lintel: -0.49, wide: 2.35, door: 7.3 };
/** The passage from the hall to the stairs: half its width and its height, how far the wall with the panel lies behind the hall; the floor upstairs. */
const GATE = { half: 3.1, high: 3.78, deep: 3.4, floor: 4.5 };

/** Cream marble, yellow, rosy or almost white from slab to slab: `at` metres on a slab, `id` which one. */
const HONEY = `
vec3 honey(vec2 at, vec2 id) {
  float a = dice(id + 3.0), b = dice(id + 11.0);
  vec2 q = quarry(at, id);
  vec4 g = grains(q, 0.45), s = grains(vec2(at.y * 0.3 + at.x * 1.1, at.y * 1.1 - at.x * 0.3) * vec2(0.4, 1.3) + dice(id + 21.0) * 9.0, 0.55), c = grains(q.yx * vec2(1.0, 1.3) + 0.41, 0.9);
  vec3 tone = a < 0.4 ? vec3(0.71, 0.60, 0.42) : a < 0.7 ? vec3(0.77, 0.675, 0.505) : a < 0.9 ? vec3(0.71, 0.565, 0.40) : vec3(0.63, 0.515, 0.33);
  tone *= (1.0 + (b - 0.5) * 0.2) * (1.0 + (g.g - 0.5) * 0.34 + (s.g - 0.5) * 0.28 + (grains(q.yx, 1.9).a - 0.5) * 0.16);
  float rust = smoothstep(0.5, 0.9, s.g * 0.6 + g.g * 0.5) * step(0.5, dice(id + 8.0)), crack = smoothstep(0.25, 1.0, c.b) * step(0.45, dice(id + 15.0)), vein = smoothstep(0.5, 1.0, grains(q * vec2(1.3, 0.8) + 0.17, 1.3).b) * step(0.4, dice(id + 27.0));
  tone = mix(tone, vec3(0.42, 0.29, 0.14), rust * 0.32);
  return mix(tone * (1.0 - vec3(0.07, 0.09, 0.12) * crack), vec3(0.78, 0.73, 0.63), vein * 0.22);
}`;
/** Ceilings: paint that has been laid on many times. */
const PAINT = 'vec4 g = grains(uv, 0.33), f = grains(uv, 1.9); tint *= 0.965 + 0.04 * g.g + 0.03 * f.a; n += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.005;';
/** Shamot, before the picture of its slopes has come. */
const [WHITE, WARM, UNDER] = ['#dcdad4', '#e4e1da', '#c4bfb5'];

export default function oybek(k: StationKit) {
  const room = k.room([-HALF, BED, -WALL], [HALF, 5.2, WALL], { step: STEP, heart: [3, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-3, 3, 0.75, [0]);

  floor(k);
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL - 0.03 }, STEP);

  const marble = columns(k);

  // The ceiling: two beams on the columns, a vault in shallow waves between them, half a vault over each track.
  const white = k.skin('Plaster', { rough: 0.62, code: `${PAINT}
    // Where two pieces of the vault meet, a joint that has been filled more than once.
    float from = abs(mod(place.x + 1.5, 3.0) - 1.5), joint = seam(from, 0.007) * step(abs(own.x), 0.5) * step(4.05, place.y + step(3.7, abs(place.z)) * 1.9);
    tint *= 1.0 - 0.34 * joint * (0.35 + 0.65 * smoothstep(0.3, 0.6, grains(uv, 0.2).g));` });
  const under = k.skin('Plaster', { rough: 0.7, code: PAINT });
  const wave = (x: number, z: number) => RISE * Math.abs(Math.sin((x * Math.PI) / 3)) * (1 - (Math.abs(z) / 2.46) ** 3);
  // Every piece of the vault has two slopes of its own: the joints stay sharp.
  for (const from of [-3, 0]) {
    const vx = lines(from, from + 3, 0.375), half = [...soft(VAULT, false, 2), [2.47, 3.9] as Point], arc: Point[] = [...half.map(([z, y]): Point => [-z, y]).reverse(), ...half.slice(1)];
    let run = 0;
    const along = arc.map(([z, y], i) => (run += i ? Math.hypot(z - arc[i - 1][0], y - arc[i - 1][1]) : 0));
    k.add('bay', white, toward(net(vx.length - 1, arc.length - 1, (i, j) => [vx[i], arc[j][1] + wave(vx[i], arc[j][0]), arc[j][0], vx[i], along[j]]), [0, -1, 0]), WHITE);
  }
  // Behind the lip a trough with the lamps, dusty: a white one so near to them would shine in the few rays that meet it, and the vault would have spots; then the lip, the slope, the underside that lies in the shade.
  const [lz, ly] = BEAM.lip;
  both('bay', under, sheet([[2.47, 3.9], [2.46, 3.78], [2.4, 3.78], [lz + 0.03, ly + 0.012], [lz, ly]], xs, { fine: 0.4, crease: 20 }), '#7f7b72');
  both('bay', under, sheet([[lz, ly], [BEAM.inner, HEAD]], xs, { fine: 0.25 }), WARM);
  // The underside leaves out the heads of the columns with their lamps.
  both('bay', under, toward(framed([-3, 3], [BEAM.inner, BEAM.outer], [{ a: [-0.47, 0.47], b: [ROW - 0.47, ROW + 0.47] }], (x, z) => [x, HEAD, z], 0.6), [0, -1, 0]), UNDER);
  // Outside it ends in a low lip as well, and behind that lie the lamps of the vault over the track.
  both('bay', under, sheet([[BEAM.outer, HEAD], [3.66, 3.7], [3.7, 3.82], [3.68, 3.83], [3.57, 3.74], [3.55, 4.4]], xs, { fine: 0.35, crease: 20 }), WARM);
  both('bay', white, sheet([[3.55, 4.4], ...soft(SIDE, false, 2)], xs, { fine: 0.45, crease: 60 }), WHITE);
  // At the end of the hall a corner of each beam looks out over the opening of the stairs: closed from behind.
  for (const end of [1, -1]) both('hall', under, toward(net(2, 1, (i, j) => { const y = j ? GATE.high + 0.01 : HEAD, z = BEAM.inner - ((y - HEAD) * (BEAM.inner - lz)) / (ly - HEAD); return [end * (HALF + 0.004), y, z + ((GATE.half + 0.02 - z) * i) / 2, i, j]; }), [end, 0, 0]), UNDER);
  // The tubes lie so high that each is seen from a little beyond the crown of the vault: where the light of one ends, that of the other has begun.
  // Tubes in both troughs, over the hall the bright ones by the columns: every pair of columns has an arch of light over it.
  const hidden = k.skin('Glow', { rough: 1, glow: 74 }), round6 = ring(0.02, 6);
  const tube = (x0: number, x1: number, y: number, z: number) => sheet(round6.map(([a, b]): Point => [z + a, y + b]), lines(x0, x1, 0.45), { crease: 70 });
  const [BY, NEXT, FAR, TRACKS] = ['#fff4e8', '#6a645b', '#3d3a36', '#8b9096'];
  both('bay', hidden, tube(-0.93, 0.93, 3.905, 2.35), BY);
  both('bay', hidden, [...tube(-1.95, -1, 3.905, 2.35), ...tube(1, 1.95, 3.905, 2.35)], NEXT);
  both('bay', hidden, [...tube(-3, -2.02, 3.905, 2.35), ...tube(2.02, 3, 3.905, 2.35)], FAR);
  both('bay', hidden, tube(-3, 3, 3.862, 3.63), TRACKS);
  lamps(k);

  wall(k, xs);
  // The sheet of signs is filled row by row: the order in which they are hung is the one in which all of them find a place.
  posters(k);
  gates(k);
  well(k, marble);
  k.walk(-HALF, WELL.end, -EDGE, EDGE).walk(WELL.open, HALF, -EDGE, EDGE).walk(WELL.end, WELL.open, WELL.out, EDGE).walk(WELL.end, WELL.open, -EDGE, -WELL.out);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, THICK * 2 + 0.02);
  for (const x of [24.5, 31, 4, -4.5, -15, -27, -39]) bench(k, room, x, 0, 0, 1.6, '#6b4526');
  boards(k);
  for (const s of [1, -1] as const) for (const x of [-31.5, -7.5, 13.5, 34.5]) notice(k, x, s, { wall: WALL - 0.01, y: 1.37 });

  for (const end of [1, -1] as const) stairs(k, room, end);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** Grey granite; bands of black along both rows of columns and across from column to column, a black square under every column; in the middle of each bay squares within squares, but where the stairs go down. */
function floor(k: StationKit) {
  const stone = k.skin('Stone', {
    rough: 0.14, mirror: true, code: `
    float x = mod(place.x + 3.0, 6.0) - 3.0, side = sign(place.z), z = abs(place.z), row = z - ${float(ROW)}, mid = mod(place.x, 6.0) - 3.0, ring = max(abs(mid), z), hem = -1.0;
    // Where the stairs go down there are no squares, and along their kerb lies a narrow brown hem.
    if (place.x > ${float(WELL.end)} && place.x < ${float(WELL.open)}) { ring = 9.0; hem = min(z - 1.25, 1.55 - z); }
    float band = min(0.205 - abs(x), ${float(ROW)} - z), rail = 0.2 - abs(row), foot = 0.675 - max(abs(x), abs(row)), outer = min(1.51 - ring, ring - 1.11), inner = 0.59 - ring;
    float deep = max(max(max(band, rail), foot), max(outer, inner)), pale = min(1.11 - ring, ring - 0.59);
    // Which slab: its size, and how far from its corner one is. Each part is laid in its own way.
    vec2 size, at;
    float kind;
    if (foot > 0.0) { kind = 1.0; size = vec2(0.45); at = vec2(x, row) + 0.675; }
    else if (band > 0.0) { kind = 2.0; size = vec2(0.41, 0.6); at = vec2(x + 0.205, place.z); }
    else if (rail > 0.0) { kind = 3.0; size = vec2(0.6, 0.4); at = vec2(place.x, row + 0.2); }
    else if (hem > 0.0) { kind = 10.0; size = vec2(0.62, 0.3); at = vec2(place.x, z - 1.25); }
    else if (ring < 1.51) {
      float from = ring < 0.59 ? 0.0 : ring < 1.11 ? 0.59 : 1.11, wide = ring < 0.59 ? 0.395 : ring < 1.11 ? 0.52 : 0.4;
      bool lies = z > from;
      kind = (ring < 0.59 ? 4.0 : ring < 1.11 ? 5.0 : 6.0) + (lies ? 0.5 : 0.0) + side * 0.1 + sign(mid) * 0.05;
      size = ring < 0.59 ? vec2(0.395, 0.59) : vec2(0.56, wide);
      at = ring < 0.59 ? vec2(mid, place.z) + 0.59 : lies ? vec2(place.x, z - from) : vec2(place.z + 0.2, abs(mid) - from);
    } else if (z > 4.51) { kind = 7.0; size = vec2(1.1, 0.54); at = vec2(place.x, z - 4.51); }
    else if (row > 0.0) { kind = 8.0; size = vec2(0.72, 0.62); at = vec2(place.x + 0.3 * side, z - ${float(ROW + 0.2)}); }
    else { kind = 9.0; size = vec2(0.56, 0.5); at = vec2(place.z, place.x); }
    vec2 cell = floor(at / size);
    // Rows are laid anyhow.
    if (kind > 1.5) { at.x += dice(vec2(cell.y, kind)) * size.x; cell.x = floor(at.x / size.x); }
    vec2 id = cell + vec2(kind * 13.0, side * 5.0 + floor(place.x / 6.0) * 3.0), in_ = at - cell * size, from = min(in_, size - in_);
    float a = dice(id), b = dice(id + 31.7), c = dice(id + 77.1), black = smoothstep(-point * 0.7, point * 0.7, deep), beige = smoothstep(-point * 0.7, point * 0.7, pale), rim = smoothstep(4.51 - point, 4.51 + point, z);
    float speck = granite(quarry(in_, id)), near_ = 1.0 - smoothstep(0.008, 0.05, point);
    // White crystals as large as a nail lie about in the grey stone, in the black one grey clouds.
    vec4 big = grains(place.xz, 1.1), mist = grains(place.xz + 0.3, 0.9);
    vec3 light_ = mix(vec3(0.325, 0.33, 0.335), vec3(0.345, 0.325, 0.29), b) * (row > 0.2 ? vec3(0.73, 0.70, 0.64) : vec3(1.0)) * (0.1 + 0.9 * speck) * (1.0 + (smoothstep(0.84, 0.97, big.r) * 0.6 - smoothstep(0.2, 0.05, big.r) * 0.3 + smoothstep(0.7, 0.9, grains(place.xz, 2.1).a) * 0.35) * near_ + 0.16 * (mist.g - 0.5));
    light_ *= mix(vec3(1.0), vec3(0.62, 0.56, 0.47), smoothstep(-point * 0.7, point * 0.7, hem));
    vec3 warm = vec3(0.325, 0.295, 0.235) * (0.6 + 0.4 * speck) * (0.92 + 0.16 * mist.g), dark = vec3(0.034, 0.036, 0.040) * (0.7 + 0.3 * speck) * (0.8 + 0.5 * mist.g);
    tint = mix(mix(mix(light_, light_ * vec3(0.88, 0.85, 0.80), rim), warm, beige), dark, black) * (0.76 + 0.48 * a);
    lean += vec3(b - 0.5, 0.0, c - 0.5) * 0.004;
    rough = mix(0.12, 0.2, grains(place.xz, 0.19).g) + rim * 0.14 + beige * 0.06 - 0.02 * black;
    float line = max(max(seam(from.x, 0.0028), seam(from.y, 0.0028)), max(seam(abs(deep), 0.003), max(ring < 1.3 ? seam(abs(pale), 0.003) : 0.0, seam(abs(hem), 0.003))));
    tint *= 1.0 - mix(0.36, -0.9, black) * line;
    gloss *= 1.0 - 0.9 * line;
    float yellow = smoothstep(4.44 - point, 4.44 + point, z) * (1.0 - smoothstep(4.51 - point, 4.51 + point, z));
    tint = mix(tint, vec3(0.66, 0.44, 0.045) * (0.75 + 0.4 * grains(place.xz, 1.3).a), yellow * 0.95);
    rough = mix(rough, 0.5, yellow);`,
  });
  const put = (a: number, b: number): [number, number, number] => [a, 0, b];
  // Denser about the rows of columns, where the light of their lamps falls.
  const zs: [number, number][] = [[-EDGE, -3.6], [-3.6, -2.4], [-2.4, 2.4], [2.4, 3.6], [3.6, EDGE]];
  for (const z of zs) k.add('hall', stone, toward(framed([-HALF, HALF], z, z[0] === -2.4 ? [{ a: [WELL.end + 0.02, WELL.from], b: [0.02 - WELL.out, WELL.out - 0.02] }] : [], put, Math.abs(z[0]) + Math.abs(z[1]) === 6 ? 0.6 : 0.75), [0, 1, 0]), '#a3a29c');
}

/** Square columns: slabs of cream marble, in the middle of every side a strip of glazed tiles from the black foot to the beam. */
function columns(k: StationKit) {
  const marble = k.skin('Stone', { rough: 0.2, shine: 0.045, more: HONEY, code: `
    // uv: metres from the middle of a side, and up. Left and right of the strip slabs of their own length lie one over another.
    float s = sign(uv.x), which = dot(floor(own.xz * 1.5 + 0.5), vec2(3.0, 7.0)) + s * 1.3, post = floor(place.x / 6.0 + 0.5) * 5.0 + sign(place.z) * 2.0, seed = which * 3.1 + post;
    float t = (uv.y - 0.435) / 0.74, c = floor(t), a = c + (dice(vec2(c, seed)) - 0.5) * 0.56, b = c + 1.0 + (dice(vec2(c + 1.0, seed)) - 0.5) * 0.56;
    if (t < a) { b = a; c -= 1.0; a = c + (dice(vec2(c, seed)) - 0.5) * 0.56; } else if (t > b) { a = b; c += 1.0; b = c + 1.0 + (dice(vec2(c + 1.0, seed)) - 0.5) * 0.56; }
    vec2 id = vec2(c, seed), at = vec2(abs(uv.x) - ${float(HALF_STRIP)}, (t - a) * 0.74);
    float joint = min(t - a, b - t) * 0.74, line = uv.y < 0.45 ? 0.0 : seam(joint, 0.003), edge = ${float(THICK)} - abs(uv.x);
    tint = honey(at, id);
    lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 2.0) - 0.5)) * 0.008;
    // The slab of the next side ends here: a dark groove, and its own edge.
    line = max(line, 0.8 * seam(abs(edge - 0.018), 0.0022));
    tint *= 1.0 - 0.6 * min(1.0, line);
    gloss *= 1.0 - min(1.0, line);
    // Hands and shoulders have polished it, brooms have darkened its foot.
    rough = mix(0.16, 0.25, grains(uv, 0.4).g);
    tint *= mix(0.84, 1.0, smoothstep(0.1, 0.8, uv.y));` });
  const glazed = k.skin('Relief', { rough: 0.14, shine: 0.075, more: SUNK, pictures: { glaze: art('oybek', 'strip', '#16233f'), slopes: art('oybek', 'stripRelief') }, code: `
    // uv: metres from the left edge of the strip, and up from the foot. The lowest tile is another one; the upper ones go on until the beam cuts them.
    float up_ = uv.y - ${float(FOOT)} - ${float(STRIP.low)}, c = floor(up_ / ${float(STRIP.high)}), low_ = up_ < 0.0 ? 1.0 : 0.0;
    vec2 size = vec2(${float(STRIP.wide)}, ${float(STRIP.high)}), sheet = vec2(0.5, 1.0), ddx = dx / size * sheet, ddy = dy / size * sheet;
    vec2 in_ = vec2(uv.x / size.x, low_ > 0.5 ? (up_ + size.y) / size.y : up_ / size.y - c), at = vec2((in_.x + low_) * 0.5, in_.y);
    vec2 to = sunk(slopes, at, ddx, ddy, size / sheet, ${float(STRIP.deep)});
    // Looked at from aside, the edge of the marble before it hides a part of it.
    float aside = (abs(to.x - low_ * 0.5 - 0.25) - 0.25) * 2.0 * size.x;
    to.x = clamp(to.x, low_ * 0.5 + 0.002, low_ * 0.5 + 0.498);
    vec4 paint = textureGrad(glaze, to, ddx, ddy), h = textureGrad(slopes, to, ddx, ddy);
    vec2 id = vec2(c, dot(floor(own.xz * 1.5 + 0.5), vec2(3.0, 7.0)) + floor(place.x / 6.0 + 0.5) * 5.0 + sign(place.z) * 2.0);
    float a = dice(id + 1.0), b = dice(id + 9.0), ground = 1.0 - smoothstep(0.16, 0.3, h.a), crest = smoothstep(0.55, 0.95, h.a);
    vec4 g = grains(uv, 0.9), f = grains(uv + id * 0.37, 2.3);
    // No two tiles came out of the kiln alike: greener or browner, the blue thin or deep.
    tint = paint.rgb * mix(mix(vec3(0.88, 1.04, 0.98), vec3(1.10, 1.01, 0.92), a), mix(vec3(0.85, 0.9, 0.95), vec3(1.3, 1.25, 1.2), b), ground) * (0.82 + 0.36 * f.g) * 1.3;
    tint = mix(tint, tint * 1.2 + vec3(0.085, 0.092, 0.085), crest * 0.7) * (1.0 - 0.6 * smoothstep(0.15, 0.22, h.a) * (1.0 - smoothstep(0.26, 0.46, h.a)));
    vec2 slope = (h.xy * 2.0 - 1.0);
    n += (across * slope.x + up * slope.y) * 1.9;
    shade *= mix(0.55, 1.0, smoothstep(0.1, 0.9, h.z));
    shine = mix(0.06, 0.12, crest);
    glow = 0.14 * dot(vLight, vec3(0.333)) * shade;
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.07;
    rough = 0.12 + 0.12 * f.a + 0.1 * (1.0 - h.z);
    // Light gets into the hollows, and little of it comes out again.
    gloss *= mix(0.5, 1.0, smoothstep(0.1, 0.7, h.a));
    // A gap between the tiles and the marble, joints between the tiles.
    float edge = min(uv.x, ${float(STRIP.wide)} - uv.x), gap = max(1.0 - smoothstep(0.003, 0.005 + point, edge), smoothstep(-0.001, 0.0005, aside)), joint = seam(min(in_.y, 1.0 - in_.y) * size.y, 0.0016);
    tint = mix(tint, vec3(0.045, 0.028, 0.016), gap);
    tint *= 1.0 - 0.6 * joint;
    gloss *= (1.0 - gap) * (1.0 - joint);` });
  const ys = [FOOT, 0.6, 1.15, 1.7, 2.2, 2.65, 3, 3.25, 3.45, 3.58, HEAD + HOLLOW];
  // One side of a column that looks to +x; the others are turned.
  const side = (a: number, b: number, from: number) => net(1, ys.length - 1, (i, j) => { const w = i ? b : a; return [THICK, ys[j], -w, w + from, ys[j]]; }, () => [1, 0, 0]);
  for (let q = 0; q < 4; q++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY((q * Math.PI) / 2).translate(0, 0, ROW);
    both_(k, marble, [side(-THICK, -HALF_STRIP, 0), side(HALF_STRIP, THICK, 0)].map(turn), '#dacbb0');
    both_(k, glazed, [turn(side(-HALF_STRIP, HALF_STRIP, HALF_STRIP))], '#3c4444');
  }
  both_(k, k.once('jet', 'Stone', { rough: 0.16, code: 'tint *= 0.8 + 0.5 * grains(uv, 0.9).g;' }), block([-0.309, 0, ROW - 0.309], [0.309, FOOT + 0.004, ROW + 0.309], { bare: 'y-y+', fine: 0.7 }), '#121213');
  return marble;
}
/** In every bay, by both rows. Three turns of a reflected strip would read backwards: the second row is moved, not turned over. */
function both_(k: StationKit, look: THREE.Material, shapes: THREE.BufferGeometry[], css = '#ffffff') {
  k.add('bay', look, shapes, css).add('bay', look, shapes.map(g => g.clone().translate(0, 0, -2 * ROW)), css);
}

/** Round the head of every column the beam is hollow: along each side a tube, longer to one end than to the other, as the sails of a mill; in the middle of a bay a box for the dark hours. */
function lamps(k: StationKit) {
  const white = k.skin('Plaster', { rough: 0.6 }), lit = k.skin('Glow', { rough: 1, glow: 30 }), c = ring(0.015, 6), [open, top] = [0.47, 0.44];
  for (let q = 0; q < 4; q++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY((q * Math.PI) / 2).translate(0, 0, ROW);
    // Of those across the beam one sees the tubes, along the hall the edge of the beam hides them.
    const y = HEAD + (q % 2 ? 0.01 : 0.066), [a, b] = [-0.17, 0.43];
    const wall = toward(net(4, 1, (i, j) => { const w = j ? top : open; return [(i / 2 - 1) * w, HEAD + j * HOLLOW, w, i, j]; }), [0, 0, -1]), roof = toward(net(4, 1, (i, j) => { const w = j ? top : THICK - 0.01; return [(i / 2 - 1) * w, HEAD + HOLLOW, w, i, j]; }), [0, -1, 0]);
    both_(k, white, [...wall, ...roof].map(turn), '#d2d0c9');
    both_(k, lit, [facing(net(6, 2, (i, j) => [a + ((b - a) * j) / 2, y + c[i][0], THICK + 0.07 + c[i][1], i, j], i => [0, c[i][0], c[i][1]]))].map(turn), '#f5f3ec');
    both_(k, k.once('lampholder', 'Plaster', { rough: 0.5 }), [a - 0.014, b + 0.014].flatMap(x => block([x - 0.012, y - 0.017, THICK + 0.055], [x + 0.012, y + 0.04, THICK + 0.085], { fine: 1 })).map(turn), '#77746c');
  }
  both_(k, k.once('grey box', 'Metal', { rough: 0.5, metal: 0.3 }), block([2.48, HEAD - 0.055, ROW - 0.02], [2.9, HEAD, ROW + 0.13], { bare: 'y+', fine: 1 }), '#4a4b49');
}

/** Behind the track: panels of brown breccia three metres long, a dark course under the upper one, at the foot a skirt of bent steel. */
function wall(k: StationKit, xs: number[]) {
  const stone = k.skin('Stone', { rough: 0.3, shine: 0.045, code: `
    float y = uv.y, side = sign(place.z), low_, high_, row;
    if (y > ${float(DARK)}) { float mid = 1.83 + 0.13 * step(0.5, dice(vec2(floor(place.x / 3.0), side))); row = y > mid ? 8.0 : 7.0; low_ = y > mid ? mid : ${float(DARK)}; high_ = y > mid ? ${float(TOP)} : mid; }
    else if (y > ${float(BODY)}) { row = 6.0; low_ = ${float(BODY)}; high_ = ${float(DARK)}; }
    else if (y > 0.96) { row = 5.0; low_ = 0.96; high_ = ${float(BODY)}; }
    else { row = floor((0.96 - y) / 0.296); high_ = 0.96 - row * 0.296; low_ = high_ - 0.296; }
    // Slabs of half a metre, more or less, within a panel.
    float panel = floor(place.x / 3.0), on = (place.x - panel * 3.0) / 0.5, cell = floor(on), seed = row + side * 11.0 + panel * 17.0;
    float a = cell < 0.5 ? 0.0 : cell + (dice(vec2(cell, seed)) - 0.5) * 0.6, b = cell > 4.5 ? 6.0 : cell + 1.0 + (dice(vec2(cell + 1.0, seed)) - 0.5) * 0.6;
    if (on < a) { b = a; cell -= 1.0; a = cell < 0.5 ? 0.0 : cell; } else if (on > b) { a = b; cell += 1.0; b = cell > 4.5 ? 6.0 : cell + 1.0; }
    vec2 id = vec2(cell + panel * 7.0, row + side * 20.0), at = vec2((on - a) * 0.5, y - low_), q = quarry(at, id);
    float t = dice(id + 1.0), u = dice(id + 4.0);
    vec4 g = grains(q, 0.5), f = grains(q.yx + 0.3, 1.1), s = grains(vec2(at.x + at.y * 1.2, at.y - at.x * 0.5) * vec2(0.5, 1.4) + u * 7.0, 0.6);
    // Peach and sand broken to pieces and grown together again, with lumps of almost black serpentine in some slabs.
    vec3 tone = mix(vec3(0.53, 0.445, 0.335), vec3(0.60, 0.52, 0.405), t) * (1.0 + (g.g - 0.5) * 0.5 + (s.g - 0.5) * 0.34 + (f.a - 0.5) * 0.16);
    tone = mix(tone, vec3(0.70, 0.66, 0.57), smoothstep(0.6, 0.8, s.a) * 0.5);
    float lumps = smoothstep(0.58, 0.78, f.g * 0.5 + g.g * 0.35 + s.a * 0.25) * smoothstep(0.55, 0.95, u + 0.3 * smoothstep(0.8, -0.4, y) * grains(vec2(place.x, y) + side * 3.0, 0.07).g);
    tone = mix(tone, vec3(0.13, 0.12, 0.095) * (0.7 + 0.7 * f.a), lumps * 0.72);
    if (row == 6.0) tone = mix(tone * 0.85, vec3(0.16, 0.165, 0.145) * (0.7 + 0.8 * g.g), smoothstep(0.2, 0.45, u) * (0.55 + 0.35 * f.g));
    tint = tone * (0.9 + 0.2 * dice(id + 7.0));
    lean += (across * (dice(id + 5.0) - 0.5) + up * (dice(id + 6.0) - 0.5)) * 0.014;
    float from = min(min(on - a, b - on) * 0.5, min(at.y, high_ - y)), line = seam(from, 0.0035) * 0.55, gap = abs(mod(place.x + 1.5, 3.0) - 1.5);
    // Panels do not touch each other; the upper course throws a shadow on the next.
    line = max(line, max(0.8 * seam(gap, 0.02), seam(abs(y - ${float(DARK)}), 0.012)));
    shade *= 1.0 - 0.45 * smoothstep(0.05, 0.0, ${float(DARK)} - y) * step(y, ${float(DARK)});
    tint *= 1.0 - 0.85 * line;
    gloss *= 1.0 - line;
    rough = mix(0.26, 0.38, g.g);` });
  both2(k, 'bay', stone, [...sheet([[WALL, TOP], [WALL, DARK]], xs, { fine: 0.5 }), ...sheet([[WALL + 0.012, DARK], [WALL + 0.012, LOW]], xs, { fine: 0.55 })], '#b9ab94');
  const steel = k.skin('Metal', { rough: 0.36, metal: 0.25, code: `
    // Sheets three metres long, scratched and dusty.
    vec4 g = grains(uv * vec2(0.3, 1.6), 0.9), f = grains(uv, 0.37);
    tint *= (0.7 + 0.6 * g.g) * (0.75 + 0.5 * f.g);
    rough += 0.25 * f.a;
    float line = seam(abs(mod(place.x + 1.5, 3.0) - 1.5), 0.008);
    tint *= 1.0 - 0.7 * line;` });
  both2(k, 'bay', steel, sheet([[WALL + 0.012, LOW], [WALL - 0.02, LOW - 0.03], [8.28, -0.78], [8.22, -0.98], [8.12, -1.16], [7.98, -1.3], [7.9, BED + 0.1]], xs, { fine: 0.5, crease: 40 }), '#63666b');
  // One panel is a shaft for cables behind corrugated sheets.
  const duct = k.skin('Metal', { rough: 0.5, metal: 0.25, code: 'float w = abs(uv.x), rib = sin(uv.x * 190.0) * (1.0 - smoothstep(0.004, 0.02, point)); if (w < 0.38) n += across * rib * 0.35; tint *= (w > 0.38 ? 1.5 : 1.0) * (0.75 + 0.5 * grains(uv * vec2(2.0, 0.25), 0.9).g); tint *= 1.0 - 0.7 * max(seam(abs(w - 0.38), 0.008), max(seam(abs(uv.y - 0.9), 0.006), seam(abs(uv.y - 0.2), 0.006)));' });
  for (const [x, s] of [[16.5, 1], [-25.5, -1], [-1.5, -1], [-34.5, 1]]) k.add('hall', duct, toward([net(4, 4, (i, j) => { const w = (i / 4 - 0.5) * 1.05; return [x + w, LOW + ((DARK - LOW) * j) / 4, s * (WALL - 0.012), w, LOW + ((DARK - LOW) * j) / 4]; })], [0, 0, -s]), '#77726a');
}
const both2 = (k: StationKit, node: string, look: THREE.Material, shapes: THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);

/** The stairs in the middle of the platform to the passage that leads to the other line, within a kerb of black granite under a railing. What lies behind the door down there no photograph shows. */
function well(k: StationKit, marble: THREE.Material) {
  const { from, to, open, half, out, end, kerb, steps: many, rise, goes, lintel, wide, door } = WELL, bottom = -many * rise, last = from - many * goes;
  const polished = k.skin('Stone', { rough: 0.13, code: `${slabs({ size: [1.15, 0.5], shift: 0.5, kind: 'granite', drawn: 0.6, seam: 0.003, vary: 0.12 })} if (abs(own.y) < 0.5) { tint *= vec3(3.6, 3.3, 2.8); rough += 0.25; }` });
  // The kerb: two sides and the far end, a finger of its slab stands out over the face.
  for (const s of [1, -1]) {
    const [a, b] = [Math.min(s * half, s * out), Math.max(s * half, s * out)];
    k.add('hall', polished, [...block([end + 0.02, 0, s > 0 ? half : -out + 0.02], [open - 0.02, kerb - 0.03, s > 0 ? out - 0.02 : -half], { bare: s > 0 ? 'y-y+z-' : 'y-y+z+', fine: 0.7 }), ...block([end - 0.02, kerb - 0.03, a], [open, kerb, b], { bare: '', fine: 0.7 })], '#26282c');
    k.post((end + open) / 2, s * (half + out) / 2, open - end, out - half, 0, 1.2);
  }
  k.add('hall', polished, [...block([end + 0.02, 0, -half], [to, kerb - 0.03, half], { bare: 'x+y-y+z-z+', fine: 0.7 }), ...block([end - 0.02, kerb - 0.03, -half], [to, kerb, half], { bare: 'z-z+', fine: 0.7 })], '#26282c');
  k.post((end + to) / 2, 0, to - end, half * 2, 0, 1.2);

  // Pale marble on the walls of the shaft, a black strip that follows the steps.
  const pale = k.skin('Stone', { rough: 0.24, shine: 0.045, more: HONEY, code: `
    float row_ = floor(uv.y / 0.37);
    vec2 size = vec2(mix(0.36, 0.64, dice(vec2(row_, 2.0))), 0.37), cell = vec2(uv.x / size.x + dice(vec2(row_, 5.0)), uv.y / size.y), id = floor(cell) + 40.0, at = fract(cell) * size, from_ = min(at, size - at);
    vec4 g_ = grains(quarry(at, id), 0.55), s_ = grains(vec2(at.x + at.y, at.y * 0.6 - at.x) * vec2(0.5, 1.5) + dice(id) * 7.0, 0.5);
    // Grey-white with spots of rust; over the passage brown, with veins as wide as a hand.
    float a_ = dice(id + 2.0);
    vec3 grey_ = (a_ < 0.35 ? vec3(0.60, 0.565, 0.475) : a_ < 0.6 ? vec3(0.52, 0.52, 0.50) : a_ < 0.84 ? vec3(0.645, 0.615, 0.54) : vec3(0.58, 0.49, 0.34)) * (1.0 + (g_.g - 0.5) * 0.3 + (s_.g - 0.5) * 0.24 - 0.2 * s_.b);
    grey_ = mix(grey_, vec3(0.33, 0.19, 0.09), smoothstep(0.7, 0.9, g_.g * 0.5 + s_.a * 0.6) * step(0.6, dice(id + 5.0)) * 0.5);
    vec3 brown_ = mix(vec3(0.50, 0.36, 0.22), vec3(0.60, 0.50, 0.36), smoothstep(0.35, 0.7, s_.g)) * (1.0 + (g_.g - 0.5) * 0.3);
    tint = mix(grey_, brown_, step(0.5, abs(own.x)) * step(${float(lintel - 0.001)}, place.y)) * (0.94 + 0.12 * dice(id + 9.0));
    // A block of black by every step, as high as the next one.
    float tread_ = -floor((${float(from)} - place.x) / ${float(goes)}) * ${float(rise)}, skirt = step(abs(own.x), 0.5) * smoothstep(${float(rise)} + point, ${float(rise)}, place.y - tread_) * step(place.x, ${float(from - goes)}) * step(${float(last)}, place.x);
    float line = max(seam(from_.x, 0.003), seam(from_.y, 0.003));
    tint = mix(tint, vec3(0.02), skirt);
    tint *= 1.0 - 0.45 * line;
    gloss *= 1.0 - line;` });
  const under = (x: number) => Math.max(bottom, Math.min(0, (x - from) * (rise / goes)));
  const sx = lines(to, open, 0.7, [from]), wx = lines(door, to, 0.7, [last]);
  for (const s of [1, -1]) {
    k.add('hall', pale, toward(net(sx.length - 1, 6, (i, j) => { const x = sx[i], y0 = under(x) - 0.3, y = y0 + ((kerb - 0.03 - y0) * j) / 6; return [x, y, s * half, x, y]; }), [0, 0, -s]));
    k.add('hall', pale, toward(net(wx.length - 1, 5, (i, j) => { const x = wx[i], y0 = under(x) - 0.3, y = y0 + ((lintel - y0) * j) / 5; return [x, y, s * wide, x, y]; }), [0, 0, -s]));
    // Where it grows wider: what looks down the hall from behind the edge.
    k.add('hall', pale, toward(net(2, 5, (i, j) => { const z = s * (half + ((wide - half) * i) / 2), y0 = under(to) - 0.3, y = y0 + ((lintel - y0) * j) / 5; return [to, y, z, z, y]; }), [-1, 0, 0]));
  }
  // The wall under the far end of the railing, with the green plate, and its thickness.
  k.add('hall', pale, toward(net(4, 2, (i, j) => { const z = (i / 2 - 1) * half, y = lintel + ((kerb - 0.03 - lintel) * j) / 2; return [to, y, z, z, y]; }), [1, 0, 0]));
  const low = k.once('low ceiling', 'Plaster', { rough: 0.6, code: PAINT });
  k.add('hall', low, toward(sheet([[-wide, lintel], [wide, lintel]], wx, { fine: 0.8 }), [0, -1, 0]), WHITE);
  const tread = k.skin('Stone', { rough: 0.32, code: `
    float way = ${float(from)} - place.x, flat_ = step(0.5, abs(n.y)), y = flat_ > 0.5 ? fract(way / ${float(goes)}) * ${float(goes)} : 0.0;
    vec2 id = vec2(floor(place.z / 1.1 + 0.5), floor(way / ${float(goes)} + 0.01));
    tint *= (flat_ > 0.5 ? vec3(1.0, 0.95, 0.84) : vec3(1.55, 1.56, 1.52)) * mix(granite(quarry(uv, id)), 1.0, 0.35) * (0.86 + 0.28 * dice(id));
    tint *= 1.0 - 0.5 * max(seam(abs(mod(place.z + 0.55, 1.1) - 0.55) , 0.004), flat_ * seam(y - 0.012, 0.01));
    gloss *= 0.5;` });
  // Wide steps as far as the corner, and one more that ends out of sight.
  const low_ = Math.ceil((to - last) / goes), [turn, level] = [last + low_ * goes, bottom + low_ * rise];
  k.add('hall', tread, [steps(last, turn, bottom, level, -wide, wide, low_), steps(turn, from, level, 0, -half, half, many - low_)], '#8d887c');
  k.add('hall', tread, toward(sheet([[wide, bottom], [-wide, bottom]], lines(door, last, 0.7), { fine: 0.8 }), [0, 1, 0]), '#8d887c');
  k.walk(from, open, -half, half).walk(last, from, -half, half, bottom, 0).walk(door, last, -wide, wide, bottom);

  // The end of the passage: a portal between two pilasters, its doors shut; lit boards over it.
  const gate = { half: 0.72, high: bottom + 2.15 };
  k.add('hall', pale, toward(framed([-wide, wide], [bottom, lintel], [{ a: [-gate.half, gate.half], b: [bottom, gate.high] }], (z, y) => [door, y, z]), [1, 0, 0]));
  for (const s of [1, -1]) k.add('hall', marble, block([door, bottom, s * 0.82 - 0.1], [door + 0.07, lintel, s * 0.82 + 0.1], { bare: 'x-y-y+', fine: 0.7 }), '#c9c2b4');
  k.add('hall', k.once('shut door', 'Metal', { rough: 0.45, metal: 0.5, code: 'float a = abs(place.z), leaf = smoothstep(0.02, 0.024, a) * (1.0 - step(0.69, a)), pane = smoothstep(0.1, 0.11, a) * (1.0 - smoothstep(0.58, 0.59, a)) * smoothstep(-3.55, -3.54, place.y) * (1.0 - smoothstep(-2.78, -2.77, place.y)); tint *= 0.5 + 0.5 * leaf; tint = mix(tint, vec3(0.02, 0.025, 0.03), pane); rough = mix(rough, 0.1, pane); metal *= 1.0 - pane; tint += vec3(0.25) * smoothstep(0.012, 0.008, abs(a - 0.06)) * step(abs(place.y + 3.55), 0.22);' }), toward(net(2, 3, (i, j) => [door - 0.06, bottom + ((gate.high - bottom) * j) / 3, (i - 1) * gate.half, i, j]), [1, 0, 0]), '#7d8287');
  const signs = signsOf(k);
  const lamp = k.skin('Glow', { rough: 0.6, glow: 9 });
  for (const x of [11.4, 9.2]) k.add('hall', lamp, toward(net(1, 3, (i, j) => [x + i * 0.2, lintel - 0.02, (j / 3 - 0.5) * 2.4, i, j]), [0, -1, 0]), '#f3f4ff');
  const plate = (key: string, w: number, h: number, dense: number, draw: Parameters<typeof signs.face>[4], x: number, y: number, z: number, css: string) => k.add('hall', signs.look, signs.face(key, w, h, dense, draw).rotateY(Math.PI / 2).translate(x, y, z), css);
  // As the photograph shows it: it is what tells where these stairs go.
  plate('to the other line', 0.97, 0.3, 420, (c, _, w, h) => {
    c.fillStyle = '#2f5a22';
    c.fillRect(0, 0, w, h);
    ['YUNUSOBOD YO‘LIGA O‘TISH JOYI', 'SOAT 5 DAN 00 GACHA ISHLAYDI', 'ПЕРЕХОД НА ЮНУСАБАДСКУЮ ЛИНИЮ', 'РАБОТАЕТ С 5 ДО 00 ЧАСОВ'].forEach((text, i) => write(c, text, w / 2, 0.047 + i * 0.063 + (i > 1 ? 0.018 : 0), 0.046, '#e9e6c8', { align: 'center', wide: w - 0.08, weight: 700 }));
    c.fillStyle = '#e9e6c8';
    c.fillRect(w * 0.33, h * 0.492, w * 0.34, 0.005);
  }, to + 0.004, kerb - 0.03 - 0.153, 0, '#2c4a22');
  for (const z of [-1.55, 0, 1.55]) plate('passage', 1.15, 0.66, 150, (c, { stops, here }, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    for (const [at, css] of [[0, '#1180c8'], [0.62, '#2f63c9'], [0.64, '#a01d86'], [1, '#8a1a7c']] as const) sky.addColorStop(at, css);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    write(c, stops[here].change[0]?.uz ?? '', w / 2, h * 0.3, 0.17, '#ffffff', { align: 'center', wide: w - 0.1, weight: 700 });
    write(c, 'O‘tish · Переход', w / 2, h * 0.82, 0.09, '#ffffff', { align: 'center', wide: w - 0.1 });
  }, door + 0.075, gate.high + 0.62, z, '#4a5a9a');

  railing(k);
}

/** Painted tubes on the kerb: a thick one on top and one at the foot, two thin ones between; the ends at the steps are bent round. Hand rails go down along the walls. */
function railing(k: StationKit) {
  const { to, open, half, out, end, kerb, from, rise, goes } = WELL, paint = k.skin('Plaster', { rough: 0.3, shine: 0.05, code: 'tint *= 0.92 + 0.14 * grains(uv, 1.1).g;' }), css = '#a9b2b8', z = (half + out) / 2 - 0.005, x0 = (end + to) / 2, x1 = open - 0.35;
  // Rings stand where the points are and nowhere else: bends stay round, straight pieces cost little.
  const along = (points: [number, number, number][], r: number, sides = 7) => {
    const way = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
    [way.getPointAt, way.getTangentAt] = [way.getPoint, way.getTangent];
    k.add('hall', paint, new THREE.TubeGeometry(way, points.length - 1, r, sides), css);
  };
  // From one open end round the far side to the other: the thick rails and the thin ones are bent each in a way of its own.
  const way = (y: number, tail: number, bend: number): [number, number, number][] => {
    const side = lines(x0 + bend, x1 + tail, 0.7), corner = [0.2, 0.4, 0.6, 0.8].map(t => t * 1.5708), half_: [number, number, number][] = [...side.toReversed().map((x): [number, number, number] => [x, y, z]), ...corner.map((a): [number, number, number] => [x0 + bend - Math.sin(a) * bend, y, z - bend + Math.cos(a) * bend])];
    return [...half_, ...lines(z - bend, -(z - bend), 0.7).map((q): [number, number, number] => [x0, y, q]), ...half_.toReversed().map(([x, h, q]): [number, number, number] => [x, h, -q])];
  };
  const [high, low] = [1.175, 0.625];
  along(way(high, 0.02, 0.07), 0.031);
  along(way(low, 0.02, 0.14), 0.025);
  for (const y of [0.98, 0.785]) along(way(y, 0.2, 0.08), 0.0095, 5);
  for (const s of [1, -1]) along([[x1 + 0.02, high, s * z], [x1 + 0.14, high - 0.02, s * z], [x1 + 0.22, high - 0.12, s * z], [x1 + 0.2, (high + low) / 2, s * z], [x1 + 0.16, low + 0.1, s * z], [x1 + 0.09, low + 0.01, s * z], [x1 + 0.02, low, s * z]], 0.028);
  const post = (x: number, zz: number, y0: number, foot: boolean) => { k.add('hall', paint, column(ring(0.0225, 8), [[y0], [high]], { crease: 60, fine: 2 }).translate(x, 0, zz), css); if (foot) k.add('hall', paint, column(ring(0.057, 10), [[kerb], [kerb + 0.014], [kerb + 0.015, 0.68], [kerb + 0.03, 0.66], [kerb + 0.031, 0.4]], { crease: 40, fine: 1 }).translate(x, 0, zz), css); };
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) post(18.94 - i * 0.955, s * z, i % 2 ? low : kerb, i % 2 === 0);
  for (const [zz, foot] of [[-0.82, true], [0, false], [0.82, true]] as [number, boolean][]) post(x0, zz, foot ? kerb : low, foot);
  // Down the stairs: a tube on brackets, which comes out of the wall at its upper end.
  const slope = rise / goes, y = (x: number) => 0.061 + (x - 17.911) * slope, off = half - 0.085;
  for (const s of [1, -1]) {
    along([[17.925, 0.104, s * half], [17.925, 0.102, s * (half - 0.045)], [17.9, 0.068, s * off], ...lines(9.3, 17.76, 0.7).toReversed().map((x): [number, number, number] => [x, y(x), s * off])], 0.0265);
    for (const x of [17.925, 17.593, 15.6, 13.2]) {
      const at = x > 17.9 ? 0.104 : y(x) + 0.046;
      k.add('hall', paint, column(ring(0.05, 10), [[0], [0.012], [0.022, 0.55]], { crease: 40, fine: 1 }).rotateX((s * -Math.PI) / 2).translate(x, at, s * (half - 0.001)), css);
      if (x < 17.9) along([[x, at, s * half], [x, y(x) + 0.01, s * off]], 0.017, 6);
    }
  }
}

const bodyOf = (k: StationKit) => k.once('board body', 'Metal', { rough: 0.5, metal: 0.4 });
/** Lit frames on the walls behind the tracks, and a screen over the middle of the platform. What they show is ours. */
function posters(k: StationKit) {
  for (const [x, s, which] of [[10.5, 1, 4], [7.5, 1, 1], [-16.5, 1, 2], [28.5, 1, 0], [-10.5, -1, 5], [4.5, -1, 0], [25.5, -1, 3], [-37.5, -1, 1]]) poster(k, which, g => g.rotateY(s > 0 ? Math.PI : 0).translate(x, 0.8, s * (WALL - 0.03)), { css: '#3b3e40' });
  for (const way of [1, -1]) poster(k, way > 0 ? 4 : 2, g => g.scale(0.94, 1.08, 1).rotateY((-way * Math.PI) / 2).translate(3.4 - way * 0.05, 2.95, 0), { css: '#1a1c1f' });
  k.add('hall', bodyOf(k), column(ring(0.014, 5), [[3.62], [5.48]], { crease: 90, fine: 9 }).translate(3.4, 0, 0), '#3a3b3c');
}
/** Where trains go: a lit box across the way from the stairs, at each end of the platform. */
function gates(k: StationKit) {
  const signs = signsOf(k), body = bodyOf(k), [long, tall, foot] = [4.3, 1, 1.93];
  for (const end of [1, -1] as const) {
    const x = end * (HALF - 2);
    k.add('hall', body, block([x - 0.07, foot, -long / 2], [x + 0.07, foot + tall, long / 2], { fine: 1.4 }), '#15171a');
    for (const s of [1, -1]) k.add('hall', body, column(ring(0.02, 6), [[foot + tall], [5.3]], { crease: 80, fine: 9 }).translate(x, 0, s * 0.62), '#15171a');
    for (const way of [1, -1] as const) {
      // Whoever walks along \`way\` has the track on the right where z has the same sign.
      const put = (g: THREE.BufferGeometry, z: number) => g.rotateY((-way * Math.PI) / 2).translate(x - way * 0.074, foot + tall / 2, z);
      k.add('hall', signs.look, put(signs.face(`gate ${way}`, 1.42, 0.94, 290, (c, { stops, here }, w, h) => {
        c.fillStyle = '#0d0f11';
        c.fillRect(0, 0, w, h);
        const ahead = stops.slice(here + 1), back = stops.slice(0, here).reverse(), [right, left] = way > 0 ? [ahead, back] : [back, ahead];
        c.fillStyle = '#c7a414';
        c.fillRect(0.2, 0.07, w - 0.4, 0.17);
        for (const x0 of [0.04, w - 0.18]) c.fillRect(x0, 0.07, 0.14, 0.17);
        arrow(c, 0.11, 0.155, 0.1, 2, '#0d0f11');
        arrow(c, w - 0.11, 0.155, 0.1, 0, '#0d0f11');
        write(c, stops[here].uz.toUpperCase(), w / 2, 0.16, 0.12, '#0d0f11', { align: 'center', wide: w - 0.5, weight: 800 });
        c.fillRect(w / 2 - 0.003, 0.3, 0.006, h - 0.36);
        left.slice(0, 9).forEach((s, i) => write(c, s.uz.toUpperCase(), 0.06, 0.32 + i * 0.066, 0.046, '#c7a414', { wide: w / 2 - 0.1, weight: 700 }));
        right.slice(0, 9).forEach((s, i) => write(c, s.uz.toUpperCase(), w - 0.06, 0.32 + i * 0.066, 0.046, '#c7a414', { align: 'right', wide: w / 2 - 0.1, weight: 700 }));
      }), 0), '#3a3216');
      // Two small posters in the same box.
      for (const s of [1, -1]) poster(k, end > 0 ? (s > 0 ? 0 : 3) : s > 0 ? 2 : 1, g => put(g.scale(0.53, 0.76, 0.2), s * 1.375).translate(0, 0, 0), { css: '#15171a' });
    }
  }
}

/** Boards between the columns: the ways out on both sides, and the way down to the other line. */
function boards(k: StationKit) {
  const signs = signsOf(k), body = bodyOf(k), DARKLY = '#24282c', [wide, high, low] = [1.48, 0.48, 2.7];
  for (const x of [-39, -21, 9, 39]) for (const z of [-ROW, ROW]) {
    k.add('hall', body, block([x - wide / 2 - 0.02, low - 0.02, z - 0.03], [x + wide / 2 + 0.02, low + high + 0.02, z + 0.03], { fine: 1.5 }), DARKLY);
    for (const s of [1, -1]) k.add('hall', body, column(ring(0.012, 5), [[low + high], [HEAD]], { crease: 90, fine: 9 }).translate(x + s * wide * 0.27, 0, z), '#17191b');
    for (const look of [1, -1] as const) k.add('hall', signs.look, signs.face(`between ${look}`, wide, high, 330, (c, { stops, here }, w, h) => {
      c.fillStyle = '#23272b';
      c.fillRect(0, 0, w, h);
      const YELLOW = '#f0c419', INK = '#1a1d20';
      // Whoever reads the side that looks to +z has x growing to the right.
      for (const right of [false, true]) {
        const ways = k.exits[(right ? 1 : -1) * look as 1 | -1], px = right ? w - 0.19 : 0.19;
        for (const [y, text] of [[0.085, 'CHIQISH'], [h - 0.085, 'ВЫХОД']] as const) { c.fillStyle = YELLOW; c.beginPath(); c.roundRect(px - 0.13, y - 0.05, 0.26, 0.1, 0.02); c.fill(); write(c, text, px, y + 0.004, 0.052, INK, { align: 'center', wide: 0.23, weight: 700 }); }
        arrow(c, px, h / 2, 0.16, right ? 0 : 2, YELLOW);
        ways.forEach((n, i) => write(c, String(n), px + (right ? -1 : 1) * (0.2 + i * 0.1), h / 2 + 0.004, 0.11, YELLOW, { align: 'center', weight: 700 }));
      }
      write(c, 'SHAHRISABZ KO‘CHASI', w / 2, 0.075, 0.05, YELLOW, { align: 'center', wide: w - 0.66, weight: 700 });
      write(c, 'УЛИЦА ШАХРИСАБЗ', w / 2, 0.135, 0.042, YELLOW, { align: 'center', wide: w - 0.66, weight: 600 });
      write(c, stops[here].uz, w / 2, h * 0.52, 0.11, '#f3f1ea', { align: 'center', wide: w - 0.9, weight: 700 });
      c.fillStyle = YELLOW;
      c.beginPath(); c.roundRect(0.36, h - 0.125, w - 0.72, 0.085, 0.015); c.fill();
      write(c, `O‘TISH · ПЕРЕХОД · ${(stops[here].change[0]?.uz ?? '').toUpperCase()}`, w / 2, h - 0.079, 0.044, INK, { align: 'center', wide: w - 1.02, weight: 700 });
      arrow(c, 0.42, h - 0.082, 0.055, 1, INK);
      // The stairs lie nearer to the end where x falls for some of them, and where it grows for others.
      arrow(c, w - 0.42, h - 0.082, 0.055, (x > WELL.open ? -1 : 1) * look > 0 ? 0 : 2, INK);
    }).rotateY(look > 0 ? 0 : Math.PI).translate(x, low + high / 2, z + look * 0.033), '#4a4016');
  }
}

/** From the hall under a low ceiling to the stairs; over them, where one looks back to the platform, a panel of fired clay as wide as they are. The upper hall is a guess. */
function stairs(k: StationKit, hall: Room, end: 1 | -1) {
  const { half, high, deep, floor: level } = GATE, goes: [number, number] = [0.14, 0.33], x0 = HALF + deep, RAIL = '#6d4326';
  // The round rails of the kit are left out: here they are boards on the wall.
  const add: StationKit['add'] = (node, look, shapes, css) => { if (css !== RAIL && css !== '#b9bcbe') k.add(node, look, shapes, css); return own; };
  const own: StationKit = new Proxy(k, { get: (kit, name) => (name === 'add' ? add : Reflect.get(kit, name)) });
  // Plaster over the marble, and over the opening nothing but plaster.
  const face = k.skin('Stone', { rough: 0.3, shine: 0.045, more: HONEY, code: `
    float y = place.y, z = abs(place.z);
    if (y > 3.08 || (z < 3.7 && y > ${float(high)})) { tint = vec3(0.70, 0.69, 0.655) * (0.95 + 0.07 * grains(uv, 0.33).g); rough = 0.65; shine = 0.03; }
    else {
      vec2 size = vec2(0.6, 0.444), cell = vec2(uv.x / size.x + 0.5 * mod(floor(y / size.y), 2.0), y / size.y), id = floor(cell) + sign(place.zx) * 9.0, at = fract(cell) * size, from = min(at, size - at);
      tint = honey(at, id) * vec3(0.95, 0.9, 0.95);
      float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
      tint *= 1.0 - 0.45 * line;
      gloss *= 1.0 - line;
    }` });
  const treads = k.once('steps up', 'Stone', { rough: 0.3, code: `
    float way = abs(place.x) - ${float(HALF + 0.9)}, far = ${float(goes[1] * 16)}, up_ = step(0.5, abs(n.y)), on = way > far ? way - far - 1.4 : way;
    bool step_ = up_ > 0.5 && on > -0.005 && on < far && place.y < ${float(level + 0.05)} && abs(place.z) < ${float(half + 0.01)};
    vec2 id = vec2(floor(place.z / 1.03 + 0.5), floor(place.y / 0.14 + 0.3));
    tint *= mix(granite(quarry(uv, id)), 1.0, 0.3) * (0.86 + 0.28 * dice(id));
    float line = seam(abs(mod(place.z + 0.515, 1.03) - 0.515), 0.003);
    if (step_) tint *= 1.0 - 0.35 * smoothstep(0.045, 0.03, fract(on / ${float(goes[1])}) * ${float(goes[1])});
    tint *= 1.0 - 0.5 * line;
    gloss *= (1.0 - line) * (1.0 - smoothstep(1.0, 2.0, place.y));` });
  // Greenish white marble in upright slabs, every column of them cut at its own heights; over the height of a door and a half plaster.
  const upright = (room: Room) => k.skin('Stone', { rough: 0.22, shine: 0.045, code: `
    float w = 0.34, c = floor(uv.x / w), seed = c + sign(place.z) * 31.0 + sign(place.x) * 7.0, t = place.y / 0.86 + dice(vec2(seed, 3.0)), r = floor(t), a = r + (dice(vec2(r, seed)) - 0.5) * 0.5, b = r + 1.0 + (dice(vec2(r + 1.0, seed)) - 0.5) * 0.5;
    if (t < a) { b = a; r -= 1.0; a = r; } else if (t > b) { a = b; r += 1.0; b = r + 1.0; }
    vec2 id = vec2(seed, r), at = vec2(uv.x - c * w, (t - a) * 0.86), q = quarry(at, id);
    vec4 g = grains(q, 0.5), s = grains(vec2(at.x * 1.5 + at.y * 0.35, at.y * 0.45 - at.x * 0.3) + dice(id) * 9.0, 0.6);
    float u = dice(id + 1.0), v = dice(id + 4.0);
    vec3 tone = mix(vec3(0.68, 0.70, 0.64), u > 0.72 ? vec3(0.77, 0.78, 0.72) : u < 0.25 ? vec3(0.55, 0.585, 0.54) : vec3(0.66, 0.675, 0.61), 0.8) * (1.0 + (g.g - 0.5) * 0.24 + (s.g - 0.5) * 0.2);
    // Ochre came through some of them in tongues.
    tone = mix(tone, vec3(0.50, 0.36, 0.17), smoothstep(0.56, 0.72, s.g * 0.7 + g.g * 0.35) * step(0.74, v) * 0.75);
    tone *= 1.0 - vec3(0.2, 0.22, 0.28) * s.b * step(0.5, v);
    float line = max(seam(min(at.x, w - at.x), 0.0025), seam(min(t - a, b - t) * 0.86, 0.0025));
    tint = tone * (0.92 + 0.16 * dice(id + 7.0)) * (1.0 - 0.4 * line);
    lean += (across * (dice(id + 5.0) - 0.5) + up * (dice(id + 6.0) - 0.5)) * 0.01;
    gloss *= (1.0 - line) * smoothstep(-0.5, 0.3, place.y);
    // The wall that carries the panel is painted, and so is all that stands over the marble by the stairs.
    bool over = (abs(own.x) > 0.5 && abs(abs(place.x) - ${float(x0)}) < 0.02) || (place.y > 5.93 && abs(place.z) < ${float(half + 0.2)});
    if (over) { tint = vec3(0.70, 0.705, 0.69) * (0.95 + 0.08 * grains(uv, 0.33).g); rough = 0.65; shine = 0.03; lean = vec3(0.0); gloss = 1.0; }`, }, room);
  let stone!: ReturnType<typeof upright>;
  const upper = finish(own, hall, { end, half: HALF, stairs: half, top: 4.9, wall: 8.6, track: TRACK, door: high, from: deep, landing: 1.4, step: goes, level: true, exits: end > 0 ? [3, 4] : [1, 2], floor: level, long: 27, wide: 8.4, high: 3.15, looks: { end: face, steps: treads } }, {
    line: false,
    stone: room => (stone = upright(room)),
    floor: room => k.skin('Stone', { rough: 0.15, mirror: true, code: `tint *= vec3(3.3, 3.1, 2.75);${slabs({ size: [0.6, 0.6], shift: 0.5, kind: 'granite', drawn: 0.8, seam: 0.003, vary: 0.12 })}` }, room),
  });
  const { put, room, ceiling, last } = upper;
  rounds(k, upper, end, { glow: 30, section: [[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33], [-0.33, -0.33]] as Point[], looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, room), pillar: k.skin('Stone', { rough: 0.2, more: HONEY, code: 'vec2 size = vec2(0.33, 0.74), cell = uv / size, id = floor(cell) + floor(place.x), at = fract(cell) * size, from = min(at, size - at); tint *= honey(at, id); float line = max(seam(from.x, 0.003), seam(from.y, 0.003)); tint *= 1.0 - 0.45 * line; gloss *= 1.0 - line;' }, room), foot: k.skin('Stone', { rough: 0.2 }, room), rim: k.skin('Metal', { rough: 0.4, metal: 0.6 }, room) }, css: { foot: '#161617', rim: '#a8a69e', lamp: '#fff3df', ceiling: '#dcdbd6' } });
  const paint = k.skin('Plaster', { rough: 0.62, code: PAINT }, room), wood = k.skin('Stone', { rough: 0.3, code: 'tint *= (0.7 + 0.5 * grains(uv * vec2(0.35, 3.0), 1.1).g) * (0.9 + 0.2 * grains(uv, 0.7).g);' }, room);
  for (const s of [1, -1]) {
    // The well of the stairs is a hall of its own: its walls go up to the ceiling. Over the marble the plaster stands out a little.
    put(stone, block([x0, level + 0.9, Math.min(s * half, s * (half + 0.16))], [last - 0.3, ceiling, Math.max(s * half, s * (half + 0.16))], { bare: 'x-y+', fine: 0.8 }), '#c4c8bb');
    put(paint, block([x0, 5.93, Math.min(s * half, s * (half - 0.05))], [last - 0.3, ceiling, Math.max(s * half, s * (half - 0.05))], { bare: s > 0 ? 'x-y+z+' : 'x-y+z-', fine: 0.8 }), WHITE);
    // A board on the wall for the hand.
    const [rise, run] = goes, slope = rise / run, first = HALF + 0.9, mid = first + 16 * run;
    for (const [a, b, y] of [[first - 0.35, mid + 0.1, 0], [mid + 1.3, mid + 1.4 + 16 * run + 0.2, level / 2]] as [number, number, number][]) {
      const from = y ? mid + 1.4 : first, at = (x: number) => y + (x - from) * slope + 0.93, zs = [s * (half - 0.115), s * (half - 0.065)].sort((p, q) => p - q), board = block([a, 0, zs[0]], [b, 0.15, zs[1]], { fine: 1.2 });
      put(wood, board.map(g => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + at(p.getX(i)) - 0.15); g.computeVertexNormals(); return g; }), '#84603a');
    }
  }
  // A beam before the panel, and between it and the wall, out of sight, the lamps that shine down on the clay.
  put(paint, block([x0 + 0.2, 6.64, -half], [x0 + 0.62, ceiling, half], { bare: 'y+z-z+', fine: 0.6 }), WHITE);
  const shine = k.skin('Glow', { rough: 1, glow: 44 }, room), c = ring(0.019, 6), faint = '#6d6c69';
  for (const z of [-2.1, -0.7, 0.7, 2.1]) put(shine, facing(net(6, 3, (i, j) => [x0 + 0.11 + c[i][0], 6.73 + c[i][1], z + (j / 3 - 0.5) * 1.2, i, j], i => [c[i][0], c[i][1], 0])), faint);
  for (const x of [x0 + 1.5, x0 + 4.2]) for (const z of [-1.9, 0, 1.9]) put(shine, facing(net(6, 3, (i, j) => [x + c[i][0], ceiling - 0.13 + c[i][1], z + (j / 3 - 0.5) * 1.3, i, j], i => [c[i][0], c[i][1], 0])), '#f7f6f2');
  panel(k, upper, end, x0);
}

/** An open page of fired clay, blocks of it set side by side. Figures have real depth: the shape is made of the same heights as the picture of its slopes. */
function panel(k: StationKit, { put, room }: ReturnType<typeof finish>, end: 1 | -1, x0: number) {
  // Where x falls one sees the writer, where it grows the scenes of his novels.
  const which = end > 0 ? 'novels' : 'writer', { long, high, foot, unit, back } = PANEL, clay = panelClay(which, 150), [nu, nv] = [190, 76];
  const look = k.skin('Relief', { rough: 0.62, shine: 0.03, pictures: { slopes: art('oybek', which) }, code: `
    vec4 g = textureGrad(slopes, uv, dx, dy);
    vec2 s = g.xy * 2.0 - 1.0;
    float facing_ = sqrt(max(0.04, 1.0 - dot(s, s)));
    vec3 aside = vec3(0.0, 0.0, ${float(-end)}), out_ = vec3(${float(end)}, 0.0, 0.0);
    n = normalize(aside * s.x + vec3(0.0, 1.0, 0.0) * s.y + out_ * facing_);
    vec2 at = vec2((uv.x - 0.5) * ${float(long * 2 * unit)}, uv.y * ${float(high)});
    vec4 cloud = grains(at, 0.21), fine_ = grains(at, 1.1), brush = grains(at * vec2(0.35, 2.2), 0.9);
    // Soot of forty years in the hollows, what stands out is rubbed pale. Blue and ochre came out of the kiln in clouds; the clay is coarse, and was combed across.
    float open_ = smoothstep(0.15, 0.95, g.z), up_ = smoothstep(0.1, 0.8, g.a);
    tint *= mix(${which === 'writer' ? 'vec3(1.07, 1.0, 0.88), vec3(0.93, 1.0, 1.04)' : 'vec3(1.05, 0.99, 0.93), vec3(0.97, 1.0, 1.05)'}, smoothstep(0.3, 0.7, cloud.g));
    tint *= mix(${which === 'writer' ? 'vec3(0.42, 0.38, 0.32)' : 'vec3(0.50, 0.41, 0.35)'}, vec3(1.0), open_) * (0.84 + 0.3 * up_ + 0.24 * (cloud.a - 0.5) + 0.4 * (brush.g - 0.5) + 0.26 * (fine_.a - 0.5));
    n = normalize(n + (aside * (fine_.a - 0.5) + vec3(0.0, 1.0, 0.0) * (brush.a - 0.5)) * 0.14);
    shade *= mix(0.42, 1.0, open_);
    // Some light comes from everywhere: what looks away from the lamps is dark, not black.
    glow = 0.2 * dot(vLight, vec3(0.333)) * shade;
    // The blocks it was fired in: five over one another, nine side by side.
    vec2 size = vec2(${float((long * 2 * unit) / 9)}, ${float(high / 5)}), q = abs(fract(vec2(at.x / size.x + 0.5, at.y / size.y)) - 0.5) * size, from = size * 0.5 - q;
    float line = max(seam(from.x, 0.004), seam(from.y, 0.004) * step(0.35, dice(floor(vec2(at.x / size.x + 0.5, at.y / size.y + 0.5)))));
    // Figures were made in one piece.
    line *= 1.0 - smoothstep(0.28, 0.5, g.a);
    tint *= (1.0 - 0.4 * line) * (0.95 + 0.1 * dice(floor(vec2(at.x / size.x + 0.5, at.y / size.y)) + 3.0));
    rough = 0.55 + 0.2 * cloud.a;
    gloss *= 0.7;` }, room);
  const uOf = (i: number) => i / nu, vOf = (j: number) => j / nv, X = (i: number) => (uOf(i) * 2 - 1) * long, Y = (j: number) => vOf(j) * 2 - 1;
  const deep = (i: number, j: number) => back + Math.max(0, (clay.height(X(i), Y(j), 1) + 1) * unit);
  // Seen from up the stairs. What is built here for the end where x grows is turned over for the other one: its right hand stays on the right.
  const place = (i: number, j: number, out: number): [number, number, number, number, number] => [x0 + out, foot + vOf(j) * high, -end * X(i) * unit, uOf(i), vOf(j)];
  const warm = new THREE.Color(which === 'writer' ? '#746e65' : '#94857a'), head = new THREE.Color('#9c9583'), glaze = new THREE.Color('#77766a'), worn = new THREE.Color('#bdaea3');
  const shape = toward(net(nu, nv, (i, j) => place(i, j, deep(i, j))), [1, 0, 0]);
  // The face is almost without glaze, coat and hands are greenish.
  const css: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [x, y] = [X(i), Y(j)], h = clay.height(x, y, 1), c = warm.clone();
    if (which === 'writer') {
      const body = Math.max(0, 1 - Math.hypot((x - 0.1) / 0.62, (y + 0.18) / 0.72)), face = Math.max(0, 1 - Math.hypot((x - 0.2) / 0.24, (y - 0.58) / 0.26));
      c.lerp(glaze, Math.min(1, body * 2.2) * Math.min(1, Math.max(0, h + 1) * 9)).lerp(head, Math.min(1, face * 2.4) * Math.min(1, Math.max(0, h + 0.95) * 8));
    } else c.lerp(worn, Math.min(1, Math.max(0, h + 1) * 3));
    c.toArray(css, css.length);
  }
  shape[0].setAttribute('color', new THREE.Float32BufferAttribute(css, 3));
  put(look, shape);
  // The sides of the slab, so that it does not float before the wall.
  const rim = k.once('rim of clay', 'Plaster', { rough: 0.7, code: 'tint *= 0.8 + 0.4 * grains(uv, 0.9).g;' }, room), sides: THREE.BufferGeometry[] = [];
  for (const j of [0, nv]) sides.push(...toward(net(nu, 1, (i, q) => place(i, j, q ? deep(i, j) : 0)), [0, j ? 1 : -1, 0]));
  for (const i of [0, nu]) sides.push(...toward(net(nv, 1, (j, q) => place(i, j, q ? deep(i, j) : 0)), [0, 0, (i ? -1 : 1) * end]));
  put(rim, sides, which === 'writer' ? '#5d5548' : '#85766c');
}
