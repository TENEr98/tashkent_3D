import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pt } from './geo.ts';
import { COVERED, liftWays, type Way } from './heights.ts';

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

test('a slip road lies in the surface of the bridge until it is clear of it', () => {
  const lifted = liftWays([
    { ...way(1, [[-60, 0], [60, 0]], true), half: 7 },
    { ...way(2, [[60, 0], [400, 0]]), half: 7 },
    { ...way(3, [[60, 0], [120, 6], [300, 80]]), half: 3.5, link: true },
    way(4, [[0, -100], [0, 100]]),
  ]);
  const at = (id: number, x: number) => {
    const { line, y } = lifted.get(id)!;
    return y[line.reduce((best, p, i) => (Math.abs(p[0] - x) < Math.abs(line[best][0] - x) ? i : best), 0)];
  };
  for (const x of [70, 90, 110, 125]) assert.ok(Math.abs(at(2, x) - at(3, x)) < 0.4, `a step of ${at(2, x) - at(3, x)} m at ${x}`);
});

test('an underpass is deep enough under the crossing road and level where other roads join', () => {
  const lifted = liftWays([
    { ...way(1, [[-60, 0], [60, 0]]), layer: -1, tunnel: true, half: 7 },
    { ...way(2, [[-300, 0], [-60, 0]]), half: 7 },
    { ...way(3, [[60, 0], [300, 0]]), half: 7 },
    { ...way(4, [[0, -100], [0, 100]]), half: 7 },
  ]);
  const { line, y } = lifted.get(1)!;
  assert.ok(y[line.findIndex(p => p[0] >= 0)] < -COVERED);
  assert.equal(lifted.get(2)!.y[0], 0);
  assert.ok(lifted.get(2)!.y.at(-1)! < -4 && !lifted.has(4));
});
