import * as THREE from 'three';
import { finish } from '../../../engine/metro/ends.ts';
import { BED, cups, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, framed, lines, net, type Point, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { hang, notice, signsOf, stand as board, write } from '../../../engine/metro/signs.ts';
import { blocks, float, type Room, slabs } from '../../../engine/metro/skin.ts';
import { art, shared } from './art.ts';
import { broad, FORM, LOW as SILL, model, type Name, onRound, onSheet, PANELS, type Ray, RAYS, SIDE, STRIP, SUN, sway } from './toshkent-art.ts';

// Toshkent, 1984, under the square before the railway station. Architect A. Tabibov, ceramics by S. Sultanmuratov, the relief over the stairs by
// O. Khabibullin: panels and relief here are drawings of our own on the same subjects. Measured from five photographs that were solved together
// (docs/metro.md); the step of the columns, 6 m, is the scale. Looked at, and not kept in the repository:
//   along the platform, across it, six panels, the relief over the stairs: https://blog.danaejonesphotography.com/2025/12/metro-stations-of-tashkent-uzbekistan/
//   along the platform: https://uz.wikipedia.org/wiki/Fayl:Toshkent_bekati01.webp
//   the stairs: https://commons.wikimedia.org/wiki/File:Tashkent_Metro_station_6.JPG, Adam Harangozó, CC BY-SA 4.0
//   panels and the relief close by: https://uzbloknot.com/2021/02/05/tashkent-metro-a-repository-of-soviet-aesthetics/

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
const [ROW, EDGE, TRACK, WALL] = [3.02, 5, 6.45, 8.5];
/** Half a column; its plinth, the top of its marble, the white neck; the belt, the top and the plaster pad of the capital. */
const [SHAFT, PLINTH, MARBLE, NECK, BELT, SHELF, PAD] = [0.32, 0.084, 3.098, 3.155, 3.29, 3.925, 3.98];
/** Beams along the hall: their underside and their sides; beams across it: underside, half their width, where they lie from a column. */
const [LONG, INNER, OUTER, LOW, BEAM, ACROSS] = [4.037, 2.468, 3.48, 4.394, 0.127, [-2.25, -0.75, 0.75, 2.25]];
/** Between the beams: how far aside and how high the steps of a coffer lie; fields over the middle and over a track; the lamp, half its side. */
const CORNICE: [inset: number, y: number][] = [[0, 4.83], [0, 4.884], [0.06, 4.884], [0.06, 4.933], [0.12, 4.933], [0.12, 5.02]];
const MIDDLE: [number, number][] = [[-INNER, -1.225], [-0.985, 0.985], [1.225, INNER]], AISLE: [number, number][] = [[OUTER, 5.24], [5.44, 7.11], [7.31, 8.43]], LAMP = 0.325;
/** The wall behind a track: top of its black foot, the lower shelf of the frieze and its leaning slabs, the upper shelf. */
const [FOOT, SHELF1, SAW, SHELF2] = [-0.39, [3.207, 3.3], [3.3, 3.66], [3.66, 3.765]];
const PITCH = STEP / 22;
/** Half the way to the stairs; the upper hall: its floor, where beyond the platform it begins, its ceiling and the beams under that. The floor is as far under the eye of the photographer as the platform is on the other photographs, and clears the tunnels. */
const [STAIRS, UP, FROM, SKY, GIRDER] = [3.32, 3.5, 2.75, 6.6, 6.13];

type Flat = [a: number, y: number, c: number];
/** A wall as one sees it who stands before it: `a` to the right, `y` up, `c` out of it. Both walls are laid alike from there. */
const facingWall = (side: 1 | -1) => ([a, y, c]: Flat): [number, number, number] => [-side * a, y, side * (WALL - c)];

/** Mottled marble: cream, rose and grey, every slab from another place of the block, some of them broken through by black veins. */
const PIED = `
float soft_(vec2 at, float lod) { return textureLod(spots, at, lod).g; }
// How near a place lies to one of the cracks that run through a cloud where it changes sign.
float crack(vec2 at, float scale, float wide, float lod) { float v = soft_(at * scale, lod) - 0.5; return smoothstep(wide, wide * 0.25, abs(v)); }
vec3 pied(vec2 at, vec3 mood, float black_) {
  // Streaks run aslant through the slabs, or level where the block was cut along its layers; they fray at their edges.
  vec2 bend = vec2(soft_(at * 0.37, 3.3), soft_(at * 0.37 + 0.43, 3.3)) - 0.5, q = at + bend * 0.34;
  float turn_ = mood.y > 0.5 ? 0.12 : 0.55 + 0.5 * mood.x, c = cos(turn_), s = sin(turn_);
  vec2 r = vec2(q.x * c + q.y * s, q.y * c - q.x * s);
  float run = soft_(r * vec2(0.55, 1.2), 1.2), wisp = soft_(r * vec2(1.2, 2.6) + 0.37, 0.8), fine = grains(at, 1.9).g, dust = grains(at, 5.1).a, field = run + (wisp - 0.5) * 0.5 + (fine - 0.5) * 0.3;
  vec3 tone = mix(vec3(0.72, 0.55, 0.36), vec3(0.68, 0.45, 0.29), smoothstep(0.35, 0.7, wisp) * (0.3 + 0.7 * mood.x));
  tone = mix(tone, vec3(0.80, 0.69, 0.53), smoothstep(0.5, 0.2, field) * 0.7);
  tone = mix(tone, vec3(0.60, 0.32, 0.20), smoothstep(0.56, 0.84, soft_(q * 0.7 + 0.61, 1.6) + (fine - 0.5) * 0.25) * smoothstep(0.45, 0.95, mood.x) * 0.8);
  tone = mix(tone, vec3(0.42, 0.37, 0.33), smoothstep(0.62, 0.86, field) * (0.25 + 0.55 * mood.z));
  // Thin brown threads everywhere; in a few slabs black bands with torn edges.
  float threads = max(crack(r * vec2(0.55, 1.5), 0.62, 0.022, 0.6), crack(q + 0.31, 1.15, 0.016, 0.4) * 0.7) * smoothstep(0.35, 0.6, fine + 0.1);
  float band = soft_(r * vec2(0.95, 2.0) + 0.13, 0.6) + (wisp - 0.5) * 0.25 + (fine - 0.5) * 0.7 + (dust - 0.5) * 0.3, torn = smoothstep(0.60, 0.76, band) * black_, grain_ = smoothstep(0.50, 0.66, soft_(r * vec2(0.45, 6.0) + 0.7, 0.4) + (fine - 0.5) * 0.3) * step(0.5, mood.y) * (0.35 + 0.65 * mood.z);
  tone = mix(tone, vec3(0.33, 0.30, 0.25), smoothstep(0.50, 0.68, band) * (0.3 + 0.45 * black_));
  tone = mix(tone, vec3(0.22, 0.16, 0.12), grain_ * 0.62);
  tone = mix(tone, vec3(0.24, 0.16, 0.11), threads * 0.55);
  tone = mix(tone, vec3(0.090, 0.082, 0.070), torn * 0.84);
  return tone * (0.80 + 0.30 * fine + 0.14 * dust);
}`;
/** Slabs of it in courses of a foot; `post`: which column or frame, `cut`: how far along a course the slabs are cut, 0 for one slab to a course; `black`: how strong the black veins are. */
const courses = (from: number, post: string, cut: number, black = 1) => `
    float row = floor((uv.y - ${from}) / 0.335), y = uv.y - ${from} - row * 0.335;
    vec2 post = ${post}, in_ = vec2(uv.x, y), slab = post * 7.0 + vec2(row * 3.1 + own.x * 1.3, row + own.z * 1.7);
    float line = seam(min(y, 0.335 - y), 0.0035);
    ${cut ? `float s = uv.x / ${float(cut)} + dice(vec2(row, post.x)) * 5.0, c = floor(s); in_.x = (s - c) * ${float(cut)}; slab += vec2(c * 2.3, c); line = max(line, seam(min(in_.x, ${float(cut)} - in_.x), 0.0035));` : ''}
    float t = dice(post + 3.0);
    vec3 mood = vec3(clamp(dice(post + 1.0) * 0.5 + dice(slab + 8.0) * 0.6, 0.0, 1.0), t > 0.72 ? 0.9 : 0.12, dice(slab + 9.0));
    tint *= vec3(1.04, 0.985, 0.90) * pied((dice(slab) > 0.5 ? in_ : vec2(-in_.x, 0.335 - y)) + vec2(dice(slab + 2.0), dice(slab + 4.0)) * 19.0, mood, ${float(black)} * smoothstep(0.62, 0.9, dice(slab + 10.0) * 0.8 + 0.3 * dice(post + 5.0))) * (0.86 + 0.24 * dice(slab + 6.0));
    tint *= 1.0 - 0.5 * line;
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 7.0) - 0.5)) * 0.008;
    gloss *= 1.0 - line;`;

export default function toshkent(k: StationKit) {
  // What is mirrored changes every step halfway between two hearts: here it does so just beside the columns, not in the middle of their faces.
  const hall = k.room([-HALF, BED, -WALL], [HALF, 4.6, WALL], { step: STEP, heart: [2.56, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const marble = k.skin('Stone', { rough: 0.14, more: PIED, code: courses(PLINTH, 'vec2(floor(place.x / 6.0 + 0.5), sign(place.z))', 0) });
  const plaster = k.skin('Plaster', { rough: 0.68, shine: 0.025, code: 'vec4 g = grains(uv, 0.37); tint *= (0.95 + 0.1 * g.g) * (own.y < -0.5 ? 0.92 : 1.4);' });
  const black = k.skin('Stone', { rough: 0.24, code: slabs({ size: [0.62, 0.5], shift: 0.5, kind: 'granite', drawn: 0.7, seam: 0.003 }) });

  // The floor: pale granite in strips across the hall, no two of one width, and a broad black strip of three rows under the columns.
  const floor = k.skin('Stone', {
    rough: 0.2, mirror: true, code: `
    float az = abs(place.z), side = sign(place.z), dark_ = smoothstep(2.412 - point, 2.412 + point, az) * (1.0 - smoothstep(3.61 - point, 3.61 + point, az)), rim = smoothstep(4.46 - point, 4.46 + point, az);
    vec2 id, at;
    float from, wide = 0.003, run, size, row, in_, high_;
    if (az > 2.412 && az < 3.61) { row = az < 2.739 ? 0.0 : az < 3.131 ? 1.0 : 2.0; in_ = az - (row < 0.5 ? 2.412 : row < 1.5 ? 2.739 : 3.131); high_ = row < 0.5 ? 0.327 : row < 1.5 ? 0.392 : 0.479; run = place.x; size = 0.62; row += 10.0 + side * 20.0; }
    else if (az > 4.46) { row = 40.0 + side; in_ = az - 4.46; high_ = 0.54; run = place.x; size = 0.8; }
    else { run = place.x; size = 0.47; row = 0.0; in_ = 0.5; high_ = 1.0; }
    // Joints lie anyhow: every one is moved by a throw of the dice.
    float s = run / size + dice(vec2(row, 3.0)) * 7.0, c = floor(s), a = c + (dice(vec2(c, row)) - 0.5) * 0.56, b = c + 1.0 + (dice(vec2(c + 1.0, row)) - 0.5) * 0.56;
    if (s < a) { b = a; c -= 1.0; a = c + (dice(vec2(c, row)) - 0.5) * 0.56; } else if (s > b) { a = b; c += 1.0; b = c + 1.0 + (dice(vec2(c + 1.0, row)) - 0.5) * 0.56; }
    from = min(s - a, b - s) * size;
    if (row == 0.0) {
      // In a strip the slabs are a foot long or two.
      float q = (place.z + 9.0) / 0.36 + dice(vec2(c, 8.0)) * 5.0, e = floor(q), f = e + (dice(vec2(e, c)) - 0.5) * 0.5, h = e + 1.0 + (dice(vec2(e + 1.0, c)) - 0.5) * 0.5;
      if (q < f) { h = f; e -= 1.0; f = e + (dice(vec2(e, c)) - 0.5) * 0.5; } else if (q > h) { f = h; e += 1.0; h = e + 1.0 + (dice(vec2(e + 1.0, c)) - 0.5) * 0.5; }
      from = min(from, min(q - f, h - q) * 0.36);
      id = vec2(c, e);
      at = vec2((s - a) * size, (q - f) * 0.36);
    } else { from = min(from, min(in_, high_ - in_)); id = vec2(c, row); at = vec2((s - a) * size, in_); }
    float t = dice(id + 2.0), speck = mix(granite(quarry(at, id)), 1.0, smoothstep(0.004, 0.02, point) * 0.4), line = seam(from, wide);
    vec3 pale = mix(vec3(0.335, 0.34, 0.325), vec3(0.365, 0.355, 0.325), t) * (0.93 + 0.13 * dice(id + 5.0)) * (0.9 + 0.2 * grains(place.xz, 0.33).g) * mix(speck, 1.0, 0.3);
    tint = mix(pale * mix(1.0, 0.8, rim), vec3(0.014, 0.016, 0.020) * (0.75 + 0.6 * t) * speck, dark_);
    // White mortar shows between the black slabs, dirt between the pale ones.
    tint = mix(tint * (1.0 - 0.34 * line * (1.0 - dark_)), vec3(0.11), line * dark_ * 0.7);
    lean += vec3(dice(id + 7.0) - 0.5, 0.0, dice(id + 8.0) - 0.5) * 0.004;
    // Worn by forty years of soles; the black stone keeps its polish longer.
    rough = mix(mix(0.12, 0.19, grains(place.xz, 0.21).g), 0.10, dark_) + rim * 0.15;
    float yellow = smoothstep(4.40 - point, 4.40 + point, az) * (1.0 - smoothstep(4.46 - point, 4.46 + point, az));
    tint = mix(tint, vec3(0.62, 0.40, 0.05) * (0.8 + 0.35 * grains(place.xz, 1.3).a), yellow * 0.9);
    // On the axis: a grate in every other bay, two iron lids before the stairs.
    vec2 iron_ = abs(vec2(mod(place.x + 41.47 + 6.0, 12.0) - 6.0, place.z)) - vec2(0.2, 0.165);
    float grate = smoothstep(point, -point, max(iron_.x, iron_.y)) * step(abs(place.x), 50.0), lid = 0.0, far = 1.0;
    for (int i = 0; i < 2; i++) far = min(far, length(vec2(place.x + (i == 0 ? 45.87 : 44.45), place.z)));
    lid = smoothstep(0.27 + point, 0.27 - point, far);
    tint = mix(tint, vec3(0.10, 0.10, 0.095) * (0.35 + 0.9 * smoothstep(0.35, 0.5, abs(fract(place.z / 0.033) - 0.5) + smoothstep(0.005, 0.02, point))), grate);
    tint = mix(tint, vec3(0.17, 0.175, 0.175) * (1.0 - 0.6 * max(seam(abs(far - 0.215), 0.012), seam(abs(far - 0.268), 0.01))) * (0.8 + 0.4 * grains(place.xz, 2.1).g), lid);
    gloss *= (1.0 - line) * (1.0 - 0.6 * max(grate, lid)) * mix(1.2, 0.55, dark_);
    rough = mix(rough, 0.5, max(yellow, max(grate, lid)));`,
  });
  const xs = lines(-3, 3, 0.75), zs = lines(EDGE, -EDGE, 0.75, [3.61, 3.34, 2.7, 2.41, -2.41, -2.7, -3.34, -3.61]);
  k.add('bay', floor, net(xs.length - 1, zs.length - 1, (i, j) => [xs[i], 0, zs[j], xs[i], zs[j]], () => [0, 1, 0]), '#9a9890');

  // The ceiling: white beams across and along, between them coffers that go up in three steps to a square lamp.
  const white = '#dedcd6', lamp = k.skin('Glow', { rough: 0.7, glow: 15, code: 'glow *= 0.8 + 0.3 * smoothstep(0.5, 0.2, max(abs(uv.x), abs(uv.y)));' }), glass = k.skin('Glass', { rough: 0.25, shine: 0.05 });
  const sides: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
  /** `cut`: that side is the edge of a bay, where the other half of the coffer begins. */
  const coffer = ([x0, x1]: number[], [z0, z1]: number[], cut: number) => {
    const at = ([d, y]: [number, number]) => ({ x: [cut < 0 ? x0 : x0 + d, cut > 0 ? x1 : x1 - d], z: [z0 + d, z1 - d], y }), corner = (r: ReturnType<typeof at>, side: number, i: number): [number, number] => (side < 2 ? [r.x[side], r.z[i]] : [r.x[i], r.z[side - 2]]), shapes: THREE.BufferGeometry[] = [];
    for (let n = 1; n < CORNICE.length; n++) for (let side = 0; side < 4; side++) {
      // The sides of the beams go up as far as the first step.
      if ((side === 0 && cut < 0) || (side === 1 && cut > 0) || (n === 1 && side < 2)) continue;
      const [p, q] = [at(CORNICE[n - 1]), at(CORNICE[n])];
      shapes.push(...toward(net(1, 1, (i, j) => { const r = j ? q : p, [x, z] = corner(r, side, i); return [x, r.y, z, side < 2 ? z : x, r.y]; }), q.y > p.y ? sides[side] : [0, -1, 0]));
    }
    return shapes;
  };
  /** A level piece of it. A corner in the angle of two walls sees nothing of the light, so there are some a hand's breadth inside too; `hole`: a square left out in the middle. */
  const level = ([x0, x1]: number[], [z0, z1]: number[], y: number, hole?: number[][]) => {
    const fill = (xs_: number[], zs_: number[]) => xs_.slice(1).flatMap((_, i) => zs_.slice(1).flatMap((_2, j) => (hole && i === hole[2][0] && j === 1 ? [] : toward(net(1, 1, (p, q) => [xs_[i + p], y, zs_[j + q], xs_[i + p], zs_[j + q]]), [0, -1, 0]))));
    return hole ? fill([...new Set([x0, ...hole[0], x1])], [z0, ...hole[1], z1]) : x1 - x0 > 0.5 && z1 - z0 > 0.5 ? fill([x0, (x0 + x1) / 2, x1], [z0, (z0 + z1) / 2, z1]) : fill([x0, x0 + 0.05, x1 - 0.05, x1], [z0, z1]);
  }, H1 = CORNICE[0][1], TOP = CORNICE[5][1], DEEP_ = CORNICE[5][0];
  const fields = (cx: number, reach: number[], cut: number, z: [number, number], lit: boolean | null, put: (look: THREE.Material, shapes: THREE.BufferGeometry[], css: string) => void) => {
    const xs_ = [cut < 0 ? reach[0] : reach[0] + DEEP_, cut > 0 ? reach[1] : reach[1] - DEEP_], zs_ = [z[0] + DEEP_, z[1] - DEEP_], mid = (z[0] + z[1]) / 2, size = lit ? LAMP : 0.36;
    put(plaster, coffer(reach, z, cut), white);
    if (lit === null) { put(plaster, level(xs_, zs_, TOP), white); return; }
    const square = [Math.max(-3, cx - size), Math.min(3, cx + size)];
    put(plaster, level(xs_, zs_, TOP, [square, [mid - size, mid + size], [cut < 0 ? 0 : 1]]), white);
    put(lit ? lamp : glass, toward(net(1, 1, (i, j) => { const pz = mid + (j * 2 - 1) * size; return [square[i], TOP, pz, square[i] - cx, pz - mid]; }), [0, -1, 0]), lit ? '#eef2ff' : '#7d8074');
  };
  const one = (look: THREE.Material, shapes: THREE.BufferGeometry[], css: string) => void k.add('bay', look, shapes, css), pair = (look: THREE.Material, shapes: THREE.BufferGeometry[], css: string) => void both('bay', look, shapes, css);
  for (const cx of [-3, -1.5, 0, 1.5, 3]) {
    const reach = [Math.max(-3, cx - 0.75 + BEAM), Math.min(3, cx + 0.75 - BEAM)], cut = cx === -3 ? -1 : cx === 3 ? 1 : 0, middle = cx % 3 === 0;
    for (const [n, z] of MIDDLE.entries()) fields(cx, reach, cut, z, (n === 1) === middle, one);
    for (const z of [[-1.225, -0.985], [0.985, 1.225]]) one(plaster, level(reach, z, H1), white);
    for (const [n, z] of AISLE.entries()) fields(cx, reach, cut, z, n ? null : !middle, pair);
    for (const z of [[5.24, 5.44], [7.11, 7.31], [8.43, WALL]]) pair(plaster, level(reach, z, H1), white);
    const [u, v] = [[reach[0], reach[0] + 0.1, reach[1] - 0.1, reach[1]], [LOW, LOW + 0.06, H1 - 0.06, H1]];
    pair(plaster, toward(net(3, 3, (i, j) => [u[i], v[j], WALL, u[i], v[j]]), [0, 0, -1]), white);
    // Two dark blue rosettes of ceramics side by side.
    if (!middle) for (const z of [5.89, 6.5]) pair(k.once('rosette', 'Stone', { rough: 0.16, shine: 0.05, thin: true, code: 'float a = atan(uv.y, uv.x), r = length(uv) / 0.155, small = smoothstep(0.004, 0.02, point); n += (across * cos(a) + up * sin(a)) * sin(r * 12.0) * 0.5 * (1.0 - small) + (across * -sin(a) + up * cos(a)) * sin(a * 8.0) * 0.6 * r * (1.0 - small); tint *= 0.5 + 0.9 * grains(uv, 2.3).g + 0.25 * sin(a * 8.0) * r;' }), rosette(cx, z), '#1c2c5c');
  }
  const beam = (x: number, zs_: number[]) => [
    ...[1, -1].flatMap(s => toward(net(zs_.length - 1, 1, (i, j) => [x + s * BEAM, j ? CORNICE[1][1] : LOW, zs_[i], zs_[i], j * 0.49]), [s, 0, 0])),
    ...toward(net(1, zs_.length - 1, (i, j) => [x + (i * 2 - 1) * BEAM, LOW, zs_[j], i * 0.25, zs_[j]]), [0, -1, 0]),
  ];
  for (const x of ACROSS) {
    k.add('bay', plaster, beam(x, [-INNER, -2.1, -1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6, 2.1, INNER]), white);
    both('bay', plaster, beam(x, [OUTER, 3.95, 4.5, 5.1, 5.8, 6.7, 7.6, WALL]), white);
  }
  both('bay', plaster, sheet([[INNER, H1], [INNER, LONG], [OUTER, LONG], [OUTER, H1]], lines(-3, 3, 0.75, ACROSS.flatMap(x => [x - BEAM, x + BEAM])), { fine: 0.8 }), white);

  // Columns.
  const stand = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(g => g.translate(0, 0, ROW));
  both('bay', marble, stand(block([-SHAFT, PLINTH, -SHAFT], [SHAFT, MARBLE, SHAFT], { bare: 'y+', fine: 0.65 })));
  both('bay', black, stand(block([-0.3, 0, -0.3], [0.3, PLINTH, 0.3], { bare: 'y+y-', fine: 0.7 })), '#1b1c1e');
  both('bay', plaster, stand([...block([-0.29, MARBLE, -0.29], [0.29, NECK, 0.29], { bare: 'y+y-', fine: 0.7 }), ...pad()]), '#e2e0d8');
  const glaze = k.skin('Stone', {
    rough: 0.24, shine: 0.05, more: `const vec4 BOLL[${BOLLS.length}] = vec4[${BOLLS.length}](${BOLLS.map(b => `vec4(${b.map(float).join()})`).join()});\n`, code: `
    float col = floor(place.x / 6.0 + 0.5), small = smoothstep(0.004, 0.016, point);
    vec2 home = vec2(place.x - 6.0 * col, abs(place.z) - ${ROW}), quarter = vec2(sign(home.x) + 2.0 * sign(home.y), col + 40.0 * sign(place.z));
    vec4 g = grains(uv + col * 0.37 + sign(place.z) * 0.13, 0.9), f = grains(uv, 4.7);
    if (uv.x > 15.0) {
      // The pipes of the bush.
      float s = sin((uv.x - 20.0) * 9.0 * 6.2832);
      n += across * cos((uv.x - 20.0) * 9.0 * 6.2832) * 0.75 * (1.0 - small);
      shade *= mix(0.55 + 0.5 * smoothstep(-0.9, 0.5, s), 0.85, small);
      tint *= mix(vec3(0.62, 0.74, 0.86), vec3(2.1, 1.95, 1.4), smoothstep(-0.2, 1.0, s));
      gloss *= 0.45;
      rough += 0.08;
    } else if (uv.x > 9.5) {
      if (uv.x < 10.3) {
        // Four pointed hollows between pale ridges, over them as many shallow scallops.
        float in_ = abs(fract((uv.x - 10.0) / 0.065) - 0.5) * 2.0, y = uv.y - 3.712, wide_ = 0.86 * sqrt(clamp((0.158 - y) / 0.06, 0.0, 1.0)) * smoothstep(-0.025, 0.045, y), hollow = smoothstep(0.0, 0.16 + small, wide_ - in_), top_ = smoothstep(0.14, 0.158, y);
        tint *= mix(vec3(1.25, 1.2, 1.12), mix(vec3(0.26, 0.33, 0.39), vec3(0.5, 0.6, 0.66), in_), hollow) * mix(1.0, 0.72 + 0.3 * in_, top_);
        shade *= 1.0 - 0.3 * hollow;
      }
    } else if (uv.x > 5.8) {
      // Bolls of cotton: the foremost of them at every place, a soft fold where two meet.
      vec2 p = vec2(uv.x - 6.0, uv.y), slope = vec2(0.0);
      float best = -1.0, next = -1.0;
      for (int i = 0; i < ${BOLLS.length}; i++) { vec2 d = p - BOLL[i].xy; float h = BOLL[i].z * BOLL[i].z - dot(d, d); if (h <= 0.0) continue; h = sqrt(h) + BOLL[i].w; if (h > best) { next = best; best = h; slope = d / max(h - BOLL[i].w, 0.016); } else next = max(next, h); }
      n += (across * slope.x + up * slope.y) * 0.7;
      shade *= mix(0.72, 1.0, smoothstep(0.0, 0.02, best - next)) * mix(0.75, 1.0, smoothstep(0.0, 0.03, best));
      tint *= mix(vec3(0.72, 0.74, 0.96), vec3(1.28, 1.26, 1.24), smoothstep(-0.9, 0.6, slope.y)) * (0.86 + 0.28 * f.g);
      gloss *= 0.5;
      rough += 0.1;
    } else if (uv.x > 0.9 && uv.x < 2.9) {
      // Crystals: thin bright edges, a fold down the middle of a face; those of the upper tier end above in a pointed arch.
      float c = (uv.x - 1.0) * 10.0, s = clamp(fract(c) / 0.6, 0.0, 1.0), e = abs(s * 2.0 - 1.0), rim_ = smoothstep(0.84 - small * 0.2, 1.0, e);
      if (c > 15.5) tint *= mix(vec3(0.92), vec3(0.36, 0.31, 0.27) * (0.5 + 11.0 * uv.y), smoothstep(0.0, 0.10 + small, min(0.9 - e, min(uv.y / 0.045 - 0.25, 1.4 - 0.55 * e - uv.y / 0.045))));
      else {
        if (c > 10.0) {
          float over = uv.y - 3.893 + 0.06 * pow(e, 1.7);
          tint *= mix(vec3(1.0), vec3(0.62, 0.70, 0.80), smoothstep(0.0, 0.003 + point, over));
          rim_ = max(rim_ * step(over, 0.0), smoothstep(0.006 + point, 0.0, abs(over)));
          tint *= mix(0.9, 1.08, smoothstep(0.45, 0.55, s));
        }
        tint *= 1.0 + 0.42 * rim_;
        tint = mix(tint, vec3(dot(tint, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.08, 1.06), 0.4 * rim_);
        n += across * (s - 0.5) * 0.35 * (1.0 - small);
      }
    } else if (uv.y > ${NECK} && uv.y < ${BELT} && uv.x > -0.9) {
      // Triangles cut into the belt: those that hang are deep, those that stand are its slanting sill.
      float t = (uv.y - ${NECK + 0.026}) / 0.083, p = (uv.x + 0.24) / 0.0533, q = abs(fract(p) - 0.5) * 2.0;
      if (t > 0.0 && t < 1.0 && abs(uv.x) < 0.24) {
        bool up_ = t < 1.0 - q;
        float deep = up_ ? min(t * 1.5, 1.0 - q - t) : min((1.0 - t) * 1.5, t - 1.0 + q);
        tint *= mix(1.0 - (up_ ? 0.52 : 0.9) * smoothstep(0.02, 0.16, deep), 0.5, small);
        gloss *= 0.5;
      }
      tint *= 1.0 + 0.5 * smoothstep(0.012, 0.0, abs(uv.y - ${BELT - 0.012}));
    } else if (uv.x < -0.9) {
      // The shelf is laid of tiles, each from another firing.
      bool aside_ = abs(home.x) > abs(home.y);
      float t = aside_ ? home.y : home.x, far = abs(t), tile_ = far < 0.112 ? 0.0 : far < 0.254 ? 1.0 : 2.0, line = seam(min(abs(far - 0.112), abs(far - 0.254)), 0.004);
      tint *= mix(vec3(1.06, 1.14, 1.06), vec3(0.62, 0.72, 1.02), dice(vec2(tile_ * sign(t) + (aside_ ? 7.0 : 0.0) * sign(home.x) + 20.0, quarter.y))) * (1.0 + 0.25 * line) * (1.0 - 0.45 * smoothstep(0.005, 0.0, abs(uv.y - ${SHELF + 0.006})));
    }
    // Glaze runs: thick and dark in one place, thin and pale in the next; one corner came out green, another blue.
    if (uv.x < 2.5) tint *= 0.78;
    if (uv.x > 0.9 && uv.x < 2.5) { float blue = clamp(dice(quarter) * 0.7 + 0.3 + 0.25 * sign(home.x), 0.0, 1.0); tint *= mix(vec3(0.92, 1.12, 0.92), vec3(0.97, 0.96, 1.1), blue); tint = mix(vec3(dot(tint, vec3(0.3, 0.6, 0.1))) * vec3(0.86, 1.05, 1.06), tint * mix(vec3(0.9), vec3(0.72, 0.78, 0.84), blue), 0.62 + 0.38 * blue); }
    tint *= (0.72 + 0.56 * g.g) * (0.9 + 0.2 * f.a) * mix(vec3(1.0), vec3(0.88, 1.06, 1.0), smoothstep(0.5, 0.8, g.a));
    rough += 0.1 * g.a;
    // What looks down, or lies deep in a hollow, has nothing bright to mirror.
    gloss *= 0.75 * smoothstep(-0.85, -0.2, own.y) * mix(0.35, 1.0, smoothstep(0.02, 0.12, max(vTint.r, max(vTint.g, vTint.b))));
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.022;`,
  });
  both('bay', glaze, stand(capital()));
  tracks(k, hall, { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // The walls behind the tracks: grey marble, a frieze of leaning slabs between two shelves, black down to the track.
  const grey = k.skin('Stone', { rough: 0.38, shine: 0.04, code: blocks({ high: 0.335, short: 0.45, pair: 1.4, tones: ['0.60, 0.59, 0.54', '0.54, 0.54, 0.505', '0.60, 0.54, 0.45'], drawn: 0.5, vary: 0.06 }) });
  const gaps = [...[-32.63, 32.63].map(a => [a - 1.57, a + 1.57]), [-0.13 - 3.07, -0.13 + 3.07]].sort((p, q) => p[0] - q[0]), INSETS = [-16.4, 16.4];
  for (const side of [1, -1] as const) {
    const to = facingWall(side), out: [number, number, number] = [0, 0, -side], left: [number, number, number] = [side, 0, 0];
    const plate = (as: number[], [y0, y1]: number[], c: number, rows = 1) => toward(net(as.length - 1, rows, (i, j) => [...to([as[i], y0 + ((y1 - y0) * j) / rows, c]), as[i], y0 + ((y1 - y0) * j) / rows]), out);
    const under = (as: number[], y: number, c: number) => toward(net(as.length - 1, 1, (i, j) => [...to([as[i], y, j * c]), as[i], j * c]), [0, -1, 0]);
    for (let n = 0; n <= gaps.length; n++) {
      const [from, until] = [n ? gaps[n - 1][1] : -HALF, n < gaps.length ? gaps[n][0] : HALF], as = lines(from, until, 0.75);
      k.add('hall', grey, [...plate(as, [SHELF2[1], LOW], 0), ...plate(as, SHELF2, 0.05), ...under(as, SHELF2[0], 0.05), ...plate(as, SHELF1, 0.05), ...under(as, SHELF1[0], 0.05)]);
      k.add('hall', black, plate(as, [SHELF1[0] - 0.025, SHELF1[0]], 0), '#131313');
      for (let i = Math.floor(from / PITCH + 1e-6); i < until / PITCH; i++) {
        const [p, q] = [Math.max(from, i * PITCH), Math.min(until, (i + 1) * PITCH)];
        if (q - p < 0.002) continue;
        // Its left edge stands out, its right one lies in the wall.
        const stands = (a: number) => 0.05 * (1 - (a - i * PITCH) / PITCH);
        const m = q - p < PITCH - 1e-6 ? 2 : 1, a = (u: number) => p + ((q - p) * u) / m, y = (v: number) => SAW[0] + ((SAW[1] - SAW[0]) * v) / m;
        k.add('hall', grey, [...toward(net(m, m, (u, v) => [...to([a(u), y(v), stands(a(u))]), a(u), y(v)]), out), ...toward(net(1, 1, (u, v) => [...to([p, SAW[v], u * stands(p)]), p + u * 0.05, SAW[v]]), left)]);
      }
      const cuts = INSETS.filter(a => a > from && a < until).flatMap(a => [a - 0.5, a + 0.5]), stops = [from, ...cuts, until];
      for (let i = 0; i < stops.length; i += 2) { const part = lines(stops[i], stops[i + 1], 0.75); k.add('hall', grey, plate(part, [FOOT, SHELF1[0] - 0.025], 0, 6)).add('hall', black, plate(part, [BED, FOOT], -0.01, 2), '#17181a'); }
    }
  }
  const tin = k.skin('Metal', { rough: 0.5, metal: 0.4, code: 'vec4 g = grains(uv, 0.7); tint *= 0.7 + 0.5 * g.g;' }), night = k.skin('Plaster', { rough: 0.9, shine: 0.02 });
  for (const side of [1, -1] as const) for (const a of INSETS) cups(k, -side * a, side, { wall: WALL, foot: FOOT, top: SHELF1[0], rows: 4, plate: tin, back: night }, ['#4a4640', '#423e39', '#37332f', '#56514a']);
  const clad = k.skin('Stone', { rough: 0.24, more: PIED, code: courses(-1.55, 'vec2(floor(place.x / 12.0 + 0.5) + 31.0, sign(place.z))', 0.47, 0.35) + 'tint *= vec3(1.0, 0.95, 0.98);' }), sheets = { sheet: shared(art('toshkent', 'panels', '#4a5a86')), slopes: shared(art('toshkent', 'panelReliefs')) };
  const tiled = (thin: boolean) => k.skin('Relief', {
    rough: 0.2, shine: 0.055, ...(thin && { thin: true as const }), pictures: sheets, code: `
    vec4 paint = textureGrad(sheet, uv, dx, dy), g = grains(place.xy, 0.41), f = grains(place.xy, 2.9);
    tint *= paint.rgb * 1.5 * (0.62 + 0.72 * g.g) * (0.92 + 0.16 * f.a);
    if (abs(own.z) > 0.5) carve(slopes, uv, dx, dy, 0.62, n, shade);
    // Glaze never lies quite even.
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.035;
    rough = 0.3 + 0.1 * g.a;
    gloss *= 0.6;`,
  }), body = tiled(false), things = tiled(true);
  for (const [name, side, a] of [['wreath', -1, -32.63], ['scroll', -1, -0.13], ['doves', -1, 32.63], ['orchard', 1, -32.63], ['branch', 1, -0.13], ['globe', 1, 32.63]] as [Name, 1 | -1, number][]) ceramics(k, name, side, a, clad, body, things);

  // Dark flat lamps under the beams along the hall, by turns on one side and the other.
  for (const s of [1, -1]) for (let x = -s * 3 - 48; x < HALF; x += 12) if (x > -HALF) k.add('hall', tin, block([x - 0.31, LONG - 0.07, s * 2.97 - 0.15], [x + 0.31, LONG, s * 2.97 + 0.15], { bare: 'y+', fine: 1 }), '#2b2b2a');


  for (const [x, z] of [[-28.9, -2.35], [-10.8, -2.35], [7.2, 2.35], [25.2, -2.35], [-22.8, 2.35], [37.2, 2.35]]) bench(k, hall, x, z);
  // Matt boards: the lamps of this hall would veil the letters. In this order they fit on their sheet.
  signsOf(k).look.uniforms.skinShine.value = 0.008;
  hang(k, 15, { y: 2.98, top: LOW, high: 0.5 });
  for (const s of [1, -1]) for (const x of [-33, -3, 27]) board(k, x, { z: s * 2.97, y: 2.95, wide: 1.35, high: 0.5, hung: LONG, css: '#1b1d22' });
  for (const s of [1, -1] as const) for (const x of [-18.2, 12]) notice(k, s * x, s, { wall: WALL });
  for (const end of [1, -1] as const) stairs(k, end, plaster);
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, 0.68);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** A bench: a broad varnished seat in a dark frame on three bows of black steel. */
function bench(k: StationKit, hall: Room, x: number, z: number, long = 2.3) {
  const wood = k.once('seat', 'Stone', { rough: 0.3, code: 'vec4 g = grains(uv * vec2(0.3, 3.0), 1.7); vec2 rim_ = vec2(1.15, 0.28) - abs(uv); tint *= (0.7 + 0.55 * g.g) * (own.y > 0.5 ? mix(0.42, 1.0, smoothstep(0.03, 0.034, min(rim_.x, rim_.y))) : 0.5);' }, hall), iron = k.once('bows', 'Metal', { rough: 0.45, metal: 0.9 }, hall);
  k.add('hall', wood, block([-long / 2, 0.395, -0.28], [long / 2, 0.47, 0.28], { fine: 0.6 }).map(g => g.translate(x, 0, z)), '#a8702c');
  const bow = new THREE.CatmullRomCurve3([[-0.19, 0.4], [-0.185, 0.12], [-0.15, 0.035], [-0.07, 0.016], [0.07, 0.016], [0.15, 0.035], [0.185, 0.12], [0.19, 0.4]].map(([a, y]) => new THREE.Vector3(0, y, a)));
  for (const u of [-0.9, 0, 0.9]) k.add('hall', iron, new THREE.TubeGeometry(bow, 12, 0.016, 5).translate(x + u, 0, z), '#17181a');
  k.post(x, z, long, 0.56, 0, 0.5);
}
/** The pad between a capital and its beam: low, with corners between its edges, where light can find them. */
const pad = () => { const ys = [PAD, PAD + 0.015, LONG - 0.015, LONG], w = 0.37; return [0, 1, 2, 3].flatMap(side => toward(net(1, 3, (i, j) => [(i * 2 - 1) * w, ys[j], w, (i * 2 - 1) * w, ys[j]]), [0, 0, 1]).map(g => g.rotateY((side * Math.PI) / 2))); };
/** A round of glazed leaves on the ceiling, a hand's breadth deep. */
function rosette(x: number, z: number) {
  const N = 10, at = (i: number, r: number, y: number): [number, number, number, number, number] => { const a = (i / N) * Math.PI * 2, q = r * (i % 2 ? 0.93 : 1); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q, Math.cos(a) * q, Math.sin(a) * q]; };
  return toward(net(N, 2, (i, j) => at(i, [0.158, 0.13, 0][j], [4.95, 4.925, 4.935][j])), [0, -1, 0]);
}

/** A panel: a frame of marble that stands out from the wall, and in it the ceramics, whose ground lies a foot deeper: steps, a niche under an arch, houses and trees, the figures. */
function ceramics(k: StationKit, name: Name, side: 1 | -1, a0: number, clad: THREE.Material, body: THREE.Material, things: THREE.Material) {
  const { form, slabs: houses, balls, clay: [cx, cy, r] } = PANELS[name], { half, top, niche, arch, band, foot, base, steps } = FORM[form], wide = form === 'wide', rim = wide ? 3.07 : 1.57;
  const [FRONT, BACK] = [0.08, -0.12], wall = facingWall(side), to = (x: number, y: number, d: number) => wall([a0 + x, y, d + BACK]), out: [number, number, number] = [0, 0, -side], right: [number, number, number] = [-side, 0, 0], left: [number, number, number] = [side, 0, 0];
  // Marble: uv along the wall.
  const stone = (g: THREE.BufferGeometry | THREE.BufferGeometry[]) => k.add('hall', clad, g), D = FRONT - BACK;
  const holes: { a: [number, number]; b: [number, number] }[] = wide ? [{ a: [-SIDE.middle, SIDE.middle], b: [SILL, top] }, ...[1, -1].flatMap(e => [{ a: [Math.min(e * SIDE.from, e * half), Math.max(e * SIDE.from, e * half)] as [number, number], b: [SILL, SIDE.top] as [number, number] }, { a: [Math.min(e * SIDE.middle, e * SIDE.from), Math.max(e * SIDE.middle, e * SIDE.from)] as [number, number], b: [SILL, SIDE.tooth] as [number, number] }])] : [{ a: [-half, half], b: [SILL, top] }];
  stone(toward(framed([-rim, rim], [BED, LOW], holes, (x, y) => to(x, y, D), 0.6), out));
  for (const [e, look] of [[1, right], [-1, left]] as const) stone(toward(net(1, 8, (i, j) => { const y = BED + ((LOW - BED) * j) / 8; return [...to(e * rim, y, D - i * 0.1), i * 0.1, y]; }), look));
  // Its edges round the ceramics, as deep as the first step, and the whole depth where there is none.
  const reveal = (x0: number, y0: number, x1: number, y1: number, look: [number, number, number], deep: number) => stone(toward(net(1, 3, (i, j) => { const [x, y] = [x0 + ((x1 - x0) * j) / 3, y0 + ((y1 - y0) * j) / 3]; return [...to(x, y, D - i * deep), x + i * deep, y + i * deep]; }), look));
  reveal(-half, SILL, half, SILL, [0, 1, 0], D);
  for (const [e, look] of [[1, left], [-1, right]] as const) {
    reveal(e * half, SILL, e * half, wide ? SIDE.top : steps, look, wide ? 0.03 : D);
    if (!wide) reveal(e * half, steps, e * half, top, look, 0.03);
    else { reveal(e * SIDE.middle, steps, e * SIDE.middle, top, look, 0.03); reveal(e * SIDE.from, steps, e * SIDE.from, SIDE.top, look.map(v => -v) as [number, number, number], 0.03); reveal(e * SIDE.middle, SIDE.tooth, e * SIDE.from, SIDE.tooth, [0, -1, 0], D); reveal(e * SIDE.from, SIDE.top, e * half, SIDE.top, [0, -1, 0], 0.03); for (const [x, way] of [[SIDE.middle, 1], [SIDE.from, -1]]) reveal(e * x, SIDE.tooth, e * x, steps, look.map(v => v * way) as [number, number, number], D); }
  }
  reveal(wide ? -SIDE.middle : -half, top, wide ? SIDE.middle : half, top, [0, -1, 0], 0.03);

  // Ceramics: every place takes its glaze from the same place of the sheet, sides take that of their edge.
  const shapes: THREE.BufferGeometry[] = [], small: THREE.BufferGeometry[] = [], at = (x: number, y: number, d: number): [number, number, number, number, number] => [...to(x, y, d), ...onSheet(name, x, y)];
  const face = (nu: number, nv: number, place: (i: number, j: number) => [x: number, y: number, d: number], look = out) => toward(net(nu, nv, (i, j) => at(...place(i, j))), look);
  const flat = (x0: number, y0: number, x1: number, y1: number, d: number, fine = 0.45) => { const [us, vs] = [lines(x0, x1, fine), lines(y0, y1, fine)]; return face(us.length - 1, vs.length - 1, (i, j) => [us[i], vs[j], d]); };
  const cube = (x: number, y: number, w: number, h: number, d: number, fine = 1) => [...flat(x, y, x + w, y + h, d, fine), ...face(1, 1, (i, j) => [x + w - 0.002, y + j * h, i * d], right), ...face(1, 1, (i, j) => [x + 0.002, y + j * h, i * d], left), ...face(1, 1, (i, j) => [x + i * w, y + h - 0.002, j * d], [0, 1, 0]), ...face(1, 1, (i, j) => [x + i * w, y + 0.002, j * d], [0, -1, 0])];
  shapes.push(...flat(-half, SILL, half, wide ? SIDE.top : top, 0, 0.4), ...(wide ? flat(-SIDE.middle, SIDE.top, SIDE.middle, top, 0, 0.4) : []));
  const depth = (n: number) => (n < STRIP.count ? 0.17 - n * 0.042 : 0);
  /** Steps of the frame: down a side as far as `feet` say, null where there is none. */
  const stepped = (x0: number, x1: number, high: number, feet: [number, number]) => { for (let n = 0; n < STRIP.count; n++) {
    const d = n * STRIP.wide, w = STRIP.wide, [c, next] = [depth(n), depth(n + 1)], y1 = high - d;
    for (const [x, way, low] of [[x0 + d, 1, feet[0]], [x1 - d, -1, feet[1]]] as const) {
      const [p, q] = [Math.min(x, x + way * w), Math.max(x, x + way * w)], y0 = low === SILL ? SILL : low + d;
      shapes.push(...flat(p, y0, q, y1, c, 0.8), ...face(1, 4, (i, j) => [x + way * (w - 0.002), y0 + ((y1 - w - y0) * j) / 4, c + (next - c) * i], way > 0 ? right : left));
      if (y0 > SILL) shapes.push(...face(1, 1, (i, j) => [p + i * w, y0 + 0.002, j * c], [0, -1, 0]));
    }
    shapes.push(...flat(x0 + d + w, y1 - w, x1 - d - w, y1, c, 0.8), ...face(3, 1, (i, j) => [x0 + d + w + ((x1 - x0 - 2 * (d + w)) * i) / 3, y1 - w + 0.002, c + (next - c) * j], [0, -1, 0]));
  } };
  if (wide) { stepped(-SIDE.middle, SIDE.middle, top, [steps, steps]); stepped(SIDE.from, half, SIDE.top, [steps, SILL]); stepped(-half, -SIDE.from, SIDE.top, [SILL, steps]); } else stepped(-half, half, top, [steps, steps]);
  // The band over the niche leans in to it; the plate of the niche, its edge seen from the side.
  const N = 16, line = (i: number, q: number): [number, number] => { const a = (i / N) * Math.PI; return [Math.cos(a) * q, arch + Math.sin(a) * q]; }, low = arch - 0.12;
  shapes.push(...face(N, 1, (i, j) => [...line(i, j ? band : niche), j ? 0.13 : 0.06]), ...[1, -1].flatMap(e => [...face(1, 1, (i, j) => [e * (i ? band : niche), j ? arch : low, i ? 0.13 : 0.06]), ...face(1, 1, (i, j) => [e * (band - 0.002), j ? arch : low, i * 0.13], e > 0 ? right : left), ...face(1, 1, (i, j) => [e * (i ? band : niche), low + 0.002, j * (i ? 0.13 : 0.06)], [0, -1, 0]), ...cube(Math.min(e * (band + 0.005), e * (band + 0.15)), low + 0.09, 0.145, 0.2, 0.07)]));
  for (let i = 0; i < N; i++) { const [[x, y]] = [line(i + 0.5, band)]; shapes.push(...face(1, 1, (u, v) => [...line(i + u, band - 0.002), v * 0.13], [x * -side, y - arch, 0])); }
  const rows = [...lines(foot, arch, 0.35), ...[0.3, 0.6, 0.85, 0.98].map(t => arch + t * niche)];
  shapes.push(...face(4, rows.length - 1, (i, j) => { const y = rows[j], w = y > arch ? Math.sqrt(Math.max(0, niche ** 2 - (y - arch) ** 2)) : niche; return [(i / 2 - 1) * w, y, 0.05]; }), ...[1, -1].flatMap(e => face(1, 3, (i, j) => [e * (niche - 0.002), base + ((low - base) * j) / 3, i * 0.05], e > 0 ? right : left)));
  shapes.push(...cube(-niche, base, niche * 2, foot - base, 0.17, 0.6));
  if (!wide) for (const e of [1, -1]) shapes.push(...cube(e > 0 ? niche : -half, 0.305, half - niche, 0.13, 0.11, 0.7));
  else for (const e of [1, -1]) {
    const span = (p: number, q: number) => [Math.min(e * p, e * q), Math.abs(q - p)] as const, put = (p: number, q: number, y0: number, y1: number, d: number) => { const [x, w] = span(p, q); shapes.push(...cube(x, y0, w, y1 - y0, d, 0.9)); };
    for (let i = 3; i >= 0; i--) put(0.57 + i * 0.088, 0.668 + i * 0.088, foot + 0.08, 2.4 - i * 0.045, 0.15 - i * 0.03);
    put(SIDE.post[0], SIDE.post[1], 0.3, SIDE.tooth, 0.09);
    put(SIDE.field[1], SIDE.edge[0], 0.3, SIDE.tooth + 0.25, 0.09);
    put(SIDE.from + 0.224, SIDE.edge[1], 2.8, 2.93, 0.15);
    put(1.13, 2.155, 0.2, 0.3, 0.13);
  }
  for (const [x, y, w, h, d] of houses) small.push(...cube(x, y, w, h, d));
  const still = (g: THREE.BufferGeometry[]) => g.map(s => { const n = s.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, ...out); return s; });
  // Half-balls: the sheet knows how they are round.
  for (const [x, y, q] of balls) small.push(...still(face(7, 2, (i, j) => { const a = (i / 7) * Math.PI * 2, t = [1, 0.7, 0][j] * q; return [x + Math.cos(a) * t, y + Math.sin(a) * t, 0.02 + Math.sqrt(q * q - t * t) * 1.1]; })));
  // The figures stand out from the plate as far as they were modelled.
  const size = 58, clay = model(name, size), cells: [number, number][] = [], of = (v: Float32Array, i: number, j: number) => v[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))];
  let heights = Float32Array.from(clay.h, v => (v <= -0.99 ? 0 : 0.35 + Math.max(0, v) * r * 6));
  for (let n = 0; n < 2; n++) { const was = heights; heights = Float32Array.from(was, (_, k_) => { const [i, j] = [k_ % size, Math.floor(k_ / size)]; return (of(was, i, j) * 4 + of(was, i + 1, j) * 2 + of(was, i - 1, j) * 2 + of(was, i, j + 1) * 2 + of(was, i, j - 1) * 2 + of(was, i + 1, j + 1) + of(was, i - 1, j - 1) + of(was, i + 1, j - 1) + of(was, i - 1, j + 1)) / 16; }); }
  const high = (i: number, j: number) => 0.049 + 0.085 * Math.min(1.4, of(heights, i, j));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if ([0, 1].some(p => [0, 1].some(q => high(i + p, j + q) > 0.052))) cells.push([i, j]);
  const spot = new Map<number, number>(), [p, uv, index]: number[][] = [[], [], []], corner = (i: number, j: number) => { const key = j * 100 + i, found = spot.get(key); if (found !== undefined) return found; const [x, y] = [cx + ((i / size) * 2 - 1) * r, cy + (1 - (j / size) * 2) * r], [px, py, pz, u, v] = at(x, y, high(i, j)); p.push(px, py, pz); uv.push(u, v); spot.set(key, spot.size); return spot.size - 1; };
  for (const [i, j] of cells) { const [s, t, u, v] = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]; index.push(s, v, u, s, u, t); }
  const figure = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  figure.computeVertexNormals();
  k.add('hall', body, shapes).add('hall', things, [...small, ...still(toward(figure, out))]);
}

type Tint = string | ((x: number, y: number, z: number) => string);
/** Gives a shape its colours. */
function painted(g: THREE.BufferGeometry, css: Tint) {
  const p = g.getAttribute('position'), colours = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(typeof css === 'string' ? css : css(p.getX(i), p.getY(i), p.getZ(i))).toArray(colours, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
const PALE = '#f4f8f8', MINT = '#cfe0da', SEA = '#8fb0b4', DEEP = '#30506a', BLUE = '#7691d6', COBALT = '#5a70b8', LILAC = '#9aa2d2', SKIES = '#b1c8e2', COTTON = '#dcdce6', SOFFIT = '#77756f';
/** Cotton of a capital: every boll aside, up, its radius, how far it stands before the others. */
const BOLLS: [number, number, number, number][] = [[0, 3.668, 0.076, 0], [0, 3.61, 0.058, 0.022], [-0.07, 3.64, 0.052, 0.002], [0.07, 3.64, 0.052, 0.002], [-0.103, 3.588, 0.046, 0.008], [0.103, 3.588, 0.046, 0.008]];
/** The crystals round a corner, from below: half of their plan as [aside, out, lower edge], the other half mirrors it; the glaze of every face. */
const TIERS: { plan: [number, number, number][]; high: number; tones: string[] }[] = [
  { plan: [[0.24, 0.398, 3.365], [0.285, 0.402, 3.328], [0.346, 0.371, 3.335]], high: 3.49, tones: [SEA, LILAC, BLUE, SKIES, PALE] },
  { plan: [[0.24, 0.4, 3.55], [0.306, 0.41, 3.55], [0.358, 0.39, 3.55]], high: 3.67, tones: [COBALT, SKIES, '#6a8ddb', SKIES, '#c6d8ea'] },
  { plan: [[0.24, 0.408, 3.725], [0.294, 0.418, 3.725], [0.392, 0.392, 3.715]], high: 3.872, tones: ['#8fb4bd', '#8cb2cf', BLUE, '#a9c2de'] },
];
/** A capital of glaze over the axis of its column, as the photographs of it give it from three sides: a belt of triangles, at every corner a block of crystals in three tiers, and on every face a niche between two double ribs, where cotton grows out of a bush of pipes under four pointed hollows. */
function capital() {
  const shapes: THREE.BufferGeometry[] = [], core = 0.235;
  const add = (g: THREE.BufferGeometry | THREE.BufferGeometry[], css: Tint) => { for (const s of [g].flat()) shapes.push(painted(s, css)); };
  add(block([-SHAFT, NECK, -SHAFT], [SHAFT, BELT, SHAFT], { bare: 'y+', fine: 0.7 }), '#9dbccf');
  add(block([-core, BELT, -core], [core, SHELF, core], { bare: 'y+y-', fine: 0.7 }), DEEP);
  // The shelf on top, its corners cut off.
  const [w, cut] = [0.43, 0.06], eight: Point[] = [[w - cut, -w], [w, cut - w], [w, w - cut], [w - cut, w], [cut - w, w], [-w, w - cut], [-w, cut - w], [cut - w, -w], [w - cut, -w]];
  const shelf = column(eight, [[SHELF - 0.006, 0.985], [SHELF + 0.004, 1], [PAD, 1]], { crease: 10, fine: 1 }), along = shelf.getAttribute('uv');
  for (let i = 0; i < along.count; i++) along.setX(i, -1 - along.getX(i));
  add(shelf, '#94b3cf');
  add(toward(net(8, 1, (i, j) => { const [x, z] = eight[i], q = j ? 0.5 : 0.985; return [x * q, SHELF - 0.006, z * q, x * q, z * q]; }, () => [0, -1, 0]), [0, -1, 0]), DEEP);
  for (let side = 0; side < 4; side++) {
    const turn = (g: THREE.BufferGeometry | THREE.BufferGeometry[]) => [g].flat().map(s => s.rotateY((side * Math.PI) / 2));
    // The corner to the right, from this face round to the next one. Under every tier its crystals are cut off aslant, and that is dark.
    const plans = TIERS.map(({ plan }) => [...plan, ...[...plan].reverse().slice(plan[2][0] === plan[2][1] ? 1 : 0).map(([x, z, y]): [number, number, number] => [z, x, y])]);
    for (const [n, plan] of plans.entries()) plan.slice(1).forEach((q, i) => {
      const p = plan[i], look: [number, number, number] = [p[1] - q[1], 0, q[0] - p[0]], { high, tones } = TIERS[n], id = 1 + n * 0.5 + i * 0.1;
      add(turn(toward(net(1, n > 1 ? 2 : 1, (u, v) => { const [x, z, low] = u ? q : p, k = v > 1 ? 1.03 : 1, y = [low, n > 1 ? high : high + 0.04, SHELF][v]; return [x * k, y, z * k, id + u * 0.06, y]; }), look)), tones[i]);
      // Down to the belt, or back to the tier below.
      add(turn(toward(net(1, 1, (u, v) => { const [x, z, low] = u ? q : p, k = 0.972; return n ? [x * (v ? 1 : k), low - (v ? 0 : 0.045), z * (v ? 1 : k), 2.6 + u * 0.06, v * 0.045] : [v ? x : Math.min(x, 0.32), v ? low : BELT + 0.002, v ? z : Math.min(z, 0.32), id + u * 0.06, v ? low : BELT]; }), look)), n ? TIERS[n].tones[i] : LILAC);
    });
    for (const s of [1, -1]) {
      // A double rib: its bright face and the one turned to the niche, [lower, upper edge aside; out; from, to]. Between their heads a dark wedge.
      type Row = [near: number, far: number, out: number, yNear: number, yFar: number];
      const rib = (rows: Row[], back: number, css: string) => add(turn(toward(net(1, rows.length - 1, (i, j) => { const [a, b, o, y0, y1] = rows[j], y = i ? y1 : y0; return [s * (i ? b : a), y, i ? o : o - back, 3 + i * 0.06, y]; }), [0, 0, 1])), css);
      rib([[0.176, 0.24, 0.405, 3.45, 3.365], [0.176, 0.24, 0.405, 3.8, 3.8], [0.171, 0.247, 0.412, 3.871, 3.871], [0.236, 0.257, 0.428, SHELF, SHELF]], 0, PALE);
      rib([[0.13, 0.176, 0.402, 3.52, 3.52], [0.13, 0.176, 0.405, 3.8, 3.8], [0.112, 0.171, 0.412, 3.871, 3.871], [0.09, 0.1, 0.428, SHELF, SHELF]], 0.016, MINT);
      const quad = (points: [number, number, number][], look: [number, number, number], css: string) => add(turn(toward(net(1, 1, (i, j) => { const [u, y, o] = points[j * 2 + i]; return [s * u, y, o, 3.3 + i * 0.06, y]; }), look)), css);
      quad([[0.171, 3.871, 0.41], [0.171, 3.871, 0.41], [0.09, SHELF, 0.427], [0.236, SHELF, 0.427]], [0, -0.2, 1], '#64807f');
      quad([[0.176, 3.34, 0.33], [0.24, 3.305, 0.33], [0.176, 3.45, 0.405], [0.24, 3.365, 0.405]], [0, -1, 0.2], SOFFIT);
      quad([[0.176, BELT, 0.32], [0.24, BELT, 0.32], [0.176, 3.34, 0.33], [0.24, 3.305, 0.33]], [0, 0, 1], SEA);
      quad([[0.13, 3.5, 0.26], [0.176, 3.5, 0.26], [0.13, 3.52, 0.386], [0.176, 3.52, 0.402]], [0, -1, 0.1], SOFFIT);
      quad([[0.176, BELT, core], [0.176, BELT, 0.325], [0.176, 3.52, core], [0.176, 3.52, 0.405]], [-s, 0, 0], '#4f7486');
      quad([[0.13, 3.51, core], [0.13, 3.52, 0.386], [0.13, 3.8, core], [0.13, 3.8, 0.389]], [-s, 0, 0], SEA);
    }
    // The bush of pipes, rounded below.
    add(turn(toward(net(9, 3, (i, j) => { const a = (i / 9) * Math.PI, r = [0.2, 0.82, 1, 1][j]; return [Math.cos(a) * 0.146 * (j ? r : 0.72), [BELT, 3.306, 3.355, 3.56][j], (j > 2 ? 0.285 : 0.297) + Math.sin(a) * 0.078 * r, 20 + i / 9, j * 0.07]; }), [0, 0, 1])), (_, y) => (y < 3.3 ? '#3f55a4' : '#6b86cc'));
    // Cotton: a trunk before the pipes, and a head of bolls; how round they are the look knows, which finds them by uv.
    add(turn(toward(net(2, 4, (i, j) => { const [y, h, o] = [[3.312, 0.02, 0.35], [3.35, 0.025, 0.392], [3.49, 0.026, 0.394], [3.535, 0.05, 0.396], [3.566, 0.09, 0.386]][j], s = i - 1; return [s * h, y, o - (s ? 0.012 : 0), 5 + i * 0.03, y]; }), [0, 0, 1])), '#b9c9e2');
    const middle = 3.625, out = (u: number, y: number) => 0.384 + Math.max(0, ...BOLLS.map(([a, b, r, f]) => (f + Math.sqrt(Math.max(0, r * r - (u - a) ** 2 - (y - b) ** 2))) * 0.62)), rim = (turn_: number) => { const [c, s] = [Math.cos(turn_), Math.sin(turn_)]; return Math.max(...BOLLS.map(([a, b, r]) => { const k = a * c + (b - middle) * s, d = r * r - (a * a + (b - middle) ** 2 - k * k); return d > 0 ? k + Math.sqrt(d) : 0; })); };
    add(turn(toward(net(14, 3, (i, j) => { const a = (i / 14) * Math.PI * 2, r = rim(a) * [0.001, 0.62, 1, 0.98][j], [u, y] = [Math.cos(a) * r, middle + Math.sin(a) * r]; return [u, y, j === 3 ? 0.28 : j === 2 ? 0.388 : out(u, y), 6 + u, y]; }), [0, 0, 1])), COTTON);
    // Four hollows lean out over it to the shelf, folded between their ridges; their points are cut by the look.
    for (let i = 0; i < 8; i++) add(turn(toward(net(1, 2, (u, j) => { const n = i + u, x = (n - 4) * 0.0325, y = [3.712, 3.866, SHELF][j]; return [x, y, n % 2 ? [0.335, 0.365, 0.402][j] : [0.402, 0.406, 0.426][j], 10.13 + x, y]; }), [0, 0, 1])), SEA);
    add(turn(toward(net(4, 1, (i, j) => [(i - 2) * 0.065, j ? 3.712 : 3.68, j ? 0.402 : 0.3, 10.5 + i * 0.065, j * 0.1]), [0, -1, 0.3])), SOFFIT);
  }
  return shapes;
}

/** One end: a short way under the beams of the hall, the relief over the stairs, and the hall where they climb. */
function stairs(k: StationKit, end: 1 | -1, plaster: ReturnType<StationKit['skin']>) {
  const hall = k.rooms[0];
  finish(k, hall, { end, half: HALF, stairs: STAIRS, top: LOW, wall: WALL, track: TRACK, door: CORNICE[0][1] + 0.1, level: true, from: FROM, landing: 2.7, floor: UP, long: 24, wide: STAIRS, high: SKY - UP, gates: 7, boards: 2.12, exits: end > 0 ? [5, 4, 3] : [1, 2], looks: { end: k.once('end wall', 'Stone', { rough: 0.3, shine: 0.04, code: blocks({ high: 0.335, short: 0.45, pair: 1.4, tones: ['0.60, 0.59, 0.54', '0.54, 0.54, 0.505', '0.60, 0.54, 0.45'], drawn: 0.5, vary: 0.06 }) + 'tint *= vec3(1.45, 1.7, 2.3);' }, hall), ceiling: plaster, steps: k.once('steps', 'Stone', { rough: 0.3, code: slabs({ size: [1.1, 0.31], shift: 0.37, kind: 'granite', drawn: 0.5, seam: 0.003 }) + `tint *= vec3(1.9, 1.9, 1.85); if (abs(n.y) > 0.5) { float nose = smoothstep(0.045, 0.03, fract((place.x - ${float(HALF + 0.9)} * sign(place.x)) * sign(place.x) / 0.31) * 0.31); tint *= 1.0 - 0.4 * nose; }` }, hall) } }, {
    line: false,
    stone: room => k.skin('Stone', { rough: 0.32, shine: 0.035, code: 'vec2 at = uv.yx; ' + slabs({ size: [0.62, 0.19], shift: 'wild', kind: 'limestone', drawn: 0.8, seam: 0.0028, dark: 0.6, vary: 0.12 }).replaceAll('uv.', 'at.') + 'tint *= vec3(0.30, 0.35, 0.41);' }, room),
    floor: room => k.skin('Stone', { rough: 0.2, mirror: true, code: slabs({ size: [0.6, 0.45], shift: 'wild', kind: 'granite', drawn: 0.5, seam: 0.003, vary: 0.1 }) + 'tint *= vec3(1.3, 1.28, 1.2);' }, room),
    more: (put, room, { x0, x1 }) => {
      const white = '#dedcd6', chalk = k.skin('Plaster', { rough: 0.66, code: 'tint *= 0.95 + 0.1 * grains(uv, 0.4).g;' }, room), lamp = k.skin('Glow', { rough: 0.6, glow: 15 }, room), near = k.skin('Glow', { rough: 0.6, glow: 15 });
      // The beams of the hall go on to the wall with the relief, two lamps between them.
      for (const x of [HALF + 0.75, HALF + 2.25]) put(plaster, block([x - BEAM, LOW, -INNER], [x + BEAM, H, INNER], { bare: 'y+z+z-', fine: 0.6 }), white);
      for (const s of [1, -1]) {
        put(plaster, block([HALF, LONG, s > 0 ? INNER : -STAIRS], [x0 - 0.3, H, s > 0 ? STAIRS : -INNER], { bare: s > 0 ? 'x-x+y+z+' : 'x-x+y+z-', fine: 0.6 }), white);
        put(near, toward(net(1, 1, (i, j) => [HALF + 1.5 + (i * 2 - 1) * LAMP, H - 0.02, s * 1.85 + (j * 2 - 1) * LAMP, i, j]), [0, -1, 0]), '#eef2ff');
      }
      // The wall over the way down, seen from the platform: plaster, its lower edge lower than the ceiling.
      put(plaster, block([x0 - 0.3, SUN.low, -STAIRS], [x0, H, STAIRS], { bare: 'z+z-y+x+', fine: 0.6 }), white);
      // Over the stairs and the hall: heavier beams, a lamp in every field.
      const n = Math.round((x1 - x0) / 1.5), step = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        put(chalk, toward(sheet([[-STAIRS, SKY - 0.01], [STAIRS, SKY - 0.01]], [i ? x + 0.25 : x, x + 0.75, i < n - 1 ? x + step - 0.25 : x + step], { fine: 1.1 }), [0, -1, 0]), white);
        if (i) put(chalk, block([x - 0.25, GIRDER, -3.2], [x + 0.25, SKY, 3.2], { bare: 'y+z+z-', fine: 0.8 }), white);
        put(lamp, toward(net(1, 4, (u, v) => [x + step / 2 + (u - 0.5) * 0.3, SKY - 0.05, (v / 4 - 0.5) * 2.4, u, v]), [0, -1, 0]), '#f1f4ff');
      }
      relief(k, room, end);
      put(chalk, toward(net(6, 3, (i, j) => [x0 + 0.1, GIRDER + [0, 0.05, 0.42, SKY - GIRDER][j], (i / 3 - 1) * STAIRS, i, j * 0.15]), [1, 0, 0]), white);
      put(chalk, toward(net(6, 1, (i, j) => [x0 + j * 0.1, GIRDER, (i / 3 - 1) * STAIRS, i, j * 0.1]), [0, -1, 0]), white);
      for (const s of [1, -1]) put(chalk, sheet([[s * 3.2, SKY], [s * 3.2, 5.76], [s * STAIRS, 5.76]], lines(x0, x1, 0.8), { fine: 0.5 }).flatMap((g, i) => toward(g, i ? [0, -1, 0] : [0, 0, -s])), white);
    },
  });
  // What hangs under the relief: where trains go, a greeting, the way to the railway station.
  const signs = signsOf(k), body = k.once('board body', 'Metal', { rough: 0.5, metal: 0.4 }), x = end * (HALF + FROM - 0.35), [wide, high, low] = [2.3, 0.54, 3.0];
  k.add('hall', body, block([x - 0.07, low - 0.03, -wide / 2 - 0.03], [x + 0.07, low + high + 0.03, wide / 2 + 0.03], { fine: 2 }), '#15171b');
  for (const way of [1, -1] as const) k.add('hall', signs.look, signs.face(`under the relief ${end} ${way}`, wide, high, 200, (c, { stops, here }, w, h) => {
    const third = w / 3, going = way === end, out = k.exits[end].join(', ');
    c.fillStyle = '#0c0d10';
    c.fillRect(0, 0, w, h);
    // Two of the three ways out beyond the end where x grows open at the railway station.
    for (const [i, css, big, small] of [[0, '#2b4a8f', ...(going ? ['Xush kelibsiz!', 'Добро пожаловать в Ташкент'] : ['Oq yo‘l!', 'Счастливого пути'])], [2, '#8f3b22', ...(!going ? ['Poyezdlarga', 'К поездам'] : end > 0 ? ['Temir yo‘l vokzali', 'Северный вокзал: 4, 5'] : ['Shaharga chiqish', `Выход в город: ${out}`])]] as [number, string, string, string][]) {
      c.fillStyle = css;
      c.fillRect(i * third + 0.015, 0.02, third - 0.03, h - 0.04);
      write(c, big, (i + 0.5) * third, h * 0.42, 0.11, '#ffffff', { align: 'center', wide: third - 0.1, weight: 700 });
      write(c, small, (i + 0.5) * third, h * 0.68, 0.075, '#ffffff', { align: 'center', wide: third - 0.1 });
    }
    c.fillStyle = '#f2c12e';
    c.fillRect(third + 0.16, 0.035, third - 0.32, 0.085);
    write(c, stops[here].uz.toUpperCase(), w / 2, 0.08, 0.062, '#14181d', { align: 'center', weight: 700 });
    // Whoever looks along `way` has the first track on the right when that is where x grows.
    const [back, on] = [stops.slice(0, here).reverse(), stops.slice(here + 1)], [l, r] = way > 0 ? [back, on] : [on, back];
    l.forEach((s, i) => write(c, s.uz, third + 0.05, 0.155 + i * 0.043, 0.036, '#f2c12e', { wide: third / 2 - 0.08 }));
    r.forEach((s, i) => write(c, s.uz, third * 2 - 0.05, 0.155 + i * 0.043, 0.036, '#f2c12e', { align: 'right', wide: third / 2 - 0.08 }));
  }).rotateY((-way * Math.PI) / 2).translate(x - way * 0.073, low + high / 2, 0), '#4a4438');
}
const H = CORNICE[0][1] + 0.1;

/** The relief over the stairs: three rounds one on another, lamps behind their rims, flames of gilt on every one, and a shield in the middle. */
function relief(k: StationKit, room: Room, end: 1 | -1) {
  const { radii: [R1, R2, R3], out: [D1, D2, D3], field: D4, y: mid, half, low, high, rim, shield } = SUN, x0 = HALF + FROM, [UPPER, UNDER] = [high - mid, mid - low], which = end > 0 ? 1 : 0;
  // As one sees it from the stairs: aside to the right, up from the middle, out of the wall.
  const to = (x: number, y: number, d: number): [number, number, number] => [end * (x0 + d), mid + y, -end * x], front: [number, number, number] = [end, 0, 0];
  const pictures = { sheet: shared(art('toshkent', 'round', '#8f887d')), slopes: shared(art('toshkent', 'roundRelief')) };
  const stone = k.skin('Relief', { rough: 0.62, shine: 0.035, pictures, code: `
    vec4 paint = textureGrad(sheet, uv, dx, dy), g = grains(place.zy, 0.9), f = grains(place.zy, 3.7);
    tint *= paint.rgb * vec3(1.06, 1.03, 0.98) * (0.86 + 0.26 * g.g) * (0.92 + 0.16 * f.a);
    if (abs(own.x) > 0.5) carve(slopes, uv, dx, dy, 1.0, n, shade);
    n += (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.12 * smoothstep(0.012, 0.003, point);` }, room), glow = k.skin('Glow', { rough: 1, glow: 47 }, room);
  const shapes: THREE.BufferGeometry[] = [], lamps: THREE.BufferGeometry[] = [];
  const face = (nu: number, nv: number, place: (i: number, j: number) => [x: number, y: number, d: number], look: [number, number, number] = front, on = -1) => toward(net(nu, nv, (i, j) => { const [x, y, d] = place(i, j); return [...to(x, y, d), ...onRound(on, x, y)] as [number, number, number, number, number]; }), look);
  const turn = (a: number, q: number): [number, number] => [Math.cos(a) * q, Math.sin(a) * q];
  /** How far from the middle the field ends in that direction. */
  const ends = (a: number) => Math.min(half / Math.max(1e-6, Math.abs(Math.cos(a))), (Math.sin(a) > 0 ? UPPER : UNDER) / Math.max(1e-6, Math.abs(Math.sin(a))));
  const aside = (a: number): [number, number, number] => [0, Math.sin(a), -end * Math.cos(a)];
  /** The rim of a round: a raised band, its outer side, and behind that the lamp that shines on the next round. `span`: between which directions a circle of that radius goes. */
  const edge = (q: number, d: number, next: number, span: (r: number) => number[], n: number, on = -1, cut = false) => {
    const band: [number, number][] = [[q - rim, d], [q - rim * 0.82, d + 0.022], [q - 0.012, d + 0.022], [q, d + 0.008]], along = (r: number, t: number) => { const [from, until] = span(r); return from + (until - from) * t; };
    shapes.push(...face(n, 3, (i, j) => [...turn(along(band[j][0], i / n), band[j][0]), band[j][1]], front, on));
    for (let i = 0; i < n; i++) {
      const [a, b] = [along(q, i / n), along(q, (i + 1) / n)], look = aside((a + b) / 2);
      shapes.push(...face(1, 1, (u, v) => [...turn(u ? b : a, q - 0.002), v ? d + 0.008 : next + 0.06], look, on));
      lamps.push(...face(1, 1, (u, v) => [...turn(u ? b : a, q - 0.035), v ? next + 0.05 : next + 0.008], look));
    }
    if (cut) for (const e of [0, 1]) shapes.push(...face(3, 1, (i, j) => [...turn(along(band[i][0], e), band[i][0]), j ? band[i][1] : d - 0.002], [0, turn(along(q, e), q)[1] < 0 ? -1 : 1, 0], on));
  };
  const FULL = Math.PI * 2, n = 48;
  shapes.push(...face(n, 3, (i, j) => [...turn((i / n) * FULL, [0, 0.45, 0.8, R1 - rim][j]), D1], front, which));
  edge(R1, D1, D2, () => [0, FULL], n, which);
  // The second round is cut off above and below, the third and the field are only seen at its sides. Corners crowd where the lamps are near.
  const near = [0, 0.045, 0.1, 0.2, 0.36, 0.6, 1];
  const bends = (q: number) => { const list = [Math.asin(UPPER / q), -Math.asin(UNDER / q), Math.atan2(UPPER, half), -Math.atan2(UNDER, half)]; return [...list, ...list.map(a => Math.PI - a)].flatMap(a => [a, a + FULL, a - FULL]); };
  const ring = (from: number, until: number, d: number, a0: number, a1: number, m: number) => { const as = lines(a0, a1, Math.abs(a1 - a0) / m, bends(Math.min(until, 4))); shapes.push(...face(as.length - 1, near.length - 1, (i, j) => { const q = Math.max(from, Math.min(until, ends(as[i]))); return [...turn(as[i], from + (q - from) * near[j]), d]; })); };
  ring(R1 - 0.03, R2 - rim * 0.9, D2, 0, FULL, 48);
  for (const s of [1, -1]) {
    const flip = (a: number) => (s > 0 ? a : Math.PI - a), cut = (q: number) => [flip(-Math.asin(UNDER / q)), flip(Math.asin(UPPER / q))], [a2, b2, a3, b3] = [-Math.asin(UNDER / R2), Math.asin(UPPER / R2), -Math.asin(UNDER / R3), Math.asin(UPPER / R3)];
    edge(R2, D2, D3, cut, 14, -1, true);
    ring(R2 - 0.03, R3 - rim * 0.9, D3, flip(a2), flip(b2), 14);
    edge(R3, D3, D4, cut, 10, -1, true);
    ring(R3 - 0.03, 9, D4, flip(a3), flip(b3), 10);
    shapes.push(...face(1, 3, (i, j) => [s * half, -UNDER + ((UPPER + UNDER) * j) / 3, i * D4], [0, 0, -end * s]));
  }
  // Its lower edge, as thick as the round that ends there.
  const [x2, x3] = [R2, R3].map(q => Math.sqrt(q * q - UNDER * UNDER));
  for (const [p, q, d] of [[-half, -x3, D4], [-x3, -x2, D3], [-x2, x2, D2], [x2, x3, D3], [x3, half, D4]]) shapes.push(...face(Math.ceil((q - p) / 0.6), 1, (i, j) => [p + ((q - p) * i) / Math.ceil((q - p) / 0.6), -UNDER + 0.003, j * d], [0, -1, 0]));
  // Flames: ridges that grow from their foot and run out to a point.
  const flame = ([a, from, to_, w, ridge, seed, blunt]: Ray, d: number, s: number) => {
    const way = s > 0 ? a : Math.PI - a, aside_ = s > 0 ? 1 : -1;
    if (ends(a) < from + 0.05) return;
    /** At `t` of its length: `e` 1 and -1 its edges, 0 its ridge. */
    const at = (t: number, e: number): [number, number, number] => {
      const off = (sway(seed, t) + e * broad(t, blunt)) * w * aside_, [x, y] = turn(way, from + t * (to_ - from)), [x1, y1] = [x - Math.sin(way) * off, y + Math.cos(way) * off];
      return [Math.max(-half, Math.min(half, x1)), Math.max(-UNDER, Math.min(UPPER, y1)), d + (e ? 0.001 : 0.003 + ridge * (0.3 + broad(t, blunt) * 0.7) * (t < 1 ? 1 : 0.15))];
    };
    for (const e of [1, -1]) shapes.push(...face(6, 1, (i, j) => at(i / 6, j ? 0 : e)));
    // Its foot, seen over the rim.
    shapes.push(...face(1, 1, (i, j) => at(0, j ? 0 : i * 2 - 1), [0, -Math.sin(way), end * Math.cos(way)]));
  };
  for (const [i, d] of [[1, D2], [2, D3], [3, D4]]) for (const r of RAYS[i]) for (const s of [1, -1]) flame(r, d, s);
  // The shield.
  const { half: w, top, low: foot, out: D0 } = shield, lip = foot + 0.085, half_: Point[] = [[w, top], [w, lip + 0.14], [w - 0.03, lip + 0.05], [w - 0.14, lip], [0.25, lip - 0.005], [0.12, lip - 0.025], [0, foot]], outline = [...half_, ...[...half_].reverse().slice(1).map(([x, y]): Point => [-x, y])];
  const plate = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))), [p, uv] = [plate.getAttribute('position'), plate.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) { const [x, y] = [p.getX(i), p.getY(i)]; uv.setXY(i, ...onRound(which, x, y)); p.setXYZ(i, ...to(x, y, D0)); }
  plate.computeVertexNormals();
  shapes.push(...toward(plate, front));
  outline.forEach(([x, y], i) => { const [x1, y1] = outline[(i + 1) % outline.length]; shapes.push(...face(1, 1, (u, v) => [(u ? x1 : x) * 0.997, (u ? y1 : y) * 0.997, v ? D0 : D1], [0, x - x1, -end * (y1 - y)], which)); });
  k.add('hall', stone, shapes).add('hall', glow, lamps, '#ffc272');
  const name = words('ТОШКЕНТ', { high: 0.136, thick: 0.029, deep: 0.022, gap: 0.03 });
  k.add('hall', k.skin('Stone', { rough: 0.5, thin: true }, room), name.shape.rotateY((end * Math.PI) / 2).translate(end * (x0 + D0), mid + 0.585, 0), '#c5c0b6');
}
