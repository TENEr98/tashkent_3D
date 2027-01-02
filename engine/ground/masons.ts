import * as THREE from 'three';
import type { Building, Cell, Mark } from '../types.ts';
import { own, prepare } from './handOver.ts';
import { lanes, type Look, type Part, quarter, trims } from './quarter.ts';

// Squares of the city are built beside the page: working out the walls, roads and bridges of one takes a phone a tenth of a second, in which the
// picture would stand still. A few threads do it, and only the finished numbers come back, without being copied.

/** What is asked for: a square and those of its houses that are to be built, or what hangs on houses, or the lane lines of a square. `bare`: looks that do not ask where on a picture a corner lies. */
export interface Job { cell?: Cell; houses?: Building[]; feet?: Building[]; marks?: Mark[]; bare: Look[] }
/** Does what is asked. */
export const made = ({ cell, houses, feet, marks }: Job) => (marks ? lanes(marks) : cell ? quarter(cell, houses!) : trims(houses!, feet));
/** A part on its way between two threads: nothing but numbers. */
export interface Packed extends Omit<Part, 'geometry'> {
  numbers: { name: string; array: Float32Array; size: number; step: number; normalized: boolean }[];
  ball: [x: number, y: number, z: number, r: number];
  box: number[];
}

export function packed({ geometry, ...part }: Part, bare: Look[]): Packed {
  prepare(geometry, { places: !bare.includes(part.look), seams: part.houses?.starts });
  const { boundingSphere, boundingBox, index, attributes } = geometry, { center: { x, y, z }, radius } = boundingSphere!;
  const numbers = [...Object.entries(attributes), ...(index ? [['index', index] as const] : [])].map(([name, a]) => {
    const between = a instanceof THREE.InterleavedBufferAttribute;
    return { name, array: (between ? a.data.array : a.array) as Float32Array, size: a.itemSize, step: between ? a.data.stride : a.itemSize, normalized: a.normalized };
  });
  return { ...part, numbers, ball: [x, y, z, radius], box: [...boundingBox!.min.toArray(), ...boundingBox!.max.toArray()] };
}
export function unpacked({ numbers, ball, box, ...part }: Packed): Part {
  const geometry = new THREE.BufferGeometry();
  for (const { name, array, size, step, normalized } of numbers) {
    own(array);
    if (name === 'index') geometry.setIndex(new THREE.BufferAttribute(array, 1));
    else geometry.setAttribute(name, step === size ? new THREE.BufferAttribute(array, size, normalized) : new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(array, step), size, 0, normalized));
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(ball[0], ball[1], ball[2]), ball[3]);
  geometry.boundingBox = new THREE.Box3().setFromArray(box);
  return { ...part, geometry };
}

interface Hand { worker: Worker; jobs: Map<number, { job: Job; done(parts: Part[]): void; fail(error: unknown): void }> }

export class Masons {
  private hands: Hand[] = [];
  private most: number;
  private bare: Look[];
  private count = 0;
  private rest: ReturnType<typeof setTimeout> | undefined;

  /** `most` threads at once; with none, or where the browser lets none begin, the work is done here and now. */
  constructor(most: number, bare: Look[]) {
    this.most = typeof Worker === 'undefined' ? 0 : most;
    this.bare = bare;
  }

  quarter(cell: Cell, houses: Building[]) {
    // Trees, lamps and cars are not built: they need not travel.
    return this.give({ cell: { ...cell, buildings: [], trees: [], lamps: [], parked: [] }, houses, bare: this.bare });
  }
  trims(houses: Building[], feet?: Building[]) {
    return this.give({ houses, feet, bare: this.bare });
  }
  lanes(marks: Mark[]) {
    return this.give({ marks, bare: this.bare });
  }

  private give(job: Job) {
    return new Promise<Part[]>((done, fail) => {
      if (!this.most) return here(job, done, fail);
      clearTimeout(this.rest);
      // Whoever has least to do; a new one comes only when all are busy.
      let hand = this.hands.reduce<Hand | null>((a, b) => (a && a.jobs.size <= b.jobs.size ? a : b), null);
      if (!hand || (hand.jobs.size && this.hands.length < this.most)) this.hands.push((hand = this.hire()));
      const id = this.count++;
      hand.jobs.set(id, { job, done, fail });
      hand.worker.postMessage({ id, ...job });
    });
  }

  private hire(): Hand {
    const worker = new Worker(new URL('./mason.ts', import.meta.url), { type: 'module' }), hand: Hand = { worker, jobs: new Map() };
    worker.onmessage = ({ data: { id, parts, error } }: MessageEvent<{ id: number; parts?: Packed[]; error?: string }>) => {
      const { done, fail } = hand.jobs.get(id)!;
      hand.jobs.delete(id);
      if (parts) done(parts.map(unpacked)); else fail(new Error(error));
      // When nothing is being built they go home, and take with them all they had lying about.
      if (this.hands.every(h => !h.jobs.size)) this.rest = setTimeout(() => this.dismiss(), 15_000);
    };
    // It could not even begin: its file did not come, or the browser does not know such threads.
    worker.onerror = event => {
      event.preventDefault?.();
      this.most = 0;
      for (const { jobs } of this.hands.splice(0)) for (const { job, done, fail } of jobs.values()) here(job, done, fail);
      worker.terminate();
    };
    return hand;
  }

  private dismiss() {
    for (const { worker } of this.hands.splice(0)) worker.terminate();
  }
  dispose() {
    clearTimeout(this.rest);
    this.dismiss();
  }
}

function here(job: Job, done: (parts: Part[]) => void, fail: (error: unknown) => void) {
  try {
    done(made(job).map(part => unpacked(packed(part, job.bare))));
  } catch (error) {
    fail(error);
  }
}
