import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { across, beyond, block, column, lines, net, pierced, ring, sheet, steps } from './kit.ts';

/** Every triangle turns to the side that its normals say, and that `seen` expects. */
function check(name: string, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], seen?: (middle: THREE.Vector3, out: THREE.Vector3) => boolean) {
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (const g of [shapes].flat()) for (let i = 0; i < g.index!.count; i += 3) {
    const [i0, i1, i2] = [0, 1, 2].map(k => g.index!.getX(i + k)), p = g.getAttribute('position');
    a.fromBufferAttribute(p, i0);
    b.fromBufferAttribute(p, i1);
    c.fromBufferAttribute(p, i2);
    const middle = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3), out = b.clone().sub(a).cross(c.clone().sub(a));
    if (out.length() < 1e-9) continue;
    out.normalize();
    assert.ok(out.dot(n.fromBufferAttribute(g.getAttribute('normal'), i0)) > 0.3, `${name}: triangle ${i / 3} looks ${out.toArray().map(v => v.toFixed(2))}, its normal ${n.toArray().map(v => v.toFixed(2))}`);
    if (seen) assert.ok(seen(middle, out), `${name}: triangle ${i / 3} at ${middle.toArray().map(v => v.toFixed(2))} looks away`);
  }
}
const inside = (middle: THREE.Vector3, out: THREE.Vector3) => out.dot(new THREE.Vector3(0, 2, 0).sub(middle).setX(0)) > 0;

test('a walk round the hall is seen from inside, also in the mirror', () => {
  const round = sheet([[5, 0], [-5, 0], [-5, 4], [0, 5.5], [5, 4], [5, 0]], lines(-3, 3, 1));
  check('hall', round, inside);
  check('the other side', across(round), inside);
  check('the other end', beyond(round), inside);
});
test('boxes, columns, stairs and pierced plates are seen from outside', () => {
  const away = (from: THREE.Vector3) => (middle: THREE.Vector3, out: THREE.Vector3) => out.dot(middle.clone().sub(from)) > 0;
  check('box', block([1, 0, 1], [3, 1, 2]), away(new THREE.Vector3(2, 0.5, 1.5)));
  check('round column', column(ring(0.3, 12), [[0], [3]]), (m, out) => out.x * m.x + out.z * m.z > 0);
  check('column with a cap', column(ring(0.3, 4), [[0], [3], [3.5, 2], [3.6, 2]], { crease: 10 }), (m, out) => out.x * m.x + out.z * m.z > 0);
  for (const end of [1, -1]) check('stairs', steps(end * 5, end * 10, 0, 2.5, -2, 2, 10), (_, out) => out.y > 0.9 || out.x * end < -0.9);
  check('plate', pierced([-3, 3], [1, 5], { a: 0, b: 3, r: 0.9 }, (x, z) => [x, 4, z]), (_, out) => out.y < -0.9);
});
test('a hole with corners has them where it should', () => {
  const g = pierced([-1, 1], [-0.85, 0.85], { a: 0, b: 0, r: 0.67, sides: 6 }, (x, z) => [x, 0, z], { round: 6 }), p = g.getAttribute('position'), near = (x: number, z: number) => { for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < 1e-4) return true; return false; };
  for (let i = 0; i < 6; i++) assert.ok(near(Math.cos(Math.PI / 2 + (i * Math.PI) / 3) * 0.67, Math.sin(Math.PI / 2 + (i * Math.PI) / 3) * 0.67), `corner ${i}`);
  for (const [x, z] of [[1, 0.85], [-1, 0.85], [-1, -0.85], [1, -0.85]]) assert.ok(near(x, z), 'corner of the plate');
});
test('a pierced plate fills its square but for the hole', () => {
  const g = pierced([-3, 3], [1.4, 5.1], { a: 0, b: 3, r: 0.88 }, (x, z) => [x, 4, z], { round: 16 }), p = g.getAttribute('position');
  let area = 0;
  for (let i = 0; i < g.index!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, g.index!.getX(i + k)));
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  assert.ok(Math.abs(area - (6 * 3.7 - Math.PI * 0.88 ** 2)) < 0.02, String(area));
});
test('lines keep the places that were asked for', () => {
  assert.deepEqual(lines(0, 2, 0.5, [0.8]).map(v => +v.toFixed(3)), [0, 0.4, 0.8, 1.2, 1.6, 2]);
  assert.deepEqual(lines(1, -1, 1, [0.3]).map(v => +v.toFixed(3)), [1, 0.3, -0.35, -1]);
});
test('a net of its own', () => check('net', net(2, 2, (i, j) => [i, j, 0, i, j]), (_, out) => out.z > 0.9));
