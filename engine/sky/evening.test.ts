import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dusty, rainbow, underlight } from './evening.ts';

const up = (degrees: number) => Math.sin((degrees * Math.PI) / 180);

test('a rainbow stands with the sun up and under 42 degrees, in rain or just after it, through broken clouds', () => {
  assert.ok(rainbow(up(20), 1, 1, 50) > 0.9);
  assert.ok(rainbow(up(20), 0, 1, 50) > 0.5, 'just after');
  for (const [height, rain, wet, cloud] of [[up(50), 1, 1, 50], [up(-3), 1, 1, 50], [up(20), 0, 0, 50], [up(20), 1, 1, 100], [up(20), 0, 0.3, 20]]) {
    assert.equal(rainbow(height, rain, wet, cloud), 0, `${height} ${rain} ${wet} ${cloud}`);
  }
});

test('a dusty evening is redder, a lid of clouds and noon are left alone', () => {
  const sky = [0.8, 0.6, 0.45] as [number, number, number];
  const red = [0, 30, 60, 120].map(pm => dusty(sky, up(2), 20, pm));
  assert.ok(red.every((c, i) => !i || (c[0] > red[i - 1][0] && c[1] < red[i - 1][1] && c[2] < red[i - 1][2])));
  assert.deepEqual(dusty(sky, up(2), 100, 200), sky);
  assert.deepEqual(dusty(sky, up(40), 20, 200), sky);
  assert.ok(underlight(up(-3), 50) > 0.9 && underlight(up(-4), 100) === 0 && underlight(up(-4), 0) === 0 && underlight(up(20), 50) === 0);
});
