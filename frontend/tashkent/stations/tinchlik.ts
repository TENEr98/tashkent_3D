import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { bench, BED, tracks, tube } from '../../../engine/metro/fittings.ts';
import { across, bays, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice, stand as board } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { TILE, wall } from './tinchlik-wall.ts';

// Tinchlik, 1991: grey marble columns that open upwards, with a rose vein down the middle and brass lamps of glass pipes; chandeliers under a
// vault in shallow waves; behind the tracks a hundred metres of fired clay. Architects Ya. Mansurov and S. Kozimov, reliefs by R. Mukhamadjonov
// and A. Kayumov, chandeliers by A. Flit. Measured from two photographs solved together; the step of the columns, 6 m, is the scale.

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
/** Edge of the platform, middle of a row of columns, wall, middle of a track; half of a column along the hall and across it. */
const [EDGE, ROW, WALL, TRACK, LONG, THICK] = [5, 3, 8.4, 6.45, 0.335, 0.322];
/** Foot of a column, where it begins to open, the ceiling between the columns. */
const [FOOT, OPENS, BEAM] = [0.256, 3.49, 3.93];
/** The vault: radius, height of its middle, where it begins; how deep its waves are, two in every step. */
const [R, MIDDLE, SPRING, WAVE] = [3.5, 2.5, 2.62, 0.07];
/** Foot of the relief and its height in tiles. */
const RELIEF = -0.125, LOW = RELIEF - TILE - 0.002;

export default function tinchlik(k: StationKit) {
  const room = k.room([-HALF, BED, -WALL], [HALF, R + MIDDLE, WALL], { step: STEP, heart: [3, 1.8, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-STEP / 2, STEP / 2, 0.8);

  // The floor: along the middle a light path with pointed ends, edged with black; a black rhomb between two paths; dark squares under the columns.
  const floor = k.skin('Stone', {
    rough: 0.13, mirror: true, code: `
    float u = mod(place.x + 9.0, 18.0) - 9.0, a = abs(u), v = abs(place.z), b = 9.0 - a, soft = max(point, 0.002);
    float path = min(1.1, 7.53 - a) - v, light_ = min(0.5, 6.68 - a) - v, gem = 2.25 - 0.9 * b - v, hollow = 1.4 - 0.9 * b - v;
    float black = max(smoothstep(-soft, soft, path) * (1.0 - smoothstep(-soft, soft, light_)), smoothstep(-soft, soft, gem) * (1.0 - smoothstep(-soft, soft, hollow)));
    float near = abs(mod(place.x + 3.0, 6.0) - 3.0), under = smoothstep(-soft, soft, 0.585 - near) * smoothstep(-soft, soft, 0.59 - abs(v - 3.0));
    black = max(black, under);
    vec2 full = black > 0.5 ? vec2(0.6, 0.3) : vec2(0.56, 1.1);
    float col = floor(place.x / full.x), z = place.z + (black > 0.5 ? col * 0.15 : dice(vec2(col, 2.0)) * 1.1);
    vec2 id = vec2(col, floor(z / full.y)) + black * 200.0, at = vec2(place.x - col * full.x, mod(z, full.y)), from = min(at, full - at);
    float line = max(seam(from.x, 0.0025), seam(from.y, 0.0025));
    tint = mix(mix(vec3(0.36, 0.325, 0.275), vec3(0.46, 0.425, 0.365), dice(id)) * (0.94 + 0.12 * dice(id + 9.0)), vec3(0.036, 0.038, 0.040) * (0.85 + 0.4 * dice(id)), black) * mix(1.0, granite(quarry(at, id)), 0.8);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    rough = mix(0.11, 0.2, grains(place.xz, 0.19).g) + (v > 4.5 ? 0.14 : 0.0);
    tint *= 1.0 - 0.42 * line;
    gloss *= 1.0 - line;
    float yellow = smoothstep(4.42 - soft, 4.42 + soft, v) * (1.0 - smoothstep(4.5 - soft, 4.5 + soft, v));
    tint = mix(tint, vec3(0.76, 0.52, 0.04) * (0.85 + 0.25 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);`,
  });
  const fx = lines(-STEP / 2, STEP / 2, 0.8, [-0.45, 0, 0.45]), fz = lines(EDGE, -EDGE, 0.8, [4.4, 3.4, 3, 2.6, -2.6, -3, -3.4, -4.4]);
  k.add('bay', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // Columns: a foot of brown granite, slabs of grey marble with a rose vein in the faces that look along the hall; above they open to all sides.
  const marble = k.skin('Stone', { rough: 0.22, code: `
    bool faced = abs(n.x) > 0.5;
    float vein = faced ? 1.0 - smoothstep(0.05 - point, 0.05 + point, abs(abs(place.z) - ${ROW.toFixed(1)})) : 0.0;
    vec2 size = vec2(0.34, 0.88), cell = vec2(faced ? abs(place.z) / size.x + 0.1765 : uv.x / 0.75 + 0.5, place.y / size.y + (faced ? 0.0 : 0.35)), id = floor(cell) + floor(place.x / 3.0) * 7.0 + sign(place.z) * 31.0, at = fract(cell) * size, from = min(at, size - at);
    tint *= mix(1.0, marble(quarry(at, id)), 0.55) * (0.9 + 0.2 * dice(id));
    tint = mix(tint, vec3(0.27, 0.135, 0.085) * (0.75 + 0.6 * grains(vec2(place.y * 0.4, place.z), 1.3).g), vein);
    float line = max(faced ? 0.0 : seam(from.x, 0.003), seam(from.y, 0.003)) * (1.0 - vein);
    lean += (across * (dice(id + 3.0) - 0.5) + up * (dice(id + 5.0) - 0.5)) * 0.006;
    tint *= 1.0 - 0.45 * line;
    gloss *= 1.0 - line;` });
  const granite = k.skin('Stone', { rough: 0.25, code: 'tint *= granite(uv);' }), grey = '#8b8d8b';
  // How far the column reaches from its middle towards the hall and towards the track at a height.
  const inner: [y: number, out: number][] = [[FOOT, THICK], [0.9, THICK], [1.7, THICK], [2.5, THICK], [3.05, THICK], [OPENS, THICK], [BEAM, 0.452], [4.32, 0.61]], outer: [number, number][] = [...inner.slice(0, 6), [BEAM, 0.436]];
  both('bay', granite, block([-LONG - 0.012, 0, ROW - THICK - 0.012], [LONG + 0.012, FOOT, ROW + THICK + 0.012], { bare: 'y-', fine: 0.4 }), '#7d6656');
  for (const s of [1, -1]) {
    both('bay', marble, toward(net(4, 6, (i, j) => { const z = ROW - inner[j][1] + ((inner[j][1] + outer[j][1]) * i) / 4; return [s * LONG, inner[j][0], z, z, inner[j][0]]; }), [s, 0, 0]), grey);
    both('bay', marble, toward(net(1, 2, (i, j) => { const t = j / 2, y = BEAM + (4.32 - BEAM) * t; return [s * LONG, y, i ? 2.64 - 0.28 * t : ROW - 0.452 - 0.158 * t, i * 0.05, y]; }), [s, 0, 0]), grey);
  }
  both('bay', marble, toward(net(2, 7, (i, j) => [(i - 1) * LONG, inner[j][0], ROW - inner[j][1], (i - 1) * LONG, inner[j][0]]), [0, -0.1, -1]), grey);
  both('bay', marble, toward(net(2, 6, (i, j) => [(i - 1) * LONG, outer[j][0], ROW + outer[j][1], (i - 1) * LONG, outer[j][0]]), [0, -0.1, 1]), grey);

  // Between the columns a dark shining ceiling; towards the hall a slope of marble, over it a ledge, and behind the ledge the vault.
  const slope = k.skin('Stone', { rough: 0.25, code: `${slabs({ size: [0.75, 0.9], kind: 'marble', drawn: 0.5, vary: 0.08, seam: 0.003, dark: 0.6 })}` }), lacquer = k.skin('Stone', { rough: 0.2, code: 'tint *= 0.7 + 0.7 * grains(uv, 0.8).g; rough += 0.2 * grains(uv, 1.7).b;' });
  const white = k.skin('Plaster', { rough: 0.7, code: 'vec4 g = grains(uv, 0.35); tint *= 0.95 + 0.08 * g.g - 0.05 * smoothstep(0.7, 0.95, grains(uv, 0.9).g); float crack = seam(abs(mod(place.x + 1.5, 3.0) - 1.5), 0.006) * step(3.2, place.y); tint *= 1.0 - 0.35 * crack;' });
  both('bay', slope, sheet([[2.3, 4.43], [2.64, BEAM]], xs, { fine: 0.4 }), '#a3a6a6');
  both('bay', lacquer, sheet([[2.64, BEAM], [3.3, BEAM]].reverse() as Point[], xs, { fine: 0.4 }).map(g => toward(g, [0, -1, 0])[0]), '#3a3c3f');
  both('bay', white, sheet([[SPRING, MIDDLE + Math.sqrt(R * R - SPRING * SPRING)], [SPRING, 4.44], [2.3, 4.43]], xs, { fine: 0.5, crease: 20 }), '#c9c0b6');
  const vx = lines(-STEP / 2, STEP / 2, 0.5), begin = Math.asin(SPRING / R), N = 16;
  const arch = (x: number, t: number) => { const r = R + WAVE * Math.abs(Math.sin((x * Math.PI) / 3)) - WAVE * 0.5, a = (t * 2 - 1) * begin; return { y: MIDDLE + r * Math.cos(a), z: r * Math.sin(a) }; };
  const vault = net(vx.length - 1, N, (i, j) => { const { y, z } = arch(vx[i], j / N); return [vx[i], y, z, vx[i], j * 0.37]; });
  k.add('bay', white, toward(vault, [0, -1, 0]), '#dcdcda');
  // Over the tracks half a vault, steep by the wall.
  const side: Point[] = [[3.3, BEAM], [3.36, 4.2], [3.7, 4.36], [4.2, 4.5], [4.9, 4.62], [5.6, 4.67], [6.3, 4.62], [6.9, 4.48], [7.4, 4.31], [7.76, 4.08], [7.97, 3.83], [8.17, 3.56], [8.32, 3.28], [WALL, 2.99]];
  both('bay', white, sheet(side, xs, { fine: 0.6, crease: 50 }), '#d2d2cf');

  // The wall behind the tracks: brown granite, the relief, a cornice of grey marble with the name on it.
  const long = Math.floor((HALF * 2) / TILE), seams = `vec2 q = vec2(mod(place.x + ${((long * TILE) / 2).toFixed(4)}, ${TILE}), mod(place.y - ${RELIEF}, ${TILE})), gap = min(q, ${TILE} - q); float line = max(seam(gap.x, 0.0028), seam(gap.y, 0.0028));`;
  const fired = 'vec4 g = grains(place.xy, 0.9), f = grains(place.xy, 3.1); tint *= (0.98 + 0.34 * g.g) * (0.94 + 0.12 * f.a); rough += 0.15 * g.g;';
  const tiles = k.skin('Relief', { rough: 0.45, pictures: { colours: art('tinchlik', 'colours', '#d3bd97'), heights: art('tinchlik', 'heights') }, code: `tint *= textureGrad(colours, uv, dx, dy).rgb; carve(heights, uv, dx, dy, 1.0, n, shade); ${fired} ${seams} tint *= 1.0 - 0.55 * line; gloss *= 1.0 - line;` });
  const clay = k.skin('Relief', { rough: 0.45, code: `${fired} ${seams} tint *= 1.0 - 0.4 * line;` });
  for (const s of [1, -1]) {
    const { tiles: flat, clay: shapes } = wall(long, s > 0 ? 3 : 8), to = (g: THREE.BufferGeometry) => (s > 0 ? g.translate(-(long * TILE) / 2, RELIEF, 0).rotateY(Math.PI) : g.translate(-(long * TILE) / 2, RELIEF, 0)).translate(0, 0, s * WALL);
    k.add('hall', tiles, to(flat));
    k.add('hall', clay, shapes.map(to));
  }
  const plinth = k.skin('Stone', { rough: 0.4, code: slabs({ size: [0.9, 0.75], shift: 0.5, kind: 'granite', drawn: 0.8, vary: 0.1, seam: 0.003 }) }), cornice = k.skin('Stone', { rough: 0.3, code: slabs({ size: [1.05, 0.5], kind: 'marble', drawn: 0.5, vary: 0.09, seam: 0.003, dark: 0.6 }) });
  both('bay', plinth, sheet([[WALL - 0.05, LOW], [WALL - 0.05, BED + 0.2]], xs, { fine: 0.8 }), '#5b4737');
  both('bay', plinth, sheet([[WALL, LOW], [WALL - 0.05, LOW]], xs, { fine: 0.8 }).map(g => toward(g, [0, 1, 0])[0]), '#5b4737');
  both('bay', cornice, sheet([[WALL, 2.99], [WALL - 0.08, 2.99], [WALL - 0.08, 2.63], [WALL, 2.63]], xs, { fine: 0.5, crease: 20 }), '#8d959c');
  const bronze = k.skin('Metal', { rough: 0.5, metal: 0.4, thin: true });
  for (const s of [1, -1] as const) for (const x of [-36, -12, 12, 36]) k.add('hall', bronze, [words('ТИНЧЛИК', { high: 0.26, thick: 0.052, deep: 0.022, pitch: 0.325 }).shape].map(g => (s > 0 ? g.translate(0, 2.68, 0).rotateY(Math.PI) : g.translate(0, 2.68, 0)).translate(x, 0, s * (WALL - 0.082))), '#5b4d2c');
  for (const s of [1, -1] as const) for (const x of [-24, 0, 24]) notice(k, x, s, { wall: WALL - 0.08, y: 2.66 });

  lamps(k);

  // Benches by the columns, lit boards under the dark ceiling.
  for (const [x, z] of [[-33, -2.15], [-15, 2.15], [3, -2.15], [21, 2.15], [39, -2.15]]) bench(k, room, x, z, 0, 1.5, '#7d5a3a');
  for (const x of [-33, -3, 27]) for (const s of [1, -1]) board(k, x, { z: s * 2.97, y: 2.87, wide: 1.5, high: 0.46, hung: BEAM, css: '#20242a' });
  bays(COUNT, STEP, x => { for (const s of [1, -1]) k.post(x, s * ROW, 0.7); });

  for (const end of [1, -1] as const) {
    const upper = finish(k, room, { end, half: HALF, stairs: 2.6, top: R + MIDDLE - 0.6, wall: WALL, track: TRACK, door: 3.85, lit: 18, exits: end > 0 ? [4, 5] : [1, 2, 3], floor: 5.9, long: 27, wide: 8.4, high: 3.3, looks: { end: k.skin('Stone', { rough: 0.3, code: slabs({ size: [0.6, 0.9], shift: 0.5, kind: 'marble', drawn: 0.5, vary: 0.08, seam: 0.003, dark: 0.6 }) + 'tint *= vec3(0.72, 0.80, 0.98);' }) } }, {
      stone: r => k.skin('Stone', { rough: 0.28, code: slabs({ size: [0.6, 0.9], shift: 0.5, kind: 'marble', drawn: 0.5, vary: 0.09, seam: 0.003, dark: 0.6 }) + 'tint *= vec3(0.76, 0.86, 1.08);' }, r),
      floor: r => k.skin('Stone', { rough: 0.14, mirror: true, code: slabs({ size: [0.6, 0.6], shift: 0.5, kind: 'granite', seam: 0.003, vary: 0.1 }) + 'tint *= vec3(2.1, 1.9, 1.6);' }, r),
    });
    rounds(k, upper, end, { glow: 34, section: ([[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33], [-0.33, -0.33]] as Point[]), looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, upper.room), pillar: k.skin('Stone', { rough: 0.25, code: slabs({ size: [0.66, 0.88], kind: 'marble', drawn: 0.5, seam: 0.003, dark: 0.6 }) + 'tint *= vec3(0.70, 0.74, 0.76);' }, upper.room), foot: k.skin('Stone', { rough: 0.25 }, upper.room), rim: k.skin('Metal', { rough: 0.35, metal: 0.8 }, upper.room) }, css: { foot: '#5f4030', rim: '#9a7c40', lamp: '#fdf6ea', ceiling: '#dcdbd6' } });
    // Over the way out the vault ends with a window in small panes.
    const pane = k.once('lunette', 'Glow', { rough: 0.3, glow: 0.9, code: 'vec2 q = min(fract(uv / vec2(0.46, 0.4)), 1.0 - fract(uv / vec2(0.46, 0.4))) * vec2(0.46, 0.4); float bar = 1.0 - smoothstep(0.02, 0.026 + point, min(q.x, q.y)); tint = mix(tint, vec3(0.05, 0.045, 0.04), bar); glow *= 1.0 - bar;' }), x = end * (HALF - 0.015);
    k.add('hall', pane, toward(net(12, 3, (i, j) => { const z = (i / 6 - 1) * 2.25, top = MIDDLE + Math.sqrt(R * R - z * z) - 0.14; return [x, 4.4 + ((top - 4.4) * j) / 3, z, z + 9.2, (j / 3) * (top - 4.4)]; }), [-end, 0, 0]), '#cfd6d8');
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** Brass and pipes of glass: two lamps on each face of a column that looks along the hall, and a chandelier between two pairs of columns. */
function lamps(k: StationKit) {
  const brass = k.skin('Metal', { rough: 0.35, metal: 0.75, code: 'tint *= 0.8 + 0.35 * grains(uv, 1.3).g;' }), GOLD = '#8f6f35';
  const lit = k.skin('Glow', { rough: 0.3, glow: 17, code: 'float up_ = uv.y; glow *= mix(1.25, 0.55, smoothstep(0.1, 0.85, up_)); tint *= mix(vec3(1.0, 0.985, 0.96), vec3(1.0, 0.95, 0.88), up_);' });
  const glass = k.skin('Glass', { rough: 0.12, shine: 0.1, clear: 0.55, code: 'float rim = smoothstep(0.93, 0.98, uv.y); clear *= 1.0 - 0.6 * rim; tint *= 0.9 + 0.2 * rim;' });
  const put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = GOLD) => void k.add('bay', look, shapes, css);
  /** A pipe of glass from y0 to y1; uv.y grows from its foot to its mouth. */
  const pipe = (x: number, z: number, y0: number, y1: number, r = 0.078, n = 9) => { const c = ring(r, n); return facing(net(n, 2, (i, j) => [x + c[i][0], y0 + ((y1 - y0) * j) / 2, z + c[i][1], i * 0.05, y1 > y0 ? j / 2 : j / 2], i => [c[i][0] / r, 0, c[i][1] / r])); };
  const cup = (x: number, z: number, y0: number, y1: number, r = 0.09) => [column(ring(r, 6), [[y0 - 0.06, 0.45], [y0], [y1]], { crease: 10, fine: 1 }).translate(x, 0, z), facing(net(6, 1, (i, j) => { const [a, b] = ring(r, 6)[i]; return [x + a * j, y1, z + b * j, i * 0.05, j * 0.1]; }, () => [0, 1, 0]))];
  const stave = (x: number, z: number, y0: number, y1: number, r = 0.024) => column(ring(r, 5), [[y0], [y1]], { crease: 30, fine: 1 }).translate(x, 0, z);

  for (const s of [1, -1]) for (const w of [1, -1]) {
    const x = s * (LONG + 0.115), mid = w * ROW;
    for (const d of [-0.165, 0.165]) put(lit, pipe(x, mid + d, 3.07, 3.55), '#fff9f0');
    for (const d of [-0.165, 0.165]) put(brass, [...cup(x, mid + d, 2.98, 3.075), stave(x, mid + d, 2.76, 2.9, 0.018)]);
    put(brass, [[-0.3, 3.0, 3.36, 0.03], [-0.255, 2.9, 3.22, 0.03], [-0.07, 2.84, 3.22, 0.03], [-0.02, 2.78, 3.38, 0.032], [0.03, 2.84, 3.28, 0.03], [0.075, 2.9, 3.16, 0.03], [0.255, 2.9, 3.22, 0.03], [0.3, 3.0, 3.36, 0.03]].map(([d, y0, y1, r]) => stave(s * (LONG + (Math.abs(d) < 0.1 ? 0.13 : 0.06)), mid + d, y0, y1, r)));
  }
  // A tube under the opening of each column, on the side of the hall.
  const line = k.skin('Glow', { rough: 0.5, glow: 46 });
  for (const w of [1, -1]) { put(line, tube(-0.31, 0.31, 3.53, w * (ROW - THICK - 0.035), 0.019), '#f4f7ff'); put(brass, block([-0.33, 3.49, Math.min(w * 2.635, w * 2.678)], [0.33, 3.508, Math.max(w * 2.635, w * 2.678)], { fine: 1 }), '#7f8386'); }

  // The chandelier hangs half a step from the columns; the last bay has one more than there are places between columns.
  const X = STEP / 2, top = R + MIDDLE + WAVE * 0.5;
  put(brass, [column(ring(0.07, 6), [[top - 0.3], [top - 0.02, 3.9]], { crease: 10 }).translate(X, 0, 0), stave(X, 0, top - 1.75, top - 0.28, 0.03)]);
  const circle = (n: number, r: number, turn: number) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return { x: X + Math.cos(a) * r, z: Math.sin(a) * r, a }; });
  for (const { x, z, a } of circle(4, 0.27, 0)) { put(glass, pipe(x, z, 4.95, 5.5), '#e8eeee'); put(brass, [...cup(x, z, 4.85, 4.95), ...[-0.3, 0.3].map(t => stave(X + Math.cos(a + t) * 0.15, Math.sin(a + t) * 0.15, 4.4, 5.1, 0.028))]); }
  for (const { x, z, a } of circle(6, 0.53, Math.PI / 6)) { put(glass, pipe(x, z, 4.33, 4.9), '#e8eeee'); put(brass, [...cup(x, z, 4.23, 4.33), block([-0.03, -0.045, -0.02], [0.4, 0.02, 0.02], { fine: 1 }).map(g => g.rotateY(-a).translate(X + Math.cos(a) * 0.1, 4.25, Math.sin(a) * 0.1))].flat()); }
  for (const { x, z, a } of circle(6, 0.245, 0)) { put(lit, [pipe(x, z, 4.24, 3.7), new THREE.CircleGeometry(0.078, 9).rotateX(Math.PI / 2).translate(x, 3.702, z)], '#fff9f0'); put(brass, [column(ring(0.095, 6), [[4.2], [4.34]], { crease: 10, fine: 1 }).translate(x, 0, z), stave(X + Math.cos(a + 0.52) * 0.3, Math.sin(a + 0.52) * 0.3, 4.02, 4.6, 0.026)]); }
  put(brass, [column(ring(0.2, 6), [[4.34], [4.42]], { crease: 10, fine: 1 }).translate(X, 0, 0), column(ring(0.16, 6), [[4.42], [4.84]], { crease: 10, fine: 1 }).translate(X, 0, 0)], '#5f4a24');
}
