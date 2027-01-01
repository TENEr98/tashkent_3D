// Builds squares of the city in a thread of its own, see masons.ts.
import { lanes, quarter } from './quarter.ts';
import { type Job, packed, type Packed } from './masons.ts';

const post = postMessage as unknown as (message: { id: number; parts?: Packed[]; error?: string }, transfer?: Transferable[]) => void;

addEventListener('message', ({ data: { id, cell, houses, marks, bare } }: MessageEvent<Job & { id: number }>) => {
  try {
    const parts = (marks ? lanes(marks) : quarter(cell!, houses!)).map(part => packed(part, bare));
    post({ id, parts }, parts.flatMap(({ numbers }) => numbers.map(n => n.array.buffer)));
  } catch (error) {
    post({ id, error: String(error) });
  }
});
