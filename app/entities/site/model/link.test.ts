import assert from 'node:assert/strict';
import { test } from 'node:test';
import { siteOfHash } from './link.ts';

test('a link to a site is told apart from a link to a view', () => {
  assert.deepEqual(['#site=2568', '#1,2,3,4,5', '#site=', '#site=1x', ''].map(siteOfHash), [2568, null, null, null, null]);
});
