import * as THREE from 'three';
import { across, block, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from './kit.ts';
import { float, type Room, slabs } from './skin.ts';

// Parts that stand in every station alike: the track with its rails, lamps, benches.

/** Heads of the rails, and the bed they lie on, under the floor of the platform; metres. */
export const [RAIL, BED] = [-1.1, -1.55];

export interface Track { /** Middle of the track; the other one is on the other side. */ z: number; /** Edge of the platform and the wall behind the track. */ edge: number; wall: number }
/** Section of a rail of fifty kilos a metre, from one edge of its foot over the head to the other; its head is at y = 0. */
const PROFILE: Point[] = [[-0.066, -0.152], [-0.066, -0.143], [-0.013, -0.126], [-0.009, -0.046], [-0.036, -0.034], [-0.036, -0.008], [-0.027, 0], [0.027, 0], [0.036, -0.008], [0.036, -0.034], [0.009, -0.046], [0.013, -0.126], [0.066, -0.143], [0.066, -0.152]];
/**
 * Both tracks of a hall with one platform between them, one bay long, as photographs show them: sleepers sunk into concrete so that their ends
 * look out into the gutter between the rails, clips on every one, the covered third rail by the wall, the dark under the edge.
 * Gauge 1520 mm, the head of the rail 1.1 m under the platform. `at`: where its middle lies along the hall.
 */
export function tracks(kit: StationKit, room: Room, { z, edge, wall }: Track, step: number, node = 'bay', at = 0) {
  const dirt = kit.skin('Plaster', {
    rough: 0.95, shine: 0.02, code: `
    vec4 g = grains(uv, 0.55), f = grains(uv, 2.7);
    // Dust of the brakes lies thick by the rails, water has washed the gutter.
    float aside = abs(abs(place.z) - ${float(z)}), near = smoothstep(0.55, 0.05, abs(aside - 0.795)) * step(place.y, -1.0);
    tint *= (0.66 + g.g * 0.42 + f.a * 0.3) * mix(vec3(1.0), vec3(0.52, 0.42, 0.34), near * (0.55 + 0.45 * g.r));
    tint *= 1.0 - 0.22 * smoothstep(0.55, 0.9, f.g) * step(place.y, -1.0);`,
  }, room);
  // One look for rails and what holds them: bright where wheels run, brown and oily elsewhere.
  const steel = kit.skin('Metal', { rough: 0.3, metal: 1, code: 'float run = smoothstep(-1.1055, -1.1015, place.y), g = grains(vec2(place.x, uv.y * 3.0), 1.3).g; tint = mix(vec3(0.115, 0.07, 0.048) * (0.6 + 0.9 * g), vec3(0.62, 0.61, 0.60) * (0.85 + 0.25 * g), run); metal = mix(0.35, 0.72, run); rough = mix(0.62, 0.2 + 0.1 * g, run);' }, room);
  const xs = lines(-step / 2, step / 2, 1), put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css: string) => { const here = [shapes].flat().map(g => (at ? g.translate(at, 0, 0) : g)); kit.add(node, look, here, css).add(node, look, across(here), css); };
  // Concrete up to the sleepers, the gutter, the dark under the platform.
  const top = RAIL - 0.2, low = top - 0.3, bed: Point[] = [[wall, top + 0.03], [z + 1.34, top - 0.02], [z + 0.46, top - 0.035], [z + 0.46, low], [z - 0.46, low], [z - 0.46, top - 0.035], [edge - 0.42, top - 0.02], [edge - 0.42, -0.24], [edge, -0.2], [edge, 0]];
  put(dirt, sheet(bed, xs, { fine: 0.7, crease: 20 }), '#857a6e');
  const count = Math.round(step / 0.6), pitch = step / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * pitch - step / 2;
    for (const s of [1, -1]) {
      const at = z + s * 0.795;
      // The end of a sleeper over the gutter, and its back as far as the concrete lets one see it.
      put(dirt, block([x - 0.125, low + 0.06, Math.min(z + s * 0.37, z + s * 1.3)], [x + 0.125, top, Math.max(z + s * 0.37, z + s * 1.3)], { bare: s > 0 ? 'y-z+' : 'y-z-', fine: 1 }), '#443b34');
      put(steel, net(1, 1, (u, v) => [x + (u - 0.5) * 0.16, top + 0.02, at + (0.5 - v) * 0.34, u, v], () => [0, 1, 0]), '#ffffff');
      // Two clips hold the foot of the rail.
      for (const w of [1, -1]) put(steel, wedge(x, top + 0.022, at + w * 0.045, at + w * 0.125, 0.05, 0.058), '#ffffff');
    }
  }
  for (const s of [1, -1]) put(steel, sheet(PROFILE.map(([a, b]): Point => [z + s * 0.795 - a, RAIL + b]).reverse(), [-step / 2, step / 2], { crease: 45, fine: 1 }), '#ffffff');
  const third = z + 1.46;
  put(dirt, block([-step / 2, RAIL + 0.14, third - 0.12], [step / 2, RAIL + 0.26, third + 0.1], { bare: 'x-x+', fine: 2 }), '#6f6252');
}
/** A lump of iron that slopes from its back at `to` down onto what it holds at `from`. */
function wedge(x: number, y: number, from: number, to: number, half: number, high: number) {
  const way = Math.sign(to - from), side = (w: number) => net(1, 1, (i, j) => [x + w * half, y + (i ? high * (j ? 1 : 0) : j * 0.02), i ? to : from, i, j], () => [w, 0, 0]);
  return [
    net(1, 1, (i, j) => [x + (i * 2 - 1) * half, y + (j ? high : 0.02), j ? to - way * 0.02 : from, i, j], () => [0, 0.8, -way * 0.6]),
    side(1), side(-1),
  ].map(facing);
}

/** A tube that lights, lying along x. */
export function tube(x0: number, x1: number, y: number, z: number, r = 0.013) {
  const round = ring(r, 6);
  return sheet(round.map(([a, b]): Point => [z + a, y + b]), lines(x0, x1, 0.6), { crease: 70 });
}

/** A wooden bench on bent tubes: its middle, and which way it lies, radians. */
export function bench(kit: StationKit, room: Room, x: number, z: number, turn = 0, long = 1.5, css = '#8a5a33') {
  const wood = kit.once('bench wood', 'Stone', { rough: 0.35, code: 'vec4 g = grains(uv * vec2(0.25, 3.0), 1.7); tint *= 0.72 + g.g * 0.5; float gap = abs(fract(uv.y / 0.11) - 0.5) * 0.11; tint *= 1.0 - 0.7 * seam(0.055 - gap, 0.006);' }, room), iron = kit.once('bench iron', 'Metal', { rough: 0.4, metal: 1 }, room);
  const stand = (shapes: THREE.BufferGeometry[]) => shapes.map(g => g.rotateY(turn).translate(x, 0, z));
  kit.add('hall', wood, stand(block([-long / 2, 0.41, -0.22], [long / 2, 0.47, 0.22], { fine: 0.25 })), css);
  for (const u of [-1, 1]) for (const v of [-0.14, 0.14]) {
    const bow = new THREE.CatmullRomCurve3([[-0.05, 0.41, 0], [-0.07, 0.2, 0], [0, 0.03, 0], [0.16, 0.02, 0], [0.27, 0.05, 0]].map(([a, b]) => new THREE.Vector3(u * (long / 2 - 0.3 + a * -1), b, v)));
    kit.add('hall', iron, stand([new THREE.TubeGeometry(bow, 8, 0.016, 5)]), '#17181a');
  }
  const c = Math.abs(Math.cos(turn)) * long + Math.abs(Math.sin(turn)) * 0.5, s = Math.abs(Math.sin(turn)) * long + Math.abs(Math.cos(turn)) * 0.5;
  kit.post(x, z, c, s, 0, 0.5);
}

/** An inset of metal in the wall behind a track, as several stations of the first lines have: five cups one over another (or as many `rows`), a metre wide. `side` 1 or -1. */
export function cups(kit: StationKit, x: number, side: 1 | -1, { wall, foot, top, rows = 5, plate, ring: rim = plate, back }: { wall: number; foot: number; top: number; rows?: number; plate: THREE.Material; ring?: THREE.Material; back: THREE.Material }, tones = ['#a8a49d', '#9b978f', '#8f8b84', '#b5b1aa']) {
  const N = 16, round = ring(1, N), high = (top - foot) / rows, on = (shapes: THREE.BufferGeometry[]) => (side > 0 ? shapes : across(shapes)).map(g => g.translate(x, 0, 0)), front = (shapes: THREE.BufferGeometry[]) => on(toward(shapes, [0, 0, -1]));
  kit.add('hall', back, front(sheet([[wall + 0.1, top], [wall + 0.1, foot]], [-0.5, 0, 0.5], { fine: 1 })), '#2a2522');
  for (const e of [1, -1]) kit.add('hall', plate, on(block([e * 0.48 - 0.02, foot, wall - 0.04], [e * 0.48 + 0.02, top, wall + 0.1], { fine: 1, bare: 'z+y-y+' })), tones[2]);
  for (let n = 0; n < rows; n++) {
    const y = foot + (n + 0.5) * high, square = (i: number) => { const [a, b] = round[i], m = Math.max(Math.abs(a), Math.abs(b)); return [(a / m) * 0.45, (b / m) * (high / 2 - 0.012)]; };
    kit.add('hall', plate, front([net(N, 3, (i, j) => { const t = j / 3, [a, b] = round[i], [p, q] = square(i), u = a * 0.3 * t + p * (1 - t), v = b * 0.3 * t + q * (1 - t), bend = (Math.abs(u) / 0.45) ** 2 * (Math.abs(v) / 0.43) ** 2; return [u, y + v, wall - 0.1 + bend * 0.09, u, v]; })]), tones[0]);
    for (let k = 0; k < 4; k++) {
      const r = 0.3 - k * 0.03, wallOf = net(N, 1, (a, j) => [round[a][0] * r, y + round[a][1] * r, wall - 0.1 + (k + j) * 0.03, a * 0.05, j * 0.03], a => [-round[a][0], -round[a][1], 0]);
      kit.add('hall', k % 2 ? rim : plate, [...on([facing(wallOf)]), ...front([net(N, 1, (a, j) => { const q = j ? r - 0.03 : r; return [round[a][0] * q, y + round[a][1] * q, wall - 0.07 + k * 0.03, round[a][0] * q, round[a][1] * q]; })])], tones[k % 2 ? 2 : 1]);
    }
    kit.add('hall', rim, front([net(N, 2, (i, j) => { const r = 0.18 * (1 - j / 2); return [round[i][0] * r, y + round[i][1] * r, wall + 0.02, round[i][0] * r, round[i][1] * r]; })]), tones[3]);
  }
}

/** Black polished slabs of any width, as they lie at the foot of a wall. */
export const plinth = (kit: StationKit, room: Room) => kit.skin('Stone', { rough: 0.22, code: slabs({ size: [0.34, 0.6], shift: 'wild', kind: 'granite', drawn: 0.8, vary: 0.2, lean: 0.006, seam: 0.005, dark: 1.9 }) }, room);
