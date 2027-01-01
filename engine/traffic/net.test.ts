import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePath, nearestOn } from './net.ts';

test('a long segment can cross the search circle with both ends outside it', () => {
  const path = makePath([-2000, 0, 2000, 0, 2000, 0, -2000, 0], [0, 0], 0);
  // Both passes are equally close. Keep the first.
  assert.deepEqual(nearestOn(path, -20, -59, 60), { s: 180, distance: 59 });
  assert.equal(nearestOn(path, -20, -60, 60).distance, Infinity);
  assert.deepEqual(nearestOn(path, -20, -60), { s: 180, distance: 60 });
});

test('the corner of the search square is outside the circle', () => {
  const path = makePath([500, 500, 500, 500, 800, 500], [0, 0], 0);
  assert.equal(nearestOn(path, 0, 0, 60).distance, Infinity);
  assert.deepEqual(nearestOn(path, 50, 51, 60), { s: 0, distance: 1 });
});
