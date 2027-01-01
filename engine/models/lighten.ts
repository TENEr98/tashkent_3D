// Runs in a thread of its own, see many.ts.
import { MeshoptSimplifier as meshopt } from 'three/addons/libs/meshopt_simplifier.module.js';

/** Numbers that every point has, as three.js keeps them: `size` of them a point, each point `stride` further on. */
export interface Numbers { array: ArrayLike<number>; size: number; stride: number; offset: number }
/** Without an index every three points are a triangle. Things are drawn `stretch` times as long, high and wide as their shape is. */
export interface Shape { points: number; place: Numbers; normal?: Numbers; uv?: Numbers; others: Numbers[]; index: ArrayLike<number> | null; stretch: [number, number, number]; errors: readonly number[] }
/** Triangles of the shape as it is and of its lighter copies, one copy after another; `starts` says where each begins and, at last, where they end. */
export interface Lighter { index: Uint16Array | Uint32Array; starts: number[] }

/** What a turn of the surface weighs next to an error in metres, and a shift of its picture on a model one metre long. Found by trial: with these, copies of cars, people and monuments look most like the full ones. */
const [TURN, SHIFT] = [2, 30];

/**
 * Makes lighter copies of a shape: other triangles on the same points, so that colours, pictures, bones and shaders go on working.
 * The surface of a copy strays from the true one by no more metres than its error.
 */
export async function lighten({ points, place, normal, uv, others, index, stretch, errors }: Shape): Promise<Lighter> {
  await meshopt.ready;
  const read = ({ array, size, stride, offset }: Numbers) => Array.from({ length: size }, (_, k) => (i: number) => array[i * stride + offset + k]);
  const [turns, shifts] = [normal, uv].map(numbers => (numbers ? read(numbers) : []));
  const columns = [...read(place), ...turns, ...shifts, ...others.flatMap(read)];
  const pick = (some: typeof columns) => Float32Array.from({ length: points * some.length }, (_, i) => some[i % some.length](Math.floor(i / some.length)));
  // Shapes come as loose triangles. Points that are the same in everything become one, or no triangle would have neighbours.
  const weld = () => {
    let same = meshopt.generatePositionRemap(pick(columns.slice(0, 3)), 3);
    // It compares three numbers at a time.
    for (let c = 3; c < columns.length; c += 2) {
      const so = same;
      same = meshopt.generatePositionRemap(pick([i => so[i], columns[c], columns[c + 1] ?? (() => 0)]), 3);
    }
    return same;
  };
  const full = index ? Uint32Array.from(index) : weld();
  const places = pick(read(place).map((column, k) => i => column(i) * stretch[k]));
  const looks = pick([...turns, ...shifts, () => 0]);
  const weights = [...turns.map(() => TURN), ...shifts.map(() => SHIFT * meshopt.getScale(places, 3)), 0];
  const copies = errors.map(error => (error ? meshopt.simplifyWithAttributes(full, places, 3, looks, weights.length, weights, null, 0, error, ['ErrorAbsolute', 'Prune', 'Permissive'])[0] : full));
  const starts = copies.reduce((list, copy) => [...list, list.at(-1)! + copy.length], [0]);
  const all = new (points > 65_535 ? Uint32Array : Uint16Array)(starts.at(-1)!);
  copies.forEach((copy, i) => all.set(copy, starts[i]));
  return { index: all, starts };
}

if ('WorkerGlobalScope' in globalThis) addEventListener('message', async ({ data }: MessageEvent<Shape>) => {
  const answer = await lighten(data).catch(error => void console.error('this shape stays heavy', error));
  postMessage(answer ?? null);
});
