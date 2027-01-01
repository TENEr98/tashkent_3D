import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, metres } from './measures.ts';

test('minutes as people say them', () => {
  assert.deepEqual([0, 45, 60, 190, 59.7].map(duration), ['0 мин', '45 мин', '1 ч', '3 ч 10 мин', '1 ч']);
});

test('metres turn into kilometres', () => {
  assert.deepEqual([0, 347, 996, 1240].map(metres), ['0 м', '350 м', '1 км', '1,2 км']);
});
