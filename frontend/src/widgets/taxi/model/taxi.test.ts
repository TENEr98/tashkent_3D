import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBest, side } from './taxi.ts';

test('the arrow in words', () => {
  assert.deepEqual([0, 90, -90, 180, -170].map(side), ['прямо', 'направо', 'налево', 'сзади', 'сзади']);
});

test('junk in the storage is no record', () => {
  assert.deepEqual([null, '', 'junk', '-5', 'Infinity', '12000'].map(parseBest), [0, 0, 0, 0, 0, 12000]);
});
