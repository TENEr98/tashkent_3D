import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noiseAt, sample, wallsOf } from './noise.ts';
import type { Building } from '../types.ts';

// An avenue along z = 0, from x = -500 to 500 metres.
const avenue = sample([{ p: [-500, 0, 500, 0], origin: 'avenue' }]);
const none = wallsOf([]);
// A house between the avenue and a point behind it: from z = 30 to 40 metres, 40 metres wide. Decimetres, as the city has them.
const wall: Building = { p: [-200, 300, 200, 300, 200, 400, -200, 400], h: 100, k: 0 };

test('a house by an avenue is louder than one 300 metres away from it', () => {
  const near = noiseAt(avenue, none, 0, 10, 12);
  const far = noiseAt(avenue, none, 0, 300, 12);
  assert.ok(near.db > far.db, `${near.db} and ${far.db}`);
  assert.equal(near.main, 'avenue');
  assert.equal(near.level, 'шумно');
});

test('a house between the avenue and the point makes it quieter', () => {
  const open = noiseAt(avenue, none, 0, 60, 12);
  const behind = noiseAt(avenue, wallsOf([wall]), 0, 60, 12);
  assert.ok(behind.db < open.db, `${behind.db} and ${open.db}`);
});

test('at night the streets are not louder than by day', () => {
  const night = noiseAt(avenue, none, 0, 50, 2);
  const day = noiseAt(avenue, none, 0, 50, 12);
  assert.ok(night.db <= day.db);
  assert.equal(noiseAt([], none, 0, 0, 12).db, -Infinity);
});
