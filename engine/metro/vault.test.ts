import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { archway, barrel, height, type Pointed, type Sails, sails, sailStops, turned } from './vault.ts';

const ARCH: Pointed = { half: 2.7, rise: 2.07, r: 1.6, turn: 0.9 }, SHAPE: Sails = { half: 2.7, proud: 0.05, arch: ARCH, foot: 3.9, band: 0.25, border: 0.06, step: 0.055, apex: 6.3, cross: 6.18, top: 6.5, deep: [0.29, 0.05] };
/** Every triangle of a shape: twice its area as an arrow square to it, and its normal. */
function* faces(g: THREE.BufferGeometry) {
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  for (let i = 0; i < g.index!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, g.index!.getX(i + k)));
    yield { out: b.sub(a).cross(c.sub(a)), normal: new THREE.Vector3().fromBufferAttribute(n, g.index!.getX(i)) };
  }
}
/** What one sees of it from straight below, square metres. */
const plan = (g: THREE.BufferGeometry) => [...faces(g)].reduce((sum, { out }) => sum - out.y / 2, 0);

test('folded sails close the square about the circle, and nothing of them turns its back', () => {
  for (const [fine, sides] of [[1, 36], [2, 48]]) {
    const { blue, under, round } = sails(SHAPE, fine, sides), hole = (sides / 2) * round ** 2 * Math.sin((2 * Math.PI) / sides);
    assert.ok(Math.abs(plan(blue) + plan(under) - ((2 * SHAPE.half) ** 2 - hole)) < 1e-3, `${plan(blue) + plan(under)} instead of ${(2 * SHAPE.half) ** 2 - hole}`);
    for (const g of [blue, under]) for (const { out, normal } of faces(g)) assert.ok(out.y < out.length() * 0.01 && out.dot(normal) > 0, out.toArray().join());
  }
});
test('the stones of an arch cover its passage and end where the sails begin', () => {
  const g = archway(ARCH, [-0.3, 0.3], SHAPE.band, (a, y, d) => [a, y, d], { stops: sailStops(SHAPE) }), p = g.getAttribute('position');
  assert.ok(Math.abs(plan(g) - 2 * ARCH.half * 0.6) < 1e-3, String(plan(g)));
  for (const { out, normal } of faces(g)) assert.ok(out.dot(normal) > 0);
  for (const aside of sailStops(SHAPE)) assert.ok(Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i) - aside, p.getY(i) - height(ARCH, SHAPE.band, aside))).some(d => d < 1e-5), `no corner at ${aside}`);
});
test('a turned profile is seen from within', () => {
  for (const { out, normal } of faces(turned([[2.6, 6.5], [2.5, 6.8], [2.3, 6.8], [2.3, 7]], 24, { soft: true }))) assert.ok(out.dot(normal) > 0);
  assert.ok(Math.abs(plan(turned([[2.5, 1], [2.3, 1]], 360)) - Math.PI * (2.5 ** 2 - 2.3 ** 2)) < 1e-2);
});
test('a vault of two radii goes on without a corner, and a way along it is as long as it says', () => {
  const lie = barrel({ top: 6.17, wide: 13.27, turn: 0.56, sides: 5.6 }), seam = 13.27 * 0.56;
  for (const s of [-10, -seam, -3, 0, 4, seam, 10.2]) {
    const [a, b, lifted] = [lie(s - 1e-4), lie(s + 1e-4), lie(s, 0.1)];
    assert.ok(Math.abs(Math.hypot(b.y - a.y, b.z - a.z) - 2e-4) < 1e-9);
    assert.ok(Math.abs(a.inwards[1] - b.inwards[1]) < 1e-3 && Math.abs((b.y - a.y) / 2e-4 - lie(s).along[1]) < 1e-3);
    assert.ok(Math.abs(lifted.y - lie(s).y - 0.1 * lie(s).inwards[1]) < 1e-9 && Math.abs(lifted.z - lie(s).z - 0.1 * lie(s).inwards[2]) < 1e-9);
  }
  assert.equal(lie(0).y, 6.17);
});
