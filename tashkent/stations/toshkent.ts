import * as THREE from 'three';
import { finish } from '../../engine/metro/ends.ts';
import { BED, bench, cups, tracks } from '../../engine/metro/fittings.ts';
import { across, block, column, facing, framed, lines, net, type Point, sheet, type StationKit, toward } from '../../engine/metro/kit.ts';
import { hang, notice, signsOf, stand as board, write } from '../../engine/metro/signs.ts';
import { blocks, float, slabs } from '../../engine/metro/skin.ts';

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
/** Half the way to the stairs; the upper hall: its floor, where beyond the platform it begins, its ceiling and the beams under that. */
const [STAIRS, UP, FROM, SKY, GIRDER] = [3.19, 3.2, 3.19, 6.55, 6.08];

type Flat = [a: number, y: number, c: number];
/** A wall as one sees it who stands before it: `a` to the right, `y` up, `c` out of it. Both walls are laid alike from there. */
const facingWall = (side: 1 | -1) => ([a, y, c]: Flat): [number, number, number] => [-side * a, y, side * (WALL - c)];

/** Mottled marble: cream, rose and rust with black-green veins; no two columns are alike. */
const PIED = `
vec3 pied(vec2 at, vec3 mood) {
  vec4 a = grains(at * vec2(0.8, 1.1), 0.55);
  vec2 q = at + (vec2(a.g, a.a) - 0.5) * 0.34;
  q = mix(q, vec2(q.x * 0.3, q.y * 1.5), mood.y);
  vec4 b = grains(q, 0.85), c = grains(q.yx + 0.31, 1.9), d = grains(at, 5.3);
  float dark_ = smoothstep(0.56, 0.74, b.g + (c.g - 0.5) * 0.5), vein = max(b.b, c.b * 0.75);
  vec3 tone = mix(vec3(0.60, 0.475, 0.34), vec3(0.56, 0.33, 0.215), smoothstep(0.38, 0.72, c.g) * mood.x);
  tone = mix(tone, vec3(0.70, 0.63, 0.51), smoothstep(0.55, 0.8, a.g) * 0.7);
  tone = mix(tone, vec3(0.135, 0.13, 0.10), dark_ * mood.z);
  return tone * (1.0 - 0.5 * vein) * (0.9 + 0.2 * d.a);
}`;

export default function toshkent(k: StationKit) {
  const hall = k.room([-HALF, BED, -WALL], [HALF, 4.6, WALL], { step: STEP, heart: [3, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const marble = k.skin('Stone', {
    rough: 0.2, more: PIED, code: `
    // One slab to a course on every face of a column.
    float row = floor((uv.y - ${PLINTH}) / 0.335), y = uv.y - ${PLINTH} - row * 0.335;
    vec2 post = vec2(floor(place.x / 6.0 + 0.5), sign(place.z)), slab = post * 7.0 + vec2(row * 3.1 + own.x * 1.3, row + own.z * 1.7);
    float t = dice(post + 3.0);
    vec3 mood = vec3(dice(post + 1.0), t > 0.72 ? 0.9 : 0.15, 0.55 + 0.45 * dice(post + 5.0));
    tint *= pied((dice(slab) > 0.5 ? vec2(uv.x, y) : vec2(-uv.x, 0.335 - y)) + vec2(dice(slab + 2.0), dice(slab + 4.0)) * 19.0, mood) * (0.9 + 0.2 * dice(slab + 6.0));
    float line = seam(min(y, 0.335 - y), 0.0035);
    tint *= 1.0 - 0.5 * line;
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 7.0) - 0.5)) * 0.008;
    gloss *= 1.0 - line;`,
  });
  const plaster = k.skin('Plaster', { rough: 0.68, shine: 0.025, code: 'vec4 g = grains(uv, 0.37); tint *= 0.95 + 0.1 * g.g;' });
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
      float q = (place.z + 9.0) / 0.42 + dice(vec2(c, 8.0)) * 5.0, e = floor(q), f = e + (dice(vec2(e, c)) - 0.5) * 0.5, h = e + 1.0 + (dice(vec2(e + 1.0, c)) - 0.5) * 0.5;
      if (q < f) { h = f; e -= 1.0; f = e + (dice(vec2(e, c)) - 0.5) * 0.5; } else if (q > h) { f = h; e += 1.0; h = e + 1.0 + (dice(vec2(e + 1.0, c)) - 0.5) * 0.5; }
      from = min(from, min(q - f, h - q) * 0.42);
      id = vec2(c, e);
      at = vec2((s - a) * size, (q - f) * 0.42);
    } else { from = min(from, min(in_, high_ - in_)); id = vec2(c, row); at = vec2((s - a) * size, in_); }
    float t = dice(id + 2.0), speck = mix(granite(quarry(at, id)), 1.0, smoothstep(0.004, 0.02, point) * 0.4), line = seam(from, wide);
    vec3 pale = mix(vec3(0.335, 0.335, 0.315), vec3(0.395, 0.375, 0.335), t) * (0.9 + 0.2 * dice(id + 5.0)) * mix(speck, 1.0, 0.35);
    tint = mix(pale * mix(1.0, 0.8, rim), vec3(0.020, 0.022, 0.026) * (0.75 + 0.6 * t) * speck, dark_);
    // White mortar shows between the black slabs, dirt between the pale ones.
    tint = mix(tint * (1.0 - 0.34 * line * (1.0 - dark_)), vec3(0.11), line * dark_ * 0.7);
    lean += vec3(dice(id + 7.0) - 0.5, 0.0, dice(id + 8.0) - 0.5) * 0.004;
    // Worn by forty years of soles; the black stone keeps its polish longer.
    rough = mix(mix(0.24, 0.33, grains(place.xz, 0.21).g), 0.13, dark_) + rim * 0.15;
    float yellow = smoothstep(4.40 - point, 4.40 + point, az) * (1.0 - smoothstep(4.46 - point, 4.46 + point, az));
    tint = mix(tint, vec3(0.62, 0.40, 0.05) * (0.8 + 0.35 * grains(place.xz, 1.3).a), yellow * 0.9);
    // On the axis: a grate in every other bay, two iron lids before the stairs.
    vec2 iron_ = abs(vec2(mod(place.x + 41.47 + 6.0, 12.0) - 6.0, place.z)) - vec2(0.2, 0.165);
    float grate = smoothstep(point, -point, max(iron_.x, iron_.y)) * step(abs(place.x), 50.0), lid = 0.0, far = 1.0;
    for (int i = 0; i < 2; i++) far = min(far, length(vec2(place.x + (i == 0 ? 45.87 : 44.45), place.z)));
    lid = smoothstep(0.27 + point, 0.27 - point, far);
    tint = mix(tint, vec3(0.10, 0.10, 0.095) * (0.35 + 0.9 * smoothstep(0.35, 0.5, abs(fract(place.z / 0.033) - 0.5) + smoothstep(0.005, 0.02, point))), grate);
    tint = mix(tint, vec3(0.17, 0.175, 0.175) * (1.0 - 0.6 * max(seam(abs(far - 0.215), 0.012), seam(abs(far - 0.268), 0.01))) * (0.8 + 0.4 * grains(place.xz, 2.1).g), lid);
    gloss *= (1.0 - line) * (1.0 - 0.6 * max(grate, lid));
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
      if ((side === 0 && cut < 0) || (side === 1 && cut > 0)) continue;
      const [p, q] = [at(CORNICE[n - 1]), at(CORNICE[n])];
      shapes.push(...toward(net(1, 1, (i, j) => { const r = j ? q : p, [x, z] = corner(r, side, i); return [x, r.y, z, side < 2 ? z : x, r.y]; }), q.y > p.y ? sides[side] : [0, -1, 0]));
    }
    const top = at(CORNICE[5]);
    return [...shapes, ...toward(net(1, 2, (i, j) => { const [x, z] = [top.x[i], top.z[0] + ((top.z[1] - top.z[0]) * j) / 2]; return [x, top.y, z, x, z]; }), [0, -1, 0])];
  };
  const level = (x: number[], z: number[], y: number) => toward(net(1, 1, (i, j) => [x[i], y, z[j], x[i], z[j]]), [0, -1, 0]), H1 = CORNICE[0][1], TOP = CORNICE[5][1];
  for (const cx of [-3, -1.5, 0, 1.5, 3]) {
    const reach = [Math.max(-3, cx - 0.75 + BEAM), Math.min(3, cx + 0.75 - BEAM)], cut = cx === -3 ? -1 : cx === 3 ? 1 : 0, middle = cx % 3 === 0, square = [Math.max(-3, cx - LAMP), Math.min(3, cx + LAMP)];
    const light = (on: boolean, z: number) => { const size = on ? LAMP : 0.36, x = on ? square : [Math.max(-3, cx - size), Math.min(3, cx + size)]; return { look: on ? lamp : glass, css: on ? '#eef2ff' : '#6d7165', shape: toward(net(1, 1, (i, j) => { const px = x[i], pz = z + (j * 2 - 1) * size; return [px, TOP - 0.02, pz, px - cx, pz - z]; }), [0, -1, 0]) }; };
    for (const [n, z] of MIDDLE.entries()) { k.add('bay', plaster, coffer(reach, z, cut), white); const { look, css, shape } = light((n === 1) === middle, (z[0] + z[1]) / 2); k.add('bay', look, shape, css); }
    for (const z of [[-1.225, -0.985], [0.985, 1.225]]) k.add('bay', plaster, level(reach, z, H1), white);
    for (const [n, z] of AISLE.entries()) { both('bay', plaster, coffer(reach, z, cut), white); if (n) continue; const { look, css, shape } = light(!middle, (z[0] + z[1]) / 2); both('bay', look, shape, css); }
    for (const z of [[5.24, 5.44], [7.11, 7.31], [8.43, WALL]]) both('bay', plaster, level(reach, z, H1), white);
    both('bay', plaster, toward(net(1, 1, (i, j) => [reach[i], LOW + j * (H1 - LOW), WALL, reach[i], j * (H1 - LOW)]), [0, 0, -1]), white);
    // Two dark blue rosettes of ceramics side by side.
    if (!middle) for (const z of [5.89, 6.5]) both('bay', k.once('rosette', 'Stone', { rough: 0.16, shine: 0.05, code: 'float a = atan(uv.y, uv.x), r = length(uv) / 0.155, small = smoothstep(0.004, 0.02, point); n += (across * cos(a) + up * sin(a)) * sin(r * 12.0) * 0.5 * (1.0 - small) + (across * -sin(a) + up * cos(a)) * sin(a * 8.0) * 0.6 * r * (1.0 - small); tint *= 0.5 + 0.9 * grains(uv, 2.3).g + 0.25 * sin(a * 8.0) * r;' }), rosette(cx, z), '#1c2c5c');
  }
  for (const x of ACROSS) {
    k.add('bay', plaster, block([x - BEAM, LOW, -INNER], [x + BEAM, H1, INNER], { bare: 'y+z+z-', fine: 0.55 }), white);
    both('bay', plaster, block([x - BEAM, LOW, OUTER], [x + BEAM, H1, WALL], { bare: 'y+z+z-', fine: 0.85 }), white);
  }
  both('bay', plaster, sheet([[INNER, H1], [INNER, LONG], [OUTER, LONG], [OUTER, H1]], lines(-3, 3, 0.75, ACROSS.flatMap(x => [x - BEAM, x + BEAM])), { fine: 0.8 }), white);

  // Columns.
  const stand = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(g => g.translate(0, 0, ROW));
  both('bay', marble, stand(block([-SHAFT, PLINTH, -SHAFT], [SHAFT, MARBLE, SHAFT], { bare: 'y+', fine: 0.65 })));
  both('bay', black, stand(block([-0.3, 0, -0.3], [0.3, PLINTH, 0.3], { bare: 'y+y-', fine: 0.7 })), '#1b1c1e');
  both('bay', plaster, stand([...block([-0.29, MARBLE, -0.29], [0.29, NECK, 0.29], { bare: 'y+y-', fine: 0.7 }), ...block([-0.37, PAD, -0.37], [0.37, LONG, 0.37], { bare: 'y+y-', fine: 0.8 })]), '#e2e0d8');
  const glaze = k.skin('Stone', {
    rough: 0.14, shine: 0.055, code: `
    vec4 g = grains(uv + floor(place.x / 6.0 + 0.5) * 0.37 + sign(place.z) * 0.13, 0.9), f = grains(uv, 4.7);
    float small = smoothstep(0.004, 0.016, point);
    if (uv.x > 15.0) {
      // The pipes of the bush.
      float s = sin((uv.x - 20.0) * 9.0 * 6.2832);
      n += across * cos((uv.x - 20.0) * 9.0 * 6.2832) * 0.75 * (1.0 - small);
      shade *= mix(0.55 + 0.5 * smoothstep(-0.9, 0.5, s), 0.85, small);
      tint *= mix(vec3(0.75, 0.9, 1.0), vec3(1.25, 1.15, 1.05), smoothstep(-0.2, 1.0, s));
    } else if (uv.y > ${NECK} && uv.y < ${BELT}) {
      // Triangles cut into the belt, by turns head up and head down.
      float t = (uv.y - ${NECK + 0.026}) / 0.083, p = (uv.x + 0.24) / 0.0533, q = abs(fract(p) - 0.5) * 2.0;
      if (t > 0.0 && t < 1.0 && abs(uv.x) < 0.24) {
        bool up_ = t < 1.0 - q;
        float deep = up_ ? min(t * 1.5, 1.0 - q - t) : min((1.0 - t) * 1.5, t - 1.0 + q);
        tint *= mix(1.0 - 0.86 * smoothstep(0.02, 0.16, deep), 0.5, small);
        gloss *= 0.5;
      }
      tint *= 1.0 + 0.25 * smoothstep(0.012, 0.0, abs(uv.y - ${BELT - 0.014}));
    }
    // Glaze runs: thick and dark in one place, thin and pale in the next.
    tint *= (0.72 + 0.56 * g.g) * (0.9 + 0.2 * f.a) * mix(vec3(1.0), vec3(0.85, 1.12, 1.02), smoothstep(0.5, 0.8, g.a));
    rough += 0.1 * g.a;
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.06;`,
  });
  both('bay', glaze, stand(capital()));
  tracks(k, hall, { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // The walls behind the tracks: grey marble, a frieze of leaning slabs between two shelves, black down to the track.
  const grey = k.skin('Stone', { rough: 0.3, shine: 0.04, code: blocks({ high: 0.335, short: 0.45, pair: 1.4, tones: ['0.315, 0.325, 0.305', '0.25, 0.265, 0.26', '0.35, 0.30, 0.235'], drawn: 0.9, vary: 0.12 }) });
  const PANELS: { side: 1 | -1; a: number; wide: boolean }[] = [-1, 1].flatMap(side => [-32.63, -0.13, 32.63].map(a => ({ side: side as 1 | -1, a, wide: a === -0.13 })));
  const gaps = [...[-32.63, 32.63].map(a => [a - 1.57, a + 1.57]), [-0.13 - 3.07, -0.13 + 3.07]].sort((p, q) => p[0] - q[0]), INSETS = [-16.4, 16.4];
  for (const side of [1, -1] as const) {
    const to = facingWall(side), out: [number, number, number] = [0, 0, -side], left: [number, number, number] = [side, 0, 0];
    const plate = (as: number[], [y0, y1]: number[], c: number, rows = 1) => toward(net(as.length - 1, rows, (i, j) => [...to([as[i], y0 + ((y1 - y0) * j) / rows, c]), as[i], y0 + ((y1 - y0) * j) / rows]), out);
    const under = (as: number[], y: number, c: number) => toward(net(as.length - 1, 1, (i, j) => [...to([as[i], y, j * c]), as[i], j * c]), [0, -1, 0]);
    for (let n = 0; n <= gaps.length; n++) {
      const [from, until] = [n ? gaps[n - 1][1] : -HALF, n < gaps.length ? gaps[n][0] : HALF], as = lines(from, until, 0.75);
      k.add('hall', grey, [...plate(as, [SHELF2[1], LOW + 0.02], 0), ...plate(as, SHELF2, 0.05), ...under(as, SHELF2[0], 0.05), ...plate(as, SHELF1, 0.05), ...under(as, SHELF1[0], 0.05)]);
      for (let i = Math.ceil(from / PITCH - 1e-6); i < until / PITCH; i++) {
        const [p, q] = [Math.max(from, i * PITCH), Math.min(until, (i + 1) * PITCH)];
        if (q - p < 0.02) continue;
        k.add('hall', grey, [...toward(net(1, 1, (u, v) => [...to([u ? q : p, SAW[v], u ? 0 : 0.05]), u ? q : p, SAW[v]]), out), ...toward(net(1, 1, (u, v) => [...to([p, SAW[v], u * 0.05]), p + u * 0.05, SAW[v]]), left)]);
      }
      const cuts = INSETS.filter(a => a > from && a < until).flatMap(a => [a - 0.5, a + 0.5]), stops = [from, ...cuts, until];
      for (let i = 0; i < stops.length; i += 2) { const part = lines(stops[i], stops[i + 1], 0.75); k.add('hall', grey, plate(part, [FOOT, SHELF1[0]], 0, 6)).add('hall', black, plate(part, [BED, FOOT], -0.01, 2), '#17181a'); }
    }
  }
  const tin = k.skin('Metal', { rough: 0.5, metal: 0.4, code: 'vec4 g = grains(uv, 0.7); tint *= 0.7 + 0.5 * g.g;' }), night = k.skin('Plaster', { rough: 0.9, shine: 0.02 });
  for (const side of [1, -1] as const) for (const a of INSETS) cups(k, -side * a, side, { wall: WALL, foot: FOOT, top: SHELF1[0], rows: 4, plate: tin, back: night }, ['#4a4640', '#423e39', '#37332f', '#56514a']);
  for (const { side, a, wide } of PANELS) void [side, a, wide];

  // Dark flat lamps under the beams along the hall, by turns on one side and the other.
  for (const s of [1, -1]) for (let x = -s * 3 - 48; x < HALF; x += 12) if (x > -HALF) k.add('hall', tin, block([x - 0.31, LONG - 0.07, s * 2.97 - 0.15], [x + 0.31, LONG, s * 2.97 + 0.15], { bare: 'y+', fine: 1 }), '#2b2b2a');

  for (const end of [1, -1] as const) stairs(k, end, { grey, plaster, marble });

  for (const [x, z] of [[-28.9, -2.35], [-10.8, -2.35], [7.2, 2.35], [25.2, -2.35], [-22.8, 2.35], [37.2, 2.35]]) bench(k, hall, x, z, 0, 2.3, '#8a4f22');
  for (const s of [1, -1]) for (const x of [-33, -3, 27]) board(k, x, { z: s * 2.97, y: 2.95, wide: 1.35, high: 0.5, hung: LONG, css: '#1b1d22' });
  for (const x of [-15, 15]) hang(k, x, { y: 2.98, top: LOW, high: 0.5 });
  for (const s of [1, -1] as const) for (const x of [-18.2, 12]) notice(k, -s * x, s, { wall: WALL });
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, 0.68);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** A round of glazed leaves on the ceiling, a hand's breadth deep. */
function rosette(x: number, z: number) {
  const N = 10, at = (i: number, r: number, y: number): [number, number, number, number, number] => { const a = (i / N) * Math.PI * 2, q = r * (i % 2 ? 0.93 : 1); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q, Math.cos(a) * q, Math.sin(a) * q]; };
  return toward(net(N, 2, (i, j) => at(i, [0.155, 0.12, 0][j], [5.02, 4.935, 4.925][j])), [0, -1, 0]);
}

type Tint = string | ((x: number, y: number, z: number) => string);
/** Gives a shape its colours. */
function painted(g: THREE.BufferGeometry, css: Tint) {
  const p = g.getAttribute('position'), colours = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(typeof css === 'string' ? css : css(p.getX(i), p.getY(i), p.getZ(i))).toArray(colours, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
/** Every facet for itself, with an edge between it and the next. */
function facets(g: THREE.BufferGeometry) {
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat.setIndex(Array.from({ length: flat.getAttribute('position').count }, (_, i) => i));
}
const PALE = '#b4c1bf', SEA = '#4c7f8e', DEEP = '#1b3a47', BLUE = '#4a69b6', COBALT = '#2b3d98', SKIES = '#7ea5c9', COTTON = '#d3d3dc', NIGHT = '#0d1c26';

/** A capital of glaze over the axis of its column: a belt of triangles, at the corners pillars of crystals in three tiers, and on every face a niche between two bent fins, where cotton grows out of a bush of pipes under four hollows. */
function capital() {
  const shapes: THREE.BufferGeometry[] = [], core = 0.235;
  const add = (g: THREE.BufferGeometry | THREE.BufferGeometry[], css: Tint) => { for (const s of [g].flat()) shapes.push(painted(s, css)); };
  add(block([-SHAFT, NECK, -SHAFT], [SHAFT, BELT, SHAFT], { bare: 'y+', fine: 0.7 }), '#6f9cb2');
  add(block([-core, BELT, -core], [core, SHELF, core], { bare: 'y+y-', fine: 0.7 }), DEEP);
  // The shelf on top, its corners cut off.
  const [w, cut] = [0.43, 0.08], eight: Point[] = [[w - cut, -w], [w, cut - w], [w, w - cut], [w - cut, w], [cut - w, w], [-w, w - cut], [-w, cut - w], [cut - w, -w], [w - cut, -w]];
  add(column(eight.map(([x, z]): Point => [x, z]), [[SHELF - 0.03, 0.975], [SHELF - 0.012, 0.975], [SHELF - 0.005, 1], [PAD, 1]], { crease: 10, fine: 1 }), '#6c9cba');
  add(toward(net(8, 1, (i, j) => { const [x, z] = eight[i], q = j ? 0.5 : 0.975; return [x * q, SHELF - 0.03, z * q, x * q, z * q]; }, () => [0, -1, 0]), [0, -1, 0]), DEEP);
  for (let side = 0; side < 4; side++) {
    const turn = (g: THREE.BufferGeometry | THREE.BufferGeometry[]) => [g].flat().map(s => s.rotateY((side * Math.PI) / 2));
    // The pillar at the corner to the right: [aside, out], from this face round to the next one.
    for (const [n, [low, high, e]] of ([[BELT, 3.51, 0.345], [3.51, 3.7, 0.383], [3.7, SHELF - 0.02, 0.418]] as const).entries()) {
      const c = 0.07, plan: Point[] = [[0.262, core], [0.262, e - 0.014], [0.3, e], [e - c, e - 0.006], [e - 0.006, e - c], [e, 0.3], [e - 0.014, 0.262], [core, 0.262]], foot = n ? 1 : 0.9, tones = [SEA, PALE, n === 1 ? SKIES : BLUE, n === 2 ? BLUE : COBALT, n === 1 ? BLUE : SKIES, PALE, SEA];
      plan.slice(1).forEach((q, i) => {
        const p = plan[i], at = (v: number, r: number): [number, number, number] => [(v ? q : p)[0] * r, 0, (v ? q : p)[1] * r];
        // The lowest tier draws in to the belt.
        const ys = n ? [low, high] : [low, low + 0.07, high], scale = n ? [1, 1] : [foot, 1, 1];
        add(turn(toward(net(1, ys.length - 1, (u, v) => { const [x, , z] = at(u, scale[v]); return [x, ys[v], z, 1 + i * 0.1 + u * 0.06, ys[v]]; }), [q[1] - p[1], 0, p[0] - q[0]])), tones[i]);
      });
      if (n) add(turn(toward(net(7, 1, (i, j) => { const [x, z] = plan[i], q = j ? 0.72 : 1; return [x * q, low, z * q, x * q, z * q]; }, () => [0, -1, 0]), [0, -1, 0])), NIGHT);
    }
    for (const s of [1, -1]) {
      // A fin: [height, how far out, half its width].
      const rib: [number, number, number][] = [[3.4, 0.3, 0.029], [3.58, 0.315, 0.03], [3.74, 0.342, 0.034], [3.84, 0.378, 0.048], [3.895, 0.412, 0.075]], mid = s * 0.232;
      add(turn(toward(net(1, 4, (i, j) => { const [y, o, h] = rib[j]; return [mid + (i * 2 - 1) * h, y, o, 3 + i * 0.06, y]; }), [0, 0, 1])), PALE);
      add(turn(toward(net(1, 4, (i, j) => { const [y, o, h] = rib[j]; return [mid - s * h, y, i ? core : o, 3.2 + i * 0.08, y]; }), [-s, 0, 0])), SEA);
      add(turn(toward(net(1, 1, (i, j) => [mid + (i * 2 - 1) * 0.029, j ? 3.36 : 3.4, j ? core : 0.3, i * 0.06, j * 0.07]), [0, -1, 0.3])), '#3a4a4c');
    }
    // The bush of pipes, rounded below.
    add(turn(toward(net(10, 3, (i, j) => { const a = (i / 10) * Math.PI, r = [0.7, 0.92, 1, 1][j]; return [Math.cos(a) * 0.14 * r, [BELT, 3.312, 3.35, 3.51][j], core - 0.01 + Math.sin(a) * 0.09 * r, 20 + i / 10, j * 0.07]; }), [0, 0, 1])), (_, y) => (y < 3.3 ? COBALT : BLUE));
    add(turn(toward(net(6, 1, (i, j) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * 0.14 * (1 - j), 3.51, core + Math.sin(a) * 0.08 * (1 - j), 0, 0]; }, () => [0, 1, 0]), [0, 1, 0])), NIGHT);
    // Cotton: a trunk before the pipes, and a head of bolls.
    add(turn(toward(net(2, 4, (i, j) => { const y = [3.3, 3.4, 3.48, 3.52, 3.57][j], h = [0.02, 0.02, 0.024, 0.045, 0.08][j], s = i - 1; return [s * h, y, core + [0.07, 0.092, 0.092, 0.075, 0.05][j] + (s ? 0 : 0.016), 5 + i * 0.03, y]; }), [0, 0, 1])), COTTON);
    const bolls = [[0, 3.632, 0.066], [-0.073, 3.59, 0.058], [0.073, 3.59, 0.058], [-0.118, 3.566, 0.038], [0.118, 3.566, 0.038], [0, 3.575, 0.052], [-0.043, 3.652, 0.042], [0.045, 3.65, 0.042]];
    add(turn(toward(net(10, 6, (i, j) => {
      const [u, y] = [(i / 10 - 0.5) * 0.33, 3.515 + (j / 6) * 0.2], h = Math.max(...bolls.map(([a, b, r]) => { const d = (u - a) ** 2 + (y - b) ** 2; return d < r * r ? 0.03 + Math.sqrt(r * r - d) * 1.15 : -0.02; }));
      return [u, y, core + h, 6 + u, y];
    }), [0, 0, 1])), (x, y, z) => ((side % 2 ? Math.abs(x) : Math.abs(z)) > core + 0.02 ? COTTON : DEEP));
    // Four hollows that lean out to the shelf, pointed ridges between them.
    const lean: [number, number, number][] = [[3.7, 0.262, 0.245], [3.79, 0.285, 0.24], [3.86, 0.318, 0.262], [3.9, 0.375, 0.33]];
    add(facets(turn(toward(net(8, 3, (i, j) => { const [y, ridge, hollow] = lean[j]; return [-0.2 + i * 0.05, y, i % 2 ? hollow : ridge, 8 + i * 0.05, y]; }), [0, -0.4, 1]))[0]), (_, y) => (y > 3.87 ? SEA : y > 3.78 ? DEEP : NIGHT));
  }
  return shapes;
}

/** One end: a short way under the beams of the hall, the relief over the stairs, and the hall where they climb. */
function stairs(k: StationKit, end: 1 | -1, { grey, plaster, marble }: Record<'grey' | 'plaster' | 'marble', ReturnType<StationKit['skin']>>) {
  const hall = k.rooms[0];
  void marble;
  finish(k, hall, { end, half: HALF, stairs: STAIRS, top: LOW, wall: WALL, track: TRACK, door: CORNICE[0][1] + 0.1, level: true, from: FROM, landing: 2.7, floor: UP, long: 24, wide: STAIRS, high: SKY - UP, exits: end > 0 ? [3, 4, 5] : [1, 2], looks: { end: grey, ceiling: plaster } }, {
    line: false,
    stone: room => k.skin('Stone', { rough: 0.32, shine: 0.035, code: 'vec2 at = uv.yx; ' + slabs({ size: [0.62, 0.19], shift: 'wild', kind: 'limestone', drawn: 0.8, seam: 0.0028, dark: 0.6, vary: 0.12 }).replaceAll('uv.', 'at.') }, room),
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
      put(plaster, block([x0 - 0.3, 3.69, -STAIRS], [x0, H, STAIRS], { bare: 'z+z-y+x+', fine: 0.6 }), white);
      // Over the stairs and the hall: heavier beams, a lamp in every field.
      const n = Math.round((x1 - x0) / 1.5), step = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        put(chalk, toward(sheet([[-STAIRS, SKY - 0.01], [STAIRS, SKY - 0.01]], [x + 0.25, x + 0.75, x + step - 0.25], { fine: 1.1 }), [0, -1, 0]), white);
        if (i) put(chalk, block([x - 0.25, GIRDER, -3.06], [x + 0.25, SKY, 3.06], { bare: 'y+z+z-', fine: 0.8 }), white);
        put(lamp, toward(net(1, 4, (u, v) => [x + step / 2 + (u - 0.5) * 0.3, SKY - 0.05, (v / 4 - 0.5) * 2.4, u, v]), [0, -1, 0]), '#f1f4ff');
      }
      for (const s of [1, -1]) put(chalk, sheet([[s * 3.06, SKY], [s * 3.06, 5.735], [s * STAIRS, 5.735]], lines(x0, x1, 0.8), { fine: 0.5 }).flatMap((g, i) => toward(g, i ? [0, -1, 0] : [0, 0, -s])), white);
    },
  });
  // What hangs under the relief: where trains go, a greeting, the way to the railway station.
  const signs = signsOf(k), body = k.once('board body', 'Metal', { rough: 0.5, metal: 0.4 }), x = end * (HALF + FROM - 0.35), [wide, high, low] = [2.3, 0.54, 3.0];
  k.add('hall', body, block([x - 0.07, low - 0.03, -wide / 2 - 0.03], [x + 0.07, low + high + 0.03, wide / 2 + 0.03], { fine: 2 }), '#15171b');
  for (const way of [1, -1] as const) k.add('hall', signs.look, signs.face(`under the relief ${way}`, wide, high, 300, (c, { stops, here }, w, h) => {
    const third = w / 3;
    c.fillStyle = '#0c0d10';
    c.fillRect(0, 0, w, h);
    for (const [i, css, big, small] of [[0, '#2b4a8f', 'Xush kelibsiz!', 'Добро пожаловать'], [2, '#8f3b22', 'Temir yo‘l vokzali', 'Северный вокзал']] as const) {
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
void [facing, framed, float];
