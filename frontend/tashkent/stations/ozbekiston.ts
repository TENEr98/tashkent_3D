import * as THREE from 'three';
import { finish, rounds } from '../../../engine/metro/ends.ts';
import { BED, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { notice, stand } from '../../../engine/metro/signs.ts';
import { slabs } from '../../../engine/metro/skin.ts';
import { art } from './art.ts';
import { BELT, FIELD } from './ozbekiston-art.ts';

// O'zbekiston, 1984: one white vault with belts of carved ganch, brackets like scalloped shells that carry cotton bolls of bronze and milky glass.
// Architects R. Fayzullayev, S. Adylov, A. Tabibov and F. Muzaffarova; lamps by V. Dudin, ceramics by R. Muhamadjanov, ganch by A. Sultanov,
// mosaics by A. Buharbayev. Measured from two photographs along the platform; the belts stand nine metres apart.

const STEP = 9, COUNT = 11, HALF = 51;
const [EDGE, WALL, TRACK, SPRING, RISE] = [5, 8.6, 6.55, 1.86, 4.14];
/** Height of the vault over a place across the hall: fuller than a circle, flatter than an ellipse. */
const R = (WALL ** 2 + RISE ** 2) / (2 * RISE), vault = (z: number) => { const u = Math.min(1, Math.abs(z) / WALL); return SPRING + (RISE - R + Math.sqrt(R * R - (u * WALL) ** 2) + RISE * Math.sqrt(1 - u * u)) / 2; };
/** The vault from wall to wall, `inside` metres nearer to us. */
const arch = (n: number, inside = 0): Point[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = (i / n) * 2 - 1, z = WALL * Math.sin((t * Math.PI) / 2), e = 0.01, [a, b] = [Math.max(-WALL, z - e), Math.min(WALL, z + e)], [dz, dy] = [b - a, vault(b) - vault(a)], long = Math.hypot(dz, dy);
  return [z + (dy / long) * inside, vault(z) - (dz / long) * inside];
});

export default function ozbekiston(k: StationKit) {
  const room = k.room([-HALF, BED, -WALL], [HALF, SPRING + RISE, WALL], { step: STEP, heart: [0, 1.7, 0] });

  const ganch = k.skin('Relief', {
    rough: 0.7, pictures: { belt: art('ozbekiston', 'belt') }, code: `
    tint *= 0.965 + 0.06 * grains(uv, 0.3).g;
    float off = mod(place.x + ${(STEP / 2).toFixed(1)}, ${STEP.toFixed(1)}) - ${(STEP / 2).toFixed(1)};
    if (abs(off) < ${(BELT.wide / 2).toFixed(3)}) {
      vec2 size = vec2(${(1 / BELT.long).toFixed(5)}, ${(1 / BELT.wide).toFixed(5)});
      vec4 g = textureGrad(belt, vec2(uv.y, off) * size + vec2(0.0, 0.5), dx.yx * size, dy.yx * size);
      vec2 slope = g.xy * 2.0 - 1.0;
      n += (up * slope.x + across * slope.y) * 1.35;
      shade *= mix(0.5, 1.0, g.z) * (0.8 + 0.25 * g.a);
    }`,
  });
  const plaster = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.94 + 0.1 * grains(uv, 0.5).g;' });
  // Carving on both sides of a bracket, where it is broad.
  const carved = k.skin('Relief', { rough: 0.65, pictures: { shell: art('ozbekiston', 'shell') }, code: 'tint *= 0.95 + 0.08 * grains(uv, 0.5).g; float deep = smoothstep(0.0, 0.03, vTint.b - vTint.r); if (deep > 0.0) carve(shell, uv / 1.6, dx / 1.6, dy / 1.6, 0.42 * deep, n, shade);' });
  const frame = k.skin('Stone', { rough: 0.35, code: slabs({ size: [1.05, 0.9], kind: 'limestone', drawn: 0.6, seam: 0.003 }) });
  const marble = k.skin('Stone', {
    rough: 0.24, shine: 0.045, code: `
    // Slabs on end, of all lengths.
    float wide = 0.225, col = floor(uv.x / wide), y = place.y + dice(vec2(col, 3.0)) * 1.9, tall = 0.7 + 0.5 * dice(vec2(col, floor(y / 1.9))), in_ = mod(y, 1.9), second = step(tall, in_);
    vec2 id = vec2(col + sign(place.z) * 400.0, floor(y / 1.9) * 2.0 + second), at = vec2(mod(uv.x, wide), in_ - second * tall), full = vec2(wide, mix(tall, 1.9 - tall, second)), from = min(at, full - at);
    tint *= mix(vec3(0.45, 0.45, 0.44), vec3(0.56, 0.55, 0.52), dice(id)) * mix(1.0, marble(quarry(at, id).yx), 0.9) * (0.86 + 0.28 * dice(id + 4.0));
    lean += (across * (dice(id + 3.0) - 0.5) + up * (dice(id + 5.0) - 0.5)) * 0.012;
    float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
    tint *= 1.0 - 0.5 * line;
    gloss *= 1.0 - line;`,
  });
  // Glazed tiles over which water seems to run: dark green and blue, ridges that wander.
  const water = k.skin('Stone', {
    rough: 0.16, shine: 0.05, code: `
    vec2 tile = vec2(0.34, 0.22), id = floor(uv / tile), from = min(mod(uv, tile), tile - mod(uv, tile));
    float slow = grains(uv * vec2(0.5, 1.0), 0.9).g, run = uv.y * 27.0 + sin(uv.x * 11.0 + slow * 7.0) * 1.7 + slow * 5.0, small = smoothstep(0.02, 0.08, point), c = cos(run * 6.2832 * 0.55), s = sin(run * 6.2832 * 0.55);
    n -= (up * s * 0.75 + across * s * cos(uv.x * 11.0 + slow * 7.0) * 0.38) * (1.0 - small);
    shade *= mix(0.72 + 0.28 * c, 0.78, small);
    tint *= mix(vec3(0.085, 0.14, 0.15), vec3(0.4, 0.46, 0.47), smoothstep(-0.2, 1.0, mix(c, 0.35, small)) * (0.5 + 0.5 * slow)) * (0.8 + 0.4 * dice(id));
    float line = max(seam(from.x, 0.003), seam(from.y, 0.003));
    tint *= 1.0 - 0.5 * line;
    gloss *= 1.0 - line;`,
  });
  const black = k.skin('Stone', { rough: 0.2, code: slabs({ size: [0.9, 0.9], kind: 'granite', drawn: 0.6, seam: 0.003 }) });
  const floor = k.skin('Stone', {
    rough: 0.16, mirror: true, code: `
    // Rows across the platform, slabs of two lengths in each.
    bool edge = abs(place.z) > 4.56;
    vec2 p = edge ? place.zx : place.xz;
    float h = edge ? 0.44 : 0.31, row = floor(p.x / h), on = p.y + dice(vec2(row, 2.0)) * 3.0, wide = 0.5 + 0.38 * dice(vec2(floor(on / 1.4), row)), in_ = mod(on, 1.4), second = step(wide, in_);
    vec2 id = vec2(floor(on / 1.4) * 2.0 + second, row + 60.0), at = vec2(in_ - second * wide, p.x - row * h), full = vec2(mix(wide, 1.4 - wide, second), h), from = min(at, full - at);
    float k = dice(id + 2.0);
    tint *= mix(vec3(0.37, 0.345, 0.30), vec3(0.46, 0.455, 0.42), k) * mix(1.0, granite(quarry(at, id)), 0.55) * (0.88 + 0.22 * dice(id + 7.0)) * (0.93 + 0.14 * grains(place.xz, 0.21).g);
    rough = mix(0.11, 0.2, grains(place.xz, 0.17).g) + (edge ? 0.12 : 0.0);
    lean += vec3(dice(id + 1.0) - 0.5, 0.0, dice(id + 3.0) - 0.5) * 0.0045;
    float line = max(seam(from.x, 0.002), seam(from.y, 0.002)), z = abs(place.z);
    tint *= 1.0 - 0.5 * line;
    float yellow = smoothstep(4.41 - point, 4.41 + point, z) * (1.0 - smoothstep(4.5 - point, 4.5 + point, z)), dark = smoothstep(4.5 - point, 4.5 + point, z) * (1.0 - smoothstep(4.57 - point, 4.57 + point, z));
    tint = mix(mix(tint, vec3(0.75, 0.49, 0.05) * (0.8 + 0.3 * grains(place.xz, 1.3).a), yellow), vec3(0.03), dark);
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });

  /** All that runs along the hall, from x0 to x1. `belt`: one in the middle of it. */
  const slice = (node: string, x0: number, x1: number, belt: boolean) => {
    const put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css: string) => k.add(node, look, shapes, css), both = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css: string) => put(look, shapes, css).add(node, look, across(shapes), css);
    const wide = BELT.edge, pieces = belt ? [[x0, -wide], [wide, x1]] : [[x0, x1]];
    for (const [a, b] of pieces) put(ganch, sheet(arch(56), lines(a, b, 0.75, belt ? [-2.8, -2.3, -1.9, -1.5, -1.15, -0.85, -0.6, 0.6, 0.85, 1.15, 1.5, 1.9, 2.3, 2.8] : []), { fine: 0.8, crease: 60 }), '#d6d6d3');
    if (belt) {
      put(ganch, sheet(arch(56, 0.055), [-wide, 0, wide], { fine: 0.8, crease: 60 }), '#dcdcd9');
      for (const s of [1, -1]) { const [low, high] = [arch(56, 0.055), arch(56)]; put(plaster, toward(net(56, 1, (i, j) => { const [z, y] = (j ? high : low)[i]; return [s * wide, y, z, i * 0.5, j * 0.055]; }, () => [s, 0, 0]), [s, 0, 0]), '#d6d6d3'); }
    }
    const fx = lines(x0, x1, 0.9), fz = lines(EDGE, -EDGE, 0.85);
    put(floor, net(fx.length - 1, fz.length - 1, (i, j) => [fx[i], 0, fz[j], fx[i], fz[j]], () => [0, 1, 0]), '#ffffff');
    // The wall from above: a cornice, running water, panels of grey marble in frames, a strip of water, black down to the track.
    const xs = lines(x0, x1, 0.75, belt ? [-0.3, 0.3] : []);
    both(frame, sheet([[WALL, SPRING + 0.02], [WALL - 0.16, SPRING + 0.02], [WALL - 0.2, SPRING - 0.1], [WALL - 0.05, SPRING - 0.17]], xs, { crease: 20 }), '#cdc6b8');
    both(water, sheet([[WALL - 0.05, SPRING - 0.17], [WALL - 0.05, 1.24]], xs), '#ffffff');
    both(water, sheet([[WALL - 0.05, -0.27], [WALL - 0.02, -0.43]], xs), '#ffffff');
    both(black, sheet([[WALL - 0.03, -0.43], [WALL - 0.03, BED]], xs), '#1b1b1c');
    for (const [a, b] of belt ? [[x0, -0.3], [0.3, x1]] : [[x0, x1]]) {
      both(marble, sheet([[WALL - 0.03, 1.14], [WALL - 0.03, -0.16]], lines(a, b, 0.75)), '#ffffff');
      for (const [y0, y1] of [[1.13, 1.24], [-0.27, -0.16]]) both(frame, sheet([[WALL - 0.03, y1], [WALL - 0.1, y1], [WALL - 0.1, y0], [WALL - 0.03, y0]], lines(a, b, 0.75), { crease: 10 }), '#c4bdae');
    }
    if (belt) {
      both(water, sheet([[WALL - 0.04, 1.24], [WALL - 0.04, -0.27]], [-0.3, 0, 0.3]), '#ffffff');
      for (const s of [1, -1]) both(frame, block([s > 0 ? 0.3 : -0.41, -0.16, WALL - 0.1], [s > 0 ? 0.41 : -0.3, 1.13, WALL], { bare: 'z+y-y+', fine: 0.7 }), '#c4bdae');
    }
  };
  slice('bay', -STEP / 2, STEP / 2, true);
  for (const s of [1, -1]) { const [a, b] = [s * ((STEP * COUNT) / 2), s * HALF]; slice('hall', Math.min(a, b), Math.max(a, b), false); tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, 1.5, 'hall', (a + b) / 2); }
  tracks(k, room, { z: TRACK, edge: EDGE, wall: WALL }, STEP);

  // The bracket: below, scallops from the foot on the wall out to the tip; above, along the vault, round the mouth of the shell and back over the arm.
  const curve = (from: Point, to: Point, sag: number, n: number): Point[] => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, [dz, dy] = [to[0] - from[0], to[1] - from[1]], b = 4 * sag * t * (1 - t); return [from[0] + dz * t - dy * b, from[1] + dy * t + dz * b]; });
  const chain = (start: Point, parts: [Point, number, number][]) => parts.reduce<Point[]>((all, [to, sag, n]) => [...all, ...curve(all.at(-1)!, to, sag, n)], [start]);
  const TIP = 4.14;
  const under = chain([WALL - 0.3, 1.72], [[[8.06, 2.32], -0.16, 4], [[7.66, 2.72], -0.18, 4], [[7.2, 2.93], -0.2, 4], [[6.72, 2.95], -0.2, 4], [[5.3, 3.02], -0.11, 7], [[TIP, 2.92], 0.03, 5]]);
  const along = (a: number, b: number, n: number): Point[] => Array.from({ length: n }, (_, i) => { const z = a + ((b - a) * (i + 1)) / n; return [z, vault(z) + 0.02]; });
  const over: Point[] = [[WALL, 1.72], ...along(WALL - 0.02, 6.32, 12), ...chain([6.32, vault(6.32)], [[[6.62, 3.86], 0.16, 3], [[6.3, 3.5], 0.2, 3], [[6.36, 3.24], -0.12, 2]]).slice(1), ...curve([6.36, 3.24], [TIP, 3.17], 0, 8)];
  const many = under.length - 1, upper = (i: number): Point => { const t = (i / many) * (over.length - 1), j = Math.min(over.length - 2, Math.floor(t)), f = t - j; return [over[j][0] + (over[j + 1][0] - over[j][0]) * f, over[j][1] + (over[j + 1][1] - over[j][1]) * f]; };
  const both = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css: string) => k.add('bay', look, shapes, css).add('bay', look, across(shapes), css);
  const T = 0.15;
  for (const s of [1, -1]) {
    const side = toward(net(many, 4, (i, j) => { const [a, b] = [under[i], upper(i)], t = j / 4, z = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return [s * T, y, z, z, y]; }, () => [s, 0, 0]), [s, 0, 0]);
    // Bluish white tells the look where carving lies: on the broad part, not along its edges.
    k.add('bay', carved, [...side.map(g => g.clone()), ...across(side)], (_, y, z) => new THREE.Color(Math.abs(z) > 6.45 && y > 2.5 && y < vault(z) - 0.1 ? '#d2d2dc' : '#d8d8d5'));
  }
  both(plaster, toward(net(many, 2, (i, j) => [(j - 1) * T, under[i][1], under[i][0], j * T, i * 0.2]), [0, -1, 0]), '#d4d4d1');
  const top = over.slice(13);
  both(plaster, toward(net(top.length - 1, 2, (i, j) => [(j - 1) * T, top[i][1], top[i][0], j * T, i * 0.2]), [0, 1, 0]), '#d8d8d5');
  both(plaster, toward(net(2, 1, (i, j) => [(i - 1) * T, j ? 3.17 : 2.92, TIP, i * T, j]), [0, 0, -1]), '#d8d8d5');
  // Its foot on the wall, a capital that looks out under the cornice.
  both(frame, block([-0.2, 1.42, WALL - 0.34], [0.2, 1.74, WALL], { bare: 'z+', fine: 0.5 }), '#d2ccc0');
  both(plaster, block([-0.17, 1.74, WALL - 0.3], [0.17, 1.98, WALL], { bare: 'z+y-', fine: 0.5 }), '#d8d8d5');

  // The lamps: a bronze post on the tip, three curved arms, a calyx on each with four lobes of milky glass. A modern lamp under the tip.
  const bronze = k.skin('Metal', { rough: 0.5, metal: 0.45, both: true, code: 'tint *= 0.8 + 0.5 * grains(uv, 1.3).g;' });
  const milk = k.skin('Glow', { rough: 0.3, shine: 0.045, glow: 1.6, code: 'float soft = clamp(dot(n, normalize(cameraPosition - vPlace)), 0.0, 1.0); vec4 g = grains(uv + floor(place.xz * 1.3) * 0.37, 1.1); tint *= mix(vec3(0.95, 0.68, 0.4), vec3(1.0, 0.9, 0.72), soft) * (0.86 + 0.28 * g.g); glow = (0.3 + 0.95 * pow(soft, 1.7)) * (0.7 + 0.55 * smoothstep(0.75, 0.1, uv.y)) * (0.8 + 0.4 * g.g);' });
  const white = k.skin('Glow', { rough: 0.5, glow: 45 }), beam = k.skin('Glow', { rough: 0.5, glow: 420 });
  const POST = 4.56, hold = (r: number, a: number, y: number): [number, number, number] => [Math.sin(a) * r, y, POST - Math.cos(a) * r];
  const rod = (x: number, z: number, levels: [number, number][], sides = 8) => column(ring(1, sides), levels, { crease: 50, fine: 9 }).translate(x, 0, z);
  both(bronze, rod(0, POST, [[3.17, 0.11], [3.21, 0.11], [3.22, 0.075], [3.52, 0.075], [3.53, 0.11], [3.66, 0.11], [3.67, 0.07], [3.84, 0.07], [3.85, 0.045], [3.88, 0.04]]), '#6b5744');
  for (const a of [0, 2.094, -2.094]) {
    const path = new THREE.CatmullRomCurve3([[0.08, 3.6], [0.24, 3.6], [0.33, 3.5], [0.38, 3.36], [0.56, 3.33], [0.95, 3.33], [1.03, 3.38], [1.04, 3.54], [1.1, 3.6]].map(([r, y]) => new THREE.Vector3(...hold(r, a, y))), false, 'catmullrom', 0.2);
    both(bronze, new THREE.TubeGeometry(path, 12, 0.042, 4), '#6b5744');
    const [cx, , cz] = hold(0.74, a, 0);
    both(bronze, rod(cx, cz, [[3.2, 0.035], [3.24, 0.05], [3.27, 0.075], [3.39, 0.075], [3.4, 0.045], [3.5, 0.045], [3.52, 0.09], [3.56, 0.06]], 7), '#6b5744');
    // Four narrow points of the calyx rise between the lobes, each with a flower at its tip.
    const N = 24, point = (i: number) => Math.max(0, Math.cos((i / N) * Math.PI * 8)) ** 3;
    both(bronze, net(N, 4, (i, j) => { const turn = (i / N) * Math.PI * 2 + a, t = j / 4, r = 0.05 + 0.3 * Math.sin(Math.min(1, t * 1.25) * 1.5) + 0.09 * point(i) * t ** 2, y = 3.54 + 0.15 * t ** 1.3 + 0.36 * point(i) * t ** 1.4; return [cx + Math.sin(turn) * r, y, cz + Math.cos(turn) * r, i * 0.07, t * 0.3]; }), '#665240');
    for (let i = 0; i < 4; i++) {
      const tip = (i / 4) * Math.PI * 2 + a, [sx, sz] = [Math.sin(tip), Math.cos(tip)];
      both(bronze, net(4, 1, (p, q) => { const w = [-0.075, -0.04, 0, 0.04, 0.075][p], h = q ? [0.02, 0.045, 0.12, 0.045, 0.02][p] : [0, -0.05, -0.08, -0.05, 0][p]; return [cx + sx * 0.44 + sz * w, 4.03 + h, cz + sz * 0.44 - sx * w, p * 0.03, q * 0.1]; }), '#665240');
      const turn = ((i + 0.5) / 4) * Math.PI * 2 + a, u = [Math.sin(turn), Math.cos(turn)], A = Math.PI;
      // A lobe: a thick disc of stone that swells outwards, hollow to the lamp within.
      both(milk, facing(net(10, 6, (p, q) => { const s = (p / 10 - 0.5) * A * 0.96, t = (q / 6 - 0.5) * A * 0.96, side = Math.sin(s) * Math.cos(t) ** 0.8 * 0.222, out = 0.17 + Math.cos(s) * Math.cos(t) ** 0.8 * 0.235, y = 3.98 + Math.sin(t) * 0.29; return [cx + u[0] * out + u[1] * side, y, cz + u[1] * out - u[0] * side, p * 0.05, q / 6]; }, (p, q) => { const s = (p / 10 - 0.5) * A * 0.96, t = (q / 6 - 0.5) * A * 0.96, side = Math.sin(s) * Math.cos(t), out = Math.cos(s) * Math.cos(t); return [u[0] * out + u[1] * side, Math.sin(t) * 0.8, u[1] * out - u[0] * side]; })), '#fff3dc');
    }
    // What shines out of it upwards, onto the vault.
    both(beam, new THREE.CircleGeometry(0.085, 8).rotateX(-Math.PI / 2).translate(cx, 4.02, cz), '#f2f3ff');
  }
  both(bronze, rod(0.0, 4.42, [[2.72, 0.05], [2.74, 0.06], [2.94, 0.06]], 8), '#8a8378');
  both(white, toward(net(1, 1, (i, j) => [(i - 0.5) * 0.26, 2.9 + j * 0.035, 4.16 + (1 - j) * 0.13 - 0.02, i, j]), [0, -1, -0.3]), '#ffffff');

  // The name in the running water, every third bay.
  const steel = k.skin('Metal', { rough: 0.4, metal: 0.25, thin: true }), name = words('УЗБЕКИСТАНСКАЯ', { high: 0.33, thick: 0.05, deep: 0.05, pitch: 0.405 });
  for (const s of [1, -1] as const) for (const x of [-31.5, -4.5, 22.5]) { k.add('hall', steel, name.shape.clone().rotateY(s > 0 ? Math.PI : 0).translate(x, 1.3, s * (WALL - 0.06)), '#dcd9cf'); notice(k, x, s, { wall: WALL - 0.1, y: 0.78 }); }

  // Benches in the middle: a box of stone, a seat and a back of wood, a board on a pole.
  const wood = k.once('bench wood', 'Stone', { rough: 0.35, code: 'vec4 g = grains(uv * vec2(0.25, 3.0), 1.7); tint *= 0.72 + g.g * 0.5;' });
  for (const x of [-42, -27, -12, 3, 18, 33]) {
    k.add('hall', frame, block([x - 0.85, 0, -0.42], [x + 0.85, 0.38, 0.42], { bare: 'y-', fine: 0.6 }), '#b8b3a7').add('hall', wood, [...block([x - 1.05, 0.38, -0.52], [x + 1.05, 0.45, 0.52], { fine: 0.6 }), ...block([x - 1.0, 0.45, -0.03], [x + 1.0, 0.72, 0.03], { bare: 'y-', fine: 0.6 })], '#6d3f24');
    k.post(x, 0, 2.1, 1.04, 0, 0.5);
    stand(k, x);
  }

  // Mosaics over both stairs.
  for (const end of [1, -1] as const) {
    const page = end > 0 ? 'sun' : 'cotton', stones = k.skin('Stone', { rough: 0.24, pictures: { [page]: art('ozbekiston', page, '#5e4a3e') }, code: `vec4 p = texture2D(${page}, uv); vec2 m = uv * vec2(${FIELD.wide.toFixed(1)}, ${FIELD.high.toFixed(1)}); tint = p.rgb * mix(1.0, marble(m * 2.3), 0.9) * (0.85 + 0.3 * grains(m, 1.1).g); lean += across * (dice(floor(p.rg * 61.0)) - 0.5) * 0.02;` }), zs = lines(-FIELD.wide / 2, FIELD.wide / 2, 0.45), foot = 3.06;
    k.add('hall', stones, toward(net(zs.length - 1, 5, (i, j) => { const z = zs[i], y = foot + ((Math.max(foot, vault(z) - 0.05) - foot) * j) / 5; return [end * (HALF - 0.03), y, z, 0.5 + (end * z) / FIELD.wide, (y - foot) / FIELD.high]; }), [-end, 0, 0]), '#ffffff');
    k.add('hall', plaster, toward(net(40, 1, (i, j) => { const [z, y] = arch(40, j * 0.12)[i]; return [end * (HALF - 0.035), y, z, i, j]; }), [-end, 0, 0]), '#dededb');
    const upper = finish(k, room, { end, half: HALF, stairs: 2.9, top: SPRING + RISE - 0.8, wall: WALL, track: TRACK, exits: end > 0 ? [4, 5, 6] : [1, 2, 3], looks: {}, floor: 5.6, long: 28, wide: 8.6, high: 3.3 }, {
      stone: r => k.skin('Stone', { rough: 0.3, code: slabs({ size: [0.6, 0.3], shift: 0.5, kind: 'limestone', drawn: 0.8, seam: 0.003, dark: 0.7, vary: 0.06 }) }, r),
      floor: r => k.skin('Stone', { rough: 0.15, mirror: true, code: slabs({ size: [0.7, 0.31], shift: 'wild', kind: 'granite', drawn: 0.6, seam: 0.003, vary: 0.12, lean: 0.002 }) + 'tint *= vec3(1.35, 1.27, 1.12);' }, r),
    });
    rounds(k, upper, end, { glow: 34, section: ring(0.34, 16).map(([a, b]): Point => [a, b]), looks: { ceiling: k.skin('Plaster', { rough: 0.6 }, upper.room), pillar: k.skin('Stone', { rough: 0.22, code: slabs({ size: [0.267, 0.9], shift: 0.5, kind: 'marble', seam: 0.003 }) }, upper.room), foot: k.skin('Stone', { rough: 0.2 }, upper.room), rim: k.skin('Metal', { rough: 0.45, metal: 0.7 }, upper.room) }, css: { pillar: '#b9b5ab', foot: '#1b1b1c', rim: '#5a4c3c', lamp: '#fffaf2', ceiling: '#e2e1dc' } });
  }
  k.walk(-HALF, HALF, -EDGE, EDGE);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT, half: HALF };
}
