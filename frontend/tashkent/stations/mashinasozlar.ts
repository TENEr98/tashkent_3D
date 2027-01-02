import * as THREE from 'three';
import { beams, cells, cellSkin, finish } from '../../../engine/metro/ends.ts';
import { BED, bench, tracks, tube } from '../../../engine/metro/fittings.ts';
import { across, beyond, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { overStairs } from './boards.ts';

// Mashinasozlar, 1987, the builders of machines: two rows of square columns in brown marble, a beam with a slanting face over them, and on every
// column a sheaf of cast glass with lamps in it; wings of the same glass over the stairs. Architect A. Odilova, glass by V. Gan. Measured from
// four photographs; the wing over the stairs was laid flat from the one taken on the landing.

const STEP = 6, COUNT = 17, BAYS = (STEP * COUNT) / 2, HALF = 51.58;
const [EDGE, TRACK, WALL] = [5, 6.45, 8.45];
/** A column: half of it along the hall, its faces towards the hall and the track, and how high the beam lies. */
const [LONG, INNER, OUTER, HIGH] = [0.35, 2.565, 3.2, 3.67];
/** Where the slanting face of the beam ends, z and y; the vault: where it begins, its top and its radius. */
const LIP = [2.07, 4.2], [SPRING, CROWN, R] = [2.43, 5.23, 3.5];
const arch = (z: number) => CROWN - R + Math.sqrt(R * R - z * z), slant = (z: number) => HIGH + ((INNER - z) / (INNER - LIP[0])) * (LIP[1] - HIGH);
/** The vault over a track, from the beam to the wall. */
const AISLE = new THREE.SplineCurve([[OUTER, 4.38], [3.7, 4.7], [4.4, 4.88], [5.27, 4.92], [6.2, 4.79], [7, 4.52], [7.74, 4.1], [8.33, 3.45], [8.56, 2.9], [8.64, 2.3], [8.66, 1.59]].map(([z, y]) => new THREE.Vector2(z, y))).getPoints(18).map((p): Point => [p.x, p.y]);
/** Bays with a floor of rose granite; a shield of brown stone stands on the walls beside each. */
const ROSE = [-33, -9, 9, 33], rose = 'abs(abs(abs(place.x) - 21.0) - 12.0) < 3.0';
/** The ends: half the width of the stairs, the ceiling over them, the upper floor and the landing. */
const END = { stairs: 3.1, ceiling: 5.8, floor: 2.95, mid: 1.66, apron: 0.9, landing: 1.92, thick: 0.38 };

/** Brown marble: rose and moss run through every slab their own way. */
const RUST = `vec3 rust(vec2 at, vec2 id) {
  float way = dice(id + 3.0) * 3.1416;
  vec2 run = vec2(cos(way) * at.x + sin(way) * at.y, cos(way) * at.y - sin(way) * at.x) + vec2(dice(id), dice(id + 7.0)) * 9.0;
  float broad = grains(vec2(run.x * 0.9, run.y * 0.3), 0.5).g, thin_ = grains(vec2(run.x * 3.0, run.y * 0.6), 0.6).g, cloud = grains(at + id * 0.37, 0.45).a, moss = smoothstep(0.34, 0.72, broad) * (0.25 + 0.75 * dice(id + 5.0));
  vec3 c = mix(mix(vec3(0.295, 0.205, 0.15), vec3(0.245, 0.16, 0.115), dice(id + 1.0)), vec3(0.175, 0.155, 0.085), moss);
  return c * (0.70 + 0.42 * thin_ + 0.16 * cloud) * (0.88 + 0.24 * dice(id + 9.0));
}
`;

export default function mashinasozlar(k: StationKit) {
  const room = k.room([-HALF, BED, -8.66], [HALF, CROWN, 8.66], { step: STEP, heart: [3, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  /** What goes along the whole hall: in every bay, and what is left at either end as far as `to`. */
  const along = (look: THREE.Material, make: (x0: number, x1: number) => THREE.BufferGeometry[], css = '#ffffff', to = HALF) => { k.add('bay', look, make(-STEP / 2, STEP / 2), css).add('hall', look, make(BAYS, to), css).add('hall', look, make(-to, -BAYS), css); };
  const rust = (size: [number, number], more = '', rough = 0.22, where = room) => k.skin('Stone', { rough, more: RUST, code: `
    { vec2 size = vec2(${size[0]}, ${size[1]}); float row = floor(uv.y / size.y); vec2 cell = vec2(uv.x / size.x + dice(vec2(row, 7.0)), uv.y / size.y), id = floor(cell), at = (cell - id) * size, from = min(at, size - at);
    tint *= rust(at, id); float line = max(seam(from.x, 0.003), seam(from.y, 0.003)); tint *= 1.0 - 0.45 * line; gloss *= 1.0 - line; lean += (across * (dice(id) - 0.5) + up * (dice(id + 31.7) - 0.5)) * 0.005; }${more}` }, where);

  // The floor.
  const floor = k.skin('Stone', {
    rough: 0.1, mirror: true, code: `
    bool rose = ${rose}; float v = abs(place.z), soft = max(point, 0.002), row = floor(place.x / 0.6);
    vec2 cell = vec2(place.z / 0.4 + dice(vec2(row, 3.0)), row), id = floor(cell), at = vec2(fract(cell.x) * 0.4, place.x - row * 0.6), from = min(at, vec2(0.4, 0.6) - at);
    float line = max(seam(from.x, 0.002), seam(from.y, 0.002));
    tint = rose ? mix(vec3(0.175, 0.125, 0.10), vec3(0.235, 0.17, 0.138), dice(id)) : mix(vec3(0.29, 0.28, 0.225), vec3(0.40, 0.385, 0.31), dice(id));
    tint *= mix(1.0, granite(quarry(at, id)), 0.9);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    rough = mix(0.07, 0.13, grains(place.xz, 0.19).g) + (v > 4.53 ? 0.2 : 0.0);
    tint *= 1.0 - 0.4 * line;
    gloss *= 1.0 - line;
    float yellow = smoothstep(4.42 - soft, 4.42 + soft, v) * (1.0 - smoothstep(4.52 - soft, 4.52 + soft, v));
    tint = mix(tint, vec3(0.70, 0.52, 0.06) * (0.8 + 0.3 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);`,
  });
  along(floor, (x0, x1) => { const fx = lines(x0, x1, 0.8), fz = lines(EDGE, -EDGE, 0.8, [3.2, -3.2, 2.56, -2.56]); return [net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0])]; });
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL + 0.02 }, STEP);
  for (const s of [1, -1]) tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL + 0.02 }, HALF - BAYS, 'hall', (s * (BAYS + HALF)) / 2);

  // Columns: slabs as wide as the column, a groove down the middle of the face to the hall, steel on its edges.
  const shaft = k.skin('Stone', { rough: 0.2, more: RUST, code: `
    float along_ = mod(place.x + 3.0, 6.0) - 3.0, here = floor((place.x + 3.0) / 6.0) * 2.0 + step(0.0, place.z), row = floor((uv.y - 0.1) / 0.297);
    bool front = abs(n.z) > 0.5; vec2 id = vec2(here * 5.0 + (front ? 2.0 + step(0.0, along_) : step(0.0, n.x)), row), at = vec2(uv.x, uv.y - 0.1 - row * 0.297);
    tint *= rust(at, id);
    float line = seam(min(at.y, 0.297 - at.y), 0.002), inner = front && abs(place.z) < 2.7 ? 1.0 : 0.0, cut = inner * (1.0 - smoothstep(0.011, 0.014, abs(along_))), steel = inner * smoothstep(0.332, 0.335, abs(along_));
    tint *= (1.0 - 0.4 * line) * (1.0 - 0.85 * cut); gloss *= (1.0 - line) * (1.0 - cut);
    n.x += inner * 0.7 * sign(along_) * (1.0 - smoothstep(0.0, 0.006, abs(abs(along_) - 0.018)));
    tint = mix(tint, vec3(0.42, 0.40, 0.37), steel); metal = mix(metal, 0.7, steel); rough = mix(rough, 0.35, steel);
    lean += (across * (dice(id) - 0.5) + up * (dice(id + 31.7) - 0.5)) * 0.006;` });
  both('bay', shaft, [...block([-LONG, 0.1, INNER], [LONG, HIGH, OUTER], { bare: 'y-y+', fine: 0.36 }), ...block([-LONG + 0.03, 0, INNER + 0.03], [LONG - 0.03, 0.1, OUTER - 0.03], { bare: 'y-y+', fine: 0.7 })]);
  k.add('bay', shaft, [1, -1].flatMap(s => toward(net(2, 1, (i, j) => [(i - 1) * LONG, 0.1, s * (j ? OUTER : INNER), i, j]), [0, -1, 0])), '#55483c');

  // The beam: its underside, the polished slanting face with a dark slot on each side of a column, a ledge, and notched iron along the track.
  const painted = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.9 + 0.14 * grains(uv, 0.5).g;' }), iron = k.skin('Metal', { rough: 0.6, metal: 0.3 });
  const polished = rust([0.5, 5], 'float slot_ = 1.0 - smoothstep(0.014, 0.018, abs(abs(mod(place.x + 3.0, 6.0) - 3.0) - 0.47)); tint *= 1.0 - 0.9 * slot_; gloss *= 1.0 - slot_;', 0.16);
  const strip = (from: [number, number], to: [number, number], x0: number, x1: number, look: [number, number, number], n = 2) => { const xs = lines(x0, x1, 0.5), long = Math.hypot(to[0] - from[0], to[1] - from[1]); return toward(net(xs.length - 1, n, (i, j) => { const t = j / n; return [xs[i], from[1] + (to[1] - from[1]) * t, from[0] + (to[0] - from[0]) * t, xs[i], t * long]; }), look); };
  const mirrored = (g: THREE.BufferGeometry[]) => [...g, ...across(g)];
  along(painted, (x0, x1) => mirrored(strip([OUTER, HIGH], [INNER, HIGH], x0, x1, [0, -1, 0])), '#85776a');
  along(polished, (x0, x1) => mirrored(strip([INNER, HIGH], LIP as [number, number], x0, x1, [0, -1, -1], 3)));
  along(painted, (x0, x1) => mirrored([...strip(LIP as [number, number], [SPRING, arch(SPRING)], x0, x1, [0, 1, 0], 1), ...strip([OUTER, HIGH], [OUTER, 4.38], x0, x1, [0, 0, 1], 1)]), '#b9b6b2');
  const teeth = 20;
  both('bay', iron, Array.from({ length: teeth }, (_, i) => { const x = -STEP / 2 + (i * STEP) / teeth, w = STEP / teeth; return toward(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x, HIGH + 0.02, OUTER, x + w, HIGH + 0.02, OUTER, x + w * 0.2, HIGH + 0.05, OUTER + 0.13], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)).setIndex([0, 1, 2]), [0, -1, 0])[0]; }), '#2a2624');

  // The vaults: plaster with a seam over every column; finely divided, for the lamps draw their glass on it.
  const plaster = k.skin('Plaster', { rough: 0.5, code: 'float seam_ = 1.0 - smoothstep(0.035, 0.045, abs(mod(place.x + 3.0, 6.0) - 3.0)); vec4 g = grains(uv, 0.3); tint *= (0.95 + 0.07 * g.g) * (1.0 - 0.13 * seam_); n += across * 0.25 * sign(mod(place.x + 3.0, 6.0) - 3.0) * seam_;' });
  // Plates of glass stand between the lamps, and the vault shows it: every sheaf throws a fan, and the fans of opposite columns cross.
  const fans = k.skin('Plaster', { rough: 0.5, more: `float fan(vec2 d) {
    float a = degrees(atan(d.x, d.y)), dark_ = 0.0;
    for (int i = 0; i < 6; i++) { float p = i == 0 ? -72.0 : i == 1 ? -44.0 : i == 2 ? -15.0 : i == 3 ? 15.0 : i == 4 ? 44.0 : 72.0; dark_ += exp(-pow((a - p) / 7.0, 2.0)); }
    return (0.42 - dark_) * smoothstep(0.1, 0.9, length(d)) * exp(-length(d) * 0.28);
  }
`, code: `float x_ = mod(place.x + 3.0, 6.0) - 3.0, seam_ = 1.0 - smoothstep(0.035, 0.045, abs(x_)), lit_ = 0.0; vec4 g = grains(uv, 0.3);
    for (int i = -1; i < 2; i++) lit_ += fan(vec2(x_ - float(i) * 6.0, 2.75 - uv.y)) + fan(vec2(x_ - float(i) * 6.0, 2.75 + uv.y));
    tint *= (0.95 + 0.07 * g.g) * (1.0 - 0.13 * seam_) * (1.0 + 0.42 * lit_); n += across * 0.25 * sign(x_) * seam_;` });
  const turn = Math.asin(SPRING / R), TO = HALF - END.thick;
  const over = (x0: number, x1: number, fine = 0.25) => { const xs = lines(x0, x1, fine); return facing(net(xs.length - 1, 22, (i, j) => { const a = (j / 11 - 1) * turn; return [xs[i], CROWN - R + R * Math.cos(a), R * Math.sin(a), xs[i], a * R]; }, (_, j) => { const a = (j / 11 - 1) * turn; return [0, -Math.cos(a), -Math.sin(a)]; })); };
  along(fans, (x0, x1) => [over(x0, x1)], '#dfe1de', TO);
  along(plaster, (x0, x1) => { const xs = lines(x0, x1, 0.5); let run = 0; const g = net(xs.length - 1, AISLE.length - 1, (i, j) => { if (!i && j) run += Math.hypot(AISLE[j][0] - AISLE[j - 1][0], AISLE[j][1] - AISLE[j - 1][1]); return [xs[i], AISLE[j][1], AISLE[j][0], xs[i], run]; }); return mirrored(toward(g, [0, -1, -0.5])); }, '#d3d4da');

  // The wall behind the track: rows of grey marble with a slanting cap, brown strips at the columns, shields beside the rose floor.
  const marble = k.skin('Stone', { rough: 0.3, code: `${slabs({ size: [0.5, 0.297], shift: 'wild', kind: 'marble', drawn: 0.3, vary: 0.11, seam: 0.004, dark: 0.5, lean: 0.004 })} tint *= vec3(0.99, 1.0, 1.02) * (0.78 + 0.42 * grains(vec2(uv.x * 1.6 + uv.y * 1.1, uv.y * 0.4 - uv.x * 0.3), 0.5).g);` }), cap = k.skin('Stone', { rough: 0.4, code: slabs({ size: [0.62, 1], shift: 0, kind: 'marble', drawn: 0.5, vary: 0.1, seam: 0.004 }) });
  const wall = (look: THREE.Material, profile: Point[], css: string, fine: number) => along(look, (x0, x1) => mirrored(sheet(profile, lines(x0, x1, 0.8), { fine, crease: 20 })), css);
  wall(cap, [[8.66, 1.59], [WALL, 1.41]], '#8f8d84', 1);
  wall(marble, [[WALL, 1.41], [WALL, -1.25]], '#c6c8c9', 0.3);
  const brown = k.skin('Stone', { rough: 0.25, code: `${slabs({ size: [1.02, 0.56], shift: 0, kind: 'granite', drawn: 0.9, vary: 0.07, seam: 0.003, dark: 0.55 })}` }), bronze = k.skin('Metal', { rough: 0.4, metal: 0.6, thin: true }), vent = k.skin('Metal', { rough: 0.6, metal: 0.3, code: 'vec2 q = vec2(uv.x, abs(uv.y) - 0.58); float r = length(q); tint *= mix(1.0, 0.25, smoothstep(0.36, 0.34, r)) * (1.0 + 2.0 * smoothstep(0.018, 0.0, abs(r - 0.36))) * mix(1.0, 2.2, smoothstep(0.35, 0.3, r) * step(0.5, fract(atan(q.y, q.x) / 6.2832 * 5.0 + r * 1.2)));' });
  for (const x of ROSE) {
    const [a, b] = [x - 3.15, x + 3.15], xs = lines(a, b, 0.8), front = 8.36, side = (at: number, n: number) => toward([net(1, 3, (i, j) => [at, -1.25 + (j / 3) * 3.15, i ? 8.66 : front, i * 0.3, j]), net(1, 1, (i, j) => [at, j ? (i ? 2.18 : 1.9) : 1.9, i ? 8.6 : front, i * 0.3, j * 0.28])], [n, 0, 0]);
    both('hall', brown, [...sheet([[8.62, 2.18], [front, 1.9]], xs, { crease: 10 }), ...sheet([[front, 1.9], [front, -1.25]], xs, { fine: 0.56 }), ...side(a, -1), ...side(b, 1)], '#6b5244');
    if (Math.abs(x) === 9) for (const s of [1, -1]) { const name = words('МАШИНАСОЗЛАР', { high: 0.24, thick: 0.036, deep: 0.03, gap: 0.11 }).shape.translate(0, 1.05, 0); k.add('hall', bronze, (s > 0 ? name.rotateY(Math.PI) : name).translate(x, 0, s * front), '#a98a5c'); }
  }
  for (let x = -48; x <= 48; x += STEP) if (!ROSE.some(r => Math.abs(x - r) < 3.5)) both('hall', brown, [...strip([8.64, 1.6], [WALL - 0.015, 1.425], x - 0.055, x + 0.055, [0, 1, -1], 1), ...strip([WALL - 0.015, 1.425], [WALL - 0.015, -1.25], x - 0.055, x + 0.055, [0, 0, -1], 4)], '#5b4136');
  for (const x of [-16.55, 16.55]) both('hall', vent, toward(net(1, 2, (i, j) => [x + (i - 0.5) * 0.98, -0.93 + j * 1.16, WALL - 0.01, (i - 0.5) * 0.98, (j - 1) * 1.16]), [0, 0, -1]), '#34322f');
  for (const s of [1, -1] as const) for (const x of [-27.5, -2.2, 14.2, 38.3]) notice(k, x, s, { wall: WALL, y: 0.66 });
  for (const [x, s] of [[-42, 1], [-29.4, -1], [-18, 1], [-6.4, -1], [0, 1], [12.6, 1], [17.6, -1], [29.6, -1], [41.7, 1]]) bench(k, room, x, s * 2.26, 0, 1.7, '#8a4a24');

  sheafs(k);

  // The ends. What belongs to the hall comes before finish(): it is to be seen from the far end too.
  const portal = rust([0.37, 0.52], ` gloss *= 1.0 - smoothstep(${HALF - 0.1}, ${HALF}, abs(place.x));`), lintel = (z: number) => (Math.abs(z) < SPRING ? arch(z) : Math.abs(z) < INNER ? slant(Math.abs(z)) : HIGH), T = END.stairs;
  const zs = lines(-T, T, 0.3, [-INNER, -SPRING - 0.001, -SPRING, SPRING, SPRING + 0.001, INNER]), ends = (g: THREE.BufferGeometry[], end: 1 | -1) => (end > 0 ? g : beyond(g));
  const glass = plateSkin(k);
  for (const end of [1, -1] as const) {
    const put = (look: THREE.Material, g: THREE.BufferGeometry[], css = '#ffffff') => void k.add('hall', look, ends(g, end), css);
    put(portal, [
      ...toward(net(zs.length - 1, 3, (i, j) => { const y = lintel(zs[i]) + ((END.ceiling - lintel(zs[i])) * j) / 3; return [HALF, y, zs[i], zs[i], y]; }), [1, 0, 0]),
      // The end of each beam, between its slanting face and the ledge on it.
      ...[1, -1].flatMap(s => toward(net(2, 1, (i, j) => { const z = LIP[0] + ((SPRING - LIP[0]) * i) / 2; return [HALF, j ? LIP[1] + 0.05 * (i / 2) : slant(z), s * z, z, j]; }), [1, 0, 0])),
      over(TO, HALF, 0.4),
    ]);
    put(painted, [1, -1].flatMap(s => block([HALF, 5.52, s > 0 ? 2.82 : -T], [HALF + 12, END.ceiling, s > 0 ? T : -2.82], { bare: 'y+x-', fine: 0.9 })), '#d9dad8');
    wing(k, glass, put, end);
  }
  overStairs(k, 1, 51.35, { top: arch(0.42), y: 3.05, white: true });
  overStairs(k, -1, 51.35, { top: arch(0.42), y: 3 });

  const first = HALF + END.apron, flights = [0.31 * 11, 0.31 * 8], last = first + flights[0] + END.landing + flights[1];
  // So low a hall lies between the two tunnels: no wider than they leave it.
  for (const end of [1, -1] as const) {
    // Marble on the stairs, and along every step a skirting of brown stone.
    const stone = (r?: typeof room) => k.skin('Stone', { rough: 0.22, code: `${slabs({ size: [0.5, 0.283], shift: 'wild', kind: 'marble', drawn: 0.6, vary: 0.07, seam: 0.0025, dark: 0.6 })}
      tint *= vec3(0.98, 1.16, 1.5) * (0.86 + 0.24 * grains(vec2(uv.x * 0.9 + uv.y * 1.3, uv.y * 0.3 - uv.x * 0.2), 0.45).g);
      float far = abs(place.x) - ${first}, step_ = far < 0.0 ? 0.0 : far < ${flights[0]} ? ceil(far / 0.31) * ${END.mid / 11} : far < ${flights[0] + END.landing} ? ${END.mid} : min(${END.floor}, ${END.mid} + ceil((far - ${flights[0] + END.landing}) / 0.31) * ${(END.floor - END.mid) / 8});
      if (abs(place.z) < ${T + 0.05} && far < ${last - first} && place.y < step_ + 0.12) { tint = vec3(0.23, 0.145, 0.10) * (0.8 + 0.4 * grains(uv, 0.6).g); gloss *= 0.6; }` }, r);
    const steel = k.skin('Metal', { rough: 0.25, metal: 0.85, code: 'tint = vec3(0.58, 0.58, 0.57);' });
    const upper = finish(k, room, { end, half: HALF, stairs: T, top: 4.4, wall: 8.66, track: TRACK, door: END.ceiling, apron: END.apron, mid: END.mid, landing: END.landing, from: last - HALF, lit: end > 0 ? 0 : 16, exits: end > 0 ? [2] : [1], floor: END.floor, long: 24, wide: 5.1, high: END.ceiling - END.floor, looks: { rail: steel, ceiling: end > 0 ? cellSkin(k) : k.skin('Plaster', { rough: 0.65, code: 'tint *= 0.95 + 0.08 * grains(uv, 0.5).g;' }), end: k.skin('Plaster', { rough: 0.6, code: 'tint = vec3(0.60, 0.61, 0.64) * (0.9 + 0.14 * grains(uv, 0.4).g);' }) } }, {
      line: false, stone, floor: r => k.skin('Stone', { rough: 0.1, mirror: true, code: slabs({ size: [0.6, 0.4], shift: 'wild', kind: 'granite', seam: 0.0025, vary: 0.12 }) + 'tint *= vec3(3.1, 2.95, 2.45);' }, r),
    });
    if (end > 0) cells(k, upper, { from: HALF, half: T });
    if (end < 0) for (const d of [1.4, 4, 6.6]) for (const z of [-1.5, 1.5]) upper.put(k.once('stairs tube', 'Glow', { rough: 0.5, glow: 40 }, upper.room), tube(HALF + d - 0.6, HALF + d + 0.6, END.ceiling - 0.06, z, 0.02), '#f3f6ff');
    if (end < 0) beams(k, upper, end, { row: 3.1, looks: { beam: k.skin('Plaster', { rough: 0.6 }, upper.room), pillar: rust([0.56, 0.3], ' tint *= vec3(20.0, 24.0, 28.0);', 0.22, upper.room), sky: k.skin('Glow', { rough: 1, glow: 0.75 }, upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room) } });
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, (s * (INNER + OUTER)) / 2, LONG * 2, OUTER - INNER);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT, half: HALF };
}

/** Cast glass: waves run across it, or along it in the lamps; chips of light, darker where it is thick. */
const plateSkin = (k: StationKit, { glow = 0, clear = 0.28, along = false } = {}) => k.skin('Glass', {
  rough: 0.1, shine: 0.09, clear, glow, both: true, code: `
  float near = 1.0 - smoothstep(0.004, 0.022, point), flow = grains(uv, 0.7).g, fine_ = grains(uv * ${along ? 'vec2(3.4, 0.7)' : 'vec2(0.8, 3.4)'}, 0.9).g, wave = sin(${along ? 'uv.x * 120.0 + uv.y * 9.0' : 'uv.y * 62.0 + uv.x * 9.0'} + flow * 22.0), chip = grains(uv * ${along ? 'vec2(3.0, 1.0)' : 'vec2(1.0, 3.0)'}, 1.7).r;
  n += (${along ? 'across' : 'up'} * (wave * 0.45 + (fine_ - 0.5) * 1.6) + ${along ? 'up' : 'across'} * (chip - 0.5) * 0.8) * mix(0.25, 1.0, near);
  tint *= 0.78 + 0.25 * flow + 0.3 * (fine_ - 0.5) + near * 0.55 * smoothstep(0.74, 0.9, chip);`,
});
const chance = (i: number, seed: number) => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
/** One plate, its foot at 0, in the plane of x and y: `half(v)` and `middle(v)`, its outline from foot to top. Light runs along its edges. */
function plate(high: number, half: (v: number) => number, middle: (v: number) => number, seed: number, css: string, { rag = 0.3, nu = 4, nv = 7 } = {}) {
  const body = new THREE.Color(css), edge = body.clone().lerp(new THREE.Color('#d4f4ec'), 0.5), colours: number[] = [];
  const g = net(nu, nv, (i, j) => {
    const v = j / nv, u = (i / nu) * 2 - 1, ragged = Math.abs(u) === 1 ? 1 + (chance(j + (u > 0 ? 40 : 0), seed) - 0.5) * rag : 1, x = middle(v) + u * half(v) * ragged, y = v * high + (j === nv || !j ? (chance(i, seed + 9) - 0.5) * 0.05 * high : 0);
    (Math.abs(u) === 1 || !j || j === nv ? edge : body).toArray(colours, colours.length);
    return [x, y, 0.014 * Math.sin(v * high * 17 + seed) + 0.03 * u * u * (chance(3, seed) - 0.3), x, y + seed];
  });
  return g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
}

/** On the slanting face over every column: a bracket, eight plates like a fan with their points down, five glasses with lamps between them, a bar of light below. */
function sheafs(k: StationKit) {
  const glass = plateSkin(k, { glow: 0.8, along: true }), steel = k.skin('Metal', { rough: 0.45, metal: 0.5 }), cup = k.skin('Metal', { rough: 0.35, metal: 0.7 }), opal = k.skin('Glow', { rough: 0.3, glow: 62, thin: true, code: 'glow *= mix(1.25, 0.12, smoothstep(0.30, 0.37, uv.y)); tint = mix(tint, vec3(0.62, 0.86, 0.80), smoothstep(0.28, 0.36, uv.y));' }), flame = k.skin('Glow', { rough: 0.5, glow: 380 });
  const put = (look: THREE.Material, g: THREE.BufferGeometry[], css = '#ffffff') => void k.add('bay', look, g, css).add('bay', look, across(g), css), axis = 2.5;
  // The bracket: a wedge between the slanting face and a level bottom.
  const wedge: Point[] = [[INNER - 0.005, HIGH + 0.02], [2.36, 3.92], [2.2, 3.74], [2.2, 3.585], [INNER - 0.02, 3.585]];
  put(steel, [...wedge.slice(1).map((p, i) => { const q = wedge[i]; return toward(net(1, 1, (a, b) => { const [z, y] = b ? p : q; return [(a - 0.5) * 0.44, y, z, a, b]; }), [0, i === 3 ? -1 : 0.2, -1])[0]; }), ...[1, -1].map(s => toward(new THREE.ShapeGeometry(new THREE.Shape(wedge.map(([z, y]) => new THREE.Vector2(z, y)))).rotateY(-Math.PI / 2).translate(s * 0.22, 0, 0), [s, 0, 0])[0])], '#6b6d70');
  put(flame, tube(-0.24, 0.24, 3.55, 2.33, 0.022), '#f4f9ff');
  for (const [i, turn] of [-88, -74, -45, -15, 15, 45, 74, 88].entries()) {
    const wide = Math.abs(turn) > 60, seed = i + 1, high = wide ? 0.86 : 0.94 - Math.abs(turn) * 0.001, out = wide ? 0.25 : 0.235;
    // From its point near the column it widens upwards and away.
    const g = plate(high, v => 0.035 + out * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5) * (v > 0.8 ? 1 - (v - 0.8) * 1.6 : 1), v => 0.27 + 0.25 * v ** 0.8, seed, '#9fd3c8');
    put(glass, [g.rotateY(Math.PI / 2 - (turn * Math.PI) / 180).translate(0, 3.2 + (wide ? 0.05 : 0), axis)]);
  }
  for (const turn of [-60, -30, 0, 30, 60]) {
    const a = (turn * Math.PI) / 180, [x, z] = [Math.sin(a) * 0.5, axis - Math.cos(a) * 0.5], y = 3.62 + (Math.abs(turn) / 60) * 0.16;
    put(cup, [column(ring(0.062, 8), [[y + 0.02], [y + 0.14]], { crease: 60, fine: 1 }).translate(x, 0, z), toward(net(8, 1, (i, j) => { const [p, q] = ring(0.062 * j, 8)[i]; return [x + p, y + 0.03, z + q, p, q]; }), [0, -1, 0])[0]], '#77746f');
    put(opal, [column(ring(0.058, 10), [[0], [0.28], [0.36, 1.35]], { crease: 60, fine: 1 }).translate(x, y + 0.14, z)], '#eef8ff');
    // The lamp itself is deep in the glass: the plates draw a fan on the vault.
    put(flame, [toward(net(8, 1, (i, j) => { const [p, q] = ring(0.05 * j, 8)[i]; return [x + p, y + 0.2, z + q, p, q]; }), [0, 1, 0])[0]], '#f0f6ff');
  }
}

/** The wing of glass on the walls of the stairs, as it was laid flat from a photograph: top and bottom of it, so far from the hall. */
function wing(k: StationKit, glass: THREE.Material, put: (look: THREE.Material, g: THREE.BufferGeometry[], css?: string) => void, end: 1 | -1) {
  const top: Point[] = [[0.25, 5.03], [0.85, 5.02], [1.35, 4.85], [1.95, 5.1], [2.5, 5.05], [2.95, 4.8], [3.4, 4.95], [3.8, 5.25], [4.3, 5.48], [5.2, 5.45], [5.9, 5.38], [6.9, 5.38], [7.7, 5.4]], low: Point[] = [[0.25, 3.05], [0.85, 2.55], [1.4, 2.95], [2, 2.98], [2.7, 3.15], [3.25, 3.35], [3.8, 3.52], [4.3, 3.7], [5.2, 3.8], [6.1, 3.82], [6.5, 3.95], [7, 4.35], [7.7, 4.45]];
  const at = (line: Point[], d: number) => { const i = Math.max(1, line.findIndex(p => p[0] >= d)), [a, b] = [line[i - 1], line[i]]; return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]); };
  /** Glasses with lamps in them stand in gaps of the wing. */
  const lamps: Point[] = [[1.75, 3.25], [1.98, 3.2], [3.12, 4.25], [3.32, 4.3], [5.72, 4.5], [6.7, 4.52], [6.95, 4.46]];
  const cup = k.once('wing cup', 'Metal', { rough: 0.25, metal: 0.85 }), opal = k.once('wing lamp', 'Glow', { rough: 0.3, glow: 9 }), shapes: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    let n = 0;
    for (let d = 0.5; d < 7.6; d += 0.4) {
      const [from, to] = [at(low, d), at(top, d)], rows = Math.max(2, Math.round((to - from) / 0.58));
      for (let j = 0; j < rows; j++) {
        const seed = n++ * 1.37 + (s > 0 ? 0 : 80) + (end > 0 ? 0 : 200), high = 0.8 + chance(1, seed) * 0.34, y = from + ((to - from - high) * j) / (rows - 1), x = HALF + d + (chance(2, seed) - 0.5) * 0.14, out = 0.07 + ((n * 2) % 5) * 0.045;
        if (lamps.some(([a, b]) => Math.abs(a - d) < 0.16 && b + 0.25 > y + 0.1 && b + 0.25 < y + high - 0.1) && j % 2) continue;
        const w = 0.29 + chance(4, seed) * 0.1, lean = (chance(5, seed) - 0.5) * 0.3, shade = ['#3c5a55', '#46675f', '#52766c', '#6b9084'][Math.floor(chance(6, seed) * 4)];
        shapes.push(plate(high, v => w * Math.sqrt(Math.max(0.06, 1 - Math.abs(2 * v - 1) ** 3)), v => lean * (v - 0.5) * 0.3, seed, shade, { rag: 0.42, nv: 9 }).rotateY(s > 0 ? Math.PI : 0).rotateZ(lean * 0.4).translate(x, y, s * (END.stairs - out)));
      }
    }
    for (const [d, y] of lamps) {
      const [x, z] = [HALF + d, s * (END.stairs - 0.2)];
      put(cup, [column(ring(0.055, 8), [[y - 0.16], [y]], { crease: 60, fine: 1 }).translate(x, 0, z)], '#c4c2be');
      put(opal, [column(ring(0.05, 8), [[y], [y + 0.26], [y + 0.36, 1.35]], { crease: 60, fine: 1 }).translate(x, 0, z)], '#eaf7f2');
    }
  }
  put(glass, shapes);
}
