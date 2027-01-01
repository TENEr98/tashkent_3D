import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_LINES } from '../types.ts';
import { clearThings } from './landmark.ts';

test('stairs reach across square boundaries, including negative coordinates and rotated entrances', () => {
  const first = [-35, 31, 20, 10], last = [72, 12, 40, 8];
  const things = { bench: [...first, -32.5, 34, 0, 10, 0.5, -0.5, 90, 8, ...last] };
  clearThings({ ...NO_LINES, entrances: [-31, 31, 90, -1, 1, -45], things });
  assert.deepEqual(things.bench, [...first, ...last]);
});

test('the exact open edges of the stairs still decide which benches stay', () => {
  const edges = [-4.6, 0, 0, 1, 4.9, 0, 0, 2, 0, 2.8, 0, 3];
  const things = { bench: [...edges, 4.89, -2.79, 0, 4] };
  clearThings({ ...NO_LINES, entrances: [0, 0, 0], things });
  assert.deepEqual(things.bench, edges);
});
