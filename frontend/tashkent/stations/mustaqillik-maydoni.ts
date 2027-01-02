import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { bench, BED, cups, tracks } from '../../../engine/metro/fittings.ts';
import { across, column, facing, lines, net, pierced, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { hang, notice } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { SPAN } from './mustaqillik-maydoni-art.ts';

// Mustaqillik Maydoni, 1977: white columns that open into faceted stars and bowls, smooth domes between them, a chandelier of glass in each.
// Architects L. Adamov, A. Adylova, S. Adylov and L. Popov, chandeliers by Irena Lipiene. Measured from two photographs solved together
// (tools/metro/solve.py); the step of the columns, 6 m, is the scale.

const STEP = 6, COUNT = 17, HALF = (STEP * COUNT) / 2;
const [EDGE, ROW, WALL, TRACK, TOP] = [5, 2.95, 8.4, 6.45, 5.35];
/** The shaft ends at `NECK`; radius of a dome and how high it is. */
const [NECK, DOME, RISE] = [3.88, 2.4, 0.5];
/** The bowl that a column opens into, radius and height; below it the star covers everything. */
const BOWLS = [[0.47, 4.7], [0.61, 4.9], [0.77, 5.06], [0.94, 5.21], [1.13, TOP - 0.01]];
/** Cups over the tracks, two metres apart, each in a frame with six corners. */
const CUP = { z: 4.97, r: 0.55, deep: 0.24 };

/** Blocks of Gazgan marble, yellow, grey and rosy, in rows of bricks of two lengths. */
const BLOCKS = `
  vec2 size = vec2(0.62, 0.31);
  float row = floor(place.y / size.y), on = uv.x + dice(vec2(row, sign(place.z))) * 0.62, wide = 0.42 + 0.3 * dice(vec2(floor(on / 1.24), row));
  float in_ = mod(on, 1.24), second = step(wide, in_);
  vec2 id = vec2(floor(on / 1.24) * 2.0 + second, row + sign(place.z) * 40.0), at = vec2(in_ - second * wide, place.y - row * size.y), full = vec2(mix(wide, 1.24 - wide, second), size.y), from = min(at, full - at);
  float a = dice(id + 2.0), b = dice(id + 5.0);
  vec3 warm = vec3(0.57, 0.49, 0.37), cool = vec3(0.47, 0.465, 0.42), rosy = vec3(0.56, 0.43, 0.33);
  tint *= mix(mix(warm, cool, smoothstep(0.3, 0.85, a)), rosy, smoothstep(0.84, 0.97, b) * 0.8) * mix(1.0, marble(quarry(at, id)), 0.55) * (0.9 + 0.2 * dice(id + 9.0));
  lean += (across * (dice(id + 3.0) - 0.5) + up * (b - 0.5)) * 0.02;
  float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
  tint *= 1.0 - 0.5 * line;
  gloss *= 1.0 - line;`;

export default function mustaqillikMaydoni(k: StationKit) {
  k.room([-HALF, BED, -WALL], [HALF, TOP, WALL], { step: STEP, heart: [0, 1.8, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);
  const xs = lines(-3, 3, 0.75);

  // The floor: fields of red granite between grey bands, in each of them a grey star with eight points.
  const floor = k.skin('Stone', {
    rough: 0.15, mirror: true, more: `
    /** How far inside of a star of two squares a place is, metres. */
    float star(vec2 p, float r) {
      float a = r * 0.7071;
      vec2 q = abs(p), t = abs(vec2(p.x + p.y, p.x - p.y)) * 0.7071;
      return max(a - max(q.x, q.y), a - max(t.x, t.y));
    }`, code: `
    float x = abs(mod(place.x + 3.0, 6.0) - 3.0), z = abs(place.z);
    // Grey: the bands under the rows of columns, across at every pair of them, along the edge, and the star.
    float grey = max(0.5 - abs(z - 2.98), 0.5 - x);
    grey = max(grey, z - 4.62);
    if (z < 2.48) grey = max(grey, star(vec2(3.0 - x, place.z), 1.42));
    float pale = smoothstep(-point * 0.6, point * 0.6, grey);
    bool edge = z > 4.62;
    vec2 size = edge ? vec2(0.9, 0.42) : vec2(0.62, 0.5), cell = vec2(place.x / size.x + 0.5 * floor(place.z / size.y), place.z / size.y), id = floor(cell), at = (cell - id) * size, from = min(at, size - at);
    float speck = granite(quarry(at, id));
    tint = mix(vec3(0.17, 0.095, 0.077), vec3(0.265, 0.265, 0.25), pale) * mix(speck, 1.0, 0.2) * (0.86 + 0.28 * dice(id + pale * 7.0));
    rough = mix(0.11, 0.18, grains(place.xz, 0.19).g) + (edge ? 0.2 : 0.0);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 2.0) - 0.5) * 0.004;
    float line = max(max(seam(from.x, 0.003), seam(from.y, 0.003)), seam(abs(grey), 0.003));
    tint *= 1.0 - 0.45 * line;
    float yellow = smoothstep(4.45 - point, 4.45 + point, z) * (1.0 - smoothstep(4.54 - point, 4.54 + point, z));
    tint = mix(tint, vec3(0.83, 0.56, 0.02) * (0.82 + 0.3 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });
  const iron = k.skin('Metal', { rough: 0.55, metal: 0.7, code: 'vec2 q = (uv - 0.5) * 0.7; float r = length(q), ring = max(seam(abs(r - 0.27), 0.012), seam(abs(r - 0.335), 0.01)), cell = max(seam(abs(fract(q.x * 14.0) - 0.5) / 14.0, 0.012), seam(abs(fract(q.y * 14.0) - 0.5) / 14.0, 0.012)) * step(r, 0.25); tint *= (1.0 - 0.55 * max(ring, cell)) * (0.75 + 0.5 * grains(uv, 3.0).a);' });
  for (const x of [-43.1, -38.5, -7, 22.9, 41]) k.add('hall', iron, new THREE.CircleGeometry(0.35, 28).rotateX(-Math.PI / 2).translate(x, 0.004, 1.12), '#57534d');
  const fx = lines(-3, 3, 0.8, [-0.75, -0.4, 0, 0.4, 0.75]), fz = lines(EDGE, -EDGE, 0.8, [3.7, 3.35, 2.95, 2.55, 2.2, -2.2, -2.55, -2.95, -3.35, -3.7]);
  k.add('bay', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));

  // The ceiling: ribs and ganch, round openings with domes between the columns. A bay has the columns in its middle and half a dome at each end.
  const ganch = k.skin('Relief', {
    rough: 0.72, pictures: { ceiling: art('mustaqillik-maydoni', 'ceiling') }, code: `
    vec2 at = vec2(place.x / ${SPAN.x.toFixed(1)} + 0.5, abs(place.z) / ${SPAN.z.toFixed(1)}), ddx = dFdx(place.xz), ddy = dFdy(place.xz);
    vec2 size = vec2(${(1 / SPAN.x).toFixed(5)}, ${(1 / SPAN.z).toFixed(5)}), flip = vec2(1.0, sign(place.z));
    vec4 g = textureGrad(ceiling, vec2(at.x, 1.0 - at.y), ddx * size * flip * vec2(1.0, -1.0), ddy * size * flip * vec2(1.0, -1.0));
    vec2 slope = (g.xy * 2.0 - 1.0);
    n += vec3(slope.x, 0.0, -slope.y * flip.y) * 1.25;
    shade *= mix(0.42, 1.0, g.z) * (0.7 + 0.38 * g.a);
    tint *= 0.94 + 0.1 * grains(place.xz, 0.3).g;`,
  });
  const smooth = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.95 + 0.1 * grains(uv, 0.35).g;' });
  // What lies between two pairs of columns is cut in two: each half goes to one end of the bay.
  const half = (whole: THREE.BufferGeometry, s: number) => {
    const p = whole.getAttribute('position'), index = whole.index!, keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) { const three = [0, 1, 2].map(q => index.getX(i + q)); if (three.reduce((sum, q) => sum + p.getX(q), 0) * s < 0) keep.push(...three); }
    return whole.setIndex(keep).translate(s * 3, 0, 0);
  };
  for (const s of [1, -1]) k.add('bay', ganch, toward(half(pierced([-3, 3], [-2.6, 2.6], { a: 0, b: 0, r: DOME }, (x, z) => [x, TOP, z], { fine: 0.5, round: 12 }), s), [0, -1, 0]), '#cfcfcb');
  for (const [from, to, n] of [[2.6, 4.15, 3], [5.79, WALL, 4]]) both('bay', ganch, net(8, n, (i, j) => { const [x, z] = [-3 + i * 0.75, from + ((to - from) * j) / n]; return [x, TOP, z, x, z]; }, () => [0, -1, 0]), '#cfcfcb');
  const cell = (x: number) => pierced([x - 1, x + 1], [4.15, 5.79], { a: x, b: CUP.z, r: CUP.r }, (p, q) => [p, TOP, q], { fine: 0.35, round: 6 });
  const cup = (x: number) => net(20, 3, (i, j) => {
    const t = Math.max(0, j - 1) / 2, turn = (i / 20) * Math.PI * 2, r = j ? CUP.r * (1 - t) : CUP.r + 0.02;
    return [x + Math.cos(turn) * r, TOP + 0.002 + CUP.deep * Math.sqrt(1 - (1 - t) ** 2.4) * (j ? 1 : 0), CUP.z + Math.sin(turn) * r, Math.cos(turn) * r, Math.sin(turn) * r];
  });
  for (const x of [-1, 1]) { both('bay', ganch, toward(cell(x), [0, -1, 0]), '#cfcfcb'); both('bay', smooth, toward(cup(x), [0, -1, 0]), '#d3d3cf'); }
  for (const s of [1, -1]) { both('bay', ganch, toward(half(cell(0), s), [0, -1, 0]), '#cfcfcb'); both('bay', smooth, toward(half(cup(0), s), [0, -1, 0]), '#d3d3cf'); }
  const turn = ring(1, 48);
  for (const s of [1, -1]) k.add('bay', smooth, toward(net(24, 6, (i, j) => {
    // A shallow bowl turned over: steep at its edge, almost level in the middle.
    const t = Math.max(0, j - 1) / 5, r = j ? DOME * (1 - t) : DOME + 0.02, [c, q] = turn[i + 12], y = TOP + (j ? RISE * Math.sqrt(1 - (1 - t) ** 2.6) : 0) + 0.002;
    return [s * 3 + s * c * r, y, q * r, c * r, q * r];
  }), [0, -1, 0]), '#dddcd8');

  // Columns of white marble, eight sides, narrower upwards; the marble ends in points between the facets.
  const marble = k.skin('Stone', { rough: 0.16, shine: 0.045, code: slabs({ size: [0.2832, 0.585], kind: 'marble', drawn: 0.5, seam: 0.003, dark: 0.5, vary: 0.05, lean: 0.004 }) });
  const eight = (r: number): [number, number][] => Array.from({ length: 9 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const stand = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(g => g.translate(0, 0, ROW));
  const plaster = k.skin('Plaster', { rough: 0.5, code: 'tint *= 0.94 + 0.12 * grains(uv, 0.8).g;' }), { points, facets } = star();
  both('bay', marble, stand([column(eight(0.37), [[0], [NECK, 0.82]], { crease: 20, fine: 0.55 }), points]), '#c9c8c1');
  both('bay', plaster, stand(facets), '#dad9d4');
  both('bay', smooth, stand(toward(net(36, BOWLS.length - 1, (i, j) => { const [c, q] = ring(1, 36)[i], [r, y] = BOWLS[j]; return [c * r, y, q * r, i * 0.1, y]; }), [0, -1, 0])), '#d8d8d4');

  /** A net of hollow rhombs that climbs the bowl: each joins a point of one row, two of the next and one of the row after it. The last ones, the points of the star, are four small ones each. */
  function star() {
    const at = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), half = Math.PI / 8, rows = [[0.303, NECK], [0.33, 4.08], [0.37, 4.32], [0.46, 4.56], [0.6, 4.73], [0.74, 4.89]];
    /** Corners of the shaft lie on rows 0, 2 and 4, the middles of its sides on 1, 3 and 5. */
    const knot = (row: number, i: number) => at((2 * i + (row % 2 ? 0 : 1)) * half, rows[row][0], rows[row][1]), flat: number[][] = [[], []];
    const face = (to: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      const out = a.clone().add(b).add(c).setY(0).normalize().setY(-0.45), n = b.clone().sub(a).cross(c.clone().sub(a));
      flat[to].push(...(n.dot(out) > 0 ? [a, b, c] : [a, c, b]).flatMap(v => v.toArray()));
    };
    const hollow = (low: THREE.Vector3, left: THREE.Vector3, high: THREE.Vector3, right: THREE.Vector3, deep: number) => {
      const out = left.clone().sub(right).cross(high.clone().sub(low)).normalize(), m = low.clone().add(left).add(high).add(right).divideScalar(4);
      if (out.dot(m.clone().setY(0)) < 0) out.negate();
      m.addScaledVector(out, -deep);
      for (const [a, b] of [[low, left], [left, high], [high, right], [right, low]]) face(1, a, b, m);
    };
    for (let i = 0; i < 8; i++) {
      face(0, knot(0, i), knot(0, i + 1), knot(1, i + 1));
      for (const row of [0, 1, 2]) hollow(knot(row, i), knot(row + 1, i + (row % 2 ? -1 : 0)), knot(row + 2, i), knot(row + 1, i + (row % 2 ? 0 : 1)), [0.045, 0.055, 0.062][row]);
      const [low, left, tip, right] = [knot(3, i), knot(4, i - 1), knot(5, i), knot(4, i)], mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5), m = mid(left, right).lerp(mid(low, tip), 0.5), [a, b, c, d] = [mid(low, left), mid(left, tip), mid(tip, right), mid(right, low)];
      for (const [p, q, r, s] of [[low, a, m, d], [a, left, b, m], [m, b, tip, c], [d, m, c, right]]) hollow(p, q, r, s, 0.034);
      // Its rim stands a little off the smooth bowl.
      for (const [p, q] of [[left, tip], [tip, right]]) { const [p2, q2] = [p, q].map(v => { const [r, y] = [Math.hypot(v.x, v.z), v.y]; return v.clone().setY(0).normalize().multiplyScalar(r - 0.07).setY(y + 0.07); }); face(1, p, q, q2); face(1, p, q2, p2); }
    }
    const [points, facets] = flat.map((p, which) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap((_, i) => (i % 3 ? [] : which ? [p[i] + p[i + 2], p[i + 1]] : [(Math.floor(i / 9) + [0.2, 0.5, 0.8][(i / 3) % 3]) * 0.2832, p[i + 1]])), 2)).setIndex(p.flatMap((_, i) => (i % 3 ? [] : [i / 3]))); g.computeVertexNormals(); return g; });
    return { points, facets };
  }

  // Chandeliers: a ring of brass under the dome, rods, and pairs of glass cylinders on brass collars at many heights. Some of them shine.
  const brass = k.skin('Metal', { rough: 0.3, metal: 0.95 });
  const reeds = 'float turn = sin(uv.x * 226.0), fine = 1.0 - smoothstep(0.004, 0.014, point); vec4 melt = grains(vec2(uv.x * 2.0, uv.y * 0.24), 2.3); n += across * turn * 0.45 * fine + up * (melt.a - 0.5) * 0.5 * fine;';
  const crystal = k.skin('Glow', { rough: 0.1, shine: 0.08, glow: 12, code: `${reeds} glow = mix(1.5, 26.0, smoothstep(0.62, 0.1, abs(uv.y - 0.42))) * (0.8 + 0.3 * turn * fine); tint = vec3(1.0, 0.95, 0.87);` });
  const glass = k.skin('Glass', { rough: 0.1, shine: 0.1, clear: 0.42, code: `${reeds} float edge = smoothstep(0.55, 1.0, turn * turn) * fine + smoothstep(0.9, 1.0, uv.y); tint *= 0.8 + 0.6 * melt.a * fine; clear *= 1.0 - 0.75 * edge * (0.5 + melt.g);` });
  const rod = (x: number, y0: number, y1: number, z: number, r: number, sides = 6) => column(ring(r, sides), [[y0], [y1]], { crease: 80, fine: 9 }).translate(x, 0, z);
  /** From one place to another on the same height. */
  const arm = (x0: number, z0: number, x1: number, z1: number, y: number) => { const long = Math.hypot(x1 - x0, z1 - z0); return column([[0.011, 0.015], [-0.011, 0.015], [-0.011, -0.015], [0.011, -0.015], [0.011, 0.015]], [[0], [long]], { fine: 9 }).rotateZ(-Math.PI / 2).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate(x0, y, z0); };
  const SIDES = 5, round = ring(0.052, SIDES);
  const tumbler = (x: number, y: number, z: number, s: number) => {
    // uv.y grows from the collar to the open end.
    const wall = net(SIDES, 1, (i, j) => [x + round[i][0], y + s * (0.03 + j * 0.24), z + round[i][1], i * 0.045, j], i => [round[i][0] * 20, 0, round[i][1] * 20]);
    return [facing(wall), new THREE.CircleGeometry(0.052, SIDES).rotateX((-s * Math.PI) / 2).translate(x, y + s * 0.27, z)];
  };
  /** A collar with one glass above and one below; `lit`: which of them shines. */
  const pair = (x: number, y: number, z: number, lit: 1 | -1 | 0) => {
    for (const s of [1, -1]) k.add('bay', lit === s ? crystal : glass, tumbler(x, y, z, s), lit === s ? '#ffffff' : '#eef1f2');
    k.add('bay', brass, column([[0.053, 0.053], [-0.053, 0.053], [-0.053, -0.053], [0.053, -0.053], [0.053, 0.053]], [[y - 0.035], [y + 0.035]]).translate(x, 0, z), '#b28a3e');
  };
  // It hangs in the middle of a dome, so at the end of the bay; the last bay leaves one over, the first has none.
  const cx = 3, under = TOP + RISE - 0.1, rods = [0, 1, 2, 3, 4, 5].map(i => ({ x: cx + Math.cos(i * 1.047 + 0.3) * 0.37, z: Math.sin(i * 1.047 + 0.3) * 0.37, low: under - [1.75, 1.3, 2.0, 1.45, 1.9, 1.2][i] }));
  k.add('bay', brass, [column(ring(0.47, 28), [[under - 0.05], [under + 0.04], [under + 0.05, 0.9], [under + 0.12, 0.9]], { crease: 60 }).translate(cx, 0, 0), net(28, 1, (i, j) => { const [c, q] = ring(1, 28)[i], r = j ? 0.47 : 0.33; return [cx + c * r, under - 0.05, q * r, i * 0.08, j]; }, () => [0, -1, 0]), ...rods.map(h => rod(h.x, h.low, under, h.z, 0.016)), rod(cx, under - 2.3, under - 1.1, 0, 0.018)].map(facing), '#b28a3e');
  const many = [4, 7, 7, 7, 7, 5, 4, 2], far = [0.42, 0.62, 0.56, 0.62, 0.55, 0.5, 0.34, 0.14];
  many.forEach((n, t) => {
    const y = under - 0.55 - t * 0.235;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * 0.7, r = far[t] * (i % 2 ? 1 : 0.6), [x, z] = [cx + Math.cos(a) * r, Math.sin(a) * r], h = y - (i % 3) * 0.05, near = rods.filter(q => q.low < h + 0.02).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0] ?? { x: cx, z: 0 };
      pair(x, h, z, (i * 5 + t * 3) % 4 === 1 ? 0 : t < 2 ? -1 : (i + t) % 2 ? 1 : -1);
      k.add('bay', brass, arm(near.x, near.z, x, z, h), '#9a7634');
    }
  });
  pair(cx, under - 2.36, 0, -1);
  // Small ones over the tracks, one in every cup of the ceiling: a rod with two pairs on each side of it. They are not lit nowadays.
  const dark = k.skin('Metal', { rough: 0.5, metal: 0.6 });
  for (const s of [1, -1]) for (const x of [-1, 1, 3]) {
    const z = s * CUP.z, low = TOP - 1.42;
    k.add('bay', dark, rod(x, low, TOP + CUP.deep, z, 0.019), '#5d4630');
    for (const [dx, y] of [[-0.13, 0.72], [0.13, 0.86], [-0.13, 1.2], [0.13, 1.36]]) { pair(x + dx, TOP - y, z, 0); k.add('bay', dark, arm(x, z, x + dx, z, TOP - y), '#5d4630'); }
  }

  tracks(k, k.rooms[0], { z: TRACK, edge: EDGE, wall: WALL }, STEP);
  // The walls: blocks of Gazgan marble, yellow, grey and rosy, in rows; red granite at the foot, a white cornice.
  const blocks = k.skin('Stone', { rough: 0.2, shine: 0.045, code: BLOCKS });
  const granite = k.skin('Stone', { rough: 0.2, code: slabs({ size: [0.9, 0.7], shift: 0.5, kind: 'granite', drawn: 0.7, seam: 0.003 }) }), hollow = k.skin('Plaster', { rough: 0.8 });
  const at = [16.1, -16.1, 34.1, -34.1], spots = [...at].sort((a, b) => a - b), faces: Point[] = [[WALL, TOP - 0.16], [WALL, -0.5]];
  for (let i = 0; i <= spots.length; i++) both('hall', blocks, sheet(faces, lines(i ? spots[i - 1] + 0.5 : -HALF, i < spots.length ? spots[i] - 0.5 : HALF, 0.8), { fine: 0.55 }));
  for (const x of at) both('hall', blocks, sheet([[WALL, TOP - 0.16], [WALL, 3.9]], [x - 0.5, x, x + 0.5]));
  both('bay', granite, sheet([[WALL - 0.02, -0.5], [WALL - 0.02, BED]], xs), '#6a3a30');
  both('bay', smooth, sheet([[WALL, TOP], [WALL - 0.09, TOP], [WALL - 0.09, TOP - 0.16], [WALL, TOP - 0.16]], xs), '#dcdad3');
  const bronze = k.skin('Metal', { rough: 0.42, metal: 0.75 }), gold = k.skin('Metal', { rough: 0.35, metal: 0.9 });
  for (const x of at) for (const s of [1, -1] as const) cups(k, x, s, { wall: WALL, foot: -0.5, top: 3.9, plate: bronze, ring: gold, back: hollow }, ['#4a423a', '#3d362f', '#c08a3c', '#a87732']);
  // The name, dark letters on the marble.
  const letters = k.skin('Metal', { rough: 0.5, metal: 0.5, thin: true }), name = words('МУСТАҚИЛЛИК МАЙДОНИ', { high: 0.27, thick: 0.036, deep: 0.03, gap: 0.085 });
  for (const s of [1, -1]) for (const x of [21, -21]) k.add('hall', letters, name.shape.clone().rotateY(s > 0 ? Math.PI : 0).translate(x, 1.95, s * (WALL - 0.01)), '#2b2119');

  // The halls upstairs: no photographs of them, so the same stones and the same pillars stand there.
  for (const [end, exits] of [[1, [3]], [-1, [1, 2]]] as [1 | -1, number[]][]) {
    const upper = finish(k, k.rooms[0], { end, half: HALF, stairs: 2.45, top: TOP + RISE - 0.8, wall: WALL, track: TRACK, exits, looks: {}, floor: 5.9, long: 26, wide: 8.4, high: 3.3 }, {
      stone: room => k.skin('Stone', { rough: 0.2, shine: 0.045, code: BLOCKS }, room),
      floor: room => k.skin('Stone', { rough: 0.14, mirror: true, code: `bool red = mod(floor(place.x / 1.8) + floor(place.z / 1.8), 2.0) > 0.5; tint = red ? vec3(0.17, 0.095, 0.077) : vec3(0.265, 0.265, 0.25);${slabs({ size: [0.9, 0.9], kind: 'granite', seam: 0.003 })}` }, room),
    });
    rounds(k, upper, end, { glow: 36, section: eight(0.34), looks: { ceiling: k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.95 + 0.1 * grains(uv, 0.35).g;' }, upper.room), pillar: k.skin('Stone', { rough: 0.16, shine: 0.045, code: slabs({ size: [0.2602, 0.585], kind: 'marble', drawn: 0.5, seam: 0.003, dark: 0.5, vary: 0.05, lean: 0.004 }) }, upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.35, metal: 0.9 }, upper.room) }, css: { pillar: '#c9c8c1', foot: '#3a2420', rim: '#b28a3e', lamp: '#fffaf2', ceiling: '#e2e1dc' } });
  }
  for (const [x, z] of [[-33, 1.9], [-9, -1.9], [15, 1.9], [39, -1.9]]) bench(k, k.rooms[0], x, z);
  for (const x of [-30, 30]) hang(k, x, { y: 3.05, top: TOP });
  for (const s of [1, -1] as const) for (const x of [-39, 9]) notice(k, x, s, { wall: WALL });
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 0; i < COUNT; i++) for (const s of [1, -1]) k.post((i - (COUNT - 1) / 2) * STEP, s * ROW, 0.8);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
