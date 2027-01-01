// Builds squares of the city in a thread of its own, see masons.ts.
import { type Job, made, packed, type Packed } from './masons.ts';

const post = postMessage as unknown as (message: { id: number; parts?: Packed[]; error?: string }, transfer?: Transferable[]) => void;

addEventListener('message', ({ data: { id, ...job } }: MessageEvent<Job & { id: number }>) => {
  try {
    const parts = made(job).map(part => packed(part, job.bare));
    post({ id, parts }, parts.flatMap(({ numbers }) => numbers.map(n => n.array.buffer)));
  } catch (error) {
    post({ id, error: String(error) });
  }
});
