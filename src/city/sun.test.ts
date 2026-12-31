import assert from 'node:assert/strict';
import { test } from 'node:test';
import { skyAt } from './air.ts';
import { moonVector, sunVector } from './sun.ts';

const degrees = (sin: number) => (Math.asin(sin) * 180) / Math.PI;
test('noon height matches the solstices in Tashkent', () => {
  assert.ok(Math.abs(degrees(sunVector('2026-06-21', 12.4)[1]) - 72.1) < 0.7);
  assert.ok(Math.abs(degrees(sunVector('2026-12-21', 12.4)[1]) - 25.3) < 0.7);
});
test('rises in the east about 7:47 and sets in the west about 17:00 in late December', () => {
  assert.ok(sunVector('2026-12-31', 7.5)[1] < 0 && sunVector('2026-12-31', 8.1)[1] > 0);
  assert.ok(sunVector('2026-12-31', 16.8)[1] > 0 && sunVector('2026-12-31', 17.4)[1] < 0);
  assert.ok(sunVector('2026-06-21', 8)[0] > 0 && sunVector('2026-06-21', 18)[0] < 0);
});

test('the moon is new at the solar eclipse and full and opposite the sun half a month before', () => {
  assert.ok(moonVector('2026-08-12', 22).lit < 0.02);
  const full = moonVector('2026-07-29', 23.9);
  assert.ok(full.lit > 0.97 && full.to[1] > 0.2);
  assert.ok(moonVector('2026-07-29', 12).to[1] < 0);
});

test('nothing in the sky jumps while the sun moves', () => {
  for (let h = -0.5; h < 1; h += 0.002) {
    const [a, b] = [skyAt(h, true), skyAt(h + 0.002, true)];
    assert.ok(Math.abs(a.exposure - b.exposure) < 0.02 && Math.abs(a.light - b.light) < 0.15 && Math.abs(a.horizon.r - b.horizon.r) < 0.03, `at ${h}`);
  }
});
