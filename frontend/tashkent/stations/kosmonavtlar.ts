import * as THREE from 'three';
import { beams, finish } from '../../../engine/metro/ends.ts';
import { bench, BED, plinth, tracks, tube } from '../../../engine/metro/fittings.ts';
import { across, block, column, lines, net, pierced, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { hang, notice } from '../../../engine/metro/signs.ts';
import { float, slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';

// Kosmonavtlar, 1984. Architects S. Sutyagin and S. Sokolov, design by N. Sitnikova, medallions by Arnold Gan: the medallions here are
// drawings of our own on the same subjects. Measured from photographs (docs/metro.md); the step of the columns, 6 m, is the scale.

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
const [EDGE, ROW, WALL, TRACK, TOP] = [5, 3.02, 8.4, 6.45, 3.87];
/** The wall behind the track: ribs of glaze, a smooth band between them. */
const [FOOT, BAND, RIBS, RIB] = [-0.42, [1.67, 2.02], 4.11, 0.123];
const MEDAL = { at: [45, 27, 9, -9, -27, -45], y: 1.89, hole: 1.42, disc: 1.3, out: 1.9 };
const INSET = { at: [15.5, -15.5], half: 0.5 };

/** Colours of the glaze from the foot to the top, as the sky seen from the ground to space. */
const SKY: [number, string][] = [[-0.42, '#e4e2dc'], [0.15, '#dfe4e4'], [0.45, '#b9d6e2'], [0.9, '#8fc4de'], [1.3, '#5fa6d2'], [1.66, '#3f8cc6'], [2.03, '#3f86c8'], [2.35, '#3566bd'], [2.7, '#2a49ad'], [3.05, '#20309f'], [3.35, '#1c2382'], [3.65, '#151a4c'], [3.9, '#0d1020'], [4.11, '#08090e']];
const ramp = `vec3 sky(float y) {
  ${SKY.map(([y, css], i) => { const c = new THREE.Color(css); return `vec3 c${i} = vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join()}); ${i ? `if (y < ${float(y)}) return mix(c${i - 1}, c${i}, clamp((y - ${float(SKY[i - 1][0])}) / ${float(+(y - SKY[i - 1][0]).toFixed(4))}, 0.0, 1.0));` : ''}`; }).join('\n  ')}
  return c${SKY.length - 1};
}`;
/** A half-round tile of glaze, \`s\` across it from -1 to 1; \`id\` which one. Its edges go into the dark of the joint. */
const TILE = `
void glazed(float s, vec2 id, float end, vec3 over, inout vec3 tint, inout vec3 n, inout float rough, inout float shade) {
  float small = smoothstep(0.3, 1.1, point / ${float(RIB)}), a = dice(id), b = dice(id + 9.1);
  n += over * s * 0.85 / sqrt(1.12 - s * s) * (1.0 - small) + across * (a - 0.5) * 0.05 + over * (b - 0.5) * 0.07;
  shade *= mix(mix(0.16, 1.0, 1.0 - smoothstep(0.72, 1.0, abs(s))), 0.78, small);
  // Every tile came out of the kiln a little different; the glaze runs off the top of the round.
  tint *= 0.86 + 0.26 * b + (1.0 - small) * 0.16 * (s * s);
  float line = seam(end, 0.003);
  tint *= 1.0 - 0.55 * line;
  rough = mix(rough, 0.35, small) + line * 0.3;
}`;

/** Turns a ring to its own middle, or away from it. */
function inward(g: THREE.BufferGeometry, yes: boolean, y = MEDAL.y) {
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  return (n.getX(0) * p.getX(0) + n.getY(0) * (p.getY(0) - y) < 0) === yes ? g : toward([g], [0, 0, 0]).map(flipped)[0];
}
const flipped = (g: THREE.BufferGeometry) => {
  const index = g.index!, n = g.getAttribute('normal');
  for (let i = 0; i < index.count; i += 3) { const t = index.getX(i + 1); index.setX(i + 1, index.getX(i + 2)); index.setX(i + 2, t); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
};

export default function kosmonavtlar(k: StationKit) {
  k.room([-HALF, BED, -WALL], [HALF, TOP, WALL], { step: STEP, heart: [0, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-STEP / 2, STEP / 2, 0.75);

  // The floor: frames of black and pale granite, one in another, half a metre each; a black strip under the columns; grey slabs to the edge.
  const floor = k.skin('Stone', {
    rough: 0.13, mirror: true, code: `
    float x = abs(mod(place.x + 3.0, 6.0) - 3.0), z = abs(place.z), side = sign(place.z);
    vec2 at, size, id;
    float black = 0.0, wide = 0.0025;
    if (z < 2.77) {
      // How many half metres from the outer frame, across and along.
      float cz = 1.0 + (2.77 - z) / 0.4975, cx = x < 0.25 ? x / 0.25 : 1.0 + (x - 0.25) / 0.485, c = min(min(cz, cx), 5.45), edge = max(fwidth(c), 1e-4);
      float ring = floor(c), in_ = c - ring;
      black = mod(ring, 2.0) < 0.5 ? 1.0 : 0.0;
      black = mix(black, 1.0 - black, 0.5 * (1.0 - smoothstep(0.0, edge * 0.7, in_)));
      black = mix(black, 1.0 - black, ring < 5.0 ? 0.5 * smoothstep(1.0 - edge * 0.7, 1.0, in_) : 0.0);
      bool bar = cx < cz;
      // Slabs lie along their frame.
      float along = bar ? place.z : place.x + (ring * 0.37 + side * 0.2);
      float cell = floor(along / 0.97);
      if (c > 5.0) { at = vec2(mod(place.x, 0.82), mod(z, 0.78)); size = vec2(0.82, 0.78); id = vec2(floor(place.x / 0.82), side); }
      else { at = vec2(along - cell * 0.97, in_ * 0.4925); size = vec2(0.97, 0.4925); id = vec2(cell, ring + (bar ? 20.0 : 0.0) + side * 7.0 + floor((place.x + 3.0) / 6.0) * 31.0 + (bar ? sign(mod(place.x + 3.0, 6.0) - 3.0) * 3.0 : 0.0)); }
    } else if (z < 3.27) {
      black = smoothstep(2.77 - point, 2.77 + point, z) * (1.0 - smoothstep(3.27 - point, 3.27 + point, z));
      at = vec2(mod(place.x, 1.1), z - 2.77); size = vec2(1.1, 0.5); id = vec2(floor(place.x / 1.1), 50.0 + side);
    } else {
      // To the yellow line grey granite, sawn; behind it burnt and rough.
      float row = floor((z - 3.27) / 0.43), cut = 0.6 + 0.35 * dice(vec2(row, side));
      float on = place.x + row * 0.31;
      at = vec2(mod(on, cut), mod(z - 3.27, 0.43)); size = vec2(cut, 0.43); id = vec2(floor(on / cut), row + 60.0 + side * 9.0);
      wide = 0.004;
    }
    vec2 from = min(at, size - at);
    float speck = granite(quarry(at, id)), far = z - 3.27, rim = smoothstep(4.58, 4.62, z);
    vec3 pale = vec3(0.50, 0.475, 0.425), dark = vec3(0.062, 0.070, 0.088), grey = mix(vec3(0.40, 0.395, 0.38), vec3(0.20, 0.203, 0.21), rim);
    tint = mix(far > 0.0 ? grey : pale, dark, black) * mix(speck, 1.0, 0.35) * (0.92 + 0.16 * dice(id + 3.0));
    // Where people walk and wait the polish is worn.
    rough = mix(0.15, 0.2, grains(place.xz, 0.21).g) + (far > 0.0 ? 0.07 : 0.0) + rim * 0.3;
    n += (vec3(dice(id + 5.0) - 0.5, 0.0, dice(id + 6.0) - 0.5)) * 0.003 * vec3(1.0, 0.0, 1.0);
    float line = max(seam(from.x, wide), seam(from.y, wide));
    tint *= 1.0 - 0.5 * line;
    float yellow = smoothstep(4.505 - point, 4.505 + point, z) * (1.0 - smoothstep(4.595 - point, 4.595 + point, z));
    tint = mix(tint, vec3(0.83, 0.56, 0.02) * (0.82 + 0.3 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.55, yellow);
    gloss *= 1.0 - line;`,
  });
  const zs = lines(EDGE, -EDGE, 0.5, [3.5, 3.3, 3.02, 2.74, 2.54, -2.54, -2.74, -3.02, -3.3, -3.5, 4.55, -4.55]);
  k.add('bay', floor, net(lines(-3, 3, 0.5, [-0.5, -0.28, 0, 0.28, 0.5]).length - 1, zs.length - 1, (i, j) => { const x = lines(-3, 3, 0.5, [-0.5, -0.28, 0, 0.28, 0.5])[i]; return [x, 0, zs[j], x, zs[j]]; }, () => [0, 1, 0]));

  // The ceiling over the columns: old sheets painted white, none of them flat, with a round opening about every column.
  const painted = (joint: number) => `
    vec4 g = grains(uv, 0.31), f = grains(uv, 1.9);
    n += (across * (g.g - 0.5) + up * (g.a - 0.5) * 0.7) * 0.22 + (across * (f.g - 0.5) + up * (f.a - 0.5)) * 0.1;
    float from = abs(fract(uv.x / ${float(joint)} + 0.5) - 0.5) * ${float(joint)} + (g.g - 0.5) * 0.012;
    float line = seam(from, 0.008);
    tint *= (0.95 + 0.1 * g.g) * (1.0 - 0.62 * line);
    n += across * line * 0.3;`;
  const plaster = k.skin('Plaster', { rough: 0.62, code: painted(1.5) });
  both('bay', plaster, pierced([-3, 3], [1.44, 5.08], { a: 0, b: ROW, r: 0.88 }, (x, z) => [x, TOP, z], { fine: 0.34, round: 9 }), '#cfcfca');
  const white = k.skin('Plaster', { rough: 0.55, code: 'tint *= 0.92 + 0.16 * grains(uv, 0.5).g;' });
  const hole = ring(0.88, 30), box = { x: 1.12, z: 1.08, low: 4.16, top: 4.72 };
  both('bay', white, [
    // The edge of the opening, and the lit box above it.
    net(30, 1, (i, j) => [hole[i][0], j ? 4.16 : TOP, ROW + hole[i][1], i * 0.18, j * 0.29], i => [-hole[i][0] / 0.88, 0, -hole[i][1] / 0.88]),
    ...sheet([[ROW - box.z, box.low], [ROW - box.z, box.top], [ROW + box.z, box.top], [ROW + box.z, box.low]], lines(-box.x, box.x, 0.5)),
    ...[1, -1].map(s => net(4, 2, (i, j) => [s * box.x, box.low + ((box.top - box.low) * j) / 2, ROW + s * box.z * (i / 2 - 1), i * 0.5, j * 0.3], () => [-s, 0, 0])),
  ], '#e8ddd2');
  // Bevels at both sides of the ceiling, the gap for air and the strip by the Milky Way.
  const plates = k.skin('Plaster', { rough: 0.5, code: `float from = abs(fract(uv.x / 1.5 + 0.5) - 0.5) * 1.5; tint *= (0.94 + 0.12 * grains(uv, 0.6).g) * (1.0 - 0.6 * seam(from, 0.006));` });
  const black = k.skin('Plaster', { rough: 0.9, shine: 0.02 });
  both('bay', plates, [...sheet([[5.08, TOP], [5.47, 3.82], [5.5, 3.82], [5.5, 3.95], [WALL, 4.63]], xs, { crease: 10 }), ...sheet([[0.834, 4.09], [1.045, 4]], xs), ...sheet([[1.16, 3.99], [1.44, TOP]], xs)], '#c6c6c2');
  both('bay', black, sheet([[1.045, 4], [1.045, 4.3], [1.16, 4.3], [1.16, 3.99]], [-3, 0, 3]), '#55555a');
  // Folds of white tin, like cloth, and the lamps behind the glass.
  const folds = k.skin('Plaster', { rough: 0.45, code: `float f = uv.x / 0.055 + uv.y * 3.5 + grains(uv, 0.4).g * 2.0, w = sin(f * 6.2832), small = smoothstep(0.02, 0.06, point); n += across * w * 0.5 * (1.0 - small); tint *= 0.93 + 0.07 * cos(f * 6.2832);` });
  both('bay', folds, sheet([[0.52, 4.95], [0.586, 4.44], [0.834, 4.09]], lines(-3, 3, 0.5), { fine: 0.2 }), '#eceae0');
  k.add('bay', white, sheet([[-0.52, 4.95], [0.52, 4.95]], lines(-3, 3, 1)), '#f2f0e6');
  const lamp = k.skin('Glow', { rough: 1, glow: 100 });
  for (const z of [0.3, -0.3]) k.add('bay', lamp, [-2.25, -0.75, 0.75, 2.25].flatMap(x => tube(x - 0.6, x + 0.6, 4.86, z)), '#6f6d66');
  both('bay', lamp, [...tube(0.92, 2.1, 3.79, ROW, 0.014), ...tube(-2.1, -0.92, 3.79, ROW, 0.014), ...tube(-0.6, 0.6, 4.3, ROW - 0.95), ...tube(-0.6, 0.6, 4.3, ROW + 0.95)], '#eef3ff');
  // Over the track, one in every bay.
  both('bay', lamp, [...tube(0.9, 2.1, 4.1, 6.3, 0.013), ...tube(-2.1, -0.9, 4.1, 6.3, 0.013)], '#eef3ff');
  const iron = k.skin('Plaster', { rough: 0.5 });
  for (const s of [1, -1]) both('bay', white, [...block([Math.min(s * 0.9, s * 2.15), 3.825, ROW - 0.035], [Math.max(s * 0.9, s * 2.15), TOP, ROW + 0.035], { bare: 'y+' }), ...block([s * 2.13 - 0.03, 3.76, ROW - 0.03], [s * 2.13 + 0.03, 3.84, ROW + 0.03])], '#d8d8d4');

  // The Milky Way: plates of ribbed glass hung one behind another, lit from above.
  const glass = k.skin('Relief', {
    rough: 0.12, both: true, code: `
    float a = dice(floor(place.xz * vec2(4.55, 3.3)) + 0.5), rib = sin(uv.x * 420.0), small = smoothstep(0.002, 0.007, point);
    n += across * rib * 0.35 * (1.0 - small);
    float rim = smoothstep(0.84, 1.0, uv.y);
    glow = (0.5 + 0.22 * a + 0.1 * rib * (1.0 - small)) * mix(1.0, 2.2, rim) * (0.75 + 0.4 * uv.y);
    shade = 0.5;`,
  });
  for (let row = 0; row < 27; row++) {
    const x = -3 + ((row + 0.5) * 6) / 27, odd = row % 2;
    for (let n = 0; n < (odd ? 3 : 4); n++) {
      const z = (n - (odd ? 1 : 1.5)) * 0.3 + Math.sin(row * 5.1 + n * 2.3) * 0.02, drop = Math.sin(row * 3.7 + n * 1.9) * 0.025, sag = 0.05 * (1 - (z / 0.6) ** 2);
      k.add('bay', glass, net(3, 3, (i, j) => {
        const u = i / 1.5 - 1, v = j / 3, half = 0.165 * (v < 0.55 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.55) / 0.45) ** 2 * 0.86)));
        return [x + 0.045 * (1 - u * u) + v * 0.05, 4.68 - v * 0.36 + drop - sag, z + u * half, u * 0.16, v];
      }), '#d6d7b0');
    }
  }

  // Columns of cast glass: eight rounded sides with leaves in them, black bars between, eight tiers.
  const cast = k.skin('Relief', {
    rough: 0.12, shine: 0.1, pictures: { leaves: art('kosmonavtlar', 'leaves') }, code: `
    // Four panes of the picture, two rows: which of them, and turned about or not, is drawn anew for every pane.
    vec2 pane = vec2(0.208, 0.5), id = floor(vec2(uv.x / pane.x, place.y / pane.y)), at = vec2(uv.x / pane.x, place.y / pane.y) - id;
    id += floor(vPlace.xz);
    float flip = dice(id + 3.0) > 0.5 ? 1.0 : 0.0, a = dice(id + 2.0), small = smoothstep(0.004, 0.02, point);
    vec2 in_ = vec2(mix(at.x, 1.0 - at.x, flip), at.y), scale = vec2(0.25, 0.5) / pane, spot = (in_ + vec2(floor(a * 4.0), floor(dice(id + 5.0) * 2.0))) * vec2(0.25, 0.5);
    vec4 g = textureGrad(leaves, spot, dx * scale, dy * scale);
    vec2 lean = (g.xy * 2.0 - 1.0) * vec2(1.0 - 2.0 * flip, 1.0);
    n += (across * lean.x + up * lean.y) * 1.25;
    // Thick glass is darker; yellow-green where a lamp is near, blue-green in the shade.
    vec3 cold = vec3(0.072, 0.135, 0.115), warm = vec3(0.19, 0.215, 0.09);
    tint = mix(cold, warm, clamp(a * 0.5 + smoothstep(2.6, 4.0, place.y) * 0.7, 0.0, 1.0)) * (0.75 + 0.6 * g.a) * (0.75 + 0.5 * dice(id + 8.0));
    float from = min(at.y, 1.0 - at.y) * pane.y, line = smoothstep(0.011 + point, 0.006, from);
    tint *= 1.0 - 0.85 * line;
    rough += 0.3 * line;
    shade *= mix(g.z, 0.85, small);`,
  });
  const section = Array.from({ length: 33 }, (_, i): [number, number] => {
    const a = (i / 32) * Math.PI * 2, r = 0.25 + 0.022 * Math.sin(((i % 4) / 4) * Math.PI);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const stand = (g: THREE.BufferGeometry) => g.translate(0, 0, ROW);
  both('bay', cast, stand(column(section, [[0.06], [4.72]], { crease: 35, fine: 0.8 })), '#3b5a3c');
  both('bay', black, [stand(column(ring(0.285, 20), [[0], [0.065]], { crease: 30 })), stand(net(20, 1, (i, j) => { const [x, z] = ring(j ? 0.2 : 0.285, 20)[20 - i]; return [x, 0.065, z, x, z]; }, () => [0, 1, 0]))], '#121314');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; both('bay', iron, stand(column(ring(0.011, 5), [[0.06], [4.72]], { crease: 80, fine: 5 }).translate(Math.cos(a) * 0.254, 0, Math.sin(a) * 0.254)), '#0c0e0f'); }

  tracks(k, k.rooms[0], { z: TRACK, edge: EDGE, wall: WALL }, STEP);
  both('bay', plinth(k, k.rooms[0]), sheet([[WALL, FOOT], [WALL, BED]], xs), '#1c1c1e');
  const brown = k.skin('Stone', { rough: 0.4, code: 'float from = abs(fract(uv.x / 0.55) - 0.5) * 0.55; tint *= (0.85 + 0.3 * grains(uv, 0.7).g) * (1.0 - 0.5 * seam(0.275 - from, 0.004));' });
  both('bay', brown, sheet([[WALL, 4.35], [WALL, RIBS]], xs), '#6b5a49');
  both('bay', black, sheet([[WALL, 4.63], [WALL + 0.25, 4.63], [WALL + 0.25, 4.35], [WALL, 4.35]], [-3, 0, 3]), '#0d0d0e');

  // The wall of glazed ribs, with openings for the medallions and the insets of steel.
  const ribs = k.skin('Stone', {
    rough: 0.1, shine: 0.05, more: ramp + TILE, code: `
    float y = place.y, k_ = y < 1.845 ? (${float(BAND[0])} - y) / ${RIB} : (y - ${float(BAND[1])}) / ${RIB}, side = sign(place.z);
    if (k_ < 0.0) {
      // The smooth band: a ledge above and below, flat tiles between.
      float from = min(y - ${float(BAND[0])}, ${float(BAND[1])} - y), on = place.x / 0.25, id = floor(on);
      tint = vec3(0.17, 0.44, 0.60) * (0.85 + 0.3 * dice(vec2(id, side))) * (1.0 - 0.5 * seam(min(fract(on), 1.0 - fract(on)) * 0.25, 0.003));
      float ledge = 1.0 - smoothstep(0.045, 0.055, from);
      n += up * sign(y - 1.845) * ledge * 0.7 + across * (dice(vec2(id, side + 4.0)) - 0.5) * 0.03;
      shade *= mix(1.0, 0.35, smoothstep(0.016, 0.0, abs(from - 0.05)));
      rough = 0.12;
    } else {
      float row = floor(k_), s = (k_ - row) * 2.0 - 1.0, id = row + (y < 1.845 ? 0.0 : 40.0) + side * 100.0, on = place.x / 0.31 + dice(vec2(id, 1.0)), tile = floor(on), in_ = fract(on);
      // Some tiles were mended with what was at hand.
      tint = sky(y + (dice(vec2(tile, id)) - 0.5) * 0.3);
      glazed(y < 1.845 ? -s : s, vec2(tile, id), min(in_, 1.0 - in_) * 0.31, up * sign(dot(up, vec3(0.0, 1.0, 0.0))), tint, n, rough, shade);
    }`,
  });
  const openings = [...MEDAL.at.map(x => ({ x, half: 2 })), ...INSET.at.map(x => ({ x, half: INSET.half }))].sort((a, b) => a.x - b.x), flat: Point[] = [[WALL, RIBS], [WALL, FOOT]];
  for (let i = 0; i <= openings.length; i++) {
    const [a, b] = [i ? openings[i - 1].x + openings[i - 1].half : -HALF, i < openings.length ? openings[i].x - openings[i].half : HALF];
    both('hall', ribs, sheet(flat, lines(a, b, 0.75), { fine: 0.42 }));
  }
  const dark = k.skin('Stone', { rough: 0.45, code: 'tint *= 0.8 + 0.5 * grains(uv, 0.9).g;' });
  const board = k.skin('Plaster', { rough: 0.42, pictures: { medals: art('kosmonavtlar', 'medals', '#3d261d') }, code: 'tint = texture2D(medals, uv).rgb;' });
  const bow = k.skin('Stone', {
    rough: 0.1, shine: 0.05, more: TILE, code: `
    // uv.x runs along the arc in metres, uv.y from -1 to 1 across the rib.
    float on = uv.x / 0.24, tile = floor(on), in_ = fract(on);
    glazed(0.0, vec2(tile, floor(place.x) + tint.r * 31.0), min(in_, 1.0 - in_) * 0.24, up, tint, n, rough, shade);
    shade *= mix(0.25, 1.0, 1.0 - smoothstep(0.7, 1.0, abs(uv.y)));`,
  });
  for (const x of MEDAL.at) for (const s of [1, -1]) {
    const on = (shapes: THREE.BufferGeometry[], out: [number, number, number] | null = [0, 0, -1]) => { const set = (out ? toward(shapes, out) : shapes); return (s > 0 ? set : across(set)).map(g => g.translate(x, 0, 0)); };
    k.add('hall', ribs, on([pierced([-2, 2], [FOOT, RIBS], { a: 0, b: MEDAL.y, r: MEDAL.hole }, (a, b) => [a, b, WALL], { fine: 0.4, round: 12 })]));
    // A dark niche, and before it a disc on which the picture is.
    const rim = (r0: number, r1: number, z0: number, z1: number, n = 48) => { const c = ring(1, n); return net(n, 1, (i, j) => { const r = j ? r1 : r0; return [c[i][0] * r, MEDAL.y + c[i][1] * r, j ? z1 : z0, (i / n) * 8, j]; }); };
    k.add('hall', dark, [...on([rim(MEDAL.hole, 0.9, WALL + 0.14, WALL + 0.14)]), ...on([inward(rim(MEDAL.hole, MEDAL.hole, WALL, WALL + 0.14), true)], null)], '#1a1210');
    k.add('hall', dark, on([inward(rim(MEDAL.disc, MEDAL.disc, WALL + 0.14, WALL - 0.17), false)], null), '#241712');
    // Which of the twelve: first the wall to Beruniy from the east, then the other; seen from the hall the picture is not turned about.
    const which = MEDAL.at.indexOf(x) + (s > 0 ? 6 : 0), cell = [which % 4, 2 - Math.floor(which / 4)];
    k.add('hall', board, on([net(40, 3, (i, j) => { const [a, b] = ring((MEDAL.disc * j) / 3, 40)[i]; return [a, MEDAL.y + b, WALL - 0.17, (cell[0] + 0.5 - (a / MEDAL.disc) * 0.497 * s) / 4, (cell[1] + 0.5 + (b / MEDAL.disc) * 0.497) / 3]; }, () => [0, 0, -1])]));
    // Two fans of ribs, blue over it and white under it, their ends cut aslant.
    const tones = { up: ['#1a22a8', '#2a3cc0', '#2f5fd0', '#3f86d8', '#58a8e0'], down: ['#e6e2d6', '#c8dbe0', '#8cc4dc', '#4f9fd2', '#2f78c4'] };
    for (const [half, way] of [['up', 1], ['down', -1]] as const) tones[half].forEach((css, r) => {
      const wide = (MEDAL.out - MEDAL.hole - 0.015) / 5, from = MEDAL.hole + 0.015 + r * wide, tip = (9.5 + (r + 0.5) * 2.2) * (Math.PI / 180), n = 18;
      k.add('hall', bow, on([net(n, 3, (i, j) => {
        const a = way * (tip + ((Math.PI - tip * 2) * i) / n), v = (j / 3) * 2 - 1, at = from + ((v * way * -1 + 1) / 2) * wide, out = Math.sqrt(1 - v * v * 0.92) * 0.062;
        return [Math.cos(a) * at, MEDAL.y + Math.sin(a) * at, WALL - 0.03 - out, ((Math.PI - tip * 2) * i * at) / n, v];
      })]), css);
    });
  }
  // Insets of steel: five cups one over another.
  const steel = k.skin('Metal', { rough: 0.5, metal: 0.55, code: 'vec4 g = grains(uv, 0.7); tint *= 0.86 + 0.24 * g.g; n += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.03;' });
  for (const x of INSET.at) for (const s of [1, -1]) {
    const on = (shapes: THREE.BufferGeometry[], out: [number, number, number] | null = [0, 0, -1]) => { const set = (out ? toward(shapes, out) : shapes); return (s > 0 ? set : across(set)).map(g => g.translate(x, 0, 0)); }, high = (RIBS - FOOT) / 5;
    k.add('hall', dark, on([...sheet([[WALL + 0.1, RIBS], [WALL + 0.1, FOOT]], [-0.5, 0, 0.5], { fine: 1 })]), '#2a2522');
    for (const e of [1, -1]) k.add('hall', steel, on(block([e * 0.48 - 0.02, FOOT, WALL - 0.04], [e * 0.48 + 0.02, RIBS, WALL + 0.1], { fine: 1, bare: 'z+y-y+' }), null), '#8a8680');
    for (let n = 0; n < 5; n++) {
      const y = FOOT + (n + 0.5) * high, N = 20;
      // A plate like a cushion, its corners bent back; steps go down to the bottom of the cup.
      const circle = ring(1, N), square = (i: number) => { const [a, b] = circle[i], m = Math.max(Math.abs(a), Math.abs(b)); return [(a / m) * 0.45, (b / m) * (high / 2 - 0.012)]; };
      k.add('hall', steel, on([net(N, 3, (i, j) => { const t = j / 3, [a, b] = circle[i], [p, q] = square(i), u = a * 0.3 * t + p * (1 - t), v = b * 0.3 * t + q * (1 - t), bend = (Math.abs(u) / 0.45) ** 2 * (Math.abs(v) / 0.43) ** 2; return [u, y + v, WALL - 0.1 + bend * 0.09, u, v]; })]), '#a8a49d');
      [0.3, 0.27, 0.24, 0.21].forEach((r, i) => k.add('hall', steel, [...on([inward(net(N, 1, (a, j) => [circle[a][0] * r, y + circle[a][1] * r, WALL - 0.1 + (i + j) * 0.03, a * 0.05, j * 0.03]), true, y)], null), ...on([net(N, 1, (a, j) => { const q = j ? r - 0.03 : r; return [circle[a][0] * q, y + circle[a][1] * q, WALL - 0.07 + i * 0.03, circle[a][0] * q, circle[a][1] * q]; })])], i % 2 ? '#8f8b84' : '#9b978f'));
      k.add('hall', steel, on([net(N, 2, (i, j) => { const r = 0.18 * (1 - j / 2); return [circle[i][0] * r, y + circle[i][1] * r, WALL + 0.02, circle[i][0] * r, circle[i][1] * r]; })]), '#b5b1aa');
    }
  }

  // The name, thin letters of bronze far apart on the smooth band: twice on each wall.
  const bronze = k.skin('Metal', { rough: 0.45, metal: 0.6 }), name = words('КОСМОНАВТЛАР', { high: 0.215, thick: 0.02, deep: 0.02, pitch: 0.535, serif: 0.05 });
  for (const s of [1, -1]) for (const x of [39, -33.05]) k.add('hall', bronze, name.shape.clone().rotateY(s > 0 ? Math.PI : 0).translate(x, 1.738, s * (WALL - 0.012)), '#3a2c20');

  // The upper halls: pillars of dark mirrors under white beams, light falls through a net of bent tin; a blue sphere over the stairs.
  for (const [end, exits] of [[1, [3]], [-1, [1, 2]]] as [1 | -1, number[]][]) {
    const upper = finish(k, k.rooms[0], {
      end, half: HALF, stairs: 2.9, top: TOP, wall: WALL, track: TRACK, exits, looks: {},
      floor: 4.8, long: 31.2, wide: 8.6, high: 3.25,
    }, {
      // A globe of the sky hangs there.
      line: false,
      stone: room => k.skin('Stone', { rough: 0.34, code: slabs({ size: [0.62, 0.3], shift: 0.5, kind: 'limestone', drawn: 0.55, seam: 0.0025, dark: 0.75, vary: 0.035 }) + 'tint *= vec3(1.16, 1.15, 1.12);' }, room),
      // Black granite, and in every bay a field of pale stone.
      floor: room => k.skin('Stone', {
        rough: 0.15, mirror: true, code: `
        float bay_ = 5.2, x = mod(abs(place.x) - ${float(HALF + 5.6)}, bay_) - bay_ * 0.5, z = abs(place.z) < 3.6 ? place.z : abs(place.z) - 6.3;
        vec2 half_ = abs(place.z) < 3.6 ? vec2(1.55, 2.4) : vec2(1.55, 1.3);
        vec2 deep = half_ - abs(vec2(x, z));
        float inside = smoothstep(-point, point, min(deep.x, deep.y));
        vec2 size = inside > 0.5 ? vec2(0.62, 0.8) : vec2(0.45, 0.9), cell = vec2(place.x / size.x, place.z / size.y + floor(place.x / size.x) * 0.5), id = floor(cell), at = (cell - id) * size, from = min(at, size - at);
        float speck = granite(quarry(at, id));
        tint = mix(vec3(0.055, 0.056, 0.06) * speck, vec3(0.42, 0.38, 0.32) * mix(speck, 1.0, 0.6), inside) * (0.9 + 0.2 * dice(id));
        n += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 2.0) - 0.5) * 0.004;
        float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
        tint *= 1.0 - 0.45 * line;
        rough = mix(0.14, 0.2, grains(place.xz, 0.23).g);
        gloss *= 1.0 - line;`,
      }, room),
      more: (put_, room, { x0, y }) => {
        const wood = k.skin('Stone', { rough: 0.35 }, room);
        void wood;
        // The sphere: night sky of glaze.
        const night = k.skin('Stone', { rough: 0.12, shine: 0.06, code: `vec4 g = grains(uv, 0.9), f = grains(uv, 3.1); float star = smoothstep(0.93, 1.0, f.r) * step(0.55, g.g), glow_ = smoothstep(0.35, 0.0, length(uv - vec2(-0.28, 0.2))); tint = mix(vec3(0.012, 0.03, 0.16), vec3(0.06, 0.16, 0.42), g.g * 0.8) + vec3(0.75, 0.82, 0.95) * (star * 0.9 + glow_ * glow_ * 0.9 + smoothstep(0.62, 0.9, g.b) * 0.12); n += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.12;` }, room);
        const r = 0.62, round = ring(1, 36);
        put_(night, toward(net(36, 9, (i, j) => { const a = (j / 9) * 1.35, [c, d] = round[i], q = Math.sin(a) * r; return [x0 + 0.02 + Math.cos(a) * r * 0.62, y + 1.72 + d * q, c * q, c * q, d * q]; }), [1, 0, 0]));
        // Dark ribs of tin along the foot of the walls.
        const ribbed = k.skin('Metal', { rough: 0.45, metal: 0.5, code: 'float w = sin(uv.x * 6.2832 / 0.05), small = smoothstep(0.008, 0.03, point); n += across * w * 0.6 * (1.0 - small); tint *= 0.75 + 0.25 * w * (1.0 - small);' }, room);
        for (const s of [1, -1]) for (const [a, b] of end > 0 ? [[x0 + 0.1, x0 + 31]] : s < 0 ? [[x0 + 0.1, x0 + 11.8], [x0 + 17.8, x0 + 31]] : [[x0 + 0.1, x0 + 25.8]]) put_(ribbed, toward(net(Math.ceil((b - a) / 0.8), 1, (i, j) => { const x = a + ((b - a) * i) / Math.ceil((b - a) / 0.8); return [x, y + j * 0.72, s * 8.56, x, j * 0.72]; }), [0, 0, -s]), '#3b332b');
        if (end > 0) return;
        // The wall of honour.
        const names = k.skin('Stone', { rough: 0.24, pictures: { honour: art('kosmonavtlar', 'honour') }, code: `vec2 spot = vec2(uv.x / 5.6, uv.y / 2.3); vec4 h = texture2D(honour, spot); float metal_ = smoothstep(0.35, 0.65, h.a); vec2 cell = uv / vec2(0.93, 0.575), id = floor(cell), at = (cell - id) * vec2(0.93, 0.575), from = min(at, vec2(0.93, 0.575) - at); tint = mix(vec3(0.05, 0.05, 0.056) * granite(quarry(at, id)) * (1.0 - 0.5 * max(seam(from.x, 0.002), seam(from.y, 0.002))), vec3(0.62, 0.42, 0.16), metal_); metal = metal_ * 0.8; rough = mix(0.2, 0.34, metal_); vec2 lean = h.xy * 2.0 - 1.0; n += (across * lean.x + up * lean.y) * 0.9;` }, room);
        // Read from the middle of the hall: letters run to the left along x at this end before it is turned over.
        put_(names, toward(net(14, 5, (i, j) => [x0 + 12 + (i / 14) * 5.6, y + 0.35 + (j / 5) * 2.3, -8.55, (1 - i / 14) * 5.6, (j / 5) * 2.3]), [0, 0, 1]));
        put_(black, block([x0 + 11.95, y + 0.3, -8.6], [x0 + 17.65, y + 2.7, -8.56], { bare: 'z-', fine: 1 }), '#1a1a1b');
      },
    });
    const { room } = upper;
    beams(k, upper, end, {
      looks: {
        beam: k.skin('Plaster', { rough: 0.55, code: 'tint *= 0.95 + 0.1 * grains(uv, 0.5).g;' }, room),
        pillar: k.skin('Metal', { rough: 0.07, metal: 1, code: 'tint = vec3(0.42, 0.34, 0.26) * (0.92 + 0.16 * grains(uv, 0.3).g); n += (across * (grains(uv, 0.25).g - 0.5)) * 0.02; float from = abs(fract(uv.x / 0.28) - 0.5) * 0.28; tint *= 1.0 - 0.7 * seam(0.14 - from, 0.006);' }, room),
        foot: k.skin('Metal', { rough: 0.4, metal: 0.8 }, room),
        // Bands of tin stood on edge, every second one waving the other way, so that they meet and part: lamps shine through between them.
        sky: k.skin('Glow', {
          rough: 0.6, glow: 0.62, more: `
          // How many bands lie before this place, across them; and how near the next one is, metres.
          float bands(vec2 at, out float near) {
            float row = at.y / 0.2, i = floor(row), middle = i + 0.5 + sin(at.x * 6.2832 / 0.46) * 0.47 * (mod(i, 2.0) * 2.0 - 1.0);
            near = abs(row - middle) * 0.2;
            return i + step(middle, row);
          }`, code: `
          vec3 ray = normalize(vPlace - cameraPosition);
          vec2 slip = ray.xz / max(0.1, ray.y) * 0.12;
          float near, all_, first_ = bands(place.xz, near), edge_ = smoothstep(0.006 + point, 0.004, near), t0 = 0.0, t1 = 0.0, hit = 0.0, small = smoothstep(0.02, 0.08, point);
          for (int i = 1; i <= 12; i++) { t1 = float(i) / 12.0; if (bands(place.xz + slip * t1, all_) != first_) { hit = 1.0; break; } t0 = t1; }
          for (int i = 0; i < 4; i++) { float m = (t0 + t1) * 0.5; if (bands(place.xz + slip * m, all_) != first_) t1 = m; else t0 = m; }
          // The bands are lit from above and dark at their lower edge.
          vec3 tin = vec3(0.50, 0.43, 0.31) * mix(0.3, 1.9, t1 * t1);
          vec3 open_ = mix(vec3(1.3, 1.25, 1.14), tin, hit);
          tint = mix(mix(open_, vec3(0.16, 0.14, 0.11), edge_), vec3(0.74, 0.68, 0.56), small) * (0.75 + 0.5 * grains(place.xz, 0.17).g);
          glow = 0.9;`,
        }, room),
      },
    });
  }
  for (const [x, z] of [[-34.4, -2.45], [-16.4, 2.45], [13.6, -2.45], [31.6, 2.45]]) bench(k, k.rooms[0], x, z);
  for (const x of [-30, 30]) hang(k, x, { y: 2.75, top: 4, high: 0.48 });
  // Beside an inset, as on the photograph.
  for (const s of [1, -1] as const) for (const x of [-28.5, 19.5]) notice(k, x, s, { wall: WALL - 0.05 });
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, 0.5);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
