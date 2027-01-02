import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toKeep } from './offline.ts';

test('a district is its squares within a kilometre, the files of the city and what is already loaded, each once', () => {
  const keep = toKeep('/b/', { cells: ['0_0', '1_0', '5_5'], regions: ['0_0', '-1_0'] }, 500, 500, ['/b/models/a.glb', '/b/city/0_0.json']);
  for (const url of ['/b/city/0_0.json', '/b/city/1_0.json', '/b/city/overview.json', '/b/city/far/-1_0.json', '/b/models/a.glb']) assert.equal(keep.filter(u => u === url).length, 1, url);
  assert.ok(!keep.includes('/b/city/5_5.json') && !keep.includes('/b/city/walk.json'));
});
