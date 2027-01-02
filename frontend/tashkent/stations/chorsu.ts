import * as THREE from 'three';
import { finish } from '../../../engine/metro/ends.ts';
import { BED, tracks, tube } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice, signsOf, stand as board, write } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { dye, fall, fan, fountain } from './chorsu-relief.ts';

// Chorsu, 1989: one wide white vault without columns, ribs that come down its sides and carry a bronze trunk with lamps on it, a band of blue
// and green glaze that runs along both walls and knots into stars and fountains, black arrows in the floor. Architects A. Loshkaryov,
// A. Khurshudov and S. Kozimov, ceramics by Yu. Kim. Measured from two photographs towards both ends, solved together: a rib every 2.55 m, 43 of
// them, the floor the same again after five.

const STEP = 2.55, COUNT = 43, HALF = (STEP * COUNT) / 2;
/** Edge of the platform, middle of a track, the wall behind it, the foot of the vault on the ledge over this wall, the top of the vault. */
const [EDGE, TRACK, WALL, SPRING, TOP] = [5, 6.45, 8.05, 8.27, 5.85];
/** The glazed wall: height of its middle, and from there to its foot and to its ledge. */
const [MIDDLE, TALL] = [0.604, 0.854];
/** Half of the vault from its foot to its top. */
const VAULT: Point[] = [[SPRING, 1.63], [8.2, 2], [8.06, 2.42], [7.82, 2.86], [7.66, 3.07], [7.48, 3.28], [7.27, 3.48], [7.05, 3.66], [6.78, 3.83], [6.5, 3.99], [6.2, 4.135], [5.9, 4.27], [5.2, 4.56], [4.4, 4.88], [3.7, 5.14], [2.9, 5.39], [2, 5.62], [1, 5.78], [0, TOP]];
/** The same line so much further in. */
const inside = (line: Point[], by: (i: number) => number) => line.map(([z, y], i): Point => {
  const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], [dz, dy] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dz, dy);
  return [z - (dy / long) * by(i), y + (dz / long) * by(i)];
});

const [GREEN, DARK, BLUE, WHITE] = ['#537f78', '#22258c', '#7784d6', '#e6e4de'];
/** The band from the marble to its white middle: from where to where, how far it stands out at both edges, colour. Where it bends, all lies round one corner. */
type Strip = [r0: number, r1: number, out0: number, out1: number, css: string];
const NEAR: Strip[] = [[0.468, 0.5585, 0.012, 0.012, GREEN], [0.5585, 0.6915, 0.03, 0.034, DARK], [0.6915, 0.782, 0.044, 0.044, BLUE], [0.782, TALL, 0.056, 0.042, WHITE]];
const FAR: Strip[] = [[TALL, 0.926, 0.042, 0.056, WHITE], [0.926, 1.0165, 0.044, 0.044, BLUE], [1.0165, 1.1495, 0.034, 0.03, DARK]];

export default function chorsu(k: StationKit) {
  const room = k.room([-HALF, BED, -SPRING], [HALF, TOP, SPRING], { step: STEP, heart: [0, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-STEP / 2, STEP / 2, 0.52, [-0.25, 0.25]);

  // The floor: grey slabs, and along the middle a chain of long hexagons edged with black, which cross every five ribs.
  const floor = k.skin('Stone', {
    rough: 0.13, mirror: true, code: `
    float period = ${(STEP * 5).toFixed(3)}, x = place.x + ${(STEP * 1.5).toFixed(3)} + period * 0.5, u = mod(x, period) - period * 0.5, a = abs(u), v = abs(place.z), part = floor(x / period);
    float outer = min(1.5, 0.64 + a / 1.6), inner = min(0.93, (a - 0.98) / 1.6), soft = max(point, 0.002);
    float black = smoothstep(-soft, soft, outer - v) * (1.0 - smoothstep(-soft, soft, inner - v));
    vec2 at, full, id;
    if (black > 0.5) {
      // Slabs lie along the band, also where it goes aslant.
      bool aslant = a < 1.376 + (1.5 - v) * 1.916;
      vec2 way = normalize(vec2(1.6, sign(u * place.z))), e = aslant ? vec2(dot(vec2(u, place.z), way), dot(vec2(u, place.z), vec2(-way.y, way.x)) + 0.54) : vec2(place.x, v - 0.93);
      full = aslant ? vec2(0.62, 0.36) : vec2(0.7, 0.285);
      float row = floor(e.y / full.y);
      e.x += row * full.x * 0.5;
      id = vec2(floor(e.x / full.x) + part * 31.0, row + (aslant ? 3.0 * sign(u * place.z) : 20.0 + sign(place.z) * 4.0));
      at = vec2(mod(e.x, full.x), e.y - row * full.y);
    } else {
      float col = floor(place.x / 0.4), z = place.z + dice(vec2(col, 3.0)) * 0.6;
      full = vec2(0.4, 0.6);
      id = vec2(col, floor(z / full.y));
      at = vec2(place.x - col * 0.4, mod(z, full.y));
    }
    vec2 from = min(at, full - at);
    float line = max(seam(from.x, 0.0025), seam(from.y, 0.0025));
    tint = mix(mix(vec3(0.30, 0.272, 0.232), vec3(0.40, 0.368, 0.318), dice(id)) * (0.94 + 0.12 * dice(id + 9.0)), vec3(0.030, 0.033, 0.037) * (0.85 + 0.4 * dice(id)), black) * mix(1.0, granite(quarry(at, id)), 0.9);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.0045;
    rough = mix(0.2, 0.31, grains(place.xz, 0.17).g) - 0.06 * black + (v > 4.5 ? 0.14 : 0.0);
    tint *= 1.0 - 0.4 * line;
    gloss *= 1.0 - line;
    // The edge: a dark strip, the yellow line worn by feet, a kerb.
    float yellow = smoothstep(4.41 - soft, 4.41 + soft, v) * (1.0 - smoothstep(4.48 - soft, 4.48 + soft, v)) * smoothstep(0.12, 0.42, grains(place.xz, 0.9).g + 0.2), strip_ = smoothstep(4.3 - soft, 4.3 + soft, v) * (1.0 - smoothstep(4.41 - soft, 4.41 + soft, v));
    tint = mix(mix(tint, vec3(0.07, 0.07, 0.068), strip_), vec3(0.72, 0.50, 0.04), yellow);
    rough = mix(rough, 0.5, yellow);`,
  });
  const fz = lines(EDGE, -EDGE, 0.9, [4.4, 4.1, 3.6, 2.5, 1.5, 0.93, -0.93, -1.5, -2.5, -3.6, -4.1, -4.4]), fx = lines(-STEP / 2, STEP / 2, 0.7);
  k.add('bay', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // The vault, cream below and white above, and on it the ribs: a flat one as far as the trunk, a bracket under the trunk, a slim one beyond it.
  const white = k.skin('Plaster', { rough: 0.75, code: 'vec4 g = grains(uv, 0.35); tint *= mix(vec3(0.91, 0.83, 0.68), vec3(1.0), smoothstep(3.5, 4.7, place.y)) * (0.95 + 0.07 * g.g - 0.05 * smoothstep(0.7, 0.95, grains(uv, 0.9).g));' });
  const bare = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.94 + 0.1 * grains(uv, 0.7).g;' });
  const over = [...VAULT.map(([z, y]): Point => [-z, y]), ...VAULT.slice(0, -1).reverse()];
  k.add('bay', white, sheet(over, xs, { fine: 0.5, crease: 60 }), '#d3d2ce');
  const half = 0.25, rib = (line: Point[], from: Point[], low = true) => {
    const n = line.length - 1, face = sheet(line, [-half, half], { crease: 50, fine: 1 }), side = (s: number) => toward(net(n, 1, (i, j) => { const [z, y] = (j ? from : line)[i]; return [s * half, y, z, z, y]; }), [s, 0, 0]);
    const [a, b] = low ? [line[0], from[0]] : [line[n], from[n]], foot = toward(net(1, 1, (i, j) => { const [z, y] = j ? b : a; return [(i - 0.5) * half * 2, y, z, i * 0.5, j * 0.2]; }), low ? [0, -1, 0] : [0, 0, -1]);
    return [...face.map(g => toward(g, [0, -0.6, -1])[0]), ...side(1), ...side(-1), ...foot];
  };
  const low: Point[] = [[8.215, 1.93], ...VAULT.slice(1, 12)], high: Point[] = VAULT.slice(11, 15);
  both('bay', bare, [...rib(inside(low, () => 0.17), low), ...rib(inside(high, i => 0.13 + i * 0.025), high, false), ...block([-half, 3.92, 4.78], [half, 4.25, 6.3], { bare: 'z+y-', fine: 0.5 })], '#cdcbc4');

  // The trunk: ribbed bronze, in cradles of plaster that hang on rods; a tray with cables behind it. Lamps lie along its top.
  const bronze = k.skin('Metal', { rough: 0.42, metal: 0.3, code: 'float ridge = uv.y / 0.026, near = 1.0 - smoothstep(0.004, 0.013, point); n += up * sin(ridge * 6.2832) * 0.5 * near; shade *= 1.0 - 0.35 * near * (0.5 + 0.5 * cos(ridge * 6.2832)) - 0.17 * (1.0 - near); tint *= 0.85 + 0.3 * grains(uv, 0.8).g;' });
  const [tz, ty, tr] = [4.3, 3.86, 0.205];
  both('bay', bronze, sheet(ring(tr, 16).map(([a, b]): Point => [tz + a, ty + b]), lines(-STEP / 2, STEP / 2, 0.65), { crease: 60, fine: 1 }), '#b39d7c');
  both('bay', bronze, [...block([-STEP / 2, 3.83, 4.66], [STEP / 2, 3.91, 4.77], { bare: 'x-x+', fine: 1.3 }), ...toward(sheet([[4.78, 3.915], [6.36, 3.915]], [-half, half], { fine: 0.55 }), [0, -1, 0])], '#4a4036');
  const cradle: Point[] = [[4.6, 3.98], [4.6, 3.56], [4.06, 3.56], [3.83, 3.8], [3.87, 3.84], [4.1, 3.63], [4.5, 3.63], [4.5, 3.98]];
  both('bay', bare, [...sheet([cradle[3], cradle[2], cradle[1], cradle[0]], [-0.21, 0.21], { crease: 20, fine: 1 }).map((g, i) => toward(g, i === 0 ? [0, -1, -1] : i === 1 ? [0, -1, 0] : [0, 0, 1])[0]), ...[1, -1].flatMap(s => [0, 1, 2].flatMap(i => { const q = [[0, 1, 6, 7], [1, 2, 5, 6], [2, 3, 4, 5]][i].map(n => cradle[n]); return toward(net(1, 1, (a, b) => { const [z, y] = b ? (a ? q[2] : q[3]) : a ? q[1] : q[0]; return [s * 0.21, y, z, z, y]; }), [s, 0, 0]); }))], '#c4c6c4');
  const rod = k.skin('Metal', { rough: 0.5, metal: 0.4 });
  both('bay', rod, column(ring(0.011, 5), [[3.84], [5.04]], { crease: 80, fine: 2 }).translate(0, 0, 3.92), '#55585a');
  const lamp = k.skin('Glow', { rough: 0.5, glow: 50 });
  both('bay', lamp, tube(-STEP / 2 + 0.09, STEP / 2 - 0.09, 4.05, 4.14, 0.021), '#f6f8ff');

  // The wall behind the tracks, drawn as one looks at it: x to the right, out of the wall is z. Both walls are the same.
  const marble = k.skin('Stone', { rough: 0.3, code: `
    vec2 size = vec2(0.335, 0.468), cell = uv / size, id = floor(cell), at = (cell - id) * size, from = min(at, size - at), own_ = id + sign(place.z) * 70.0, somewhere = at * vec2(1.0, 0.3) + vec2(dice(own_), dice(own_ + 4.0)) * 23.0;
    float which = dice(own_ + 9.0), line = max(seam(from.x, 0.004), seam(from.y, 0.004));
    vec4 g = grains(somewhere, 0.9), f = grains(somewhere * vec2(1.0, 2.0) + 3.0, 2.3);
    // Grey and cream by turns, drawn downwards, here and there a vein of ochre.
    tint *= mix(mix(vec3(0.88, 0.90, 0.90), vec3(1.0, 0.94, 0.84), smoothstep(0.2, 0.6, which)), vec3(1.0, 0.86, 0.72), smoothstep(0.75, 0.95, which)) * (0.84 + 0.3 * g.g - 0.12 * f.b);
    tint = mix(tint, tint * vec3(0.90, 0.66, 0.40), smoothstep(0.74, 0.95, g.g * 0.5 + g.b * 0.75) * 0.6);
    lean += (across * (dice(own_ + 1.0) - 0.5) + up * (dice(own_ + 2.0) - 0.5)) * 0.01;
    tint *= 1.0 - 0.45 * line;
    gloss *= 1.0 - line;
    if (n.y > 0.3) { tint *= vec3(0.70, 0.61, 0.48); rough = 0.55; }` });
  const orange = 'vec4 g = grains(uv, 0.9), f = grains(uv, 4.1); float chalky = smoothstep(0.35, 0.6, tint.g), near = (1.0 - smoothstep(0.003, 0.012, point)) * (1.0 - 0.85 * chalky); n += (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.16 * near; tint *= mix(0.76 + 0.46 * g.g, 0.93 + 0.1 * g.g, chalky); rough += 0.12 * g.b + 0.14 * chalky;';
  const glaze = k.skin('Stone', { rough: 0.15, shine: 0.05, code: `
    float row = floor(uv.y / 4.0), cell = uv.x / 0.315 + row * 0.37, id = floor(cell), in_ = (cell - id) * 0.315, line = seam(min(in_, 0.315 - in_), 0.004);
    tint *= 0.76 + 0.48 * dice(vec2(id, row + sign(place.z) * 9.0 + floor(place.x / 1.3)));
    lean += across * (dice(vec2(id, row + 40.0)) - 0.5) * 0.03;
    ${orange}
    tint = mix(tint, vec3(0.07, 0.065, 0.06), line * 0.75);
    gloss *= 1.0 - line;` });
  const field = k.skin('Stone', { rough: 0.2, shine: 0.05, code: `${slabs({ size: [0.18, 0.2], shift: 0.33, kind: 'plain', vary: 0.2, seam: 0.003, dark: 0.45, lean: 0.02 })}${orange}` });
  const clay = k.skin('Stone', { rough: 0.17, shine: 0.05, code: orange });
  const wall = (look: THREE.Material, shapes: THREE.BufferGeometry[], css = '#ffffff') => { for (const s of [1, -1]) k.add('hall', look, shapes.map(g => (s > 0 ? g.clone().rotateY(Math.PI) : g.clone()).translate(0, 0, s * WALL)), css); };
  /** Strips along a way: `at(t, r)` gives the place on the wall, `long` the length of the way at a distance r. */
  const band = (strips: Strip[], n: number, at: (t: number, r: number) => [number, number], long: (r: number) => number, end = 0) => strips.forEach(([r0, r1, out0, out1, css], k_) => {
    const next = strips[k_ + 1]?.[2] ?? end, rise = Math.abs(next - out1) > 0.003, mid = (r0 + r1) / 2;
    const face = toward(net(n, 1, (i, j) => { const [x, y] = at(i / n, j ? r1 : r0); return [x, y, j ? out1 : out0, (i / n) * long(mid), k_ * 4 + 1 + (j ? r1 : r0)]; }), [0, 0, 1]);
    wall(glaze, face, css);
    if (!rise) return;
    const lip = net(n, 1, (i, j) => { const [x, y] = at(i / n, r1); return [x, y, j ? next : out1, (i / n) * long(r1), k_ * 4 + 1 + r1 + j * 0.02]; }, i => { const [a, b] = [at(i / n, r1), at(i / n, r1 + 0.01)], s = (next < out1 ? 1 : -1) / 0.01; return [(b[0] - a[0]) * s, (b[1] - a[1]) * s, 0]; });
    wall(glaze, [facing(lip)], next < out1 ? css : strips[k_ + 1]?.[4] ?? css);
  });
  /** Marble of a corner, round which the band bends. `v`: which line of the slabs it belongs to. */
  const corner = (x: number, way: number, up: number) => wall(marble, toward(net(8, 2, (i, j) => { const t = (i / 8) * (Math.PI / 2), r = (0.468 * j) / 2, [a, b] = [x - way * r * Math.cos(t), up > 0 ? MIDDLE + TALL - r * Math.sin(t) : MIDDLE - TALL + r * Math.sin(t)]; return [a, b, 0, a, up > 0 ? b - MIDDLE - 0.386 + 0.468 : b - MIDDLE + TALL]; }), [0, 0, 1]), '#e6dfd0');
  const plate = (x0: number, x1: number, up: number) => { const n = Math.max(1, Math.round((x1 - x0) / 0.9)); wall(marble, [net(n, 1, (i, j) => { const x = x0 + ((x1 - x0) * i) / n, v = j * 0.468; return [x, up > 0 ? MIDDLE + 0.386 + v : MIDDLE - TALL + v, 0, x, up > 0 ? v + 0.468 : v]; }, () => [0, 0, 1])], '#e6dfd0'); };
  /** What lies on the ledge over the wall, between two places. */
  const ledge = (look: THREE.Material, x0: number, x1: number, out: number, css: string, lift = 0.003) => { const n = Math.max(1, Math.round((x1 - x0) / 0.9)); wall(look, [net(n, 1, (i, j) => { const x = x0 + ((x1 - x0) * i) / n; return [x, j ? 1.63 + lift : MIDDLE + TALL, j ? WALL - SPRING + lift : out, x, j * 0.27 + 0.1]; }, () => [0, 0.78, 0.62])], css); };

  const star = (x: number) => {
    const X = 1.026, reach = (r: number) => (r > TALL ? Math.asin(TALL / r) : Math.PI / 2);
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const at = (t: number, r: number): [number, number] => { const a = t * reach(r); return [x + sx * (X - r * Math.cos(a)), MIDDLE + sy * (TALL - r * Math.sin(a))]; };
      band([...NEAR, FAR[0], [0.926, 1.015, 0.03, 0.03, GREEN]], 12, at, r => r * reach(r), 0.036);
      corner(x + sx * X, sx, sy);
      // Inside it is white, and violet towards the cut glass in its heart.
      const heart = (t: number): [number, number] => [x + sx * 0.233 * t, MIDDLE + sy * 0.28 * (1 - t)], inner = toward(net(8, 4, (i, j) => { const [a, b] = [at(i / 8, 1.015), heart(i / 8)], q = j / 4, [u, v] = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; return [u, v, 0.036 - q * 0.012, u, v]; }), [0, 0, 1])[0];
      wall(clay, [dye(inner, (u, v) => { const d = Math.abs(u - x) / 0.233 + Math.abs(v - MIDDLE) / 0.28; return new THREE.Color('#5b2f76').lerp(new THREE.Color('#e3e1dd'), THREE.MathUtils.smoothstep(d, 1, 1.75)); })]);
    }
    for (const sx of [1, -1]) for (const [r0, r1, , out, css] of [...NEAR, FAR[0], [0.926, 1.015, 0.03, 0.03, GREEN] as Strip]) ledge(glaze, x + Math.min(sx * (X - r0), sx * (X - r1)), x + Math.max(sx * (X - r0), sx * (X - r1)), out, css, 0.006);
    for (const sy of [1, -1]) wall(clay, toward(net(1, 3, (i, j) => { const q = j / 3; return [x + (i * 2 - 1) * 0.0115 * (1 - q), MIDDLE + sy * (TALL + (0.28 - TALL) * q), 0.036 - q * 0.012, i * 0.02, q * 0.6]; }), [0, 0, 1]), '#e3e1dd');
    // Four low pyramids of mirror glass make the heart.
    const glass: THREE.BufferGeometry[] = [];
    for (const [a, b] of [[0, 0.5], [0, -0.5], [0.5, 0], [-0.5, 0]]) { const [cx, cy, w, h] = [x + a * 0.233, MIDDLE + b * 0.28, 0.1165, 0.14], p = [[cx + w, cy], [cx, cy + h], [cx - w, cy], [cx, cy - h]]; for (let i = 0; i < 4; i++) { const [u, v] = [p[i], p[(i + 1) % 4]]; glass.push(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...u, 0.024, ...v, 0.024, cx, cy, 0.075], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.1, 0, 0.05, 0.1], 2)).setIndex([0, 1, 2])); glass.at(-1)!.computeVertexNormals(); } }
    wall(k.once('mirror glass', 'Metal', { rough: 0.1, metal: 0.9 }), glass, '#8d8168');
  };
  const fountains = (x: number) => {
    const [X, U] = [1.416, 1.03];
    for (const s of [1, -1]) {
      band([...NEAR, ...FAR], 9, (t, r) => { const a = t * (Math.PI / 2); return [x + s * (X - r * Math.cos(a)), MIDDLE - TALL + r * Math.sin(a)]; }, r => (r * Math.PI) / 2, 0.012);
      corner(x + s * X, s, -1);
      corner(x + s * U, s, 1);
      plate(x + Math.min(s * U, s * X), x + Math.max(s * U, s * X), 1);
    }
    const q = [0, 0.14, 0.2665, 0.34, 0.45, 0.562, 0.6, 0.68, 0.78, 0.9, 1.03, 1.2, X], all = [...q.slice(1).reverse().map(v => -v), ...q], rise = (r: number, d: number) => Math.sqrt(Math.max(0, r * r - d * d));
    const from = (v: number) => -TALL + rise(1.1495, Math.min(1.1495, X - Math.abs(v))), to = (v: number) => TALL - (Math.abs(v) > U ? 0.468 : rise(0.468, Math.min(0.468, U - Math.abs(v))));
    wall(field, [net(all.length - 1, 5, (i, j) => { const v = all[i], y = MIDDLE + from(v) + (to(v) - from(v)) * (j / 5); return [x + v, y, 0.012, v + 3, y]; }, () => [0, 0, 1])], GREEN);
    ledge(field, x - 0.555, x + 0.555, 0.012, GREEN, 0.006);
    wall(clay, fountain(-TALL).map(g => g.translate(x, MIDDLE, 0.012)));
  };
  const run = (x0: number, x1: number) => {
    band([...NEAR, ...FAR, [1.1495, 1.24, 0.012, 0.012, GREEN]], Math.round((x1 - x0) / 0.85), (t, r) => [x0 + (x1 - x0) * t, MIDDLE + TALL - r], () => x1 - x0);
    plate(x0, x1, 1);
    plate(x0, x1, -1);
  };
  const knots = [-21, -17.5, -14, -9, -5.5, -2, 2, 5.5, 9, 14, 17.5, 21].map(n => ({ x: n * STEP, star: !Number.isInteger(n) })), wide = (k_: { star: boolean }) => (k_.star ? 1.026 : 1.416);
  for (const k_ of knots) (k_.star ? star : fountains)(k_.x);
  knots.slice(1).forEach((b, i) => run(knots[i].x + wide(knots[i]), b.x - wide(b)));
  ledge(marble, -HALF, HALF, 0, '#e6dfd0');
  const black = k.skin('Stone', { rough: 0.3, code: slabs({ size: [0.3, 0.5], shift: 'wild', kind: 'granite', drawn: 0.7, vary: 0.25, seam: 0.004, dark: 1.8 }) });
  wall(black, toward(sheet([[0, BED + 0.2], [0, MIDDLE - TALL], [0.03, MIDDLE - TALL]], lines(-HALF, HALF, 1.3), { fine: 1.2, crease: 20 }), [0, 0, 1]), '#232728');

  // The name, twice ЧОР and СУ as it is written there, in the middle of the long stretches.
  for (const n of [-11.5, 11.5]) for (const [text, x] of [['ЧОР', -0.556], ['СУ', 0.766]] as const) wall(clay, [words(text, { high: 0.205, thick: 0.088, deep: 0.055, pitch: 0.33 }).shape.scale(1.3, 1, 1).translate(n * STEP + x, MIDDLE - 0.105, 0.045)], '#3f7355');
  for (const s of [1, -1] as const) for (const x of [-31, -3.2, 21, 41]) notice(k, x, s, { wall: WALL, y: 1.07 });

  // Near the middle of the hall, where two hexagons meet, a pillar with a lit board.
  const steel = k.skin('Metal', { rough: 0.35, metal: 0.55, code: 'tint *= 0.9 + 0.16 * grains(uv * vec2(0.2, 2.0), 1.1).a;' });
  {
    const x = -1.5 * STEP;
    k.add('hall', steel, [...block([x - 0.4, 0, -0.55], [x + 0.4, 0.77, 0.55], { bare: 'y-', fine: 0.5 }), ...block([x - 0.3, 0.77, -0.45], [x + 0.3, 1.87, 0.45], { bare: 'y-', fine: 0.5 }), ...block([x - 0.42, 1.87, -0.56], [x + 0.42, 2.5, 0.56], { fine: 0.5 })], '#9b9fa3');
    const signs = signsOf(k);
    for (const way of [1, -1]) k.add('hall', signs.look, signs.face('pillar', 1.04, 0.54, 320, (c, { stops, here, colour }, w, h) => {
      const { uz, ru } = stops[here];
      c.fillStyle = '#e9f0fb';
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(0, h - 0.05, w, 0.05);
      write(c, uz, w / 2, 0.16, 0.17, '#14284a', { align: 'center', wide: w - 0.1, weight: 700 });
      write(c, ru, w / 2, 0.35, 0.075, '#3c5272', { align: 'center', wide: w - 0.1, weight: 500 });
    }).rotateY((way * Math.PI) / 2).translate(x + way * 0.425, 2.185, 0), '#c9cdd4');
    k.post(x, 0, 0.86, 1.12);
  }
  // Boards hang from the trunks, over both edges.
  for (const x of [-34, 2, 32]) for (const s of [1, -1]) board(k, x, { z: s * 4.3, y: 2.86, wide: 1.7, high: 0.46, hung: 3.58, css: '#1b1d22' });

  for (const end of [1, -1] as const) {
    const stairs = 3, upper = finish(k, room, { end, half: HALF, stairs, top: TOP - 0.8, wall: SPRING, track: TRACK, exits: end > 0 ? [3] : [1, 2], looks: {}, floor: 5.7, long: 27, wide: 8.4, high: 3.4 }, {
      stone: r => k.skin('Stone', { rough: 0.26, code: slabs({ size: [0.3, 0.9], shift: 'wild', kind: 'marble', drawn: 0.7, vary: 0.08, seam: 0.003, dark: 0.6 }) + 'tint *= vec3(1.16, 1.26, 1.52);' }, r),
      floor: r => k.skin('Stone', { rough: 0.15, mirror: true, code: slabs({ size: [0.6, 0.6], shift: 0.5, kind: 'granite', seam: 0.003, vary: 0.1 }) + 'tint *= vec3(2.3, 2.2, 2.05);' }, r),
      more: (put, r) => {
        // On the landing of the stairs water falls down both walls.
        const clay_ = k.skin('Stone', { rough: 0.17, shine: 0.05, code: orange }, r), tiles = k.skin('Stone', { rough: 0.2, shine: 0.05, code: `${slabs({ size: [0.145, 0.23], kind: 'plain', vary: 0.24, seam: 0.003, dark: 0.45, lean: 0.02 })}${orange}` }, r);
        const first = HALF + 0.9, going = (Math.round(5.7 / 0.16) / 2) * 0.31, x = first + going + 0.7, foot = 5.7 / 2, tall = 2.95;
        for (const s of [1, -1]) {
          const to = (g: THREE.BufferGeometry) => (s > 0 ? g.rotateY(Math.PI) : g).translate(x, foot, s * (stairs - 0.006));
          put(tiles, to(net(4, 8, (i, j) => [(i / 4 - 0.5) * 1.15, (j / 8) * tall, 0, i * 0.2875 + 0.01, (j / 8) * tall], () => [0, 0, 1])), '#a9d3c5');
          // Lamps on the walls, over both flights.
          const light = k.once('wall lamp', 'Glow', { rough: 0.5, glow: 18 }, r);
          for (const [a, y] of [[x - 3.4, 2.75], [x - 2.1, 3.25], [x + 1.5, 5.35], [x + 2.8, 5.95]]) put(light, tube(a - 0.56, a + 0.56, y, s * (stairs - 0.07), 0.019), '#f4f6ff');
          put(clay_, fall(tall).map(to));
        }
      },
    });
    // The fan over the way out.
    const sign = (g: THREE.BufferGeometry) => g.rotateY((-end * Math.PI) / 2).translate(end * (HALF - 0.004), 3.9, 0);
    k.add('hall', clay, fan(end > 0 ? 3 : 8).map(sign));
    k.add('hall', bare, block([Math.min(end * HALF, end * (HALF - 0.05)), 3.82, -2.6], [Math.max(end * HALF, end * (HALF - 0.05)), 3.86, 2.6], { fine: 1 }), '#4c4741');
    // Upstairs: a white ceiling in broad folds, short lamps across it.
    const { x0, x1, ceiling } = upper, n = Math.round((x1 - x0) / 2.7), cream = k.skin('Plaster', { rough: 0.7 }, upper.room), light = k.skin('Glow', { rough: 0.5, glow: 30 }, upper.room);
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, m = a + (b - a) * 0.72, drop = 0.42;
      upper.put(cream, [...toward(net(5, 34, (p, q) => [a + ((m - a) * p) / 5, ceiling - (drop * p) / 5, (q / 17 - 1) * upper.wide, p * 0.4, q * 0.5]), [0, -1, 0]), ...toward(net(2, 34, (p, q) => [m + ((b - m) * p) / 2, ceiling - drop + (drop * p) / 2, (q / 17 - 1) * upper.wide, p * 0.4, q * 0.5]), [0, -1, 0])], '#d6d6d2');
      for (const z of [-6.3, -3.7, -1.2, 1.2, 3.7, 6.3]) upper.put(light, tube(-0.58, 0.58, 0, 0, 0.02).map(g => g.rotateY(Math.PI / 2).translate((a + m) / 2, ceiling - 0.42, z)), '#f4f7ff');
    }
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
