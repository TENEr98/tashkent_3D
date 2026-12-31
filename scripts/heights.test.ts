import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pt } from './geo.ts';
import { liftWays, type Way } from './heights.ts';

const way = (id: number, line: Pt[], bridge = false): Way => ({ id, line, bridge, layer: bridge ? 1 : 0, rail: false });

test('a flyover rises over the road it crosses and its approaches come down to the street', () => {
  const lifted = liftWays([way(1, [[-30, 0], [30, 0]], true), way(2, [[-300, 0], [-30, 0]]), way(3, [[0, -100], [0, 100]])]);
  assert.ok(lifted.get(1)!.y.every(y => y > 5));
  const ramp = lifted.get(2)!;
  assert.equal(ramp.y[0], 0);
  assert.ok(Math.abs(ramp.y.at(-1)! - lifted.get(1)!.y[0]) < 0.01, 'no step where the ramp meets the bridge');
  assert.ok(ramp.y.every((y, i) => !i || Math.abs(y - ramp.y[i - 1]) < 0.6), 'no jumps');
  assert.ok(!lifted.has(3), 'the road underneath stays down');
});

test('a bridge over nothing but water stays level', () => {
  assert.equal(liftWays([way(1, [[0, 0], [20, 0]], true), way(2, [[20, 0], [90, 0]])]).size, 0);
});
