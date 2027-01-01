import * as THREE from 'three';
import { across, block, lines, type Point, ring, sheet, type StationKit } from './kit.ts';
import type { Room } from './skin.ts';
import { slabs } from './skin.ts';

// Parts that stand in every station alike: the track with its rails, lamps, benches.

/** Heads of the rails, and the bed they lie on, under the floor of the platform; metres. */
export const [RAIL, BED] = [-1.1, -1.55];

export interface Track { /** Middle of the track; the other one is on the other side. */ z: number; /** Edge of the platform and the wall behind the track. */ edge: number; wall: number }
/** Both tracks of a hall with one platform between them, one bay long: bed with a gutter, half-sleepers, rails, the covered third rail by the wall, the dark under the edge. */
export function tracks(kit: StationKit, room: Room, { z, edge, wall }: Track, step: number, node = 'bay') {
  const dirt = kit.skin('Plaster', { rough: 0.95, shine: 0.02, code: 'vec4 g = grains(uv, 0.7), f = grains(uv, 2.9); tint *= 0.62 + g.g * 0.5 + f.a * 0.35;' }, room);
  const steel = kit.skin('Metal', { rough: 0.32, metal: 1 }, room), rust = kit.skin('Metal', { rough: 0.7, metal: 1 }, room);
  const xs = lines(-step / 2, step / 2, 1), put = (look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css: string) => kit.add(node, look, shapes, css).add(node, look, across(shapes), css);
  // Under the platform, the bed with its gutter, up to the wall.
  const bed: Point[] = [[wall, BED + 0.06], [z + 0.45, BED], [z + 0.38, BED - 0.25], [z - 0.38, BED - 0.25], [z - 0.45, BED], [edge - 0.45, BED + 0.02], [edge - 0.45, -0.24], [edge, -0.2], [edge, 0]];
  put(dirt, sheet(bed, xs, { fine: 0.7, crease: 20 }), '#6a5c50');
  const pitch = 0.6, count = Math.round(step / pitch);
  for (let i = 0; i < count; i++) for (const s of [1, -1]) put(dirt, block([(i + 0.5) * pitch - step / 2 - 0.13, BED, z + s * 0.9 - 0.45], [(i + 0.5) * pitch - step / 2 + 0.13, BED + 0.2, z + s * 0.9 + 0.45], { bare: 'y-', fine: 1 }), '#5a4e45');
  for (const s of [1, -1]) {
    const at = z + s * 0.795, line = (w: number, y0: number, y1: number): Point[] => [[at + w, y0], [at + w, y1], [at - w, y1], [at - w, y0]];
    // Walked round from outside: the other way than the hall.
    put(steel, sheet(line(0.036, RAIL - 0.03, RAIL), [-step / 2, step / 2], { crease: 10 }), '#b9b6b0');
    put(rust, sheet([[at + 0.07, RAIL - 0.18], [at + 0.012, RAIL - 0.15], [at + 0.012, RAIL - 0.04], [at + 0.036, RAIL - 0.03]], [-step / 2, step / 2]), '#5a463a');
    put(rust, sheet([[at - 0.036, RAIL - 0.03], [at - 0.012, RAIL - 0.04], [at - 0.012, RAIL - 0.15], [at - 0.07, RAIL - 0.18]], [-step / 2, step / 2]), '#5a463a');
  }
  const third = z + 1.46;
  put(dirt, block([-step / 2, RAIL + 0.14, third - 0.12], [step / 2, RAIL + 0.26, third + 0.1], { bare: 'x-x+', fine: 2 }), '#6d5a40');
}

/** A tube that lights, lying along x. */
export function tube(x0: number, x1: number, y: number, z: number, r = 0.013) {
  const round = ring(r, 6);
  return sheet(round.map(([a, b]): Point => [z + a, y + b]).reverse(), lines(x0, x1, 0.6), { crease: 70 });
}

/** A wooden bench on bent tubes: its middle, and which way it lies, radians. */
export function bench(kit: StationKit, room: Room, x: number, z: number, turn = 0, long = 1.5) {
  const wood = kit.once('bench wood', 'Stone', { rough: 0.35, code: 'vec4 g = grains(uv * vec2(0.25, 3.0), 1.7); tint *= 0.72 + g.g * 0.5; float gap = abs(fract(uv.y / 0.11) - 0.5) * 0.11; tint *= 1.0 - 0.7 * seam(0.055 - gap, 0.006);' }, room), iron = kit.once('bench iron', 'Metal', { rough: 0.4, metal: 1 }, room);
  const stand = (shapes: THREE.BufferGeometry[]) => shapes.map(g => g.rotateY(turn).translate(x, 0, z));
  kit.add('hall', wood, stand(block([-long / 2, 0.41, -0.22], [long / 2, 0.47, 0.22], { fine: 0.25 })), '#8a5a33');
  for (const u of [-1, 1]) for (const v of [-0.14, 0.14]) {
    const bow = new THREE.CatmullRomCurve3([[-0.05, 0.41, 0], [-0.07, 0.2, 0], [0, 0.03, 0], [0.16, 0.02, 0], [0.27, 0.05, 0]].map(([a, b]) => new THREE.Vector3(u * (long / 2 - 0.3 + a * -1), b, v)));
    kit.add('hall', iron, stand([new THREE.TubeGeometry(bow, 8, 0.016, 5)]), '#17181a');
  }
  const c = Math.abs(Math.cos(turn)) * long + Math.abs(Math.sin(turn)) * 0.5, s = Math.abs(Math.sin(turn)) * long + Math.abs(Math.cos(turn)) * 0.5;
  kit.post(x, z, c, s, 0, 0.5);
}

/** Black polished slabs of any width, as they lie at the foot of a wall. */
export const plinth = (kit: StationKit, room: Room) => kit.skin('Stone', { rough: 0.22, code: slabs({ size: [0.34, 0.6], shift: 'wild', kind: 'granite', drawn: 0.8, vary: 0.2, lean: 0.006, seam: 0.005, dark: 1.9 }) }, room);
