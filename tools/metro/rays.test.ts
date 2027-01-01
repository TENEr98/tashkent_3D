import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rays } from './rays.ts';

test('a ray finds the same triangle as when all of them are tried one by one', () => {
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const corners = Float32Array.from({ length: 900 * 9 }, () => dice() * 4);
  for (let i = 0; i < 900; i++) for (let k = 3; k < 9; k++) corners[i * 9 + k] = corners[i * 9 + (k % 3)] + dice() - 0.5;
  const rays = new Rays(corners), one = Array.from({ length: 900 }, (_, i) => new Rays(corners.slice(i * 9, i * 9 + 9)));
  let met = 0;
  for (let n = 0; n < 400; n++) {
    const from = [dice() * 4, dice() * 4, dice() * 4] as const, d = [dice() - 0.5, dice() - 0.5, dice() - 0.5], long = Math.hypot(...d), to = d.map(v => v / long) as [number, number, number];
    let [far, which] = [Infinity, -1];
    one.forEach((r, i) => { if (r.cast(...from, ...to) && r.far < far) [far, which] = [r.far, i]; });
    rays.cast(...from, ...to);
    assert.equal(rays.hit, which);
    if (which < 0) continue;
    met++;
    assert.ok(Math.abs(rays.far - far) < 1e-5);
    assert.ok(rays.cast(...from, ...to, far + 0.01, true) && !rays.cast(...from, ...to, far - 0.01, true));
  }
  assert.ok(met > 100);
});
