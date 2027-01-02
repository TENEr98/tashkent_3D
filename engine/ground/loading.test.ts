import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AT_ONCE, byUrgency, plan } from './loading.ts';

const cells: string[] = JSON.parse(readFileSync(new URL('../../frontend/public/city/index.json', import.meta.url), 'utf8')).cells;
// One looks north from 600 m south of a point near the edge of its square.
const target = { x: 990, z: -10 }, eye = { x: 990, z: 590 };

test('the square in the middle of the picture comes before its neighbours, and what is ahead before what is behind', () => {
  const order = [...cells].sort(byUrgency(eye, target));
  assert.equal(order[0], '0_-1', order.slice(0, 5).join());
  const at = (key: string) => order.indexOf(key);
  assert.ok(at('0_-3') < at('0_2'), 'two squares ahead before two behind');
  assert.ok(at('0_0') < at('0_-3'), 'what is close round comes before what is far ahead');
  assert.ok(at('1_-1') < 5 && at('0_0') < 12);
});

test('after a flight across the city what was on its way is let go, and the new view is asked for', () => {
  const before = plan(cells, [], eye, target).ask;
  assert.equal(before.length, AT_ONCE);
  const far = { x: -8900, z: 9100 };
  const after = plan(cells, before, { x: far.x, z: far.z + 600 }, far);
  assert.deepEqual([after.drop.length, after.ask.length], [AT_ONCE, AT_ONCE]);
  assert.equal(after.ask[0], '-9_9');
  // Nothing is let go while one stands still.
  assert.deepEqual(plan(cells, before, eye, target), { drop: [], ask: [] });
});
