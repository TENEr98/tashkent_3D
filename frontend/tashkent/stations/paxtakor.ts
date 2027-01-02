import * as THREE from 'three';
import { finish } from '../../../engine/metro/ends.ts';
import { bench, BED, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { hang, lightbox, notice, strip } from '../../../engine/metro/signs.ts';
import { float, type Picture, slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { BOWL, PANEL, REPEAT, UP } from './paxtakor-art.ts';

// Paxtakor, 1977: one carpet of cotton in mosaic along both walls, round columns of cream marble that open into bowls of pierced bronze.
// Architects F. Tursunov, A. Sadykov and T. Sadykov, mosaic by the brothers Zharsky, the runner over the stairs by V. Burmakin: both are shown
// here by drawings of our own on the same subjects. Measured from four photographs solved together (tools/metro/solve.py); the step of the
// columns, 6 m, is the scale, and the floor, laid askew in squares of half a metre, agrees with it both ways.
// Photographs looked at, eleven of them, none is in the repository:
// https://commons.wikimedia.org/wiki/File:Paxtakor_metrosi.jpg: along the platform
// https://commons.wikimedia.org/wiki/File:Metrostation_Paxtakor_in_Taschkent.jpg: the wall, the track and the beams
// https://www.journalofnomads.com/best-metro-tashkent-photo-guide/: the platform the other way, the wall aslant, the hall with escalators
// https://hook.report/2022/12/ne-transport-a-muzey-kakoy-to/: the name, the repeat of the mosaic and the runner from the front
// https://varandej.livejournal.com/758594.html: a column near by, the stairs under the runner, the passage with medallions

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
/** A bay goes from one pair of columns to the next one; the last pair stands a whole step before the end of the hall. */
const COLUMNS = Array.from({ length: COUNT - 1 }, (_, i) => (i + 1) * STEP - HALF);
const [EDGE, ROW, WALL, TRACK] = [5, 3, 8.15, 6.45];
/** Undersides of the long beams and of those across the hall, the ceiling between them; the wall behind the cornice. */
const [LONG, LOW, TOP, BACK] = [4.12, 4.42, 5, 8.5];
/** Half the width of a long beam, and of one across. */
const [WIDE, THIN] = [0.5, 0.12];
/** The wall from below: where black granite ends, the ledge under the mosaic, its field, the marble that leans forward, the cornice. */
const [PLINTH, LEDGE, FOOT, HEAD, LEAN, CORNICE] = [-0.547, 0.172, 0.259, 3.269, 3.94, 4.27];
/** The middle of the flowers, and where the first name stands on each wall, `near` where z > 0: every ninth cross has one. */
const MIDDLE = 1.73, NAME = { near: -29.07, far: -28.84 }, NAMES = 4;
/** The shaft: from its axis to the slabs, the black ring at its foot, where it ends. */
const SHAFT = { r: 0.4, foot: 0.165, head: 3.175 };

/** Cream marble of Gazgan: `at` metres on a slab, `id` which one; `rust`: how much iron is in it; `motley`: how much one slab differs from the next, 0 to 1. */
const GAZGAN = `
vec3 gazgan(vec2 at, vec2 id, float rust, float motley) {
  float a = dice(id + 3.0), b = dice(id + 11.0), t = (dice(id + 5.0) - 0.5) * 1.5;
  vec2 q = quarry(at, id), w = vec2(at.x * cos(t) - at.y * sin(t), at.x * sin(t) + at.y * cos(t)) + dice(id + 21.0) * 9.0;
  vec4 g = grains(q, 0.42), s = grains(w * vec2(2.2, 0.34), 0.42), c = grains(w * vec2(1.5, 0.3) + 0.37, 0.7);
  vec3 tone = a < 0.44 ? vec3(0.50, 0.375, 0.20) : a < 0.64 ? vec3(0.41, 0.35, 0.225) : a < 0.85 ? vec3(0.54, 0.35, 0.20) : vec3(0.57, 0.46, 0.30);
  tone = mix(vec3(0.495, 0.385, 0.23), tone, motley) * (1.0 + (b - 0.5) * 0.3 * motley) * (1.0 + (g.g - 0.5) * 0.3 + (s.g - 0.5) * 0.22 + (grains(q.yx, 1.7).a - 0.5) * 0.1);
  // Iron came through the stone along its layers, here and there a crack is filled with it.
  float stain = smoothstep(0.5, 0.9, s.g * 0.62 + g.g * 0.5) * step(0.45, b), crack = c.b * step(0.55, dice(id + 8.0));
  tone = mix(tone, vec3(0.37, 0.18, 0.06), stain * rust * 0.55);
  return tone * (1.0 - vec3(0.35, 0.46, 0.6) * crack * (0.3 + 0.7 * rust));
}`;

/** An upright piece across z, divided so that light can change along it. */
const sheetAt = ([a0, a1]: [number, number], [b0, b1]: [number, number], z: number, fine: number) => { const [u, v] = [lines(a0, a1, fine), lines(b0, b1, fine)]; return [net(u.length - 1, v.length - 1, (i, j) => [u[i], v[j], z, u[i], v[j]])]; };
/** A picture that is turned over at its edges again and again. */
const folded = (page: string, before?: string): Picture => { const made = art('paxtakor', page, before); return Object.assign(async () => Object.assign(await made(), { wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping }), { before, page }); };

export default function paxtakor(k: StationKit) {
  k.room([-HALF, BED, -WALL], [HALF, TOP, WALL], { step: STEP, heart: [0, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-STEP / 2, STEP / 2, 0.75);

  // The floor: squares of half a metre from corner to corner. Black ones under every column, between four columns and where the bands cross;
  // a pale ring round the black, a black band round the ring, a pale field beyond it. Plain grey granite outside of the yellow line.
  const floor = k.skin('Stone', {
    rough: 0.13, mirror: true, more: `
    /** Which way a slab lies, by the middle of one of its two squares, counted in squares along both diagonals: round a column along the bands. */
    float laid(vec2 c) {
      float x = mod((c.x + c.y) * 0.25 + 3.0, 6.0) - 3.0, z = (c.x - c.y) * 0.25, away = abs(z) - 3.0;
      return abs(x) + abs(away) > 3.0 || x * away * z > 0.0 ? 1.0 : 0.0;
    }`, code: `
    vec2 p = vec2(mod(place.x, 6.0) - 3.0, place.z);
    float z = abs(p.y), x = abs(p.x), side = sign(p.y), a = x + abs(z - 3.0), b = 3.0 - x + z, c = x + z, d = 3.0 - x + abs(z - 3.0);
    float deep = max(max(max(1.0 - a, min(a - 2.0, 3.0 - a)), 1.0 - b), max(1.0 - c, 1.0 - d)) * 0.7071;
    bool rim = z > 4.335;
    // A slab is two squares; where its other half would lie across, it is only one.
    vec2 r = vec2(place.x - 3.0 + place.z, place.x - 3.0 - place.z) * 2.0, square = floor(r) + 0.5;
    float q = 0.35355339, lies = laid(square);
    vec2 cell = lies > 0.5 ? r : r.yx, which = floor(cell);
    float ahead = mod(which.x + which.y, 2.0) < 0.5 ? 1.0 : -1.0, back = 0.0;
    vec2 size = vec2(q);
    if (laid(square + (lies > 0.5 ? vec2(0.0, ahead) : vec2(ahead, 0.0))) == lies) { size.y = q * 2.0; back = ahead < 0.0 ? 1.0 : 0.0; }
    vec2 id = which - vec2(-50.0 * lies, back), at = (cell - which + vec2(0.0, back)) * q;
    if (rim) { size = vec2(0.58, 1.1); cell = vec2((z - 4.43) / 0.58, place.x / 1.1 + 0.3 * side); id = floor(cell) + vec2(200.0 * side, 0.0); at = fract(cell) * size; }
    vec2 from = min(at, size - at);
    float dark = rim ? 0.0 : smoothstep(-point * 0.7, point * 0.7, deep), speck = granite(quarry(at, id));
    // Large crystals in the pale stone, as big as a finger nail.
    float near_ = 1.0 - smoothstep(0.008, 0.04, point), crystal = smoothstep(0.84, 0.97, grains(place.xz, 0.83).r) * 0.3 + smoothstep(0.91, 0.96, grains(place.xz + 0.31, 0.36).r) * 0.45;
    vec3 pale = vec3(0.345, 0.308, 0.247) * mix(speck, 1.0, 0.1) * (1.0 + crystal * near_), black = vec3(0.034, 0.036, 0.039) * mix(speck, 1.0, 0.45);
    if (rim) pale *= mix(vec3(0.86, 0.9, 0.96), vec3(1.0, 0.92, 0.84), dice(id + 12.0));
    tint = mix(pale, black, dark) * (0.88 + 0.24 * dice(id + 3.0));
    // Where people walk and wait the polish is worn.
    rough = mix(0.12, 0.2, grains(place.xz, 0.19).g) + (rim ? 0.16 : 0.0) + 0.03 * (1.0 - dark);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 2.0) - 0.5) * 0.004;
    float line = max(max(seam(from.x, 0.0025), seam(from.y, 0.0025)), rim ? 0.0 : seam(abs(deep), 0.0025));
    tint *= 1.0 - mix(0.26, 0.5, dark) * line;
    float yellow = smoothstep(4.335 - point, 4.335 + point, z) * (1.0 - smoothstep(4.43 - point, 4.43 + point, z));
    tint = mix(tint, vec3(0.80, 0.50, 0.03) * (0.8 + 0.34 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });
  const fx = lines(-HALF, HALF, 0.75), fz = lines(EDGE, -EDGE, 0.7, [4.35, 3.75, 3.35, 3, 2.65, 2.25, 1.5, 0, -1.5, -2.25, -2.65, -3, -3.35, -3.75, -4.35]);
  k.add('hall', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));

  // The ceiling: beams across the hall every metre and a half, between them hollows with the lamps; two long beams on the columns.
  const white = k.skin('Plaster', { rough: 0.62, code: 'vec4 g = grains(uv, 0.31), f = grains(uv, 1.7); tint *= 0.93 + 0.1 * g.g + 0.04 * f.a; n += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.03;' });
  // Old paint; what hangs over the heads has gone grey.
  const [WHITE, GREY] = ['#cdcecb', '#777570'];
  const tin = k.skin('Plaster', { rough: 0.5 }), lamp = k.skin('Glow', { rough: 1, glow: 150 });
  /** A hollow between two beams, from `z0` to `z1`; one that the end of a bay cuts in two has only the wall on its side `has`. */
  const hollow = ([x0, x1]: [number, number], [z0, z1]: [number, number], has: number[]) => {
    const ys = [LOW, 4.66, TOP], [us, zs] = [lines(x0, x1, 0.42), lines(z0, z1, 0.45)], put = (shape: THREE.BufferGeometry, look: [number, number, number]) => k.add('bay', white, toward(shape, look), WHITE);
    for (const s of has) put(net(zs.length - 1, 2, (i, j) => [s > 0 ? x0 : x1, ys[j], zs[i], zs[i], ys[j]]), [s, 0, 0]);
    for (const s of [1, -1]) put(net(us.length - 1, 2, (i, j) => [us[i], ys[j], s > 0 ? z0 : z1, us[i], ys[j]]), [0, 0, s]);
    put(net(us.length - 1, zs.length - 1, (i, j) => [us[i], TOP, zs[j], us[i], zs[j]]), [0, -1, 0]);
  };
  const inner = ROW - WIDE, outer = ROW + WIDE, fields: [number, number][] = [[-BACK, -outer], [-inner, inner], [outer, BACK]], beams = [-2.25, -0.75, 0.75, 2.25];
  for (const at of fields) {
    for (const x of [-1.5, 0, 1.5]) hollow([x - 0.75 + THIN, x + 0.75 - THIN], at, [1, -1]);
    hollow([-3, -2.25 - THIN], at, [-1]);
    hollow([2.25 + THIN, 3], at, [1]);
    const zs = lines(...at, 0.75);
    for (const x of beams) k.add('bay', white, toward(net(1, zs.length - 1, (i, j) => [x + (i ? THIN : -THIN), LOW, zs[j], i * 0.24, zs[j]]), [0, -1, 0]), GREY);
  }
  both('bay', white, sheet([[inner, LOW], [inner, LONG], [outer, LONG], [outer, LOW]], lines(-3, 3, 0.75, [-2.5, -2, 2, 2.5]), { fine: 0.34 }).flatMap((g, i) => toward(g, [[0, 0, -1], [0, -1, 0], [0, 0, 1]][i] as [number, number, number])), GREY);
  /** A tube across the hall under a narrow tray. */
  const round = ring(0.014, 6), tube = (node: string, x: number, y: number, z: number, long: number, css: string, look = lamp, tray = tin) => {
    const zs = lines(z - long / 2, z + long / 2, 0.6);
    k.add(node, look, facing(net(6, zs.length - 1, (i, j) => [x + round[i][0], y + round[i][1], zs[j], i * 0.01, zs[j]], i => [round[i][0], round[i][1], 0])), css);
    k.add(node, tray, block([x - 0.035, y + 0.04, zs[0] - 0.03], [x + 0.035, y + 0.11, zs.at(-1)! + 0.03], { fine: 2, bare: 'y+' }), '#e9e9e6');
  };
  // Old tubes beside new ones: no two hollows of a bay shine alike, one of them is almost spent. Over the tracks they are short and weak.
  for (const [x, css, side] of [[-1.5, '#f4f6ff', '#c6ccd6'], [0, '#fff6e0', '#cac5b0'], [1.5, '#5d6052', '#74786f'], [3, '#eef3ff', '#c3c7c0']] as [number, string, string][]) for (const s of [1, -1]) { tube('bay', x, 4.83, s * 1.75, 1.2, css); tube('bay', x, 4.83, s * 3.965, 0.61, side); }

  // Columns: sixteen narrow slabs of marble round each, six to its height; a bowl of pierced bronze on two rings, light inside of it.
  const shaft = k.skin('Stone', {
    rough: 0.2, shine: 0.045, more: GAZGAN, code: `
    float slab = floor(uv.x / ${float(0.1591)}), row = floor((uv.y - ${float(SHAFT.foot)}) / ${float((SHAFT.head - SHAFT.foot) / 6)});
    vec2 at = vec2(uv.x - slab * ${float(0.1591)}, uv.y - ${float(SHAFT.foot)} - row * ${float((SHAFT.head - SHAFT.foot) / 6)}), from = min(at, vec2(${float(0.1591)}, ${float((SHAFT.head - SHAFT.foot) / 6)}) - at), id = vec2(slab + floor(place.x / 6.0) * 16.0, row + sign(place.z) * 9.0);
    tint = gazgan(at, id, 0.9, 0.85);
    lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 2.0) - 0.5)) * 0.02;
    float line = max(seam(from.x, 0.004), 0.7 * seam(from.y, 0.0025));
    tint *= 1.0 - 0.62 * line;
    rough = mix(0.16, 0.26, grains(uv, 0.4).g) + 0.3 * line;
    shade *= 1.0 - 0.25 * smoothstep(0.1, 0.0, uv.y - ${float(SHAFT.foot)});`,
  });
  const section = ring(SHAFT.r / Math.cos(Math.PI / 16), 16, Math.PI / 16, Math.PI / 16 + Math.PI * 2);
  /** The same on every column. */
  const stand = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css?: string) => { for (const x of COLUMNS) for (const s of [1, -1]) k.add('hall', look, [shapes].flat().map(g => g.clone().translate(x, 0, s * ROW)), css); };
  stand(shaft, column(section, [[SHAFT.foot], [SHAFT.head]], { crease: 10, fine: 0.55 }));
  const jet = k.skin('Stone', { rough: 0.22, code: 'tint *= 0.8 + 0.4 * grains(uv, 0.9).g;' });
  stand(jet, column(ring(0.387, 20), [[0], [SHAFT.foot]], { crease: 30 }), '#161412');
  const brass = k.skin('Metal', { rough: 0.5, metal: 0.55, code: 'vec4 g = grains(uv, 0.7); tint *= (0.74 + 0.5 * g.g) * (1.0 - 0.6 * step(3.8, place.y) * seam(abs(fract(uv.x / 0.65 + 0.37) - 0.5) * 0.65, 0.004)); rough += 0.12 * g.a;' });
  // From the marble up: two rings with a groove between them, and the rim of the bowl.
  const turned = (profile: [r: number, y: number][], n: number, look: THREE.Material, css: string) => stand(look, profile.slice(1).map(([r1, y1], i) => { const [r0, y0] = profile[i], [dr, dy] = [r1 - r0, y1 - y0], long = Math.hypot(dr, dy), e = ring(1, n); return facing(net(n, 1, (a, b) => { const r = b ? r1 : r0; return [e[a][0] * r, b ? y1 : y0, e[a][1] * r, (a / n) * 2.6, (b ? y1 : y0) * 1]; }, a => [(e[a][0] * dy) / long, -dr / long, (e[a][1] * dy) / long])); }), css);
  turned([[0.4, SHAFT.head], [0.424, SHAFT.head], [0.428, 3.232], [0.41, 3.24]], 36, brass, '#8b7450');
  turned([[0.41, 3.24], [0.41, 3.255], [0.446, 3.258], [0.455, 3.3], [0.46, 3.312]], 36, brass, '#7c6543');
  turned([[0.85, 3.816], [0.836, 3.818], [0.836, 3.834]], 40, brass, '#1c150e');
  turned([[0.836, 3.834], [0.85, 3.835], [0.85, 3.903], [0.824, 3.903], [0.822, 3.78]], 40, brass, '#8f7752');
  const INSIDE = `
    // The sheet of bronze is as thick as a finger: a ray that goes in through an opening may
    // still meet the side of it, and only then it comes out on the other side.
    vec4 g = textureGrad(bowl, uv, dx, dy);
    vec3 ray = normalize(vPlace - cameraPosition);
    // Metres of bronze in one point of the screen: uv counts parts of the bowl here.
    vec2 part = vec2(${float(BOWL.wide)}, ${float(BOWL.high)});
    float reach = max(length(dx * part), length(dy * part)), melt = smoothstep(0.005, 0.016, reach), side_ = 0.0;
    if (g.b > mix(0.5, 1.01, melt)) {
      vec2 slip = vec2(dot(ray, across), dot(ray, up)) / part / max(0.12, -dot(ray, own)) * 0.022;
      for (int i = 1; i <= 7; i++) { vec4 w = textureGrad(bowl, uv + slip * float(i) / 7.0, dx, dy); if (w.b < 0.5) { side_ = 1.0 - float(i) / 9.0; break; } }
      if (side_ == 0.0) discard;
    }`;
  const bronze = k.skin('Metal', {
    rough: 0.46, metal: 0.7, pictures: { bowl: art('paxtakor', 'bowl') }, code: `${INSIDE}
    vec2 slope = g.xy * 2.0 - 1.0;
    float solid = side_ > 0.0 ? 0.0 : 1.0;
    // Seen aslant or from afar the leaves are finer than a point of the screen: they would glitter.
    float coarse = smoothstep(0.004, 0.02, reach);
    n += (across * slope.x + up * slope.y) * 1.1 * solid * (1.0 - coarse);
    rough += 0.3 * coarse;
    // Dust in the hollows, leaves rubbed bright by time.
    tint *= mix(0.42, 1.25, smoothstep(0.1, 0.85, g.a)) * mix(0.5 * side_, 1.0, solid);
    gloss *= mix(0.25, 1.0, solid);
    shade *= mix(0.5, 1.0, smoothstep(0.0, 0.6, g.a));
    // From afar the openings melt into the glow behind them, one brighter than the other; aslant the sheet itself closes them.
    melt *= g.b * smoothstep(0.12, 0.5, -dot(ray, own));
    tint = mix(tint, vec3(0.27, 0.225, 0.165) * (0.2 + dice(floor(uv * vec2(7.0, 9.0)))), melt);
    metal *= 1.0 - melt;
    gloss *= 1.0 - melt;
    glow = 0.9 * melt;`,
  });
  const shell = k.skin('Metal', { rough: 0.7, metal: 0.1, pictures: { bowl: art('paxtakor', 'bowl') }, code: `
    vec4 g = textureGrad(bowl, uv, dx, dy);
    if (g.b > 0.5) discard;
    tint *= 0.7 + 0.5 * g.a;` });
  // Straight from its foot nearly to the rim, there it turns upright.
  const bowl: [r: number, y: number][] = [[0.452, 3.305], [0.579, 3.457], [0.707, 3.61], [0.834, 3.762], [0.848, 3.8], [0.848, 3.818]], e32 = ring(1, 32), steps = bowl.map(([r, y], i) => (i ? Math.hypot(r - bowl[i - 1][0], y - bowl[i - 1][1]) : 0));
  /** One side of the bowl: `out` 1 the outer one, -1 the one that looks inwards, a finger behind it. */
  const side = (out: 1 | -1, n: number) => {
    const slope = (j: number) => { const [[r0, y0], [r1, y1]] = [bowl[Math.max(0, j - 1)], bowl[Math.min(bowl.length - 1, j + 1)]], long = Math.hypot(r1 - r0, y1 - y0); return [(y1 - y0) / long, (r0 - r1) / long]; };
    return facing(net(n, bowl.length - 1,
      (i, j) => { const [p, q] = slope(j), deep = out > 0 ? 0 : 0.02, r = bowl[j][0] - p * deep, [c, s] = e32[(i * 32) / n]; return [c * r, bowl[j][1] - q * deep, s * r, (i / n) * BOWL.parts - 0.32, steps.slice(0, j + 1).reduce((a, b) => a + b) / BOWL.high]; },
      (i, j) => { const [c, s] = e32[(i * 32) / n], [p, q] = slope(j); return [c * p * out, q * out, s * p * out]; }));
  };
  stand(bronze, side(1, 32), '#69543d');
  stand(shell, side(-1, 16), '#e6dac2');
  // The post that carries the beam, and a round lamp about its foot.
  stand(white, column(ring(0.15, 10), [[3.3], [LONG]], { crease: 50, fine: 0.3 }), GREY);
  const candle = k.skin('Glow', { rough: 1, glow: 12 }), loop = ring(0.25, 14), thick = ring(0.016, 4);
  stand(candle, facing(net(14, 4, (i, j) => { const [c, s] = loop[i], [a, b] = thick[j], r = 1 + a / 0.25; return [c * r, 3.47 + b, s * r, i, j]; }, (i, j) => { const [c, s] = loop[i], [a, b] = thick[j]; return [(c / 0.25) * a, b, (s / 0.25) * a]; })), '#ffd6a0');

  // The walls.
  const mosaic = k.skin('Stone', {
    rough: 0.16, shine: 0.05, pictures: { carpet: folded('mosaic', '#3f6f6c'), pieces: folded('pieces') }, code: `
    // From the middle of a flower; every second cross is blue as night.
    float from = place.x - (place.z < 0.0 ? ${float(+(NAME.far - REPEAT / 2).toFixed(3))} : ${float(+(NAME.near - REPEAT / 2).toFixed(3))}), many = floor(from / ${float(REPEAT)});
    vec2 size = vec2(${float(REPEAT / 2)}, ${float(UP)}), at = vec2(from, place.y - ${float(MIDDLE)}) / size, ddx = vec2(dFdx(place.x), dFdx(place.y)) / size, ddy = vec2(dFdy(place.x), dFdy(place.y)) / size;
    vec4 g = textureGrad(pieces, at, ddx, ddy);
    vec2 flip = vec2(mod(floor(at.x), 2.0) < 0.5 ? 1.0 : -1.0, at.y < 0.0 ? -1.0 : 1.0), slope = (g.rg * 2.0 - 1.0) * flip;
    float one = fract(floor(g.r * 60.0) * 0.371 + floor(g.g * 60.0) * 0.619);
    tint = textureGrad(carpet, at, ddx, ddy).rgb;
    if (mod(many, 2.0) < 0.5) tint += g.b * vec3(0.006, 0.105, 0.075) * (0.7 + 0.6 * one);
    // No two repeats are alike: kilns, damp and sun went over them differently, and every piece a little.
    vec4 wide_ = grains(place.xy, 0.11), fine_ = grains(place.xy, 1.3);
    // The plain border above and below was laid flatter, and is dull.
    float plain = smoothstep(1.34, 1.35, abs(place.y - ${float(MIDDLE)}));
    tint *= 1.4 * (0.9 + 0.2 * wide_.g) * (0.94 + 0.12 * fine_.g) * (1.0 - 0.25 * plain);
    slope *= 1.0 - 0.7 * plain;
    n += vec3(slope.x, slope.y, 0.0) * 0.55;
    lean += vec3(slope.x + (fine_.g - 0.5) * 0.03, slope.y + (fine_.a - 0.5) * 0.02, 0.0) * 0.4;
    // Glaze shines, some of it has gone dull; mortar does not shine at all.
    rough = mix(0.14, 0.4, one) + 0.05 * wide_.a + 0.22 * plain;
    gloss *= smoothstep(0.2, 0.9, g.a);
    shade *= mix(0.6, 1.0, g.a);
    // The slabs on which it was laid: their joints run through the middle of the flowers and beside the crosses.
    float in_ = abs(mod(from + ${float(REPEAT / 2)}, ${float(REPEAT)}) - ${float(REPEAT / 2)}), joint = max(seam(in_, 0.003), max(seam(abs(in_ - 0.765), 0.003), 0.8 * seam(abs(place.y - ${float(MIDDLE)}), 0.003)));
    tint *= 1.0 - 0.8 * joint;
    gloss *= 1.0 - joint;
    // Under the letters it was never washed.
    vec2 plate = abs(vec2(from - (many + 0.5) * ${float(REPEAT)}, place.y - ${float(MIDDLE)}));
    if (many > -1.0 && many < ${float((NAMES - 1) * 9 + 1)} && mod(many, 9.0) < 0.5) tint *= 1.0 - 0.5 * smoothstep(0.70, 0.68, plate.x) * smoothstep(0.125, 0.112, plate.y);`,
  });
  // Marble over and under it, every course with slabs of its own length.
  const marble = k.skin('Stone', {
    rough: 0.24, shine: 0.045, more: GAZGAN, code: `
    float y = place.y, side = sign(place.z), low_, high_, long_, row;
    if (y < ${float(-0.215)}) { row = 0.0; low_ = ${float(PLINTH)}; high_ = -0.215; long_ = 0.55; }
    else if (y < ${float(LEDGE)}) { row = 1.0; low_ = -0.215; high_ = ${float(LEDGE)}; long_ = 0.6; }
    else if (y < 1.0) { row = 2.0; low_ = ${float(LEDGE)}; high_ = ${float(FOOT)}; long_ = 0.5; }
    else if (y < ${float(LEAN)}) { row = 3.0; low_ = ${float(HEAD)}; high_ = ${float(LEAN)}; long_ = 0.4; }
    else { row = 4.0; low_ = ${float(LEAN)}; high_ = ${float(CORNICE)}; long_ = 0.56; }
    // Joints at uneven steps.
    float on = place.x / long_ + row * 0.37 + side * 0.21, cell = floor(on), vary = row < 2.5 ? 0.5 : 0.14, a = cell + (dice(vec2(cell, row + side * 7.0)) - 0.5) * vary, b = cell + 1.0 + (dice(vec2(cell + 1.0, row + side * 7.0)) - 0.5) * vary;
    if (on < a) { cell -= 1.0; b = a; a = cell + (dice(vec2(cell, row + side * 7.0)) - 0.5) * vary; } else if (on > b) { a = b; cell += 1.0; b = cell + 1.0 + (dice(vec2(cell + 1.0, row + side * 7.0)) - 0.5) * vary; }
    vec2 id = vec2(cell, row + side * 20.0), at = vec2((on - a) * long_, y - low_);
    float from = min(min(on - a, b - on) * long_, min(at.y, high_ - y)), line = seam(from, 0.004);
    tint = gazgan(at, id, row > 2.5 ? 0.6 : 0.25, 0.5) * vec3(1.06, 1.2, 1.5);
    tint = mix(vec3(dot(tint, vec3(0.33))), tint, 0.8);
    lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 2.0) - 0.5)) * 0.03;
    tint *= 1.0 - 0.5 * line;
    rough = mix(0.18, 0.3, grains(uv, 0.37).g) + 0.3 * line;
    gloss *= 1.0 - 0.7 * line;`,
  });
  const granite = k.skin('Stone', {
    rough: 0.2, code: `
    vec2 cell = vec2(uv.x / 0.42 + sign(place.z) * 0.3, (place.y + 1.02) / 0.47), id = floor(cell), at = fract(cell) * vec2(0.42, 0.47), from = min(at, vec2(0.42, 0.47) - at);
    tint *= mix(granite(quarry(at, id)), 1.0, 0.4) * (0.75 + 0.5 * dice(id)) * (0.8 + 0.5 * grains(uv * vec2(1.0, 0.35), 0.4).g);
    rough = 0.3 + 0.1 * grains(uv, 0.3).g;
    float line = max(seam(from.x, 0.004), seam(from.y, 0.004));
    tint *= 1.0 + 0.6 * line;
    gloss *= 1.0 - line;`,
  });
  both('bay', white, [...sheet([[BACK, LOW], [BACK, CORNICE + 0.05]], xs), ...sheet([[WALL - 0.12, CORNICE + 0.05], [WALL - 0.12, CORNICE]], xs)], WHITE);
  both('bay', tin, toward(sheet([[BACK, CORNICE + 0.05], [WALL - 0.12, CORNICE + 0.05]], [-3, 0, 3], { fine: 1 }), [0, 1, 0]), '#c9c7c0');
  both('bay', marble, [...sheet([[WALL - 0.11, CORNICE], [WALL - 0.11, LEAN], [WALL, HEAD]], xs, { crease: 2 }), ...sheet([[WALL, FOOT], [WALL, LEDGE], [WALL, -0.215], [WALL, PLINTH]], xs, { crease: 90 })]);
  both('bay', mosaic, sheet([[WALL, HEAD], [WALL, FOOT]], xs, { fine: 0.5 }));
  both('bay', granite, sheet([[WALL, PLINTH], [WALL, BED]], xs, { fine: 0.6 }), '#1a1b1e');
  // Both ends: what the wall with the tunnels leaves open over the cornice; pilasters of grey marble beside the stairs.
  const grey = k.skin('Stone', { rough: 0.24, shine: 0.045, more: GAZGAN, code: 'vec2 size = vec2(0.5, 0.64), cell = uv / size, id = floor(cell) + 7.0 * sign(place.xz), at = fract(cell) * size, from = min(at, size - at); tint = gazgan(at, id, 0.0, 0.25) * vec3(0.72, 0.95, 1.5); float line = max(seam(from.x, 0.003), seam(from.y, 0.003)); tint *= 1.0 - 0.45 * line; gloss *= 1.0 - line;' });
  for (const e of [1, -1]) for (const s of [1, -1]) {
    k.add('hall', white, toward(net(1, 2, (i, j) => [e * HALF, CORNICE - 0.05 + (j / 2) * (TOP - CORNICE + 0.05), s * (WALL - 0.13 + i * (BACK - WALL + 0.13)), i, j]), [-e, 0, 0]), WHITE);
    k.add('hall', grey, block([Math.min(e * HALF, e * (HALF - 0.05)), 0, Math.min(s * 2.47, s * 3)], [Math.max(e * HALF, e * (HALF - 0.05)), 3.2, Math.max(s * 2.47, s * 3)], { bare: e > 0 ? 'x+y-' : 'x-y-', fine: 0.65 }));
  }
  // The name, grey letters in every ninth cross.
  const steel = k.skin('Metal', { rough: 0.55, metal: 0.1, thin: true }), name = words('ПАХТАКОР', { high: 0.182, thick: 0.038, deep: 0.035, gap: 0.05 });
  for (let i = 0; i < NAMES; i++) for (const s of [1, -1]) k.add('hall', steel, name.shape.clone().rotateY(s > 0 ? Math.PI : 0).translate((s > 0 ? NAME.near : NAME.far) + i * 9 * REPEAT, MIDDLE - 0.1, s * (WALL - 0.012)), '#dcdcda');

  // The same kit, but what no photograph shows is left out: a third rail by the wall, a rail on the walls over the stairs. The bed is dark with the dust of brakes.
  const add: StationKit['add'] = (node, look, shapes, css) => { if (css !== '#6f6252' && (css !== '#6d4326' || !Array.isArray(shapes))) k.add(node, look, shapes, css === '#857a6e' ? '#5b5248' : css); return own; };
  const own: StationKit = new Proxy(k, { get: (kit, name) => (name === 'add' ? add : Reflect.get(kit, name)) });
  tracks(own, k.rooms[0], { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // The line over the stairs, where the photograph shows boards.
  for (const e of [1, -1]) strip(k, { x: e * (HALF - 0.03), y: 3.42, z: 0, turn: (-e * Math.PI) / 2 }, { wide: 8.6, high: 0.62 });

  // Steps of granite, the edge of every one darker, whichever way the flight goes: two down to the platform, one out to the street, straight on or aside.
  const treads = k.skin('Stone', { rough: 0.3, code: `
    float x_ = abs(place.x), z_ = abs(place.z);
    bool out_ = z_ > 8.6 || x_ > ${float(HALF + 35.6)}, flat_ = abs(n.y) > 0.5;
    float way = z_ > 8.6 ? z_ - 11.0 : out_ ? x_ - ${float(HALF + 38)} : x_ > ${float(HALF + 6.94)} ? x_ - ${float(HALF + 6.95)} : x_ - ${float(HALF + 0.9)};
    // Between the flights and after them the floor is level.
    bool step_ = flat_ && way > -0.005 && way < (out_ ? 6.2 : 4.65);
    if (step_) uv.y = way; else if (!flat_) uv.y = (floor(uv.y / 0.16 + 0.001) + 0.25) * 0.31 + mod(uv.y + 0.00016, 0.16);
    ${slabs({ size: [1.1, 0.31], shift: 0.37, kind: 'granite', drawn: 0.7, seam: 0.003 })}
    if (step_) tint *= 1.0 - 0.35 * smoothstep(0.045, 0.03, fract(way / 0.31) * 0.31);
    // What they would reflect is the hall with the trains, and only the lowest of them see it.
    gloss *= 1.0 - smoothstep(1.0, 2.0, place.y);` });
  // Upstairs: blocks of ochre marble in rows, white beams as below, panels of blue ceramics in frames. Down to the platform goes a passage of
  // grey marble as wide as its stairs, at one end under the runner with the fire. Medallions and runner are drawings of our own.
  for (const [end, exits] of [[1, [1]], [-1, [3, 4, 5]]] as [1 | -1, number[]][]) {
    const stairs = 2.45, level = 4.8, { put, room, x0, x1, last, ceiling, wide } = finish(own, k.rooms[0], { end, half: HALF, stairs, top: TOP - 0.8, wall: WALL, track: TRACK, exits, looks: { steps: treads }, floor: level, long: 30, wide: 8.6, high: 3.85 }, {
      // The line hangs over the stairs on the platform: up here the passage is narrower than it.
      line: false,
      stone: room => k.skin('Stone', {
        rough: 0.24, shine: 0.045, more: GAZGAN, code: `
        float up_ = place.y - ${float(level)};
        bool stair_ = abs(place.z) < ${float(stairs + 0.02)} || up_ < -0.05, foot = up_ > 0.0 && up_ < 0.2 && !stair_, grey = stair_ || up_ < 0.42;
        vec2 size = foot ? vec2(0.9, 0.2) : stair_ ? vec2(0.74, 0.55) : grey ? vec2(0.62, 0.22) : vec2(0.72, 0.36);
        float y = foot ? up_ : grey ? up_ - 0.2 : up_ - 0.42, row = floor(y / size.y), on = uv.x / size.x + 0.5 * mod(row, 2.0);
        vec2 id = vec2(floor(on), row + (grey ? 60.0 : 0.0)), at = vec2(fract(on) * size.x, y - row * size.y), from = min(at, size - at);
        tint = foot ? vec3(0.02, 0.021, 0.023) * granite(quarry(at, id)) : (grey ? gazgan(at, id, 0.0, 0.25) * vec3(0.72, 0.95, 1.5) : gazgan(at, id, 0.9, 0.7) * vec3(0.94, 1.0, 1.16));
        lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 2.0) - 0.5)) * 0.012;
        float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
        tint *= 1.0 - 0.45 * line;
        // On the way to the street and under the floor there is no hall to be seen in the polish.
        gloss *= (1.0 - line) * step(abs(place.x), ${float(HALF + 35.7)}) * step(abs(place.z), 8.7) * smoothstep(-0.6, 0.0, up_);`,
      }, room),
      floor: room => k.skin('Stone', { rough: 0.17, mirror: true, code: `tint *= vec3(1.9, 1.78, 1.62);${slabs({ size: [0.6, 0.3], shift: 0.5, kind: 'granite', drawn: 0.6, seam: 0.003, vary: 0.12 })}` }, room),
    });
    const paint = k.skin('Plaster', { rough: 0.62, code: 'tint *= 0.93 + 0.12 * grains(uv, 0.31).g;' }, room), shine = k.skin('Glow', { rough: 1, glow: 190 }, room), tray = k.skin('Plaster', { rough: 0.5 }, room);
    const many = 15, pitch = (x1 - x0) / many, low = ceiling - 0.5, zs = lines(-wide, wide, 1.25, [-stairs - 0.16, -stairs, stairs, stairs + 0.16]);
    for (let i = 0; i < many; i++) {
      const [a, b] = [x0 + i * pitch + 0.14, x0 + (i + 1) * pitch - 0.14], flat = (u0: number, u1: number, y: number) => toward(net(2, zs.length - 1, (p, q) => [u0 + ((u1 - u0) * p) / 2, y, zs[q], u0 + ((u1 - u0) * p) / 2, zs[q]]), [0, -1, 0]), side = (x: number, s: number) => toward(net(zs.length - 1, 1, (p, q) => [x, q ? ceiling : low, zs[p], zs[p], q]), [s, 0, 0]);
      put(paint, [...flat(a, b, ceiling), ...side(a, 1), ...side(b, -1)], '#d3d3cf');
      put(paint, flat(i ? a - 0.28 : x0, a, low), '#a3a19a');
      if (i === many - 1) put(paint, flat(b, x1, low), '#a3a19a');
      for (const z of [-4.4, 0, 4.4]) tube('hall', end * (a + b) / 2, ceiling - 0.17, z, 1.2, i % 4 === 2 ? '#b9b59f' : '#f2f5ff', shine, tray);
    }
    // Walls of the passage up to the ceiling, pillars of the same grey stone.
    const stone = k.skin('Stone', { rough: 0.24, shine: 0.045, more: GAZGAN, code: `
      vec2 size = vec2(0.5, 0.62), cell = vec2(uv.x / size.x, (place.y - ${float(level)}) / size.y), id = floor(cell) + floor(place.xz), at = fract(cell) * size, from = min(at, size - at);
      tint = abs(abs(place.z) - ${float(stairs + 0.16)}) < 0.01 ? gazgan(at, id, 0.9, 0.7) * vec3(0.94, 1.0, 1.16) : gazgan(at, id, 0.0, 0.25) * vec3(0.72, 0.95, 1.5);
      float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
      tint *= 1.0 - 0.45 * line;
      gloss *= 1.0 - line;` }, room);
    for (const s of [1, -1]) {
      // Where the slope over the stairs ends, finish() leaves a corner of their walls open: as steep as the steps, two per cent less.
      const over = (x: number) => 3.2 + (x - HALF - 1.4) * (0.16 / 0.31) * 0.98, was = x0 - (x0 - HALF - 0.9) / 8;
      put(stone, toward(net(1, 1, (i, j) => [i ? x0 : was, i && !j ? level : over(i ? x0 : was), s * stairs, i, j]), [0, 0, -s]));
      put(stone, block([x0, level + 0.92, Math.min(s * stairs, s * (stairs + 0.16))], [last - 0.3, ceiling, Math.max(s * stairs, s * (stairs + 0.16))], { bare: 'x-y+', fine: 0.9 }));
      for (const x of [last + 2.2, last + 7.6, last + 13]) { put(stone, block([x - 0.25, level, s * 4.7 - 0.45], [x + 0.25, low, s * 4.7 + 0.45], { bare: 'y-y+', fine: 0.7 })); k.post(end * x, s * 4.7, 0.56, 0.96, level); }
    }
    // The rails of finish() are open tubes: a ball closes either end.
    const wood = k.skin('Stone', { rough: 0.3 }, room);
    for (const s of [1, -1]) for (const [x, y] of [[0.8, 0.92], [5.55, 3.32], [6.95, 3.32], [11.7, 5.72]]) for (const [down, r, css] of [[0, 0.037, '#5a3820'], [0.3, 0.023, '#8f9294']] as const) put(wood, new THREE.SphereGeometry(r, 8, 6).translate(HALF + x, y - down, s * (stairs - 0.09)), css);
    // Five frames on each long wall, two kinds in turn.
    const slate = k.skin('Stone', { rough: 0.2, thin: true, code: slabs({ size: [0.92, 0.46], kind: 'marble', drawn: 0.8, seam: 0.002, vary: 0.08 }) }, room);
    const edging = k.skin('Stone', { rough: 0.16, shine: 0.05, thin: true, code: 'vec2 q = vec2(abs(fract(uv.x / 0.12) - 0.5) * 0.12, abs(uv.y)); float d = 0.042 - q.x - q.y, drawn = smoothstep(-0.002, 0.002, d) - smoothstep(-0.002, 0.002, d - 0.018), rim = smoothstep(0.038, 0.042, q.y); tint *= mix(1.0, 0.12, max(drawn, 0.0)) * mix(1.0, 1.5, rim) * (0.85 + 0.3 * grains(uv, 1.3).g);' }, room);
    const glaze = k.skin('Stone', { rough: 0.15, shine: 0.055, thin: true, pictures: { ceramics: art('paxtakor', 'ceramics') }, code: `
      // Glaze gathers in the hollows and is dark there, on the heights it is almost white.
      vec4 g = textureGrad(ceramics, uv, dx, dy);
      carve(ceramics, uv, dx, dy, 1.0, n, shade);
      tint = g.a < 0.5 ? mix(vec3(0.025, 0.11, 0.18), vec3(0.19, 0.49, 0.57), g.a * 2.0) : mix(vec3(0.19, 0.49, 0.57), vec3(0.72, 0.85, 0.84), g.a * 2.0 - 1.0);
      tint *= 0.86 + 0.28 * grains(place.xy, 1.1).g;
      rough += 0.15 * (1.0 - g.a);` }, room);
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) {
      const x = x0 + 2.45 + i * 4.86, y = level + 2.22, [w, h] = [1.84, 0.925], on = (out: number, shape: (out: number) => THREE.BufferGeometry[]) => toward(shape(s * (wide - out)), [0, 0, -s]);
      put(slate, on(0.02, z => sheetAt([x - w, x + w], [y - h, y + h], z, 0.9)), '#86878a');
      for (const [p, q, r, t] of [[x - w - 0.045, x + w + 0.045, y + h, 0], [x - w - 0.045, x + w + 0.045, y - h, 0], [y - h, y + h, x - w, 1], [y - h, y + h, x + w, 1]]) put(edging, on(0.032, z => [net(4, 1, (a, b) => { const along_ = p + ((q - p) * a) / 4, off = (b - 0.5) * 0.09; return t ? [r + off, along_, z, along_, off] : [along_, r + off, z, along_, off]; })]), '#4f95a3');
      /** A piece of the sheet of ceramics: which one, its middle, half its size; \`deep\` metres before the wall. */
      const plate = (which: number, px: number, half: [number, number], share: [number, number], deep: number, disc: boolean) => {
        const at = (u: number, v: number): [number, number] => [(which % 2) * 0.5 + 0.25 + u * share[0] * 0.25, (which > 1 ? 0 : 0.5) + 0.25 + v * share[1] * 0.25], c = ring(1, 28);
        put(glaze, on(deep, z => [disc ? net(28, 3, (a, b) => { const r = b / 3; return [px + c[a][0] * half[0] * r, y + c[a][1] * half[1] * r, z, ...at(c[a][0] * r, c[a][1] * r)]; }) : net(4, 4, (a, b) => [px + (a / 2 - 1) * half[0], y + (b / 2 - 1) * half[1], z, ...at(a / 2 - 1, b / 2 - 1)])]));
        // Its edge, so that it stands on the wall and does not float before it.
        const rim = disc ? c.map(([p, q]): [number, number] => [px + p * half[0], y + q * half[1]]) : [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]].map(([p, q]): [number, number] => [px + p * half[0], y + q * half[1]]);
        put(edging, rim.slice(1).map((b, j) => { const a = rim[j], out = [(a[0] + b[0]) / 2 - px, (a[1] + b[1]) / 2 - y, 0] as [number, number, number]; return toward(net(1, 1, (p, q) => { const e = p ? b : a; return [e[0], e[1], s * (wide - (q ? deep : 0.02)), 0.05, 0.05]; }), out)[0]; }), '#2f6f7c');
      };
      if ((i + (s > 0 ? 0 : 1)) % 2) { plate(3, x, [0.63, 0.63], [0.98, 0.98], 0.07, true); for (const t of [1, -1]) plate(2, x + t * 1.24, [0.18, 0.52], [0.34, 0.98], 0.06, false); }
      else { plate(1, x, [0.65, 0.65], [0.98, 0.98], 0.07, false); for (const t of [1, -1]) plate(0, x + t * 1.24, [0.4, 0.4], [0.98, 0.98], 0.06, true); }
    }
    if (end < 0) continue;
    const fire = k.skin('Stone', { rough: 0.2, shine: 0.05, pictures: { fire: art('paxtakor', 'fire', '#8a5a2c'), smalt: art('paxtakor', 'smalt') }, code: `
      vec4 g = textureGrad(smalt, uv, dx, dy);
      vec2 slope = g.rg * 2.0 - 1.0;
      float one = fract(floor(g.r * 60.0) * 0.371 + floor(g.g * 60.0) * 0.619);
      tint = textureGrad(fire, uv, dx, dy).rgb * 1.1;
      n += (across * slope.x + up * slope.y) * 0.7;
      lean += (across * slope.x + up * slope.y) * 0.5;
      rough = mix(0.08, 0.36, one);
      gloss *= smoothstep(0.2, 0.9, g.a);
      shade *= mix(0.55, 1.0, g.a);` }, room), foot = 5.37;
    put(fire, toward(net(8, 4, (i, j) => [x0 + 0.05, foot + (j / 4) * PANEL.high, (i / 8 - 0.5) * PANEL.wide, 1 - i / 8, j / 4]), [1, 0, 0]));
    put(tray, block([x0, foot - 0.05, -stairs], [x0 + 0.07, foot, stairs], { bare: 'x-', fine: 1 }), '#8a8377');
    // Over these stairs the ceiling is low: a beam along either wall, others across between them, a lamp in every hollow; a ledge over the runner.
    const [under, sill, over, end_] = [7.48, 7.19, 8.05, last - 0.3], white_ = '#d3d3cf';
    put(paint, toward(sheetAt([x0, end_], [-stairs, stairs], 0, 0.6).map(g => g.rotateX(Math.PI / 2).translate(0, over, 0)), [0, -1, 0]), white_);
    put(paint, block([x0, foot + PANEL.high + 0.07, -stairs], [x0 + 0.05, over, stairs], { bare: 'x-y+', fine: 0.6 }), white_);
    put(paint, block([x0, foot + PANEL.high, -stairs], [x0 + 0.15, foot + PANEL.high + 0.07, stairs], { bare: 'x-', fine: 0.5 }), '#8d8b85');
    for (const s of [1, -1]) put(paint, block([x0, sill, Math.min(s * (stairs - 0.07), s * stairs)], [end_, over, Math.max(s * (stairs - 0.07), s * stairs)], { bare: 'x-y+', fine: 0.5 }), white_);
    for (const [a, b, y] of [[57.96, 58.49, over], [59.75, 60.28, over], [end_ - 0.56, end_, low]]) put(paint, block([a, under, -stairs], [b, y, stairs], { bare: 'y+', fine: 0.5 }), white_);
    for (const x of [57.35, 59.12, 61]) tube('hall', x, over - 0.17, 0, 1.2, '#f2f5ff', shine, tray);
  }

  for (const [x, z] of [[22.2, 2.1], [28.4, -2.1], [-20, -2.1], [-26, 2.1]]) bench(k, k.rooms[0], x, z);
  // Small signs between the wide ones: their sheet is filled row by row and has no room for all of them otherwise.
  const boxes = (s: number) => { for (const x of [-30, 30]) lightbox(k, x, s * 2.75, { top: LONG }); };
  boxes(1);
  hang(k, 0.75, { y: 3, top: LOW });
  boxes(-1);
  // The lid of a well in the floor, where the photograph shows it.
  const iron = k.skin('Metal', { rough: 0.5, metal: 0.4, code: 'vec2 q = (uv - 0.5) * 0.54; float r = length(q); tint *= (0.8 + 0.4 * grains(uv, 2.0).a) * (1.0 - 0.6 * max(seam(abs(r - 0.235), 0.008), smoothstep(0.012, 0.008, abs(q.y)) * step(abs(q.x), 0.05)));' });
  k.add('hall', iron, new THREE.CircleGeometry(0.27, 28).rotateX(-Math.PI / 2).translate(39, 0.004, -0.84), '#a9a79f');
  for (const s of [1, -1] as const) for (const cross of [5, 13]) notice(k, (s > 0 ? NAME.near : NAME.far) + cross * REPEAT, s, { wall: WALL, y: MIDDLE - 0.15 });
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (const x of COLUMNS) for (const s of [1, -1]) k.post(x, s * ROW, 0.8);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
