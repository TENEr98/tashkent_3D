import * as THREE from 'three';
import { finish, rounds } from '../../engine/metro/ends.ts';
import { bench, BED, tracks, tube } from '../../engine/metro/fittings.ts';
import { across, beyond, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../engine/metro/kit.ts';
import { words } from '../../engine/metro/letters.ts';
import { signsOf, write } from '../../engine/metro/signs.ts';
import { slabs } from '../../engine/metro/skin.ts';
import { barrel, turned } from '../../engine/metro/vault.ts';
import { art } from './art.ts';
import { overStairs } from './boards.ts';
import { AGAIN, BOUQUETS, CROSS, FLOWER, HEADS, inset, joined, LILY, LIP, MEDAL, onSheet, type Part, type Piece, RIBBON, ROSE, SILL, spine, type Spot, strand } from './hamid-olimjon-art.ts';

// Hamid Olimjon, 1980: one smooth white vault lit from behind a cornice of turquoise leaves, across it eight arches of glazed clay, and along the
// axis nine torcheres of marble and bronze between them. Architects Ya. Mansurov, V. Rusanov, A. Tabibov, Kh. Ubaydullayev and V. Mahmudov, ceramics
// by M. Usmanov and I. Shermukhamedov, torcheres by I. Lipiene, sculptor I. Jabbarov. The ceramics are drawn anew on the same subjects.
// Measured from nine photographs solved together (docs/metro.md), the arches were laid flat and read off as from a drawing. An arch every 12 m.
// Photographs looked at, none is in the repository:
// https://commons.wikimedia.org/wiki/File:Hamid_Olimjon_Station.jpg: along the platform, Prikli, CC BY 4.0
// https://commons.wikimedia.org/wiki/File:Hamid_Olimjon_Station_Ceramics.jpg: the foot of an arch, Prikli, CC BY 4.0
// https://commons.wikimedia.org/wiki/File:Hamid_Olimjon_Station_Plate.jpg: the wall with the name, Prikli, CC BY 4.0
// https://commons.wikimedia.org/wiki/File:Hamid_Olimjon_Station_Lamp.jpg: a torchere, Prikli, CC BY 4.0
// https://uzbek-travel.com/about-uzbekistan/facts/tashkent-metro/: the hall from its middle and from its end, a torchere close by
// https://twinperspectives.co.uk/the-most-beautiful-metro-stations-in-tashkent/: the end with the escalators, ceramics close by
// http://hellotalalay.blogspot.com/2024/10/enjoying-beauty-of-tashkent-metro.html: the foot of the last arch and a torchere

const STEP = 12, COUNT = 8, HALF = 54;
/** Edge of the platform, the middle of a track, marble of the wall, the face of an arch before it. */
const [EDGE, TRACK, WALL, FACE] = [5, 6.45, 8.45, 8.4];
/** Heights on the wall: where marble begins and ends, the tips of the leaves over it. */
const [LOW, HIGH, TIPS] = [-0.175, 1.536, 1.875];
/** The vault as far as the faces of the arches, and how far behind them its plaster lies. */
const SHAPE = { top: 5.943, wide: 13.428, turn: 0.4822, sides: 4.961 }, shell = barrel(SHAPE), BACK = -0.065;
/** Where the face of an arch leaves the vault and goes straight down before the wall. */
const LEAVE = SHAPE.wide * SHAPE.turn + (Math.asin((FACE - (SHAPE.wide - SHAPE.sides) * Math.sin(SHAPE.turn)) / SHAPE.sides) - SHAPE.turn) * SHAPE.sides;
/** A place on the arch: metres from its top, and out into the hall. */
function lie(s: number, out = 0) {
  const a = Math.abs(s), side = s < 0 ? -1 : 1;
  return a <= LEAVE ? shell(s, out) : { y: shell(LEAVE).y - (a - LEAVE), z: side * (FACE - out) };
}
/** Where an arch ends beside the wall, half the strips of cement that cover the joints of the hall, and where these are beyond the middle. */
const [SIDE, JOINT, JOINTS] = [1.49, 0.41, 50.4];

type Shapes = THREE.BufferGeometry | THREE.BufferGeometry[];
type Three = [number, number, number];
/** Seen from the hall, wherever on the arch it lies. */
const seen = (g: THREE.BufferGeometry) => toward(g, [0, -1, -1])[0];
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A strip along a line on the arch: `profile` says how far to the right of the line, and how far out. uv: metres along it and aside. */
function swept(line: Spot[], profile: [aside: number, out: number][], lift: (s: number) => number = () => 0) {
  const rows = profile.map(([by]) => inset(line, by)), run = line.map(() => 0);
  for (let i = 1; i < line.length; i++) run[i] = run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return seen(net(line.length - 1, profile.length - 1, (i, j) => { const [s, d] = rows[j][i], { y, z } = lie(s, profile[j][1] + lift(s)); return [d, y, z, run[i], profile[j][0]]; }));
}
/** A flat field cut into bands, so that it bends with the vault. */
function plate(edge: Spot[], out: number, part: Part, band = 0.55) {
  const cut = (p: Spot[], at: number, keep: 1 | -1) => p.flatMap((a, i): Spot[] => { const b = p[(i + 1) % p.length], [p0, p1] = [a, b].map(q => (q[0] - at) * keep >= 0), mid: Spot = [at, a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0] || 1)]; return p0 ? (p1 ? [a] : [a, mid]) : p1 ? [mid] : []; });
  const from = Math.min(...edge.map(q => q[0])), until = Math.max(...edge.map(q => q[0])), n = Math.ceil((until - from) / band), shapes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const piece = cut(cut(edge, from + ((until - from) * i) / n, 1), from + ((until - from) * (i + 1)) / n, -1).filter((q, j, l) => Math.hypot(q[0] - l[(j + 1) % l.length][0], q[1] - l[(j + 1) % l.length][1]) > 1e-5);
    if (piece.length < 3) continue;
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(piece.flatMap(([s, d]) => { const { y, z } = lie(s, out); return [d, y, z]; }), 3)).setAttribute('uv', new THREE.Float32BufferAttribute(piece.flatMap(([s, d]) => onSheet(part, s, d)), 2));
    g.setIndex(THREE.ShapeUtils.triangulateShape(piece.map(([a, b]) => new THREE.Vector2(a, b)), []).flat());
    g.computeVertexNormals();
    shapes.push(seen(g));
  }
  return shapes;
}
/** The same once more, mirrored along the hall. */
const twice = (shapes: Shapes) => [...[shapes].flat(), ...beyond(shapes)];

/** Places a flat drawing in the hall: along its axis, aside from it, out of its ground. */
type Place = (along: number, aside: number, out: number) => Three;
/** Pieces of glaze that stand out of their bed, on both sides of the axis; `look`: where they are seen from. */
function glazed(pieces: Piece[], part: Part, place: Place, look: Three, ground = -0.046) {
  const shapes: THREE.BufferGeometry[] = [];
  for (const q of pieces) {
    if (q.flat || (q.w < 0.057 && !q.edge && q.kind !== 'curl')) continue;
    const high = Math.max(0.018, Math.min(0.045, q.w * 0.6)), ways = q.line.every(([, b]) => b === 0) ? [1] : [1, -1];
    for (const way of ways) {
      const at = (a: number, b: number, out: number): [number, number, number, number, number] => [...place(a, b * way, out), ...onSheet(part, a, b)];
      if (q.kind === 'curl' || q.kind === 'star' || q.kind === 'disc') {
        const [x, y] = q.line[0], n = q.w > 0.09 ? 9 : 6;
        shapes.push(...toward(net(n, 2, (i, j) => { const t = (i / n) * Math.PI * 2, r = q.w * [1, 0.8, 0][j]; return at(x + Math.cos(t) * r, y + Math.sin(t) * r, 0.014 + [0, 0.8, 1][j] * high); }), look));
        continue;
      }
      const n = q.line.length > 4 ? 6 : q.line.length > 3 ? 4 : 3, s = spine(q, n), top = ways.length > 1 ? [[-1, 0], [-0.5, 0.92], [0.5, 0.92], [1, 0]] : [[-1, 0], [-0.5, 0.92], [0, 1], [0.5, 0.92], [1, 0]], over = q.edge ? [[-1, -1], ...top, [1, -1]] : top;
      shapes.push(...toward(net(over.length - 1, n, (i, j) => { const { at: [x, y], side: [a, b], r } = s[j], [e, h] = over[i], k = h < 0 || (q.edge && h === 0) ? r + 0.014 : r; return at(x + a * k * e, y + b * k * e, h < 0 ? ground : 0.014 + h * high * Math.min(1, r / q.w + 0.3)); }), look));
    }
  }
  return shapes;
}

export default function hamidOlimjon(k: StationKit) {
  const room = k.room([-HALF, BED, -8.7], [HALF, 6.02, 8.7], { step: STEP, heart: [3, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: Shapes, css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  /** What goes along the whole hall: eight bays, and the six metres that are left at either end. */
  const along = (look: THREE.Material, make: (x0: number, x1: number) => THREE.BufferGeometry[], css: string) => { k.add('bay', look, make(-STEP / 2, STEP / 2), css); for (const s of [1, -1]) k.add('hall', look, make(s > 0 ? 48 : -HALF, s > 0 ? HALF : -48), css); };

  // The floor: grey granite in strips across the hall, no two slabs of one length, brown ones at the edge beyond the yellow line.
  const floor = k.skin('Stone', {
    rough: 0.16, mirror: true, code: `
    float v = abs(place.z), side = sign(place.z), soft = max(point, 0.002);
    vec2 id, at, full;
    if (v > 4.44) { full = vec2(1.16, 0.56); float s = place.x / 1.16 + side * 0.31; id = vec2(floor(s), 90.0 + side); at = vec2(fract(s) * 1.16, v - 4.44); }
    else {
      float row = floor(place.x / 0.5333333), s = place.z / 0.66 + dice(vec2(row, 3.0)) * 9.0, c = floor(s), a = c + (dice(vec2(c, row)) - 0.5) * 0.6, b = c + 1.0 + (dice(vec2(c + 1.0, row)) - 0.5) * 0.6;
      if (s < a) { b = a; c -= 1.0; a = c + (dice(vec2(c, row)) - 0.5) * 0.6; } else if (s > b) { a = b; c += 1.0; b = c + 1.0 + (dice(vec2(c + 1.0, row)) - 0.5) * 0.6; }
      full = vec2((b - a) * 0.66, 0.5333333);
      id = vec2(c, row);
      at = vec2((s - a) * 0.66, place.x - row * 0.5333333);
    }
    vec2 from = min(at, full - at), q_ = quarry(at, id);
    float line = max(seam(from.x, 0.003), seam(from.y, 0.003)), t = dice(id + 2.0), near = 1.0 - smoothstep(0.006, 0.03, point);
    // Pale flecks as large as a thumb nail, here and there clouds of them.
    float fleck = smoothstep(0.80, 0.95, grains(q_, 0.62).r) * 0.55 + smoothstep(0.86, 0.96, grains(q_ + 0.3, 1.5).r) * 0.4;
    tint = mix(vec3(0.225, 0.232, 0.214), vec3(0.300, 0.300, 0.272), t) * (0.9 + 0.2 * dice(id + 5.0));
    if (t > 0.9) tint *= vec3(0.80, 0.77, 0.70);
    tint *= mix(1.0, granite(q_), 0.55) * (1.0 + fleck * mix(0.25, 0.75, near) * smoothstep(0.1, 0.7, dice(id + 8.0) + 0.35)) * (0.86 + 0.28 * grains(place.xz, 0.23).g);
    if (v > 4.44) tint = vec3(0.245, 0.215, 0.172) * mix(1.0, granite(q_), 0.5) * (0.88 + 0.24 * t);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.005;
    rough = mix(0.13, 0.21, grains(place.xz, 0.19).g) + (v > 4.44 ? 0.16 : 0.0);
    tint *= 1.0 - 0.45 * line;
    gloss *= 1.0 - line;
    float yellow = smoothstep(4.355 - soft, 4.355 + soft, v) * (1.0 - smoothstep(4.44 - soft, 4.44 + soft, v));
    tint = mix(tint, vec3(0.80, 0.56, 0.035) * (0.84 + 0.26 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);
    // A lid and a grate in every bay.
    vec2 lid = abs(vec2(mod(place.x + 46.5, 12.0) - 6.0, place.z - 1.67)), grate = abs(vec2(mod(place.x + 52.6, 12.0) - 6.0, place.z - 1.9));
    float iron_ = smoothstep(soft, -soft, max(lid.x - 0.18, lid.y - 0.2)), bars = smoothstep(soft, -soft, max(grate.x - 0.13, grate.y - 0.3));
    tint = mix(tint, mix(vec3(0.05), vec3(0.20, 0.19, 0.17), smoothstep(0.02 + soft, 0.02, abs(max(lid.x - 0.18, lid.y - 0.2) + 0.02))), iron_);
    tint = mix(tint, vec3(0.10, 0.10, 0.095) * (0.3 + 0.9 * smoothstep(0.3, 0.5, abs(fract(place.z / 0.033) - 0.5) + smoothstep(0.005, 0.02, point))), bars);
    gloss *= 1.0 - 0.6 * max(iron_, bars);`,
  });
  along(floor, (x0, x1) => { const fx = lines(x0, x1, 0.8), fz = lines(EDGE, -EDGE, 0.8, [4.4, 0.5, -0.5, -4.4]); return [net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0])]; }, '#ffffff');
  tracks(k, room, { z: TRACK, edge: EDGE, wall: FACE - 0.02 }, STEP);
  for (const s of [1, -1]) tracks(k, room, { z: TRACK, edge: EDGE, wall: FACE - 0.02 }, 6, 'hall', s * 51);

  // The vault: white plaster, its points close together where the lamps behind the cornice shine on it.
  const plaster = k.skin('Plaster', { rough: 0.55, shine: 0.03, code: 'vec4 g = grains(uv, 0.11), f = grains(uv, 0.71); tint *= 0.95 + 0.08 * g.g + 0.03 * f.a; n += (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.03;' });
  // Three lamps between two arches: each throws a fan of light up the vault, finer than the points that keep the light.
  const vaulted = k.skin('Plaster', { rough: 0.55, shine: 0.03, code: `
    vec4 g = grains(uv, 0.11), f = grains(uv, 0.71);
    tint *= 0.95 + 0.08 * g.g + 0.03 * f.a;
    n += (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.03;
    // Hair cracks across the hall, where one day's plaster met the next one's.
    float crack_ = seam(abs(mod(place.x + 1.7 + 0.05 * (g.g - 0.5), 4.0) - 2.0), 0.004) * smoothstep(0.35, 0.75, grains(uv, 0.19).a);
    tint *= 1.0 - 0.14 * crack_;
    float q = mod(place.x, 12.0), x_ = min(abs(q - 3.0), min(abs(q - 6.0), abs(q - 9.0))), h = max(0.0, place.y - 1.74), w = 0.19 + 0.62 * h;
    float fan_ = exp(-x_ * x_ / (w * w)) * (0.07 / (h + 0.055)) * smoothstep(3.6, 1.9, place.y);
    tint = mix(tint, tint * vec3(0.95, 0.94, 1.06), min(1.0, fan_ * 2.0));
    glow = fan_ * 2.4;` });
  const WHITE = '#dad9d5', upper = lines(-8.6, 8.6, 1, [6.475, 7.05, 7.6, 8.1].flatMap(s => [-s, s])), lower = [8.6, 8.95, 9.3, 9.6, 9.9, 10.28];
  along(vaulted, (x0, x1) => {
    const cloth = (arch: number[], step: number) => { const xs = lines(x0, x1, step); return facing(net(xs.length - 1, arch.length - 1, (i, j) => { const p = shell(arch[j], BACK); return [xs[i], p.y, p.z, xs[i], arch[j]]; }, (_, j) => shell(arch[j]).inwards)); };
    return [cloth(upper, 0.75), cloth(lower, 0.375), cloth(lower.map(s => -s), 0.375)];
  }, WHITE);

  // The wall: dark red granite below, five courses of Sayan marble, no two slabs alike.
  const marble = k.skin('Stone', {
    rough: 0.28, shine: 0.045, code: `
    float y = place.y, side = sign(place.z), low_, high_, row;
    if (y < 0.225) { row = 0.0; low_ = -0.175; high_ = 0.225; } else if (y < 0.62) { row = 1.0; low_ = 0.225; high_ = 0.62; } else if (y < 0.965) { row = 2.0; low_ = 0.62; high_ = 0.965; } else if (y < 1.305) { row = 3.0; low_ = 0.965; high_ = 1.305; } else { row = 4.0; low_ = 1.305; high_ = 1.536; }
    float s = place.x / 0.56 + row * 0.37 + side * 3.3, c = floor(s), a = c + (dice(vec2(c, row + side * 9.0)) - 0.5) * 0.55, b = c + 1.0 + (dice(vec2(c + 1.0, row + side * 9.0)) - 0.5) * 0.55;
    if (s < a) { b = a; c -= 1.0; a = c + (dice(vec2(c, row + side * 9.0)) - 0.5) * 0.55; } else if (s > b) { a = b; c += 1.0; b = c + 1.0 + (dice(vec2(c + 1.0, row + side * 9.0)) - 0.5) * 0.55; }
    vec2 id = vec2(c, row + side * 20.0), at = vec2((s - a) * 0.56, y - low_);
    float from = min(min(s - a, b - s) * 0.56, min(at.y, high_ - y)), line = seam(from, 0.004);
    // The block was sawn across its layers: streaks run aslant, in every slab another way.
    float t = dice(id + 3.0), way = (dice(id + 7.0) > 0.5 ? 1.0 : -1.0) * (0.5 + 0.7 * dice(id + 9.0));
    vec2 run = vec2(cos(way) * at.x + sin(way) * at.y, cos(way) * at.y - sin(way) * at.x) + dice(id) * 19.0;
    float cloud = grains(at + dice(id + 11.0) * 7.0, 0.42).g;
    run.x += (cloud - 0.5) * 0.1;
    float broad = grains(run * vec2(1.0, 0.16), 0.95).g, fine = grains(run * vec2(1.0, 0.12) + 0.4, 2.9).g, vein = grains(run * vec2(1.0, 0.4), 0.8).b;
    vec3 pale = mix(vec3(0.80, 0.755, 0.645), vec3(0.83, 0.70, 0.52), smoothstep(0.35, 0.8, t));
    tint = pale * (0.86 + 0.26 * cloud);
    tint = mix(tint, mix(vec3(0.55, 0.53, 0.44), vec3(0.62, 0.42, 0.26), smoothstep(0.45, 0.75, t)), smoothstep(0.44, 0.78, broad) * 0.8);
    tint = mix(tint, vec3(0.33, 0.315, 0.255), smoothstep(0.60, 0.82, fine) * smoothstep(0.35, 0.7, broad + 0.15) * 0.5);
    tint *= 1.0 - 0.22 * vein;
    tint *= 0.92 + 0.2 * dice(id + 5.0);
    lean += (across * (dice(id + 1.0) - 0.5) + up * (dice(id + 2.0) - 0.5)) * 0.016;
    tint *= 1.0 - 0.55 * line;
    gloss *= 1.0 - line;`,
  });
  const granite = k.skin('Stone', { rough: 0.3, code: 'vec2 cell = vec2(uv.x / 1.1 + sign(place.z) * 0.3, 0.5), id = floor(cell); float from = min(fract(cell.x), 1.0 - fract(cell.x)) * 1.1, line = seam(from, 0.004); vec2 at = quarry(vec2(fract(cell.x) * 1.1, place.y), id); tint *= granite(at) * (0.8 + 0.4 * dice(id)) * (0.7 + 0.6 * grains(at, 2.4).r); tint *= 1.0 - 0.5 * line; gloss *= 1.0 - line;' });
  const cement = k.skin('Plaster', { rough: 0.7, code: 'tint *= 0.78 + 0.36 * grains(uv, 0.9).g + 0.08 * grains(uv, 3.1).a;' });
  along(granite, (x0, x1) => { const g = sheet([[FACE - 0.02, -0.3], [FACE - 0.02, BED + 0.15]], lines(x0, x1, 1), { fine: 0.7 }); return [...g, ...across(g)]; }, '#43251b');
  along(cement, (x0, x1) => { const g = sheet([[WALL + 0.02, LOW - 0.005], [WALL - 0.02, LOW - 0.03], [FACE - 0.035, LOW - 0.035], [FACE - 0.035, -0.3], [FACE - 0.02, -0.305]], lines(x0, x1, 1), { crease: 20 }); return [...g, ...across(g)]; }, '#5d5449');

  // The cornice: leaves of turquoise glaze that stand in grey cups, behind them the lamps.
  const leaves = k.skin('Relief', {
    rough: 0.62, both: true, code: `
    float P = 0.1952381, u = (fract(uv.x / P) - 0.5) * P, a = abs(u), v = uv.y, soft = max(point, 0.0012), near = 1.0 - smoothstep(0.006, 0.03, point);
    // A lyre of clay about a stone: a broad belly on two pairs of snails, a waist, arms that turn outwards, and a pointed tip over them. Between two
    // of them a bud stands on the arms.
    float belly = 0.066 + 0.020 * smoothstep(0.02, 0.075, v) - 0.034 * smoothstep(0.085, 0.145, v) + 0.03 * smoothstep(0.15, 0.2, v);
    float tip = 0.060 * sqrt(max(0.0, 1.0 - pow(max(0.0, v - 0.175) / 0.1, 1.6)));
    float cup = v < 0.212 ? belly : tip, bud = P * 0.5 - a;
    float budded = 0.0105 * sqrt(max(0.0, 1.0 - pow((v - 0.238) / 0.033, 2.0))) - bud, base_ = step(v, 0.032) * (0.5 + 0.5 * step(0.006, bud));
    float solid = max(max(smoothstep(-soft, soft, max(cup, v < 0.212 ? 0.0 : tip) - a), smoothstep(-soft, soft, budded)), base_), behind = 1.0 - solid;
    if (v > 0.205 && solid < 0.4) discard;
    float half_ = 0.0335 * sqrt(max(0.0, 1.0 - pow((v - 0.142) / (v > 0.142 ? 0.108 : 0.062), v > 0.142 ? 1.5 : 2.0))), gem = smoothstep(-soft, soft, half_ - a), rim = smoothstep(0.007 + soft, 0.0, abs(a - half_ - 0.003)) * step(0.075, v) * step(v, 0.252) * (1.0 - gem);
    vec2 snail1 = vec2(a - 0.016, v - 0.072), snail2 = vec2(bud - 0.017, v - 0.019), snail3 = vec2(a - 0.074, v - 0.196);
    float curls = max(max(smoothstep(0.016, 0.004, length(snail1)), smoothstep(0.018, 0.004, length(snail2))), smoothstep(0.016, 0.004, length(snail3)) * (1.0 - gem)), swag = smoothstep(0.007, 0.0, abs(v - 0.040 + 0.012 * cos(u * 40.0)));
    n += across * sign(u) * ((a / 0.08) * 0.45 * (1.0 - gem) + (a / 0.034) * 0.9 * gem - 0.8 * rim) * near * solid;
    n += up * (((v - 0.142) / 0.1) * 0.6 * gem + (curls - 0.4) * 0.5 * step(0.01, curls) * step(curls, 0.95)) * near;
    shade *= mix(1.0, 1.0 - 0.62 * max(rim, swag * (1.0 - gem)) - 0.35 * smoothstep(0.012, 0.0, cup - a) * step(v, 0.212), near);
    tint *= (0.80 + 0.34 * grains(uv, 1.3).g) * (1.0 + 0.4 * curls * near);
    vec3 green = mix(vec3(0.016, 0.20, 0.150), vec3(0.095, 0.47, 0.37), smoothstep(-0.5, 0.9, u / 0.034 + (v - 0.142) / 0.12)) * (0.8 + 0.45 * dice(vec2(floor(uv.x / P), 3.0)));
    tint = mix(tint, green, gem);
    // Between the cups one looks into the dark, and sees a second row of glaze there.
    tint = mix(tint, mix(vec3(0.018, 0.016, 0.014), vec3(0.016, 0.15, 0.115), smoothstep(0.030, 0.018, bud) * smoothstep(0.075, 0.1, v) * smoothstep(0.172, 0.155, v)), behind);
    rough = mix(rough, 0.16, gem);
    gloss *= 1.0 - behind;`,
  });
  const CLAY = '#a39b90';
  const ledge = (x0: number, x1: number) => sheet([[WALL - 0.03, HIGH + 0.066], [WALL - 0.1, HIGH + 0.064], [WALL - 0.112, HIGH + 0.044], [WALL - 0.098, HIGH + 0.03], [WALL - 0.088, HIGH + 0.004], [WALL, HIGH - 0.004]], lines(x0, x1, 0.75), { crease: 50, fine: 0.3 });
  const cups = (x0: number, x1: number) => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.1952381)), ys = [0.064, 0.17, TIPS - HIGH].map(v => v + HIGH), deep = [0.105, 0.132, 0.08];
    // Every cup bulges into the hall; whole ones only between two arches.
    return [toward(net(n * 2, 2, (i, j) => [x0 + ((x1 - x0) * i) / (n * 2), ys[j], WALL - (i % 2 ? deep[j] : 0.05), (i / 2) * 0.1952381, ys[j] - HIGH - 0.064]), [0, 0, -1])[0], ...toward(sheet([[WALL - 0.03, HIGH + 0.06], [WALL - 0.03, HIGH + 0.24]], lines(x0, x1, 1.3)), [0, 0, 1])];
  };
  const wall = (node: string, x0: number, x1: number) => { both(node, marble, sheet([[WALL, HIGH], [WALL, LOW]], lines(x0, x1, 0.75), { fine: 0.45 })); both(node, leaves, cups(x0, x1), CLAY); both(node, cement, ledge(x0, x1), CLAY); };
  for (const [x0, x1] of [[SIDE, STEP / 2], [-STEP / 2, -SIDE]]) wall('bay', x0, x1);
  for (const [x0, x1] of [[48, HALF], [-HALF, -48]]) wall('hall', x0, x1);
  for (const x of [-JOINTS, 0, JOINTS]) both('hall', cement, joint(x), '#8b8a8c');
  // Lamps lie all along the gutter behind it; where three of them are strongest the plaster itself knows.
  const lamp = k.skin('Glow', { rough: 0.5, glow: 21 });
  for (const e of [1, -1]) both('bay', lamp, tube(Math.min(e * 1.7, e * 6), Math.max(e * 1.7, e * 6), 1.73, 8.54, 0.028), '#eceaff');
  for (const e of [1, -1]) both('hall', lamp, tube(Math.min(e * 48, e * 53.6), Math.max(e * 48, e * 53.6), 1.73, 8.54, 0.028), '#eceaff');

  arches(k, both, plaster);

  // Torcheres stand between the arches, the ninth one beyond the last of them.
  for (const [look, shapes, css] of torchere(k)) { k.add('bay', look, shapes.map(g => g.clone().translate(-STEP / 2, 0, 0)), css); k.add('hall', look, shapes.map(g => g.translate(48, 0, 0)), css); }
  for (let i = -4; i <= 4; i++) k.post(i * STEP, 0, 0.6);

  // The name on both walls in the second and in the last bay but one, under it the plate of the real hall.
  const iron = k.skin('Metal', { rough: 0.45, metal: 0.3, thin: true, code: 'tint *= 0.8 + 0.36 * grains(uv, 1.7).g;' }), signs = signsOf(k);
  for (const s of [1, -1]) for (const x of [-36, 36]) {
    // Letters stand 34 cm apart, the two words farther.
    for (const [text, off] of [['ХАМИД', -1.28], ['ОЛИМЖОН', 0.96]] as const) k.add('hall', iron, words(text, { high: 0.226, thick: 0.041, deep: 0.03, pitch: 0.338 }).shape.translate(off, 0, 0).rotateY(s > 0 ? Math.PI : 0).translate(x, 1.176, s * (WALL - 0.002)), '#a29b95');
  }
  for (const s of [1, -1]) for (const x of [-36, -12, 12, 36]) k.add('hall', signs.look, signs.face('edge', 1.8, 0.24, 300, (c, _, w, h) => {
    c.fillStyle = '#d9df2c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a3201c'; c.lineWidth = 0.014; c.beginPath(); c.arc(0.135, h / 2, 0.09, 0, 7); c.fillStyle = '#f2f3ee'; c.fill(); c.stroke();
    c.fillStyle = '#1b1d1f'; c.fillRect(0.09, 0.09, 0.1, 0.045); c.fillRect(0.085, 0.14, 0.11, 0.008); c.beginPath(); c.arc(0.078, 0.1, 0.009, 0, 7); c.fill();
    c.beginPath(); c.moveTo(0.072, 0.056); c.lineTo(0.198, 0.184); c.stroke();
    write(c, 'PLATFORMANING CHETIDA TURMANG!', w / 2 + 0.11, h * 0.31, 0.07, '#1b1d1f', { align: 'center', wide: 1.5, weight: 700 });
    write(c, 'НЕ ПОДХОДИТЕ К КРАЮ ПЛАТФОРМЫ!', w / 2 + 0.11, h * 0.69, 0.07, '#1b1d1f', { align: 'center', wide: 1.5, weight: 700 });
  }).rotateY(s > 0 ? Math.PI : 0).translate(x, 0.94, s * (WALL - 0.012)), '#6a6a20');

  for (const x of [-12, 12]) for (const z of [-0.95, 0.95]) bench(k, room, x + Math.sign(x) * 1.2, z, 0, 2, '#8a5a30');
  for (const end of [1, -1] as const) finale(k, end, plaster);

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT, half: HALF };
}

/** The cover of a joint between two parts of the hall: a tall panel of cement with a frame, a head before the cornice and three flutes. */
function joint(x: number) {
  const flat = (x0: number, x1: number, y0: number, y1: number, out: number) => block([x + x0, y0, WALL - out], [x + x1, y1, WALL + 0.02], { bare: 'z+', fine: 0.7 });
  return [...flat(-JOINT, JOINT, LOW - 0.02, 1.54, 0.03), ...flat(-JOINT, JOINT, 1.54, TIPS - 0.03, 0.15), ...flat(-JOINT, -0.3, LOW, 1.54, 0.07), ...flat(0.3, JOINT, LOW, 1.54, 0.07), ...flat(-0.3, 0.3, 1.34, 1.54, 0.06), ...flat(-0.23, -0.14, 0.04, 1.26, 0.055), ...flat(-0.045, 0.045, 0.04, 1.26, 0.055), ...flat(0.14, 0.23, 0.04, 1.26, 0.055), ...flat(-0.3, 0.3, LOW, -0.02, 0.06)];
}

/** Eight arches of glazed clay: what all of them have lies in the bays, the niches with their bouquets differ. */
function arches(k: StationKit, both: (node: string, look: THREE.Material, shapes: Shapes, css?: string) => void, plaster: THREE.Material) {
  const rope = k.skin('Stone', {
    rough: 0.2, shine: 0.05, code: `
    // Slanting tiles of green glaze in a bed of clay, a bead of clay on either side.
    float a = abs(uv.y), pitch = 0.0585, s = (uv.x + uv.y * 0.75) / pitch, id = floor(s), t = (s - id - 0.5) * pitch, soft = max(point * 0.7, 0.0012), near = 1.0 - smoothstep(0.005, 0.02, point);
    float q = 0.014 - length(max(vec2(abs(t) - 0.0110, a - 0.0315), 0.0)), tile = smoothstep(-soft, soft, q), one = dice(vec2(id, floor(place.x) + 5.0 * sign(place.z)));
    vec4 g = grains(place.xz + place.y, 1.1);
    vec3 green = mix(vec3(0.012, 0.19, 0.135), vec3(0.075, 0.43, 0.32), smoothstep(0.15, 0.95, one * 0.6 + g.g * 0.5)), clay = tint * (0.72 + 0.5 * g.g);
    // One tile in thirty came out blue.
    if (one > 0.985) green = vec3(0.012, 0.014, 0.17);
    clay *= mix(0.62, 1.0, smoothstep(0.046, 0.053, a)) * (1.0 - 0.5 * smoothstep(0.070, 0.077, a));
    tint = mix(clay, green, mix(0.74 * step(a, 0.046), tile, max(near, smoothstep(0.03, 0.01, point))));
    n += (across * (t / 0.0245) * 0.55 + up * (uv.y / 0.0455) * 0.25) * tile * near;
    n += up * sign(uv.y) * (a - 0.0615) / 0.014 * 0.55 * step(0.049, a) * near;
    shade *= mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 0.006, q), step(a, 0.046) * near);
    rough = mix(0.62, 0.15 + 0.12 * g.a, tile * step(a, 0.047));
    gloss *= mix(0.6, 1.0, tile);
    lean += (across * (one - 0.5) + up * (dice(vec2(id, 7.0)) - 0.5)) * 0.10 * tile;`,
  });
  const ceramic = k.skin('Relief', {
    rough: 0.6, shine: 0.045, pictures: { sheet: art('hamid-olimjon', 'ceramics', '#6b6a4a'), slopes: art('hamid-olimjon', 'ceramicRelief') }, code: `
    vec3 paint = textureGrad(sheet, uv, dx, dy).rgb;
    float glazed_ = smoothstep(0.015, 0.09, max(paint.g, paint.b) - paint.r);
    vec4 g = grains(place.xz + place.y * 0.7, 0.61), f = grains(place.xz - place.y, 2.3);
    tint *= paint * mix(1.0 + 0.36 * g.g, 1.12 + 0.6 * g.g, glazed_) * (0.94 + 0.12 * f.a);
    carve(slopes, uv, dx, dy, 0.8, n, shade);
    shade = mix(1.0, shade, 0.7);
    rough = mix(0.66, 0.15 + 0.12 * f.g, glazed_);
    gloss *= mix(0.55, 1.0, glazed_);
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.05 * glazed_;`,
  });
  const clay = k.skin('Stone', { rough: 0.6, shine: 0.04, code: 'vec4 g = grains(uv, 0.9), f = grains(uv, 3.3); tint *= (0.78 + 0.4 * g.g) * (0.93 + 0.14 * f.a); n += (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.10 * smoothstep(0.012, 0.003, point);' });
  const frame = k.skin('Stone', { rough: 0.58, shine: 0.04, code: 'vec4 g = grains(uv, 0.9), f = grains(uv, 3.3); float e = abs(uv.y), near = 1.0 - smoothstep(0.004, 0.018, point); tint *= (0.8 + 0.36 * g.g) * (0.93 + 0.14 * f.a) * (1.0 - 0.5 * smoothstep(0.007, 0.0, abs(e - 0.041)) * near) * (1.0 + 0.12 * smoothstep(0.03, 0.0, e)); n += up * sign(uv.y) * (smoothstep(0.046, 0.041, e) * smoothstep(0.034, 0.041, e) * 0.7) * near;' });
  const GOLD = '#d3bf94';

  // The ribbon crosses itself twice on its way down: what lies above here is below there.
  const hill = (s: number, at: number) => Math.max(0, 1 - ((s - at) / 0.24) ** 2) ** 2, way = strand(), section: [number, number][] = [[-RIBBON, 0], [-0.052, 0.013], [0, 0.018], [0.052, 0.013], [RIBBON, 0]];
  both('bay', rope, [swept(way, section, s => hill(s, CROSS) * 0.026 - hill(s, AGAIN) * 0.012), ...beyond(swept(way, section, s => hill(s, AGAIN) * 0.026 - hill(s, CROSS) * 0.012))], GOLD);
  // Outside of it white plaster slopes back to the vault; beside the wall it is only a narrow side of clay.
  const lip = joined(LIP.slice(0, 12), 0.38), [edge_, close, far] = [-0.03, -0.06, -0.165].map(by => inset(lip, by)), wide = (s: number) => smooth(9.7, 7.4, s);
  const slope = net(lip.length - 1, 3, (i, j) => { const t = wide(lip[i][0]), [s, d] = !j ? lip[i] : j === 1 ? edge_[i] : [0, 1].map(n => close[i][n] + (far[i][n] - close[i][n]) * t), { y, z } = lie(s, [0.002, -0.03, -0.054, -0.1][j]); return [d, y, z, s, d]; });
  const pale = new THREE.Color('#dedcd6'), earth = new THREE.Color('#857a68');
  for (const g of twice(seen(slope))) for (const [shape] of [[g], across(g)]) { const q = shape.getAttribute('position'), colours = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) pale.clone().lerp(earth, smooth(2.5, 1.9, q.getY(i))).toArray(colours, i * 3); k.add('bay', plaster, shape.setAttribute('color', new THREE.BufferAttribute(colours, 3))); }

  // Fields of carved clay with green glaze: the shield, and a flower on either side of it.
  const under = RIBBON + 0.045, edge = (curves: Spot[][]) => inset(joined(curves, 0.3), under).filter(([, d]) => d > 0.005);
  const about = Array.from({ length: 8 }, (_, i): Spot => { const a = (i / 7) * (Math.PI / 2); return [i === 7 ? 0 : Math.cos(a) * 0.775, Math.sin(a) * 0.775]; });
  // Half of every field: on its axis the drawing turns round as in a mirror.
  both('bay', ceramic, twice([...plate([...edge(LIP.slice(0, 5)), [CROSS, 0], ...about], -0.012, 'top'), ...plate([[CROSS, 0], ...edge(LIP.slice(5, 9)), [AGAIN, 0]], -0.012, 'top')]));
  // The medallion: a white hollow ring, in it a round of leaves with a green eye.
  const polar = (rows: [number, number][], n: number, cs = 0, part: Part | null = 'top') => seen(net(n, rows.length - 1, (i, j) => { const a = (i / n) * Math.PI * 2, [r, out] = rows[j], [s, d] = [cs + Math.cos(a) * r, Math.sin(a) * r], { y, z } = lie(s, out); return [d, y, z, ...(part ? onSheet(part, Math.abs(s), d) : [Math.cos(a) * r, Math.sin(a) * r] as [number, number])]; }));
  k.add('bay', clay, polar(MEDAL.slice(0, 3), 28, 0, null), GOLD).add('bay', plaster, polar(MEDAL.slice(2, 6), 28, 0, null), '#e2e0d8');
  k.add('bay', ceramic, polar([MEDAL[5], MEDAL[6], [0.3, 0.012], [0.2, 0.01]], 24)).add('bay', clay, polar([[0.2, 0.01], [0.175, 0.036], [0.13, 0.036], [0.108, 0.014]], 20, 0, null), GOLD);
  const eye = k.once('eye', 'Stone', { rough: 0.14, shine: 0.05, code: 'tint *= 0.7 + 0.6 * grains(uv, 2.1).g;' });
  k.add('bay', eye, polar([[0.108, 0.012], [0.08, 0.034], [0, 0.044]], 14, 0, null), '#1b6b56');
  both('bay', clay, polar([[0.175, -0.012], [0.16, 0.03], [0.115, 0.036], [0.08, 0.012]], 16, ROSE, null), GOLD);
  both('bay', eye, polar([[0.08, 0.013], [0.05, 0.02], [0, 0.016]], 10, ROSE, null), '#3b4a34');

  // A niche: carved clay round its head, its frame, its grey ground, and the bouquet that stands in it on a bed of clay.
  const outer = edge(LIP.slice(9, 12)), place: Place = (s, d, out) => { const { y, z } = lie(s, out); return [d, y, z]; }, look: Three = [0, -1, -1], GROUND = -0.046;
  const head = (name: keyof typeof HEADS) => {
    const line = joined([...HEADS[name], [HEADS[name].at(-1)!.at(-1)!, [SILL.foot, SILL.aside]], [[SILL.foot, SILL.aside], [SILL.foot, 0]]], 0.34), ridge = inset(joined(HEADS[name], 0.34), -0.03);
    const inner = inset(line, 0.07).slice(0, -1).filter(([, d]) => d >= 0), ground = [inner[0], ...inner.slice(1)];
    return [
      [ceramic, twice(plate([[AGAIN, 0], ...outer.filter(([s]) => s < HEADS[name].at(-1)!.at(-1)![0] + 0.1), ...[...ridge].reverse()], -0.012, name)), '#ffffff'],
      [frame, twice([swept(line, [[-0.06, -0.014], [-0.034, 0.02], [0, 0.033], [0.034, 0.02], [0.052, -0.004], [0.072, GROUND]]), swept([[HEADS[name].at(-1)!.at(-1)![0] - 0.02, 1.3], [FOOTED, 1.3], [FOOTED, 0]], [[-0.03, -0.02], [-0.012, 0.016], [0.02, 0.016], [0.034, -0.014]])]), GOLD],
      [k.once('niche', 'Plaster', { rough: 0.6, code: 'vec4 g = grains(uv, 0.37), f = grains(uv, 1.3); tint *= mix(vec3(0.33, 0.30, 0.215), vec3(0.58, 0.585, 0.545), smoothstep(1.9, 3.0, place.y)) * (0.86 + 0.2 * g.g + 0.1 * f.a); tint *= 1.0 + 0.25 * smoothstep(0.72, 0.9, f.g);' }), [seen(net(4, ground.length - 1, (i, j) => { const [s, d] = ground[j], e = (i / 2 - 1) * d, { y, z } = lie(s, GROUND); return [e, y, z, s, e]; }))], '#ffffff'],
    ] as [THREE.Material, THREE.BufferGeometry[], string][];
  };
  const bouquet = (name: keyof typeof BOUQUETS) => {
    const { pieces } = BOUQUETS[name], bed = BOUQUETS[name].bed.filter((_, i, l) => i % 2 === 0 || i === l.length - 1), part: Part = name === 'pomegranates' ? 'pointed' : name === 'rain' ? 'lobed' : 'tree', over: [number, number][] = [[-1, GROUND], [-1, 0.006], [0, 0.02], [1, 0.006], [1, GROUND]];
    return [seen(net(4, bed.length - 1, (i, j) => { const [s, w] = bed[j], [e, out] = over[i]; return [...place(s, e * w, out), ...onSheet(part, s, e * w)]; })), ...glazed(pieces, part, place, look, GROUND)];
  };
  const made = new Map<string, [THREE.Material, THREE.BufferGeometry[], string][]>();
  const niche = (h: keyof typeof HEADS, b: keyof typeof BOUQUETS) => made.get(h + b) ?? made.set(h + b, [...head(h), [ceramic, bouquet(b), '#ffffff']]).get(h + b)!;
  // Photographs show the lobed head on the first two arches and the last one, the pointed one in the middle of the hall.
  for (const [i, [h, b]] of ([['lobed', 'rain'], ['lobed', 'tree'], ['pointed', 'pomegranates'], ['pointed', 'rain'], ['pointed', 'rain'], ['pointed', 'pomegranates'], ['lobed', 'tree'], ['lobed', 'rain']] as const).entries()) for (const [look_, shapes, css] of niche(h, b)) both('hall', look_, shapes.map(g => g.clone().translate((i - 3.5) * STEP, 0, 0)), css);
}
/** Lower end of the thin moulding round the foot of an arch. */
const FOOTED = 11.865;

/** A torchere, 3.2 m high: a bell of white marble, a neck of bronze, a ball between two wreaths, an eight-sided stem, and a wide flower that shines. */
function torchere(k: StationKit): [THREE.Material, THREE.BufferGeometry[], string][] {
  const stone = k.skin('Stone', { rough: 0.16, shine: 0.045, code: `
    vec2 at = vec2(atan(place.z, mod(place.x + 6.0, 12.0) - 6.0) * 0.24, place.y);
    vec4 g = grains(at * vec2(1.0, 0.45) + uv.x * 0.01, 1.1), f = grains(at * vec2(1.4, 0.5) + 0.3, 0.62);
    tint *= mix(vec3(0.98, 1.0, 0.98), vec3(1.0, 0.95, 0.84), smoothstep(0.35, 0.75, f.g)) * (0.86 + 0.24 * g.g);
    tint = mix(tint, vec3(0.30, 0.30, 0.28), g.b * 0.45 + f.b * 0.3);` });
  const bronze = k.skin('Metal', { rough: 0.38, metal: 0.55, both: true, code: `
    vec4 g = grains(uv, 1.3);
    tint *= (0.7 + 0.6 * g.g) * mix(vec3(1.0), vec3(0.72, 1.06, 0.9), smoothstep(0.55, 0.85, g.a));
    rough += 0.14 * g.a;
    vec2 c_ = vec2(mod(place.x + 6.0, 12.0) - 6.0, place.z);
    float r_ = length(c_), near = 1.0 - smoothstep(0.004, 0.02, point);
    if (r_ > 0.55 && place.y > 2.84) {
      // Over every opening two leaves curl up to the rim, beside them their folds.
      float q = fract(atan(c_.y, c_.x) / 0.5235988 + 0.5) - 0.5, e = sign(q), a = abs(q) * 2.0, t = (place.y - 2.9) / 0.3, lobe = a - 0.46 - 0.2 * sin(t * 4.4 - 0.5), fold = cos(lobe * 15.0);
      n += (across * e * -sin(lobe * 15.0) * 0.75 + up * sin(t * 9.0 + a * 6.0) * 0.18) * near;
      tint *= mix(0.8, 0.42 + 0.75 * smoothstep(-0.9, 0.7, fold), near);
      shade *= mix(1.0, 0.6 + 0.4 * smoothstep(-0.9, 0.3, fold), near);
      float eye_ = smoothstep(1.0, 0.8, length(vec2((a - 0.36) / 0.13, (t - 0.76) / 0.11))) * step(0.66, r_);
      tint = mix(tint, vec3(0.012, 0.22, 0.13), eye_ * near);
      metal *= 1.0 - eye_;
    } else if (place.y < 1.32) {
      // Every broad leaf of a wreath is two, with a dark slit between them; their edges are worn bright.
      float q = fract(atan(c_.y, c_.x) / 0.7853982 + (place.y > 1.0 ? 0.0 : 0.5)) - 0.5, a = abs(q), leaf_ = step(a, 0.43), low_ = step(place.y, 0.9);
      float t = low_ > 0.5 ? (0.72 - place.y) / 0.17 : (place.y - 1.18) / 0.11;
      if ((place.y < 0.72 && r_ > 0.131) || (place.y > 1.18 && r_ > 0.095)) {
        float open_ = 0.062 * sqrt(max(0.0, 1.0 - pow((t - 0.58) / 0.36, 2.0))), slit = smoothstep(open_, open_ - 0.03, a) * step(0.012, open_);
        n += across * sign(q) * (a - 0.22) / 0.2 * 0.7 * leaf_ * near;
        tint *= mix(1.0, (1.0 - 0.8 * slit) * (1.0 + 0.9 * smoothstep(0.03, 0.0, abs(a - open_ - 0.012)) * step(0.02, open_)) * (1.0 + 0.7 * smoothstep(0.03, 0.0, abs(a - 0.41))), near);
        shade *= 1.0 - 0.6 * slit * near;
      }
    } else if (place.y > 2.5) {
      float q = abs(fract(atan(c_.y, c_.x) / 0.7853982) - 0.5) * 2.0, t = (place.y - 2.52) / 0.17, tongue = q - 0.62 * sqrt(max(0.0, 1.0 - t * t * 0.7));
      if (r_ < 0.145) { tint *= mix(1.0, 0.45 + 0.7 * smoothstep(0.02, 0.12, abs(tongue)), near); n += up * sin(tongue * 12.0) * 0.25 * near; }
    }` });
  const DARK = '#4a3a28', WORN = '#7a5c34';
  const shapes: { white: THREE.BufferGeometry[]; dark: THREE.BufferGeometry[]; worn: THREE.BufferGeometry[]; green: THREE.BufferGeometry[]; lit: THREE.BufferGeometry[]; lamp: THREE.BufferGeometry[] } = { white: [], dark: [], worn: [], green: [], lit: [], lamp: [] };
  const lathe = (profile: [r: number, y: number][], n: number, soft = true) => { const e = ring(1, n); return facing(net(n, profile.length - 1, (i, j) => { const [r, y] = profile[j]; return [e[i][0] * r, y, e[i][1] * r, (i / n) * 6.283 * Math.max(0.08, r), y]; }, (i, j) => { const [a, b] = soft ? [profile[Math.max(0, j - 1)], profile[Math.min(profile.length - 1, j + 1)]] : [profile[0], profile[1]], [dr, dy] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dr, dy) || 1; return [(e[i][0] * dy) / l, -dr / l, (e[i][1] * dy) / l]; })); };
  /** A leaf that follows a line `[r, y, half its angle]`; `bulge` of its edge, of the places beside its middle, and of the middle. */
  const leaf = (turn: number, line: [r: number, y: number, half: number][], bulge: [number, number, number], n = 4) => toward(net(n, line.length - 1, (i, j) => { const [r, y, half] = line[j], e = (i / n) * 2 - 1, out = Math.abs(e) > 0.9 ? bulge[0] : Math.abs(e) > 0.2 ? bulge[1] : bulge[2], a = turn + e * half, q = r + out; return [Math.cos(a) * q, y, Math.sin(a) * q, a * 0.2, y]; }), [Math.cos(turn), 0, Math.sin(turn)])[0];
  const wreath = (n: number, from: number, make: (a: number) => THREE.BufferGeometry) => Array.from({ length: n }, (_, i) => make(from + (i / n) * Math.PI * 2));

  shapes.white.push(lathe([[0.28, 0.012], [0.28, 0.196]], 24, false), lathe([[0.28, 0.196], [0.262, 0.232], [0.236, 0.31], [0.218, 0.4], [0.206, 0.54], [0.19, 0.62], [0.12, 0.69]], 24));
  shapes.dark.push(lathe([[0.286, 0], [0.286, 0.014]], 24, false));
  // Eight broad hollow leaves and as many pointed ones hang over the bell.
  shapes.dark.push(...wreath(8, 0, a => leaf(a, [[0.114, 0.712, 0.28], [0.172, 0.688, 0.34], [0.206, 0.628, 0.335], [0.212, 0.584, 0.25], [0.212, 0.566, 0.1]], [-0.003, 0.012, -0.005])), ...wreath(8, Math.PI / 8, a => leaf(a, [[0.112, 0.71, 0.16], [0.168, 0.678, 0.2], [0.204, 0.602, 0.16], [0.21, 0.532, 0.005]], [-0.006, 0.003, 0.01], 2)));
  shapes.worn.push(lathe([[0.112, 0.696], [0.127, 0.699], [0.127, 0.71], [0.088, 0.73], [0.077, 0.758], [0.079, 0.786], [0.09, 0.799], [0.09, 0.808], [0.07, 0.816]], 14));
  shapes.white.push(lathe(Array.from({ length: 6 }, (_, i): [number, number] => { const a = -0.9 + (i / 5) * 1.8; return [Math.cos(a) * 0.15, 0.942 + Math.sin(a) * 0.15]; }), 18));
  // The ball is held by two wreaths with four long tongues each.
  const EDGE_ = [0.12, 0.2, 0.5, 0.44, 0.4, 0.52, 0.66, 0.52, 0.4, 0.44, 0.5, 0.2];
  for (const up of [1, -1]) shapes.dark.push(toward(net(48, 2, (i, j) => { const a = ((i + (up > 0 ? 0 : 6)) / 48) * Math.PI * 2, end = EDGE_[i % 12], q = 1.12 + (end - 1.12) * [0, 0.62, 1][j], r = 0.15 + [0.006, 0.016, 0.005][j] + ((i % 12) % 3 === 0 ? -0.003 : 0.003); return [Math.cos(a) * Math.cos(q) * r, 0.942 + up * Math.sin(q) * r, Math.sin(a) * Math.cos(q) * r, a * 0.15, q * 0.15]; }), [0, up, 0])[0]);
  shapes.worn.push(lathe([[0.07, 1.072], [0.09, 1.08], [0.082, 1.102], [0.091, 1.118], [0.078, 1.14], [0.079, 1.158], [0.09, 1.172], [0.07, 1.186]], 14));
  shapes.dark.push(...wreath(8, Math.PI / 8, a => leaf(a, [[0.08, 1.18, 0.34], [0.12, 1.232, 0.385], [0.142, 1.276, 0.3], [0.145, 1.29, 0.14]], [-0.003, 0.01, -0.004])), ...wreath(8, 0, a => leaf(a, [[0.078, 1.18, 0.2], [0.113, 1.235, 0.22], [0.14, 1.306, 0.004]], [-0.006, 0, 0.006], 2)));
  shapes.white.push(column(ring(0.131, 8, Math.PI / 8, Math.PI / 8 + Math.PI * 2), [[1.25, 0.128 / 0.131], [2.4, 0.078 / 0.131]], { crease: 10, fine: 0.42 }));
  shapes.dark.push(facing(net(32, 2, (i, j) => { const a = (i / 32) * Math.PI * 2, c = Math.cos(a * 8), y = [2.405, 2.38, 2.272 - 0.022 * c][j], r = [0.084, 0.101, 0.0945][j] + 0.003 * c; return [Math.cos(a) * r, y, Math.sin(a) * r, a * 0.1, y]; }, i => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a), 0, Math.sin(a)]; })));
  shapes.worn.push(lathe([[0.09, 2.4], [0.08, 2.43], [0.081, 2.5], [0.09, 2.515]], 14));
  shapes.dark.push(facing(net(32, 2, (i, j) => { const a = (i / 32) * Math.PI * 2, [r, y] = [[0.094, 2.515], [0.104, 2.59], [0.14, 2.69]][j], q = r + 0.006 * Math.cos(a * 16) * (j ? 1 : 0); return [Math.cos(a) * q, y, Math.sin(a) * q, a * 0.1, y]; }, i => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * 0.93, -0.36, Math.sin(a) * 0.93]; })));
  shapes.worn.push(lathe([[0.14, 2.688], [0.152, 2.71], [0.148, 2.745], [0.1, 2.752]], 16));
  // Under the flower two rounds of leaves lie like a star.
  shapes.dark.push(...[0, 1].flatMap(n => wreath(12, n * 0.26, a => toward(net(2, 1, (i, j) => { const [r, y, half] = ([[0.13, 2.748, 0.24], [0.315, 2.716, 0.03]] as const)[j], q = a + (i - 1) * half; return [Math.cos(q) * r, y - n * 0.018 + (i === 1 ? 0.01 : 0), Math.sin(q) * r, q * 0.2, r]; }), [0, -1, 0])[0])));

  // The flower: twelve ribs that grow out of it and end in points over its crown; between them pale glass, over that a broad band with green stones.
  const bowl: [r: number, y: number][] = [[0.2, 2.754], [0.38, 2.768], [0.54, 2.816], [0.668, 2.9], [0.733, 3], [0.742, 3.1], [0.7, 3.215]], sector = Math.PI / 6;
  const on = (y: number) => { const i = Math.max(1, Math.min(bowl.length - 1, bowl.findIndex(q => q[1] >= y) < 0 ? bowl.length - 1 : bowl.findIndex(q => q[1] >= y))), [a, b] = [bowl[i - 1], bowl[i]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
  const halves = [0.016, 0.019, 0.026, 0.056, 0.046, 0.034, 0.011];
  shapes.dark.push(...wreath(12, sector / 2, a => toward(net(2, bowl.length - 1, (i, j) => { const [r, y] = bowl[j], out = i === 1 ? 0.026 : -0.004, e = (i - 1) * halves[j], flat = j < 3 ? 1 : 0.3, q = r + out * (1 - flat * 0.5); return [Math.cos(a) * q - Math.sin(a) * e, y - out * flat + (j === bowl.length - 1 ? 0.028 : 0), Math.sin(a) * q + Math.cos(a) * e, e, r + y]; }), [Math.cos(a), -1, Math.sin(a)])[0]));
  shapes.dark.push(facing(net(96, 3, (i, j) => {
    // The lower edge of the band arches over every opening; leaves curl along it up to the scalloped rim.
    const a = (i / 96) * Math.PI * 2, mid = Math.abs(((i % 8) / 4) - 1), low = 2.846 + 0.092 * (1 - (1 - mid) ** 2.7) + (i % 8 ? 0 : 0.01), top = 3.185 + 0.022 * (i % 2), y = low + ((top - low) * j) / 3, curl = [0, 0.02, 0.022, -0.006][j] * [-0.3, 0.7, 1, 0.3, -0.5, 0.3, 1, 0.7][i % 8] + 0.003;
    return [Math.cos(a) * (on(y) + curl), y, Math.sin(a) * (on(y) + curl), a * 0.7, y];
  }, (i, j) => { const a = (i / 96) * Math.PI * 2, t = [-0.75, -0.3, 0.2, 0.5][j], l = Math.hypot(1, t); return [Math.cos(a) / l, t / l, Math.sin(a) / l]; })));
  for (const a of Array.from({ length: 12 }, (_, i) => i * sector)) {
    const gem = (off: number, y: number, w: number, h: number, out: number) => toward(net(2, 4, (i, j) => { const q = i - 1, t = j / 2 - 1, width = w * Math.sqrt(Math.max(0, 1 - t * t)) * (t > 0 ? 0.9 : 1), yy = y + t * h, r = on(yy) + out - 0.02 * q * q, b = a + (off + q * width) / 0.72; return [Math.cos(b) * r, yy, Math.sin(b) * r, q, t]; }), [Math.cos(a), 0, Math.sin(a)])[0];
    shapes.green.push(gem(0, 3.035, 0.024, 0.07, 0.034));
  }
  shapes.lit.push(toward(net(24, 3, (i, j) => { const a = (i / 24) * Math.PI * 2, [r, y] = [[0.18, 2.772], [0.44, 2.79], [0.6, 2.862], [0.69, 2.965]][j]; return [Math.cos(a) * r, y, Math.sin(a) * r, (a / sector) % 1, j / 3]; }), [0, -1, 0])[0]);
  // Lamps look up at the vault, the flower hides them.
  shapes.lamp.push(...toward(net(16, 1, (i, j) => { const a = (i / 16) * Math.PI * 2, r = j ? 0.5 : 0; return [Math.cos(a) * r, 3.08, Math.sin(a) * r, r, a]; }), [0, 1, 0]));
  const petals = k.skin('Glow', { rough: 0.2, shine: 0.05, glow: 4.2, code: 'float a = fract(atan(place.z, mod(place.x + 6.0, 12.0) - 6.0) / 0.5235988 + 12.0), lie_ = abs(a < 0.5 ? a : 1.0 - a) * 2.0; float cloud_ = grains(vec2(a * 0.3, uv.y * 0.35) + floor(place.x / 12.0), 1.3).g; glow *= mix(1.3, 0.16, smoothstep(0.15, 1.0, 1.0 - uv.y + (cloud_ - 0.5) * 0.7)) * (0.6 + 0.4 * smoothstep(0.95, 0.1, lie_)); tint = mix(tint, tint * vec3(0.55, 0.95, 0.68), smoothstep(0.95, 0.3, uv.y + (cloud_ - 0.5) * 0.5)); glow *= 0.8 + 0.4 * grains(place.xz, 1.7).g;' });
  return [[stone, shapes.white, '#d8d6ca'], [bronze, shapes.dark, DARK], [bronze, shapes.worn, WORN], [k.skin('Stone', { rough: 0.12, shine: 0.06, code: 'tint *= 0.8 + 0.5 * smoothstep(0.5, -0.9, uv.y);' }), shapes.green, '#1f8a66'], [petals, shapes.lit, '#fdfbf0'], [k.skin('Glow', { rough: 1, glow: 42 }), shapes.lamp, '#fffaf0']];
}

/** An end of the hall: the wall under the vault with a great flower of glaze, lilies on two pillars, a frame of green ribbon round the ways; behind it three escalators. */
function finale(k: StationKit, end: 1 | -1, plaster: ReturnType<StationKit['skin']>) {
  const room = k.rooms[0], stairs = 3.3, door = 2.95, apron = 4.4, floor = 5.6, from = 9.8;
  const steel = (r = room) => k.once('escalator steps', 'Metal', { rough: 0.45, metal: 0.5, code: 'float rib_ = abs(fract(place.z / 0.012) - 0.5) * 2.0; tint *= mix(0.62, mix(0.35, 1.15, rib_), 1.0 - smoothstep(0.002, 0.008, point)); if (n.y > 0.5) { float in_ = abs(abs(place.z) - 0.0); tint *= 1.0; }' }, r);
  const chalk = k.once('end wall', 'Plaster', { rough: 0.6, code: 'vec4 g = grains(uv, 0.23); tint *= vec3(1.24, 1.36, 1.66) * (0.93 + 0.1 * g.g);' });
  const grey = (r = room) => k.once('streaky marble', 'Stone', { rough: 0.24, shine: 0.045, code: slabs({ size: [0.62, 1.1], shift: 0.5, kind: 'marble', drawn: 0.5, vary: 0.08, seam: 0.003, dark: 0.55 }) + 'float streak = grains(vec2(uv.x * 2.6, uv.y * 0.14), 0.9).g, hair = grains(vec2(uv.x * 4.0, uv.y * 0.1) + 0.4, 1.9).g; tint *= vec3(0.60, 0.575, 0.53) * (0.62 + 0.55 * streak + 0.25 * hair);' }, r);
  const upper = finish(k, room, { end, half: HALF, stairs, top: 5.5, wall: 8.9, track: TRACK, door, apron, from, landing: 0, floor, long: 26, wide: 8.4, high: 3.3, exits: end > 0 ? [4, 5] : [1, 2, 3], looks: { end: chalk, steps: steel() } }, {
    line: false, stone: r => grey(r),
    floor: r => k.skin('Stone', { rough: 0.15, mirror: true, code: slabs({ size: [0.66, 0.5333], shift: 'wild', kind: 'granite', seam: 0.003, vary: 0.1 }) + 'tint *= vec3(2.5, 2.45, 2.2);' }, r),
    more: (put, r) => escalators(k, end, put, { first: HALF + apron, rise: floor, stairs }, r),
  });
  rounds(k, upper, end, { glow: 34, section: ([[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3], [-0.3, -0.3]] as Point[]), looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, upper.room), pillar: grey(upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.35, metal: 0.8 }, upper.room) }, css: { foot: '#43251b', rim: '#7a5c34', lamp: '#fbf7ee', ceiling: '#dddcd8', pillar: '#ffffff' } });

  const put = (look: THREE.Material, shapes: Shapes, css = '#ffffff') => void k.add('hall', look, end > 0 ? shapes : beyond(shapes), css), face: Three = [-1, 0, 0];
  const rope = k.once('end ribbon', 'Stone', { rough: 0.25, code: 'float a = abs(uv.y), s = (uv.x + uv.y * 0.5) / 0.115, id = floor(s), t = (s - id - 0.5) * 0.115, soft = max(point * 0.7, 0.0015), q = min(0.0425 - abs(t), 0.050 - a), tile = smoothstep(-soft, soft, q), one = dice(vec2(id, 3.0)); vec4 g = grains(uv, 1.1); vec3 green = mix(vec3(0.05, 0.235, 0.15), vec3(0.15, 0.42, 0.29), one * 0.6 + 0.4 * g.g); tint *= (0.75 + 0.4 * g.g) * (1.0 - 0.45 * smoothstep(0.012, 0.0, abs(a - 0.062))) * (a < 0.056 ? 0.42 : 1.0); tint = mix(tint, green, tile); n += (across * t / 0.05 * 0.5 + up * uv.y / 0.052 * 0.25) * tile * (1.0 - smoothstep(0.006, 0.025, point)); rough = mix(0.6, 0.18, tile);' });
  const clay = k.once('end clay', 'Stone', { rough: 0.6, code: 'tint *= 0.78 + 0.4 * grains(uv, 0.9).g;' });
  const ceramic = k.once('end ceramic', 'Relief', { rough: 0.6, shine: 0.045, pictures: { sheet: art('hamid-olimjon', 'ceramics', '#6b6a4a'), slopes: art('hamid-olimjon', 'ceramicRelief') }, code: 'vec3 paint = textureGrad(sheet, uv, dx, dy).rgb; float glazed_ = smoothstep(0.015, 0.09, max(paint.g, paint.b) - paint.r); vec4 g = grains(place.zy, 0.61); tint *= paint * (0.98 + 0.44 * g.g); carve(slopes, uv, dx, dy, 1.0, n, shade); rough = mix(0.66, 0.2, glazed_); lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.05 * glazed_;' });
  /** A band in the plane of the wall along places [z, y]. */
  const band = (line: Point[], profile: [aside: number, out: number][]) => { const rows = profile.map(([by]) => inset(line.map(([z, y]): Spot => [z || 1e-9, y || 1e-9]), by)); let run = 0; const at = line.map((q, i) => (i ? (run += Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1])) : 0)); return toward(net(line.length - 1, profile.length - 1, (i, j) => [HALF - profile[j][1], rows[j][i][1], rows[j][i][0], at[i], profile[j][0]]), face)[0]; };
  const GOLD = '#a59a86', round = (cz: number, cy: number, r: number, from: number, to: number): Point[] => Array.from({ length: 6 }, (_, i) => { const a = ((from + ((to - from) * i) / 5) * Math.PI) / 180; return [cz + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const cord: [number, number][] = [[-0.075, 0.004], [-0.06, 0.028], [0, 0.036], [0.06, 0.028], [0.075, 0.004]];
  // Under the vault, and round the ways below it.
  const rib = Array.from({ length: 41 }, (_, i): Point => { const s = ((i / 20) - 1) * 8.5, { y, z } = shell(s, 0.17); return [z, y]; });
  put(rope, band(rib, cord), GOLD);
  put(clay, band(Array.from({ length: 41 }, (_, i): Point => { const s = ((i / 20) - 1) * 8.62, { y, z } = shell(s, 0.03); return [z, y]; }), [[-0.06, 0.05], [-0.01, 0.05], [0.02, 0.022], [0.05, 0.03], [0.065, 0.004]]), '#8c8273');
  const way: Point[] = [[-3.36, 1.98], [-3.36, 2.62], ...round(-2.9, 2.62, 0.46, 180, 90), ...round(2.9, 2.62, 0.46, 90, 0), [3.36, 1.98]], aside_: Point[] = [[4.18, 1.98], [4.18, 2.62], ...round(4.64, 2.62, 0.46, 180, 90), [8.5, 3.08]];
  for (const line of [way, aside_, aside_.map(([z, y]): Point => [-z, y]).reverse()]) put(rope, band(line, cord), GOLD);
  const over = (line: Point[]) => band(line, [[-0.24, 0.004], [-0.22, 0.045], [-0.15, 0.03], [-0.12, 0.045], [-0.07, 0.01]]);
  for (const line of [way, aside_, aside_.map(([z, y]): Point => [-z, y]).reverse()]) put(clay, over(line), '#8a7f70');
  // What the frame leaves of the square openings, and the edge of the wall in them.
  for (const [z, s] of [[stairs, -1], [-stairs, 1], [TRACK - 1.8, 1], [-TRACK + 1.8, -1]]) put(plaster, toward(net(6, 1, (i, j) => { const a = ((i / 6) * Math.PI) / 2, r = 0.42; return j ? [HALF - 0.003, door, z, z, door] : [HALF - 0.003, door - r + Math.sin(a) * r, z + s * (r - Math.cos(a) * r), z, 0]; }), face), '#cfcac0');
  const marble = k.once('pillar marble', 'Stone', { rough: 0.26, code: slabs({ size: [0.9, 0.5], kind: 'marble', drawn: 0.8, vary: 0.1, seam: 0.003, dark: 0.5 }) + 'tint *= vec3(1.0, 0.95, 0.86);' });
  for (const s of [1, -1]) {
    put(marble, block([HALF - 0.05, 0, Math.min(s * stairs, s * 4.25)], [HALF + 0.25, 1.9, Math.max(s * stairs, s * 4.25)], { bare: 'y-x+', fine: 0.6 }), '#c9bda6');
    put(rope, band([[s > 0 ? 3.36 : -4.18, 1.94], [s > 0 ? 4.18 : -3.36, 1.94]], cord), GOLD);
    const lily: Place = (y, z, out) => [HALF - 0.012 - out, y, s * 3.77 + z], { bed, pieces } = LILY;
    put(ceramic, [...toward(net(6, bed.length - 1, (i, j) => { const [y, w] = bed[j], e = [-1, -1, -0.6, 0, 0.6, 1, 1][i], out = [-0.012, 0.03, 0.04, 0.046, 0.04, 0.03, -0.012][i]; return [...lily(y, e * w, out), ...onSheet('lily', y, e * w)]; }), face), ...glazed(pieces, 'lily', (y, z, out) => lily(y, z, out + 0.026), face, -0.038)]);
  }
  const great: Place = (y, z, out) => [HALF - 0.012 - out, y, z], { bed, pieces } = FLOWER;
  put(ceramic, [...[1, -1].flatMap(s => toward(net(bed.length - 1, 4, (i, j) => { const [z, y0, y1] = bed[i], y = [y0, y0, (y0 + y1) / 2, y1, y1][j]; return [...great(y, s * z, [-0.012, 0.032, 0.045, 0.032, -0.012][j]), ...onSheet('flower', y, z)]; }), face)), ...glazed(pieces, 'flower', (y, z, out) => great(y, z, out + 0.028), face, -0.04)]);
  overStairs(k, end, HALF + 0.6, { top: door, y: 2.06 });
}

/** Three escalators side by side, one behind a balustrade from the other. */
function escalators(k: StationKit, end: 1 | -1, put: (look: THREE.Material, shapes: Shapes, css?: string) => void, { first, rise, stairs }: { first: number; rise: number; stairs: number }, room: StationKit['rooms'][0]) {
  const risers = Math.round(rise / 0.16), last = first + risers * 0.31, panel = k.once('balustrade', 'Stone', { rough: 0.3, code: 'float s = uv.x / 1.24, line = seam(min(fract(s), 1.0 - fract(s)) * 1.24, 0.004); tint *= (0.82 + 0.3 * grains(uv * vec2(0.3, 2.0), 1.1).g) * (1.0 - 0.5 * line);' }, room), black = k.once('handrail', 'Stone', { rough: 0.35 }, room), bright = k.once('edge steel', 'Metal', { rough: 0.3, metal: 0.8 }, room);
  const high = (x: number) => Math.max(0, Math.min(rise, ((x - first) / (last - first)) * rise)), xs = [first - 1.1, first - 0.3, first + 0.3, ...lines(first + 0.3, last - 0.3, 1.6).slice(1), last + 0.3, last + 1.1];
  for (const [z0, z1] of [[-stairs, -2.3], [-1.2, -0.55], [0.55, 1.2], [2.3, stairs]]) {
    const top = (x: number) => high(x) + 0.94;
    for (const [z, look] of [[z0, -1], [z1, 1]] as const) if (Math.abs(z) < stairs - 0.01) put(panel, toward(net(xs.length - 1, 2, (i, j) => [xs[i], high(xs[i]) - 0.16 + ((top(xs[i]) - high(xs[i]) + 0.16) * j) / 2, z, xs[i], j * 0.5]), [0, 0, look]), '#6b3c29');
    put(panel, toward(net(xs.length - 1, 1, (i, j) => [xs[i], top(xs[i]), j ? z1 : z0, xs[i], j * (z1 - z0)]), [0, 1, 0]), '#7a4a33');
    for (const x of [xs[0], xs.at(-1)!]) put(panel, toward(net(1, 1, (i, j) => [x, high(x) + j * 0.94, i ? z1 : z0, i, j]), [x < first ? -1 : 1, 0, 0]), '#6b3c29');
    for (const z of [z0 + 0.06, z1 - 0.06]) if (Math.abs(z) < stairs - 0.1) {
      put(black, toward(net(xs.length - 1, 2, (i, j) => [xs[i], top(xs[i]) + [0.02, 0.06, 0.02][j], z + (j - 1) * 0.04, xs[i], j * 0.04]), [0, 1, 0]), '#141414');
      put(bright, toward(net(xs.length - 1, 1, (i, j) => [xs[i], top(xs[i]) + 0.003, z + (j - 0.5) * 0.14, xs[i], j * 0.1]), [0, 1, 0]), '#9a9ca0');
    }
    for (let x = xs[0] + 0.5; x < xs.at(-1)!; x += 1) k.post(end * x, (z0 + z1) / 2, 1, z1 - z0 - 0.06, high(x) - 0.2, 1.1);
  }
  // Tubes along both walls.
  const lit = k.once('stair tube', 'Glow', { rough: 0.5, glow: 30 }, room);
  for (const s of [1, -1]) for (let x = first + 1; x < last; x += 2.2) put(lit, tube(x - 0.58, x + 0.58, high(x) + 2.3, s * (stairs - 0.06), 0.019), '#f6f3ea');
}
