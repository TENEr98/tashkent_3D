import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { bench, BED, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, framed, lines, net, pierced, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice, stand as board } from '../../../engine/metro/signs.ts';
import { blocks, slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { ROUND, SHAFT, TREE, tree } from './gafur-gulom-art.ts';

// G'afur G'ulom, 1989: columns of green glaze that open like reeds into flowers, a ceiling of square coffers with round bowls of light, trees
// of ceramic squares on the walls. Architects A. Tabibov and F. Muzaffarov, ceramics by S. Sultanmuratov. Measured from a photograph along
// the platform; the step of the columns, 6 m, is the scale.

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
const [EDGE, ROW, WALL, TRACK, TOP] = [5, 2.95, 8.4, 6.45, 5];
/** Shaft: radius and height; where the bell begins and how wide it opens. */
const [THICK, CUBES, BELL, RIM] = [0.3, 3.34, 3.68, 0.69];
/** A bay reaches from here to there, so that no coffer is cut; coffers: half a beam, cells along the hall, and their rows across it. */
const [FROM, BEAM] = [-2.2, 0.6], ALONG = [-1.4, 1.4, 3];
/** How much higher than the beams the ribs of the coffers lie. */
const LIFT = 0.1;
const CELL = { long: 1.6, rib: 0.07, deep: 0.1, slope: 0.055, r: 0.5 };

export default function gafurGulom(k: StationKit) {
  const room = k.room([-HALF, BED, -WALL], [HALF, TOP, WALL], { step: STEP, heart: [3, 1.8, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(FROM, FROM + STEP, 0.75, [0]);

  // The floor lies in stripes along the hall: rose granite, black, grey-green, rose, grey.
  const floor = k.skin('Stone', {
    rough: 0.15, mirror: true, code: `
    float z = abs(place.z), black = step(1.18, z) * step(z, 1.54), rose = 1.0 - step(1.18, z) + step(2.37, z) * step(z, 3.43), band = z < 1.18 ? 0.0 : z < 1.54 ? 1.18 : z < 2.37 ? 1.54 : z < 3.43 ? 2.37 : z < 4.5 ? 3.43 : 4.5, wide = z < 1.54 && z > 1.18 ? 0.36 : z < 2.37 && z > 1.54 ? 0.83 : z > 4.5 ? 0.5 : 0.53;
    float side = z < 1.18 ? place.z + 1.18 : z - band, long_ = rose > 0.5 ? 0.31 : 0.62, w = z < 1.18 ? 0.59 : wide, row = floor(side / w);
    vec2 cell = vec2(place.x / long_ + row * 0.5, side / w), id = vec2(floor(cell.x), row + band * 10.0 + sign(place.z) * 50.0), at = vec2(fract(cell.x) * long_, side - row * w), from = min(at, vec2(long_, w) - at);
    vec3 stone = black > 0.5 ? vec3(0.030, 0.036, 0.042) : rose > 0.5 ? mix(vec3(0.34, 0.215, 0.155), vec3(0.41, 0.285, 0.215), dice(id)) : mix(vec3(0.27, 0.30, 0.265), vec3(0.37, 0.385, 0.345), dice(id));
    tint = stone * mix(1.0, granite(quarry(at, id)), black > 0.5 ? 1.0 : 0.85) * (0.9 + 0.2 * dice(id + 3.0));
    rough = mix(0.07, 0.13, grains(place.xz, 0.19).g) + (z > 4.5 ? 0.15 : 0.0);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    float line = max(seam(from.x, 0.0025), seam(from.y, 0.0025)), yellow = smoothstep(4.4 - point, 4.4 + point, z) * (1.0 - smoothstep(4.49 - point, 4.49 + point, z));
    tint *= 1.0 - 0.45 * line;
    tint = mix(tint, vec3(0.80, 0.55, 0.03) * (0.82 + 0.3 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });
  const fx = lines(FROM, FROM + STEP, 0.9, [-0.8, -0.38, 0, 0.38, 0.8]), fz = lines(EDGE, -EDGE, 0.9, [3.75, 3.33, 2.95, 2.57, 2.15, -2.15, -2.57, -2.95, -3.33, -3.75]);
  k.add('bay', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));

  // The ceiling: beams over the columns along and across, between them square coffers that narrow upwards to a plate with a round bowl in it.
  const white = k.skin('Plaster', { rough: 0.7, code: 'tint *= 0.95 + 0.09 * grains(uv, 0.35).g;' });
  const lamp = k.skin('Glow', { rough: 0.8, glow: 4.2, code: 'float up_ = smoothstep(5.2, 5.44, place.y); tint *= vec3(0.97, 0.985, 1.0); glow = mix(1.3, 3.2, up_) * (0.9 + 0.12 * sin(floor(place.x / 1.6) * 3.1 + floor(place.z / 1.27) * 1.7));' });
  const middle = [-1.8, -0.6, 0.6, 1.8], aisle = [4.11, 5.34, 6.565, 7.79], cells = [...middle.map(z => ({ z, wide: 1.2 })), ...aisle.flatMap(z => [{ z, wide: 1.225 }, { z: -z, wide: 1.225 }])];
  const holes = ALONG.flatMap(x => cells.map(({ z, wide }) => ({ a: [x - CELL.long / 2 + CELL.rib, x + CELL.long / 2 - CELL.rib] as [number, number], b: [z - wide / 2 + CELL.rib, z + wide / 2 - CELL.rib] as [number, number] })));
  // The beams hang a little lower than the ribs of the coffers between them.
  const fields = [[-2.4, 2.4], [3.5, WALL], [-WALL, -3.5]].flatMap(b => [[FROM, -BEAM], [BEAM, FROM + STEP]].map(a => ({ a: a as [number, number], b: b as [number, number] })));
  k.add('bay', white, toward(framed([FROM, FROM + STEP], [-WALL, WALL], fields, (x, z) => [x, TOP, z], 0.8), [0, -1, 0]), '#d3d1ca');
  for (const { a, b } of fields) {
    k.add('bay', white, toward(framed(a, b, holes.filter(h => h.a[0] > a[0] - 0.01 && h.a[1] < a[1] + 0.01 && h.b[0] > b[0] - 0.01 && h.b[1] < b[1] + 0.01), (x, z) => [x, TOP + LIFT, z], 0.8), [0, -1, 0]), '#d3d1ca');
    const along = lines(a[0], a[1], 0.8), over = lines(b[0], b[1], 0.8), edge = Math.abs(a[0]) < 1 ? a[0] : a[1];
    k.add('bay', white, toward(net(over.length - 1, 1, (i, j) => [edge, TOP + j * LIFT, over[i], over[i], j * LIFT]), [edge > 0 ? 1 : -1, 0, 0]), '#d3d1ca');
    for (const [z, to] of [[b[0], 1], [b[1], -1]]) if (Math.abs(z) < WALL - 0.01) k.add('bay', white, toward(net(along.length - 1, 1, (i, j) => [along[i], TOP + j * LIFT, z, along[i], j * LIFT]), [0, 0, to]), '#d3d1ca');
  }
  for (const x of ALONG) for (const { z, wide } of cells) {
    const [a, b] = [CELL.long / 2 - CELL.rib, wide / 2 - CELL.rib], [c, d] = [a - CELL.slope, b - CELL.slope], low = TOP + LIFT, high = low + CELL.deep, r = Math.min(CELL.r, d - 0.01), bright = Math.abs(z) < 2 || (Math.abs(z) < 4.2 && x === 1.4), n = bright ? 24 : 16;
    // Four sloping sides, the plate, the bowl.
    for (const [p, q, u, v] of [[[-a, -b], [a, -b], [-c, -d], [c, -d]], [[a, b], [-a, b], [c, d], [-c, d]], [[a, -b], [a, b], [c, -d], [c, d]], [[-a, b], [-a, -b], [-c, d], [-c, -d]]]) k.add('bay', white, toward(net(1, 1, (i, j) => { const e = j ? (i ? v : u) : (i ? q : p); return [x + e[0], j ? high : low, z + e[1], i, j * 0.3]; }), [-(p[0] + q[0]), -0.6, -(p[1] + q[1])]), '#d3d1ca');
    k.add('bay', white, toward(pierced([x - c, x + c], [z - d, z + d], { a: x, b: z, r }, (s, t) => [s, high, t], { fine: 2, round: n / 4, few: true }), [0, -1, 0]), '#d3d1ca');
    const edge = ring(1, n);
    k.add('bay', bright ? lamp : white, [...toward(net(n, 1, (i, j) => { const q = r * (j ? 0.9 : 1.06); return [x + edge[i][0] * q, high + (j ? 0.24 : 0.002), z + edge[i][1] * q, edge[i][0] * q, edge[i][1] * q]; }), [0, -1, 0]), new THREE.CircleGeometry(r * 0.9, n).rotateX(Math.PI / 2).translate(x, high + 0.24, z)], bright ? '#fbfcff' : '#cfcdc6');
  }

  // Columns. The shaft is laid of long tiles, eight pairs that meet in a ridge and eight flat ones that lie deeper; each is stamped and glazed.
  const glaze = (r: number, high: string) => `
    vec2 size = vec2(${(1 / ROUND).toFixed(5)}, ${(1 / SHAFT.high).toFixed(5)}), at = uv * size;
    vec4 g = textureGrad(shaft, at, dx * size, dy * size);
    vec2 slope = g.xy * 2.0 - 1.0;
    n += (across * slope.x + up * slope.y) * 1.15;
    float raised = smoothstep(0.42, 0.95, g.a), joint = 1.0 - smoothstep(0.06, 0.34, g.a), own_ = dice(floor(place.xz / 3.0)) * 17.0, cloud = grains(uv * vec2(1.0, 0.4) + own_, 0.55).g, blue = grains(uv + own_ * 1.7, 0.33).g;
    vec3 deep_ = mix(vec3(0.026, 0.050, 0.040), vec3(0.036, 0.046, 0.060), smoothstep(0.4, 0.75, blue)), pale = mix(vec3(0.115, 0.215, 0.172), vec3(0.19, 0.25, 0.25), smoothstep(0.3, 0.7, blue));
    tint = mix(deep_, pale, clamp(0.16 + raised * 0.62 + smoothstep(0.42, 0.8, cloud) * 0.42, 0.0, 1.0));
    tint = mix(tint, vec3(0.022, 0.021, 0.019), joint); shade *= 1.0 - 0.35 * joint;
    gloss *= 1.0 - joint * 0.9;
    rough = ${r.toFixed(2)} + 0.1 * cloud + ${high};`;
  const shaft = k.skin('Stone', { rough: 0.16, shine: 0.05, pictures: { shaft: art('gafur-gulom', 'shaft') }, code: glaze(0.13, '0.0') });
  const section: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 2, at = (deg: number, r: number): [number, number] => { const a = turn + (deg * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };
    section.push(at(-15, THICK + 0.012), at(0, THICK + 0.03), at(15, THICK + 0.012), at(15, THICK - 0.003), at(30, THICK - 0.003));
  }
  section.push(section[0]);
  const stand = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(g => g.translate(0, 0, ROW));
  both('bay', shaft, stand(column(section, [[0.07], [CUBES + 0.05]], { crease: 15, fine: 0.7 })));
  const black = k.skin('Stone', { rough: 0.25, code: slabs({ size: [0.5, 0.5], kind: 'granite', drawn: 0.6, seam: 0.002 }) });
  both('bay', black, stand(column(ring(THICK - 0.03, 16), [[0], [0.08]], { crease: 30, fine: 1 })), '#171716');
  // Three rows of cubes, a corner of each towards us, every row between the ones of the row below.
  const plain = k.skin('Stone', { rough: 0.24, shine: 0.045, code: 'float c = grains(uv, 0.9).g, b = grains(place.xz + place.y, 0.6).g; n += across * (grains(uv, 0.07).g - 0.5) * 0.35 * (1.0 - smoothstep(0.002, 0.008, point)); tint *= mix(vec3(0.034, 0.066, 0.052), vec3(0.14, 0.235, 0.19), smoothstep(0.3, 0.85, c)) * mix(vec3(1.0), vec3(0.95, 0.95, 1.2), smoothstep(0.5, 0.75, b)); rough += 0.08 * c;' });
  const cubes = [0, 1, 2].flatMap(row => Array.from({ length: 12 }, (_, i) => {
    const a = ((i + (row % 2 ? 0.5 : 0)) / 12) * Math.PI * 2, p = (deg: number, r: number): [number, number] => { const t = a + (deg * Math.PI) / 180; return [Math.cos(t) * r, Math.sin(t) * r]; }, [u, v, w] = [p(-15.5, THICK - 0.01), p(0, THICK + 0.085), p(15.5, THICK - 0.01)], y0 = CUBES + row * 0.115, y1 = y0 + 0.125;
    const side = (s: number[], t: number[]) => net(1, 1, (q, j) => { const e = q ? t : s; return [e[0], j ? y1 : y0, e[1], q * 0.12 + i * 0.3, j * 0.12 + row * 0.2]; }, () => [s[0] + t[0], 0, s[1] + t[1]].map(c => c / 0.68) as [number, number, number]), cap = (y: number, up: number) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([u[0], y, u[1], v[0], y, v[1], w[0], y, w[1]], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, up, 0, 0, up, 0, 0, up, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, i * 0.3, 0.1, i * 0.3, 0.2, i * 0.3], 2)).setIndex([0, 1, 2]); return facing(g); };
    return [facing(side(u, v)), facing(side(v, w)), cap(y0, -1), cap(y1, 1)];
  })).flat();
  both('bay', plain, stand(cubes));
  // The bell: twelve broad petals with pipes between them, pale where the glaze ran thin.
  const bell = k.skin('Stone', {
    rough: 0.17, shine: 0.05, code: `
    float f = uv.x / ${((2 * Math.PI * THICK) / 12).toFixed(5)}, d = abs(fract(f) - 0.5) * 2.0, pipes = smoothstep(0.42, 0.46, d), s = (d - 0.42) * 7.6, step_ = fract(s), small = smoothstep(0.006, 0.02, point);
    n += across * (sin(step_ * 6.2832) * 0.55 * pipes * (1.0 - small) * sign(fract(f) - 0.5));
    shade *= 1.0 - 0.4 * pipes * (1.0 - small) * smoothstep(0.55, 0.95, step_) - 0.2 * pipes * small;
    float high = smoothstep(3.7, 4.85, place.y), c = grains(uv * vec2(2.0, 0.35) + 3.1, 0.7).g;
    tint *= mix(mix(vec3(0.036, 0.064, 0.052), vec3(0.15, 0.22, 0.185), c), mix(vec3(0.11, 0.155, 0.125), vec3(0.42, 0.44, 0.36), c), high) * mix(1.0, 0.5, pipes * (1.0 - c));`,
  });
  const petals: [number, number][] = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 0.985 : 1; return [Math.cos(a) * THICK * r, Math.sin(a) * THICK * r]; });
  both('bay', bell, stand(column(petals, [[BELL, 1.06], [3.97, 1.09], [4.25, 1.22], [4.48, 1.5], [4.68, 1.92], [4.84, RIM / THICK], [4.865, RIM / THICK]], { crease: 12, fine: 0.5 })));
  // The collar of the ceiling it stands in.
  both('bay', white, stand([column(ring(0.79, 32), [[4.86], [TOP]], { crease: 30, fine: 1 }), ...toward(net(32, 1, (i, j) => { const [a, b] = ring(1, 32)[i], r = j ? 0.79 : RIM - 0.03; return [a * r, 4.86, b * r, a * r, b * r]; }, () => [0, -1, 0]), [0, -1, 0])]), '#d6d4cd');

  // Walls: blocks of marble, ochre, grey-green and cream; dark red granite down to the track.
  const marble = k.skin('Stone', { rough: 0.24, shine: 0.045, code: blocks({ high: 0.3, short: 0.44, pair: 1.3, tones: ['0.47, 0.44, 0.36', '0.42, 0.43, 0.38', '0.49, 0.40, 0.27'], drawn: 0.7, vary: 0.08 }) });
  const red = k.skin('Stone', { rough: 0.2, code: slabs({ size: [0.9, 0.62], shift: 0.5, kind: 'granite', drawn: 0.8, seam: 0.003 }) });
  both('bay', marble, sheet([[WALL, TOP + LIFT], [WALL, -0.06]], xs, { fine: 0.6 }));
  both('bay', red, sheet([[WALL - 0.03, -0.02], [WALL - 0.03, BED]], xs), '#4a2c28');
  both('bay', red, toward(sheet([[WALL - 0.03, -0.02], [WALL, -0.02]], xs), [0, 1, 0]), '#4a2c28');
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, STEP);
  // Its bay begins elsewhere: what is missing at one end, and the track under the whole hall.
  k.add('hall', white, toward(sheet([[-WALL, TOP], [WALL, TOP]], [-HALF, -HALF + 0.85], { fine: 0.8 }), [0, -1, 0]), '#d3d1ca');
  both('hall', marble, sheet([[WALL, TOP], [WALL, -0.06]], [-HALF, -HALF + 0.85], { fine: 0.6 }));
  both('hall', red, sheet([[WALL - 0.03, -0.02], [WALL - 0.03, BED]], [-HALF, -HALF + 0.85]), '#4a2c28');
  k.add('hall', floor, net(1, 8, (i, j) => [-HALF + i * 0.85, 0, EDGE - (j / 8) * EDGE * 2, -HALF + i * 0.85, EDGE - (j / 8) * EDGE * 2], () => [0, 1, 0]));

  // The trees: blocks of many depths, glazed by one picture that goes over all of them.
  const ceramics = k.skin('Stone', { rough: 0.22, shine: 0.05, pictures: { trees: art('gafur-gulom', 'trees', '#5a5c6c') }, code: `vec3 p = textureGrad(trees, uv, dx, dy).rgb, w = vec3(0.3, 0.6, 0.1); vec2 e = vec2(0.0011, 0.0032);
      // What is drawn is raised too: light plays on its edges.
      float h = sqrt(dot(p, w)), hx = sqrt(dot(textureGrad(trees, uv + vec2(e.x, 0.0), dx, dy).rgb, w)), hy = sqrt(dot(textureGrad(trees, uv + vec2(0.0, e.y), dx, dy).rgb, w));
      n += (across * (h - hx) + up * (h - hy)) * 1.7;
      vec4 g = grains(place.xy, 0.8), f = grains(place.xy, 3.1);
      tint *= mix(p, h * h * vec3(1.06, 0.98, 0.88), 0.4) * (0.5 + 0.55 * g.g + 0.25 * f.a);
      rough += 0.25 * g.g;` });
  const trees = [-40.5, -10.5, 19.5].flatMap((x, i) => [1, -1].map((s, j) => ({ x: x + j * 0.6, s, which: (i * 2 + j) % TREE.count })));
  for (const { x, s, which } of trees) {
    const u = (px: number) => (which + 0.5 + px / TREE.wide) / TREE.count;
    for (const { x: a, y, s: size, deep } of tree(which)) {
      // Seen from the platform x grows to the left on one wall and to the right on the other.
      const to = (px: number) => x - s * px, [x0, x1] = [Math.min(to(a), to(a + size)), Math.max(to(a), to(a + size))], y0 = y - 0.1, parts = block([x0, y0, WALL - deep], [x1, y0 + size, WALL], { bare: y > 1.5 ? 'z+y+' : 'z+y-', fine: 9 }), side = s > 0 ? parts : across(parts);
      for (const g of side) { const p = g.getAttribute('position'), t = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) t.setXY(i, u((x - p.getX(i)) * s), (p.getY(i) + 0.1) / TREE.high); }
      k.add('hall', ceramics, side, '#ffffff');
    }
  }
  // The name on a ribbon of glaze that ends in a quill.
  const ribbon = k.skin('Stone', { rough: 0.16, shine: 0.05, pictures: { name: art('gafur-gulom', 'name', '#8fa0bd') }, code: 'tint *= texture2D(name, uv).rgb; n += across * sin(uv.x * 44.0) * 0.12;' }), bronze = k.skin('Metal', { rough: 0.45, metal: 0.5, thin: true }), text = words('ГАФУРА ГУЛЯМА', { high: 0.28, thick: 0.045, deep: 0.05, gap: 0.085, serif: 0.1 });
  for (const s of [1, -1] as const) for (const x of [-25.5, 4.5, 34.5]) {
    const to = (g: THREE.BufferGeometry) => g.rotateY(s > 0 ? Math.PI : 0).translate(x, 1.75, s * WALL);
    k.add('hall', ribbon, to(net(24, 1, (i, j) => { const t = i / 24, b = Math.sin(t * 6.2 + 0.4) * 0.035; return [(t - 0.5) * 4.7, (j - 0.5) * 0.5 + b, 0.05 + Math.sin(t * 12) * 0.018, t, j]; })));
    k.add('hall', bronze, to(text.shape.clone().translate(-0.25, -0.14, 0.075)), '#2c2a2c');
    k.add('hall', plain, to(net(2, 6, (i, j) => { const t = j / 6, w = 0.11 * Math.sin(Math.PI * (0.12 + t * 0.8)); return [2.05 + t * 0.28 + (i - 1) * w, -0.38 + t * 0.85, 0.1 + (i === 1 ? 0.05 : 0), i * 0.1, t]; })), '#ffffff');
    notice(k, x + 8, s, { wall: WALL });
  }

  for (const end of [1, -1] as const) {
    const upper = finish(k, room, { end, half: HALF, stairs: 2.5, top: TOP - 0.78, wall: WALL, track: TRACK, exits: end > 0 ? [2] : [1], looks: {}, floor: 5.7, long: 26, wide: 8.4, high: 3.3 }, {
      stone: r => k.skin('Stone', { rough: 0.24, code: blocks({ high: 0.3, short: 0.5, pair: 1.3, tones: ['0.44, 0.45, 0.45', '0.52, 0.53, 0.53', '0.38, 0.40, 0.42'], drawn: 0.9 }) }, r),
      floor: r => k.skin('Stone', { rough: 0.15, mirror: true, code: `float z = abs(place.z); vec3 css = z < 3.0 ? vec3(0.37, 0.24, 0.175) : z < 3.4 ? vec3(0.03, 0.036, 0.042) : vec3(0.31, 0.335, 0.3); tint = css;${slabs({ size: [0.6, 0.6], kind: 'granite', seam: 0.003, vary: 0.1 })}` }, r),
    });
    // Columns up here are clad in coloured tiles, blue, green and rust, as the one photograph shows.
    const many = k.skin('Stone', { rough: 0.16, shine: 0.05, code: `
      vec2 tile = vec2(0.118, 0.42); float col = floor(uv.x / tile.x), y = uv.y + mod(col, 3.0) * 0.14, row = floor(y / tile.y); vec2 id = vec2(mod(col, 24.0), row), at = vec2(mod(uv.x, tile.x), mod(y, tile.y)), from = min(at, tile - at);
      float q = dice(id), short_ = step(0.62, dice(id + 4.0)) * step(at.y, 0.13), c = grains(uv, 0.9).g;
      tint = q < 0.45 ? vec3(0.03, 0.11, 0.10) : q < 0.8 ? vec3(0.025, 0.05, 0.17) : vec3(0.06, 0.16, 0.15);
      tint = mix(tint, dice(id + 8.0) < 0.55 ? vec3(0.30, 0.12, 0.05) : vec3(0.6, 0.6, 0.58), short_) * (0.7 + 0.7 * c);
      n += across * (at.x / tile.x - 0.5) * 0.9;
      float line = max(seam(from.x, 0.004), seam(from.y, 0.004)); tint *= 1.0 - 0.7 * line; gloss *= 1.0 - line;` }, upper.room);
    rounds(k, upper, end, { glow: 34, section: ([[-0.36, -0.36], [0.36, -0.36], [0.36, 0.36], [-0.36, 0.36], [-0.36, -0.36]] as Point[]), looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, upper.room), pillar: many, foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.4, metal: 0.8 }, upper.room) }, css: { foot: '#171716', rim: '#8f9294', lamp: '#fbfcff', ceiling: '#dddcd6' } });
  }
  // Boards hang over the edges, along the tracks.
  for (const x of [-33, -3, 27]) for (const s of [1, -1]) board(k, x + (s > 0 ? 0 : 1), { z: s * 4.35, y: 2.95, wide: 1.7, high: 0.62, hung: TOP + 0.02, css: '#1b1d22' });
  for (const [x, z] of [[-33, 2.05], [-15, -2.05], [9, 2.05], [27, -2.05], [39, 2.05]]) bench(k, room, x, z);
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, 0.66);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
