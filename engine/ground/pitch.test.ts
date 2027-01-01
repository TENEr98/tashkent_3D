import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pitch } from './pitch.ts';

// 100 x 64 m, turned by 30 degrees, first edge the short one.
const turned = (l: number, w: number) => [[0, 0], [0, w], [l, w], [l, 0]].flatMap(([x, z]) => [x * 0.866 - z * 0.5, x * 0.5 + z * 0.866].map(v => Math.round(v * 10)));
const box = (g: { getAttribute(n: string): { count: number; getX(i: number): number; getZ(i: number): number } }) => {
  const p = g.getAttribute('position');
  // Back into the frame of the field.
  const q = Array.from({ length: p.count }, (_, i) => [p.getX(i) * 0.866 + p.getZ(i) * 0.5, p.getZ(i) * 0.866 - p.getX(i) * 0.5]);
  return [Math.min(...q.map(v => v[0])), Math.max(...q.map(v => v[0])), Math.min(...q.map(v => v[1])), Math.max(...q.map(v => v[1]))].map(Math.round);
};

test('lines stay inside the mapped field however it is turned', () => {
  assert.deepEqual(box(pitch(turned(100, 64), 'soccer')!.lines), [1, 99, 1, 63]);
});
test('a big field has a soft edge and no cage, a small one a cage', () => {
  const big = pitch(turned(100, 64), 'soccer')!;
  const alpha = big.surface.getAttribute('color');
  assert.ok(alpha.getW(0) < 0.05);
const at = big.surface.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [at.getX(i) * 0.866 + at.getZ(i) * 0.5, at.getZ(i) * 0.866 - at.getX(i) * 0.5];
    if (u > 0.5 && u < 99.5 && v > 0.5 && v < 63.5) assert.ok(alpha.getW(i) > 0.99, 'the field itself is solid');
  }
  assert.ok(box(pitch(turned(40, 20), 'soccer')!.nets!)[1] >= 40);
});
test('what is no rectangle gets no lines', () => {
  assert.equal(pitch([0, 0, 1000, 0, 0, 1000], 'soccer'), null);
});
