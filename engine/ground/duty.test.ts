import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lit, onWall, pharmaciesOf } from './duty.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${file}.json`, import.meta.url), 'utf8'));
const all = pharmaciesOf(read('search'), new Map(read('hours').map(([x, z, text]: [number, number, string]) => [`${x},${z}`, text])));

test('at eleven at night some pharmacies of the city glow and most are dark', () => {
  assert.ok(all.length > 100);
  const night = all.filter(p => lit(p, 23, 0, false, 10)).length;
  assert.ok(night > all.length * 0.05 && night < all.length * 0.5, `${night} of ${all.length}`);
  assert.ok(all.filter(p => lit(p, 13, 0, false, 10)).length > all.length * 0.9);
});

test('the sign hangs just outside the nearest wall and faces away from the house', () => {
  // A house of 10 × 10 m; the pharmacy is marked inside it, near its eastern wall.
  const at = onWall({ x: 8, z: 5 }, [{ p: [0, 0, 100, 0, 100, 100, 0, 100], ox: 0, oz: 0 }])!;
  assert.ok(Math.abs(at.x - 11.3) < 1e-9 && at.z === 5 && Math.abs(at.turn - Math.PI / 2) < 1e-9, JSON.stringify(at));
  assert.equal(onWall({ x: 500, z: 500 }, [{ p: [0, 0, 100, 0, 100, 100, 0, 100], ox: 0, oz: 0 }]), null);
});
