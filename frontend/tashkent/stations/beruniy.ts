import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { BED, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice, signsOf, write } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { NAME } from './beruniy-art.ts';
import { poster } from './posters.ts';

// Beruniy, 1991: one vault covered with white pyramids of three sides, smooth only round the eight chandeliers; leaning shields of marble behind
// the tracks; black diamonds and long hexagons in the floor. Architects F. Muzaffarova and A. Tabibov, chandeliers by Sh. Jalilova, the name in
// the upper hall by A. Khatamov. Measured from two photographs solved together and laid flat: sixteen pyramids from lamp to lamp, fourteen
// rows from the wall to the top, the floor the same again after two lamps.

const STEP = 12.75, COUNT = 8, HALF = (STEP * COUNT) / 2;
const [EDGE, TRACK] = [5, 6.45];
/** The vault: its radius, how high its middle lies, where it begins, degrees from the top. Side of a pyramid along the hall, a row of them in degrees, how far their tips stand out. */
const [R, MIDDLE, FROM] = [11.26, -5.274, 50.31], SIDE = STEP / 16, ROW = (SIDE * Math.sqrt(0.75) * 180) / Math.PI / R, OUT = 0.12;
/** The shields: half of one at its top and at its foot, and where these lie, z and y. */
const SHIELD = { top: 3.17, foot: 2.66, head: [8.44, 1.54], sole: [8.18, -0.23] };
/** The floor: how steep its slanting bands are, half the width of a diamond, where its tip lies, half of the rose one between two. */
const [SLANT, WIDE, TIP, ROSE] = [1.1, 3.1, 3.41, 2.25];

/** Is there a pyramid? \`c\`: how many sides its middle lies from the middle between two lamps; \`up\`: its tip points to the top of the vault. */
function stands(row: number, c: number, up: boolean) {
  const far = Math.abs(((((c + 8) % 16) + 16) % 16) - 8);
  if (row < 8) return true;
  if (row === 8) return up ? far <= 5.5 || far === 7.5 : far <= 5 || far === 8;
  if (row === 9) return up ? far <= 5 || far === 8 : far <= 3.5;
  if (row === 10) return up ? far <= 3.5 : far <= 2;
  if (row === 11) return up ? far === 1 || far === 2 : far === 1.5;
  return row === 12 && up && far === 1.5;
}

export default function beruniy(k: StationKit) {
  const room = k.room([-HALF, BED, -8.67], [HALF, R + MIDDLE, 8.67], { step: STEP, heart: [3.2, 1.9, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);

  // The floor.
  const floor = k.skin('Stone', {
    rough: 0.12, mirror: true, code: `
    float u = mod(place.x + 12.75, 25.5) - 12.75, a = abs(u), v = abs(place.z), leaning_ = ${Math.cos(Math.atan(1 / SLANT)).toFixed(4)}, soft = max(point, 0.002);
    // How deep a place lies inside of a diamond or of a long hexagon, straight from its edge.
    float gem = (${WIDE.toFixed(2)} - v - a / ${SLANT}) * leaning_, long_ = min(((a - ${TIP}) / ${SLANT} - v) * leaning_, ${WIDE.toFixed(2)} - v), deep_ = max(gem, long_), rose = (${ROSE} - v - abs(a - ${TIP}) / ${SLANT}) * leaning_;
    float black = smoothstep(-soft, soft, deep_) * (1.0 - smoothstep(0.48 - soft, 0.48 + soft, deep_)) + smoothstep(0.73 - soft, 0.73 + soft, deep_) * (1.0 - smoothstep(1.21 - soft, 1.21 + soft, deep_));
    float pink = smoothstep(-soft, soft, rose) * (1.0 - smoothstep(0.41 - soft, 0.41 + soft, rose)) * (1.0 - black) * (1.0 - smoothstep(1.2, 1.22, deep_));
    bool aslant = (black > 0.5 || pink > 0.5 || deep_ > 0.0) && !(long_ > gem && ${WIDE.toFixed(2)} - v < ((a - ${TIP}) / ${SLANT} - v) * leaning_ + 0.01) && !(long_ > gem && deep_ > 1.21);
    // Slabs in diamonds and bands lie along them, all the others across the hall.
    vec2 way = normalize(vec2(${SLANT}, sign(u * place.z) * (gem > long_ || rose > 0.0 && a < ${TIP} ? -1.0 : 1.0))), e = aslant ? vec2(dot(vec2(u, place.z), way), dot(vec2(u, place.z), vec2(-way.y, way.x))) : vec2(place.z, place.x), full = aslant ? vec2(0.6, 0.245) : vec2(0.6, 0.3);
    float row = floor(e.y / full.y);
    e.x += row * 0.5 * full.x;
    vec2 id = vec2(floor(e.x / full.x), row) + (aslant ? 300.0 : 0.0), at = vec2(mod(e.x, full.x), e.y - row * full.y), from = min(at, full - at);
    float line = max(seam(from.x, 0.0022), seam(from.y, 0.0022));
    tint = mix(vec3(0.33, 0.31, 0.275), vec3(0.42, 0.40, 0.36), dice(id)) * (0.95 + 0.1 * dice(id + 9.0));
    tint = mix(tint, vec3(0.40, 0.235, 0.165) * (0.9 + 0.2 * dice(id)), pink);
    tint = mix(tint, vec3(0.060, 0.066, 0.068) * (0.85 + 0.35 * dice(id)), black) * mix(1.0, granite(quarry(at, id)), 0.85);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 5.0) - 0.5) * 0.004;
    rough = mix(0.08, 0.15, grains(place.xz, 0.19).g) + (v > 4.5 ? 0.16 : 0.0);
    tint *= 1.0 - 0.4 * line;
    gloss *= 1.0 - line;
    float yellow = smoothstep(4.42 - soft, 4.42 + soft, v) * (1.0 - smoothstep(4.5 - soft, 4.5 + soft, v)), strip_ = smoothstep(4.3 - soft, 4.3 + soft, v) * (1.0 - smoothstep(4.42 - soft, 4.42 + soft, v));
    tint = mix(mix(tint, vec3(0.065, 0.068, 0.07), strip_), vec3(0.78, 0.55, 0.05) * (0.85 + 0.25 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);`,
  });
  const fx = lines(-STEP / 2, STEP / 2, 0.8), fz = lines(EDGE, -EDGE, 0.8, [4.4, -4.4]);
  k.add('bay', floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]));
  tracks(k, room, { z: TRACK, edge: EDGE, wall: 8.6 }, STEP);

  // The vault, triangle by triangle: a pyramid, or smooth plaster. The lamp hangs in the middle of a bay, that is eight sides from the middle
  // between two lamps.
  const plaster = k.skin('Plaster', { rough: 0.7, code: 'vec4 g = grains(uv, 0.4); tint *= 0.95 + 0.08 * g.g; tint *= mix(vec3(1.0), vec3(0.95, 0.93, 0.88), smoothstep(3.0, 1.9, place.y));' });
  const on = (c: number, row: number, out = 0, side = 1) => { const a = ((FROM - row * ROW) * Math.PI) / 180; return new THREE.Vector3((c - 8) * SIDE, MIDDLE + (R - out) * Math.cos(a), side * (R - out) * Math.sin(a)); };
  const face = (p: THREE.Vector3[], side: number, smooth: boolean) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(v => v.toArray()), 3)), inwards = (v: THREE.Vector3) => new THREE.Vector3(0, MIDDLE - v.y, -v.z).normalize();
    const flat = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), mid = p[0].clone().add(p[1]).add(p[2]).divideScalar(3);
    if (flat.dot(inwards(mid)) < 0) flat.negate();
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(v => (smooth ? inwards(v) : flat).toArray()), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(v => [v.x, Math.atan2(v.z, v.y - MIDDLE) * R + side * 40]), 2)).setIndex([0, 1, 2]);
    return facing(g);
  };
  const rowsUp = FROM / ROW, last = Math.floor(rowsUp);
  for (const side of [1, -1]) for (let row = 0; row < last; row++) {
    // Corners lie on whole sides on even lines and between them on odd ones.
    const odd = row % 2 ? 0.5 : 0;
    for (let i = 0; i < 16; i++) for (const up of [true, false]) {
      const low = i + odd, high = i + 0.5 - odd, c = up ? low + 0.5 : high + 0.5, p = up ? [on(low, row, 0, side), on(low + 1, row, 0, side), on(c, row + 1, 0, side)] : [on(high, row + 1, 0, side), on(c, row, 0, side), on(high + 1, row + 1, 0, side)];
      const shapes: THREE.BufferGeometry[] = [];
      if (stands(row, c, up)) { const tip = on(c, row + (up ? 1 / 3 : 2 / 3), OUT, side); for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) shapes.push(face([p[a], p[b], tip], side, false)); } else {
        const q = [[0, 1], [1, 2], [2, 0]].map(([a, b]) => p[a].clone().add(p[b]).multiplyScalar(0.5));
        shapes.push(...[[p[0], q[0], q[2]], [q[0], p[1], q[1]], [q[2], q[1], p[2]], [q[0], q[1], q[2]]].map(t => face(t, side, true)));
      }
      k.add('bay', plaster, shapes, '#cdcdcf');
      // What the last bay has over at its end is missing at the other end of the hall.
      if (c === 16) k.add('hall', plaster, shapes.map(g => g.clone().translate(-HALF + STEP / 2 - STEP, 0, 0)), '#cdcdcf');
    }
  }
  // The very top, where no whole row fits.
  const rest = ((rowsUp - last) * ROW * Math.PI) / 180;
  k.add('bay', plaster, toward(net(16, 4, (i, j) => { const a = (j / 2 - 1) * rest; return [(i / 16 - 0.5) * STEP, MIDDLE + R * Math.cos(a), R * Math.sin(a), (i / 16) * STEP, a * R]; }, (_, j) => { const a = (j / 2 - 1) * rest; return [0, -Math.cos(a), -Math.sin(a)]; }), [0, -1, 0]).map(facing), '#cdcdcf');

  // Under the vault a beam, under the beam shields of marble that lean out over the track, and the dark behind them.
  const foot = on(8, 0), beam = k.skin('Plaster', { rough: 0.75, code: 'tint *= 0.85 + 0.25 * grains(uv, 0.6).g;' }), night = k.skin('Plaster', { rough: 0.9, shine: 0.02 });
  both('bay', beam, sheet([[foot.z + 0.02, foot.y + 0.03], [8.6, 1.72], [8.42, 1.66], [8.42, 1.55], [8.62, 1.55]], lines(-STEP / 2, STEP / 2, 0.8), { crease: 20 }), '#a3937c');
  both('bay', night, sheet([[8.62, 1.58], [8.62, -1.25]], lines(-STEP / 2, STEP / 2, 1.3), { fine: 0.8 }), '#1d1b19');
  const marble = k.skin('Stone', { rough: 0.3, code: `${slabs({ size: [0.3, 0.92], shift: 'wild', kind: 'marble', drawn: 0.8, vary: 0.09, seam: 0.004, dark: 0.55, lean: 0.004 })}
    // A slot runs along its lower part.
    float slot = (1.0 - smoothstep(0.010, 0.016, abs(uv.y - 0.35))) * (1.0 - smoothstep(2.2, 2.22, abs(mod(place.x, 6.375) - 3.1875))); tint *= 1.0 - 0.9 * slot; gloss *= 1.0 - slot;` });
  const lie = (x: number, t: number, out = 0): [number, number, number] => { const [a, b] = [SHIELD.sole, SHIELD.head], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x, a[1] + (b[1] - a[1]) * t - ((b[0] - a[0]) / n) * out * -1, a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / n) * out]; };
  const tallness = Math.hypot(SHIELD.head[0] - SHIELD.sole[0], SHIELD.head[1] - SHIELD.sole[1]), halfAt = (t: number) => SHIELD.foot + (SHIELD.top - SHIELD.foot) * t;
  for (const mid of [-STEP / 4, STEP / 4]) {
    both('bay', marble, toward(net(8, 4, (i, j) => { const t = j / 4, x = (i / 4 - 1) * halfAt(t); return [...lie(mid + x, t), x + 4, t * tallness]; }), [0, 0, -1]), '#b9afa2');
    for (const s of [1, -1]) both('bay', marble, toward(net(1, 3, (i, j) => { const t = j / 3; return [...lie(mid + s * halfAt(t), t, -i * 0.16), i * 0.16 + 2, t * tallness]; }), [s, -0.3, 0]), '#8d857a');
    both('bay', marble, toward(net(4, 1, (i, j) => [...lie(mid + (i / 2 - 1) * SHIELD.foot, 0, -j * 0.16), i, j * 0.16]), [0, -1, 0]), '#8d857a');
  }
  // On every fourth shield the name, on the others posters.
  const tilt = Math.atan2(SHIELD.head[0] - SHIELD.sole[0], SHIELD.head[1] - SHIELD.sole[1]), bronze = k.skin('Metal', { rough: 0.45, metal: 0.5, thin: true });
  const hang_ = (g: THREE.BufferGeometry, x: number, t: number, s: number) => { const [, y, z] = lie(0, t, 0.03); g.rotateX(-tilt); return (s > 0 ? g.rotateY(Math.PI) : g).translate(x, y, s * z); };
  for (const s of [1, -1] as const) for (let i = 0; i < COUNT * 2; i++) {
    const x = -HALF + (i + 0.5) * (STEP / 2);
    if (i % 4 === 3) { k.add('hall', bronze, hang_(words('БЕРУНИЙ', { high: 0.22, thick: 0.042, deep: 0.03, pitch: 0.3 }).shape.translate(0, -0.11, 0), x, 0.74, s), '#3a3026'); notice(k, x, s, { wall: 8.24, y: 0.5 }); } else poster(k, i * 2 + (s > 0 ? 0 : 3), g => hang_(g, x, 0.6, s));
  }

  // A trough of brass along the top, laid of leaves, and from it the chandeliers hang.
  const brass = k.skin('Metal', { rough: 0.28, metal: 0.9, code: 'tint *= 0.82 + 0.3 * grains(uv, 1.1).g;' });
  const leaves = k.skin('Metal', { rough: 0.25, metal: 0.9, code: 'float q = abs(uv.y - 0.27), s = fract(uv.x / 0.42 - q * q * 9.0), cut = 1.0 - smoothstep(0.0, 0.035 + point * 2.0, min(s, 1.0 - s)), spine = 1.0 - smoothstep(0.004, 0.012, q); n += across * (s - 0.5) * 0.18; tint *= (0.85 + 0.3 * grains(uv, 1.1).g) * (1.0 - 0.75 * cut) * (1.0 - 0.4 * spine);' });
  const top = R + MIDDLE;
  k.add('bay', leaves, sheet([[-0.2, top], [-0.13, top - 0.15], [0.13, top - 0.15], [0.2, top]].reverse() as Point[], lines(-STEP / 2, STEP / 2, 0.8), { crease: 20 }).map(g => toward(g, [0, -1, 0])[0]), '#c29a45');
  chandelier(k, brass, top);

  // Two round benches of granite in the middle of the inner long hexagons; out of each grows a mast with a lit sheet and a board.
  const granite = k.skin('Stone', { rough: 0.22, code: 'tint *= granite(uv * 1.0);' }), wood = k.skin('Stone', { rough: 0.3, code: 'tint *= 0.72 + 0.5 * grains(uv * vec2(3.0, 0.3), 1.9).g;' }), steel = k.skin('Metal', { rough: 0.4, metal: 0.6 }), signs = signsOf(k);
  for (const x of [-STEP, STEP]) {
    const round = (r: number, y0: number, y1: number, n = 24) => column(ring(r, n), [[y0], [y1]], { crease: n > 8 ? 30 : 10, fine: 0.5 }).translate(x, 0, 0), lid = (r: number, y: number, up: number, n = 24) => toward(net(n, 1, (i, j) => { const [a, b] = ring(1, n)[i], q = r * j; return [x + a * q, y, b * q, a * q, b * q]; }), [0, up, 0]);
    k.add('hall', granite, [round(0.84, 0.37, 0.52), ...lid(0.84, 0.52, 1), ...lid(0.84, 0.37, -1), round(0.5, 0, 0.37)], '#77746c');
    k.add('hall', wood, [column(ring(0.27, 6), [[0.52], [1.06, 0.7]], { crease: 10 }).translate(x, 0, 0), ...lid(0.19, 1.06, 1, 6)], '#7a4a26');
    k.add('hall', steel, [round(0.03, 1.06, 1.27, 8), ...block([x - 0.06, 1.27, -0.3], [x + 0.06, 2.5, 0.3], { fine: 0.6 }), ...block([x - 0.07, 2.5, -0.62], [x + 0.07, 2.98, 0.62], { fine: 0.6 })], '#2a2d31');
    for (const way of [1, -1]) {
      const to = (g: THREE.BufferGeometry, y: number, off: number) => g.rotateY((way * Math.PI) / 2).translate(x + way * off, y, 0);
      k.add('hall', signs.look, to(signs.face('mast', 0.54, 1.16, 260, (c, { stops, here, colour }, w, h) => {
        c.fillStyle = '#f2f5f8'; c.fillRect(0, 0, w, h);
        c.fillStyle = colour; c.fillRect(0, 0, w, 0.2);
        write(c, stops[here].uz, w / 2, 0.105, 0.085, '#ffffff', { align: 'center', wide: w - 0.05, weight: 700 });
        const near = stops.slice(Math.max(0, here - 3), here + 9), gap = (h - 0.3) / near.length;
        c.fillRect(0.075, 0.28, 0.012, gap * (near.length - 1));
        near.forEach((stop, i) => { const y = 0.28 + i * gap; c.fillStyle = colour; c.beginPath(); c.arc(0.081, y, stop === stops[here] ? 0.022 : 0.013, 0, 7); c.fill(); write(c, stop.uz, 0.125, y, stop === stops[here] ? 0.048 : 0.04, '#1c2733', { wide: w - 0.15, weight: stop === stops[here] ? 700 : 500 }); });
      }), 1.885, 0.063), '#b9c0c8');
      k.add('hall', signs.look, to(signs.face('mast board', 1.18, 0.42, 260, (c, { stops, here }, w, h) => {
        c.fillStyle = '#0d1a26'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#2f7f9b'; c.lineWidth = 0.008; c.strokeRect(0.02, 0.02, w - 0.04, h - 0.04);
        write(c, stops[here].uz.toUpperCase(), w / 2, h * 0.36, 0.15, '#6fd6f0', { align: 'center', wide: w - 0.12, weight: 700 });
        write(c, 'Xush kelibsiz!', w / 2, h * 0.72, 0.085, '#6fd6f0', { align: 'center', wide: w - 0.12, weight: 500 });
      }), 2.74, 0.073), '#1c3a48');
    }
    k.post(x, 0, 1.5);
  }

  for (const end of [1, -1] as const) {
    const upper = finish(k, room, { end, half: HALF, stairs: 3, top: top - 0.8, wall: 8.66, track: TRACK, door: 3.4, exits: end > 0 ? [3] : [1, 2], floor: 5.8, long: 27, wide: 8.4, high: 3.3, looks: { end: k.skin('Stone', { rough: 0.3, code: slabs({ size: [0.36, 0.9], shift: 'wild', kind: 'marble', drawn: 0.8, vary: 0.08, seam: 0.003, dark: 0.6 }) }) } }, {
      stone: r => k.skin('Stone', { rough: 0.28, code: slabs({ size: [0.42, 0.9], shift: 'wild', kind: 'marble', drawn: 0.55, vary: 0.1, seam: 0.003, dark: 0.55 }) + 'tint *= vec3(0.84, 0.97, 1.36);' }, r),
      floor: r => k.skin('Stone', { rough: 0.14, mirror: true, code: slabs({ size: [0.6, 0.6], shift: 0.5, kind: 'granite', seam: 0.003, vary: 0.1 }) + 'tint *= vec3(2.1, 2.0, 1.85);' }, r),
      more: (put, r, { x0, x1, y }) => {
        // The name of the scholar on both side walls, in brass: as he wrote it, and as it is read here.
        const script = k.skin('Glass', { rough: 0.35, metal: 0.6, clear: 0.5, pictures: { name: art('beruniy', 'name', '#000000') }, code: 'vec4 g = textureGrad(name, uv, dx, dy); vec2 slope = g.xy * 2.0 - 1.0; n += (across * slope.x + up * slope.y) * 1.3; clear = 1.0 - smoothstep(0.35, 0.6, g.a); gloss *= 1.0 - clear;' }, r), gold = k.skin('Metal', { rough: 0.3, metal: 0.85, thin: true }, r), x = x0 + (x1 - x0) * 0.52;
        for (const s of [1, -1]) {
          const to = (g: THREE.BufferGeometry, a = 0, b = 0) => (s > 0 ? g.translate(a, b, 0).rotateY(Math.PI) : g.translate(a, b, 0)).translate(x, y + 1.2, s * (8.4 - 0.035));
          put(script, to(net(1, 1, (i, j) => [(i - 0.5) * NAME.wide, j * NAME.high + 0.62, 0, i, j], () => [0, 0, 1])), '#9a7430');
          [['АБУ', 0.44], ['РАЙҲОН', 0.14], ['БЕРУНИЙ', -0.16]].forEach(([text, h]) => put(gold, to(words(text as string, { high: 0.19, thick: 0.018, deep: 0.02, serif: 0.05 }).shape, 0, h as number), '#9a7430'));
          for (const [a, b, r_] of [[-2.2, 1.9, 0.045], [-1.95, 1.72, 0.03], [-2.05, 1.5, 0.022], [2.1, 1.75, 0.05], [2.35, 0.6, 0.04], [2.2, 0.4, 0.035], [-2.3, 0.25, 0.03]]) put(gold, to(new THREE.IcosahedronGeometry(r_, 1), a, b), '#a5803a');
          for (const a of [2.75, 2.9, 3.05]) put(gold, to(block([a - 0.02, -1.1, 0], [a + 0.02, 2.0, 0.03], { bare: 'z-', fine: 0.8 }).reduce((p, q) => p ?? q), 0, 0), '#a5803a');
        }
      },
    });
    rounds(k, upper, end, { glow: 34, section: ring(0.34, 8), looks: { ceiling: k.skin('Plaster', { rough: 0.65 }, upper.room), pillar: k.skin('Stone', { rough: 0.25, code: slabs({ size: [0.267, 0.9], kind: 'marble', drawn: 0.8, seam: 0.003, dark: 0.55 }) }, upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.35, metal: 0.8 }, upper.room) }, css: { foot: '#1b1b1b', rim: '#a98a4a', lamp: '#f8f9ff', ceiling: '#dddddd' } });
  }

  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** Two rings of brass with sheaves of glass plates on their corners and a long sheaf under them, in the middle of a bay. */
function chandelier(k: StationKit, brass: THREE.Material, top: number) {
  const plate = k.skin('Glass', { rough: 0.12, shine: 0.1, clear: 0.42, glow: 1.6, both: true, code: 'float near = 1.0 - smoothstep(0.004, 0.014, point), h = sin(uv.x * 260.0 + uv.y * 150.0) * sin(uv.x * 260.0 - uv.y * 150.0); n += (across * h + up * h) * 0.35 * near; glow = (0.8 + 4.5 * exp(-pow((uv.y - 0.16) * 8.0, 2.0))) * (0.8 + 0.4 * h * near); tint = vec3(1.0, 0.99, 0.965);' });
  const iron = k.skin('Metal', { rough: 0.5, metal: 0.5 }), bulb = k.skin('Glow', { rough: 0.5, glow: 190 }), put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => void k.add('bay', look, shapes, css), GOLD = '#a9832f';
  const rod = (a: [number, number, number], b: [number, number, number], r: number, sides = 5) => { const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], d = q.clone().sub(p); return column(ring(r, sides), [[0], [d.length()]], { crease: 80, fine: 9 }).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...a); };
  /** Glass round a corner: \`n\` plates in a half-circle that looks along \`way\`, their feet at y by turns. */
  const sheaf = (x: number, y: number, z: number, way: number, n: number, r: number, tall: number, span = Math.PI * 1.15) => { for (let i = 0; i < n; i++) { const a = way + (i / Math.max(1, n - 1) - 0.5) * span, low = y + (i % 2 ? 0.07 : 0) - (i === (n - 1) / 2 ? 0.05 : 0), w = 0.1; put(plate, net(3, 1, (u, v) => { const s = (u / 3 - 0.5) * w, q = r + (u === 0 || u === 3 ? -0.022 : 0.006); return [x + Math.cos(a) * q - Math.sin(a) * s, low + v * tall, z + Math.sin(a) * q + Math.cos(a) * s, (u * w) / 3, v * tall]; }, u => { const b = a + (u / 3 - 0.5) * 1.5; return [Math.cos(b), 0, Math.sin(b)]; })); } };
  const light = (x: number, y: number, z: number, h = 0.1) => put(bulb, column(ring(0.036, 6), [[y], [y + h]], { crease: 80, fine: 1 }).translate(x, 0, z), '#fffdf8');
  const belt = (corners: [number, number][], y0: number, y1: number) => {
    // Between two corners it is drawn in towards the middle.
    const line = corners.flatMap(([a, b], i): [number, number][] => { const [c, d] = corners[(i + 1) % corners.length]; return [0, 0.25, 0.5, 0.75].map(t => { const q = 1 - 0.34 * t * (1 - t) * 1.6; return [(a + (c - a) * t) * q, (b + (d - b) * t) * q]; }); });
    line.push(line[0]);
    return [column(line, [[y0], [y1]], { crease: 30, fine: 1 }), column([...line].reverse(), [[y0], [y1]], { crease: 30, fine: 1 })];
  };
  // The flower under the trough, and the mast.
  put(brass, [column(ring(0.13, 6), [[top - 0.62], [top - 0.3, 2.5], [top - 0.14, 2.7]], { crease: 10 }), rod([0, top - 2.3, 0], [0, top - 0.3, 0], 0.026, 6)], GOLD);
  const rings = [{ r: 1.4, y: top - 0.66, turn: 0, tall: 0.17, up: 0.34, down: 0.3 }, { r: 0.72, y: top - 1.16, turn: Math.PI / 6, tall: 0.16, up: 0.3, down: 0.28 }];
  for (const { r, y, turn, tall, up, down } of rings) {
    const corners = [0, 1, 2, 3, 4, 5].map((i): [number, number] => { const a = turn + (i * Math.PI) / 3; return [Math.cos(a) * r, Math.sin(a) * r]; });
    put(brass, belt(corners, y - tall / 2, y + tall / 2), GOLD);
    corners.forEach(([a, b], i) => {
      const way = turn + (i * Math.PI) / 3, [x, z] = [a - Math.cos(way) * 0.05, b - Math.sin(way) * 0.05];
      put(brass, [rod([0, y - 0.02, 0], [a * 0.95, y - 0.02, b * 0.95], 0.011, 4), column(ring(0.12, 6), [[y - 0.15, 0.25], [y - 0.04]], { crease: 10 }).translate(x, 0, z), ...[-0.35, 0.35].map(t => rod([x + Math.cos(way + t * 4) * 0.12, y - 0.1, z + Math.sin(way + t * 4) * 0.12], [x + Math.cos(way + t * 4) * 0.12, y + 0.22, z + Math.sin(way + t * 4) * 0.12], 0.032, 6))], GOLD);
      sheaf(x, y - 0.02, z, way, 6, 0.14, up);
      sheaf(x, y - 0.1 - down, z, way, 5, 0.11, down);
      light(x, y + 0.05, z);
    });
  }
  // The long sheaf: three tiers, each narrower and lower.
  for (const [r, y, n, tall] of [[0.27, top - 1.95, 7, 0.55], [0.24, top - 2.35, 6, 0.52], [0.14, top - 2.76, 5, 0.6]] as const) { sheaf(0, y, 0, r * 7, n, r, tall, Math.PI * 2 * (1 - 1 / n)); light(0.06, y + tall * 0.6, 0.02, 0.12); light(-0.07, y + tall * 0.3, -0.03, 0.12); }
  put(brass, [column(ring(0.3, 6), [[top - 1.46], [top - 1.38]], { crease: 10 }), column(ring(0.2, 6), [[top - 1.9], [top - 1.84]], { crease: 10 })], GOLD);
  // Chains to four of the corners.
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const z = sz * 1.31, y = MIDDLE + Math.sqrt(R * R - z * z);
    const [from, to] = [new THREE.Vector3(sx * 0.7, top - 0.56, sz * 1.21), new THREE.Vector3(sx * 1.46, y - 0.13, z)], way = to.clone().sub(from), count = Math.round(way.length() / 0.062);
    // Every other link stands across.
    for (let i = 0; i < count; i++) put(iron, new THREE.TorusGeometry(0.03, 0.0065, 3, 8).scale(0.72, 1.25, 1).rotateY(i % 2 ? Math.PI / 2 : 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...from.clone().addScaledVector(way, (i + 0.5) / count).toArray()), '#4a3f2a');
    put(brass, [column(ring(0.035, 6), [[y - 0.14, 0.35], [y]], { crease: 10 }).translate(sx * 1.48, 0, z)], '#6b5526');
  }
}
