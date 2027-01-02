import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sunLoss } from './sunLoss.ts';

test('the loss of sun is told honestly', () => {
  assert.match(sunLoss(0, 0), /и без нового дома/);
  assert.match(sunLoss(300, 300), /не отнимет/);
  assert.match(sunLoss(300, 0), /совсем лишится/);
  assert.match(sunLoss(380, 190), /3 ч 10 мин солнца, это 50%/);
});
