import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sunVector } from './sun.ts';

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
