// What every corner of a hall sees: how much of the lamps, and which triangle lies in each of many directions. Several threads share the corners.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { type Parts, Rays, shared } from './rays.ts';

const TINY = 0.004, CHUNK = 256;
/** The computer belongs to its owner: a third of it at most. */
const THREADS = Math.max(1, Math.min(3, Math.floor(availableParallelism() / 3)));

export interface Ask {
  /** Places and directions, three numbers a corner; lamps, ten numbers each: place, direction, size, light in three colours. */
  at: Float32Array; out: Float32Array; lamps: Float64Array;
  /** Directions of a half-sphere, and how many looks at the lamps. */
  fan: number[][]; looks: number;
}
export interface Seen {
  /** Light straight from the lamps and the way it comes from, three numbers a corner. */
  first: Float32Array; lead: Float32Array;
  /** By every direction: which triangle (0: none, else its number and one more) and where on it. */
  met: Uint32Array; mu: Float32Array; mv: Float32Array;
  /** 1: lies inside of something else. */
  shut: Uint32Array;
}

/** Two axes across a direction. */
export function axes(x: number, y: number, z: number) {
  const long = Math.hypot(x, y, z) || 1, n = [x / long, y / long, z / long], [p, q] = Math.abs(n[0]) > 0.9 ? [0, 1] : [1, 0];
  // (p, q, 0) x n
  let a = [q * n[2], -p * n[2], p * n[1] - q * n[0]];
  const l = Math.hypot(...a);
  a = a.map(v => v / l);
  return [n, a, [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]];
}

function look({ at, out, lamps, fan, looks }: Ask, rays: Rays, { first, lead, met, mu, mv, shut }: Seen, turn: Int32Array, told: () => void) {
  const all = at.length / 3, count = lamps.length / 10, many = fan.length, pick = new Float64Array(count);
  for (let from = Atomics.add(turn, 0, CHUNK); from < all; from = Atomics.add(turn, 0, CHUNK)) {
    for (let i = from; i < Math.min(all, from + CHUNK); i++) {
      const [n, a, b] = axes(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]), [nx, ny, nz] = n, x = at[i * 3] + nx * TINY, y = at[i * 3 + 1] + ny * TINY, z = at[i * 3 + 2] + nz * TINY;
      // Lamps are looked at by how much they could give here.
      let sum = 0;
      for (let k = 0, o = 0; k < count; k++, o += 10) {
        const dx = lamps[o] - x, dy = lamps[o + 1] - y, dz = lamps[o + 2] - z, here = dx * nx + dy * ny + dz * nz;
        if (here > 0) {
          const there = -(dx * lamps[o + 3] + dy * lamps[o + 4] + dz * lamps[o + 5]);
          if (there > 0) { const d2 = dx * dx + dy * dy + dz * dz + 1e-4; sum += (here * there * lamps[o + 6] * (lamps[o + 7] + lamps[o + 8] + lamps[o + 9])) / (d2 * d2); }
        }
        pick[k] = sum;
      }
      if (sum > 0) for (let q = 0, k = 0; q < looks; q++) {
        const want = ((q + 0.5) / looks) * sum;
        while (pick[k] < want) k++;
        const o = k * 10, dx = lamps[o] - x, dy = lamps[o + 1] - y, dz = lamps[o + 2] - z, far = Math.hypot(dx, dy, dz);
        if (rays.cast(x, y, z, dx / far, dy / far, dz / far, far - 0.02, true)) continue;
        const share = sum / looks / (lamps[o + 7] + lamps[o + 8] + lamps[o + 9]) / Math.PI, part = (sum / looks / Math.PI / 3 / (dx * nx + dy * ny + dz * nz));
        for (let c = 0; c < 3; c++) {
          first[i * 3 + c] += lamps[o + 7 + c] * share;
          lead[i * 3 + c] += (c ? (c > 1 ? dz : dy) : dx) * part;
        }
      }
      let inside = 0;
      for (let q = 0; q < many; q++) {
        const [u, v, w] = fan[q];
        if (!rays.cast(x, y, z, a[0] * u + b[0] * v + nx * w, a[1] * u + b[1] * v + ny * w, a[2] * u + b[2] * v + nz * w)) continue;
        if (rays.behind) { inside++; continue; }
        met[i * many + q] = rays.hit + 1;
        mu[i * many + q] = rays.u;
        mv[i * many + q] = rays.v;
      }
      // A corner inside of something else, as the floor under a column, knows nothing of light.
      shut[i] = inside > many * 0.45 ? 1 : 0;
    }
    told();
  }
}

/** Everything that corners see; `say` hears how far it is, from 0 to 1. */
export async function gather(ask: Ask, rays: Rays, say: (part: number) => void = () => {}): Promise<Seen> {
  const all = ask.at.length / 3, many = ask.fan.length, floats = (n: number) => new Float32Array(new SharedArrayBuffer(n * 4)), whole = (n: number) => new Uint32Array(new SharedArrayBuffer(n * 4));
  const seen: Seen = { first: floats(all * 3), lead: floats(all * 3), met: whole(all * many), mu: floats(all * many), mv: floats(all * many), shut: whole(all) }, turn = new Int32Array(new SharedArrayBuffer(4));
  const told = () => say(Math.min(1, Atomics.load(turn, 0) / all));
  if (all < 4000 || THREADS < 2) { look(ask, rays, seen, turn, told); return seen; }
  const data = { ask: { ...ask, at: shared(ask.at), out: shared(ask.out), lamps: shared(ask.lamps) }, parts: rays.parts(), seen, turn };
  await Promise.all(Array.from({ length: THREADS }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: data });
    worker.on('message', told).on('error', failed).on('exit', code => (code ? failed(new Error(`поток: код ${code}`)) : done()));
  })));
  return seen;
}

if (!isMainThread && (workerData as { parts?: Parts } | null)?.parts) {
  const { ask, parts, seen, turn } = workerData as { ask: Ask; parts: Parts; seen: Seen; turn: Int32Array };
  look(ask, new Rays(parts), seen, turn, () => parentPort!.postMessage(0));
}
