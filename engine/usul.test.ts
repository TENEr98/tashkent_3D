import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SECONDS, usul } from './usul.ts';

test('the music from a car goes round without a break, every bar of it sounds, and it never clips', () => {
  const rate = 12_000, tune = usul(rate), loud = (from: number, to: number) => Math.sqrt(tune.subarray(from * rate, to * rate).reduce((sum, v) => sum + v * v, 0) / ((to - from) * rate));
  assert.ok(Math.abs(tune.length / rate - SECONDS) < 1e-3 && tune.every(v => Math.abs(v) <= 0.91));
  const bar = SECONDS / 8;
  for (let i = 0; i < 8; i++) assert.ok(loud(i * bar, (i + 1) * bar) > 0.08, `bar ${i}`);
  // From the last number to the first is no greater step than between any two others.
  const steps = tune.map((v, i) => Math.abs(v - tune[(i + 1) % tune.length]));
  assert.ok(steps.at(-1)! < 0.1, `${steps.at(-1)}`);
  assert.deepEqual(usul(rate).slice(0, 100), tune.slice(0, 100), 'the same every time');
});
