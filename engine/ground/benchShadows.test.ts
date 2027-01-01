import assert from 'node:assert/strict';
import { test } from 'node:test';
import { benchShadows } from './benchShadows.ts';

test('contact shadows stay in the same order when the view moves, zooms out and comes back', () => {
  const list = [269, 100, 90, 8, -1, -1, 45, 10, 270, 100, 0, 6, -269, -100, -90, 7, 900, 800, 55, 9];
  const nearby = benchShadows(list);
  for (const [x, z, distance] of [[0, 0, 40], [100, 100, 419], [-100, -100, 90], [101, 100, 100], [900, 800, 420], [900, 800, 20]]) {
    const benches = nearby({ x, z, distance }) ?? [];
    const seen = (a: number, b: number) => distance < 420 && Math.hypot(a - x, b - z) < 170;
    const expected: number[] = [], actual: number[] = [];
    for (let i = 0; i < list.length; i += 4) if (seen(list[i], list[i + 1])) expected.push(list[i], list[i + 1], (list[i + 2] * Math.PI) / 180);
    for (let i = 0; i < benches.length; i += 3) if (seen(benches[i], benches[i + 1])) actual.push(benches[i], benches[i + 1], benches[i + 2]);
    assert.deepEqual(actual, expected);
    if (distance >= 420) assert.equal(benches.length, 0);
  }
});
