import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restAfter } from './rest.ts';

test('whoever steers gets every frame, a page left alone draws less and less often', () => {
  assert.equal(restAfter(0, false), 0);
  assert.equal(restAfter(29_000, false), 0);
  assert.equal(restAfter(31_000, false), 33);
  assert.equal(restAfter(600_000, false), 66);
  assert.equal(restAfter(1_000, true), 0, 'on a pause one still flies about');
  assert.equal(restAfter(5_000, true), 250);
});
