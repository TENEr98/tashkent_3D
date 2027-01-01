import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eyeHeight, storeys, windowView } from './window.ts';
import { contains } from './parks-layout.ts';

test('the eyes are at their storey, a step outside the wall that looks the chosen way', () => {
  assert.equal(eyeHeight(1), 1.6);
  assert.ok(Math.abs(eyeHeight(5) - (4 * 3.1 + 1.6)) < 1e-9);
  assert.equal(storeys(9.9), 3);
  // A house in the shape of an L, and the same one turned and walked round the other way.
  const l = [0, 0, 30, 0, 30, 10, 10, 10, 10, 30, 0, 30];
  const turned = [...Array(6).keys()].reverse().flatMap(i => {
    const [x, z, c, s] = [l[i * 2], l[i * 2 + 1], Math.cos(0.5), Math.sin(0.5)];
    return [x * c - z * s, x * s + z * c];
  });
  for (const p of [l, turned]) for (const side of [0, 90, 180, 270]) {
    const view = windowView(p, 3, side)!;
    assert.ok(!contains(p, view.eye.x, view.eye.z), `${side}`);
    assert.equal(view.eye.y, eyeHeight(3));
    // It looks away from the house, to within an eighth of a turn of the side.
    const bearing = (Math.atan2(view.to.x - view.eye.x, view.eye.z - view.to.z) * 180) / Math.PI;
    assert.ok(Math.cos(((bearing - side) * Math.PI) / 180) >= Math.SQRT1_2 - 1e-9, `${side}: ${bearing}`);
  }
  assert.equal(windowView([0, 0, 10, 0, 5, 8], 1, 0)?.eye.z, -0.5);
});

test('a neighbour drawn over the middle of a wall moves the window along it, and one over all of it shuts that side', () => {
  const square = [0, 0, 20, 0, 20, 20, 0, 20];
  const half = windowView(square, 2, 180, x => x > 6 && x < 14)!;
  assert.deepEqual([half.eye.x, half.eye.z], [15, 20.5]);
  assert.equal(windowView(square, 2, 180, (_, z) => z > 20), null);
  assert.equal(windowView(square, 2, 180, (_, z) => z > 22.5 && z < 24), null, 'a wall two metres ahead');
});
