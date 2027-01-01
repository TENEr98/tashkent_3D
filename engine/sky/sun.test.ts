import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALWAYS, awake, closing, health, sickly, skyAt, trading } from './air.ts';
import { moonVector, sunVector } from './sun.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../tashkent/index.ts';

open(tashkent);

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

test('half of the homes are awake in the evening and hardly any at three', () => {
  assert.ok(Math.abs(awake(21.5)[0] - 0.5) < 0.1);
  assert.ok(awake(3)[0] <= 0.1);
});

test('one to three lamps in a hundred are out, always the same, and sick ones fade instead of flashing', () => {
  const all = Array.from({ length: 20_000 }, (_, i) => health((i % 200) * 31.7, Math.floor(i / 200) * 27.3));
  const dead = all.filter(s => s === 'dead').length / all.length;
  assert.ok(dead > 0.01 && dead < 0.03, `${dead}`);
  let turns = 0;
  for (let t = 0; t < 60_000; t += 50) {
    assert.ok(Math.abs(sickly(t + 50) - sickly(t)) <= 0.25);
    turns += Number((sickly(t + 50) - sickly(t)) * (sickly(t) - sickly(t - 50)) < 0);
  }
  assert.ok(turns < 60, `${turns} turns a minute`); // three flashes a second are dangerous
});

test('every shop shuts at an hour of its own, and only a few burn all night', () => {
  const all = Array.from({ length: 4000 }, (_, i) => closing(i * 37 + 5, i % 6));
  const share = (hour: number) => all.filter(c => trading(c, hour)).length / all.length;
  assert.ok(share(3) > 0.08 && share(3) < 0.17, `at three in the morning ${share(3)}`);
  assert.equal(share(12), 1);
  assert.ok(share(21) > 0.5 && share(21) < 0.8, `at nine in the evening ${share(21)}`);
  assert.equal(share(22.75), share(3));
  // A quarter of an hour, whole when it comes back from the light on the pavement.
  for (const c of all) assert.equal(Math.round(((4 + 1 + c / 100) % 1) * 400) / 4, c);
  assert.ok(new Set(all).size > 8 && all.includes(ALWAYS));
  assert.equal(closing(123, 2), closing(123, 2));
});
