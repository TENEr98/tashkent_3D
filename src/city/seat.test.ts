import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beside, BOWL, bowlOf, eyes, look, outside, placed, shoesOf, type Table } from './seat.ts';

const tables: Table[] = [{ x: 100, z: 50, angle: 0 }, { x: -20, z: 7, angle: 2.4 }, { x: 3, z: 3, angle: -3 }];

test('the guest sits at the far end and looks out over the table, with the eyes above it and under the roof', () => {
  for (const t of tables) {
    const [x, y, z] = eyes(t);
    const [ox, oz] = outside(t);
    // From the seat to the open side the table lies in between.
    assert.ok(Math.abs(Math.atan2(oz - z, ox - x) - Math.atan2(Math.sin(t.angle), Math.cos(t.angle))) < 1e-9);
    assert.ok(Math.hypot(x - t.x, z - t.z) < 1, 'still on the topchan');
    assert.ok(Math.hypot(ox - t.x, oz - t.z) > 2, 'gets up outside of it');
    assert.ok(y > 1.45 && y < 1.7);
  }
  assert.deepEqual(placed({ x: 0, z: 0, angle: 0 }, 1, 2), [1, 2], 'the right hand of who looks east is the south');
});

test('the head turns only as far as a neck allows, whichever way round the angle is counted', () => {
  const t = tables[1];
  assert.deepEqual(look(t, t.angle + 0.5, 0.1), { heading: t.angle + 0.5, pitch: 0.1 });
  for (const off of [2.5, 2.5 - 2 * Math.PI, 2.5 + 4 * Math.PI]) assert.ok(Math.abs(look(t, t.angle + off, 0).heading - t.angle - 1.9) < 1e-9);
  assert.ok(Math.abs(look(t, t.angle - 3, 0).heading - t.angle + 1.9) < 1e-9);
  assert.equal(look(t, 0, 9).pitch, 0.55);
  assert.equal(look(t, 0, -9).pitch, -0.95);
});

test('one is asked to sit only beside a topchan, the nearest', () => {
  assert.equal(beside(tables, 97.5, 50), tables[0]);
  assert.equal(beside(tables, 60, 50), null);
  assert.equal(beside([...tables, { x: 99, z: 50, angle: 1 }], 98, 50)?.angle, 1);
});

test('everybody has a bowl within reach, clear of the others, and shoes of their own by the way in', () => {
  const seats = [[0.55, 0.8], [0.52, -0.77], [0, 0.8], [0, -0.8], [-0.62, 0.55], [-0.62, -0.55]];
  const bowls = [[...BOWL], ...seats.map(([ahead, aside]) => bowlOf(ahead, aside))];
  // The table: 0.11 m towards the guest and 0.71 m to the open side, 0.48 m to either hand.
  for (const [ahead, aside] of bowls) assert.ok(ahead > -0.06 && ahead < 0.66 && Math.abs(aside) < 0.43, `${ahead} ${aside}`);
  bowls.forEach((a, i) => bowls.slice(i + 1).forEach(b => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.11)));
  seats.forEach(([ahead, aside], i) => assert.ok(Math.hypot(ahead - bowls[i + 1][0], aside - bowls[i + 1][1]) < 0.72));
  const pairs = Array.from({ length: 5 }, (_, n) => shoesOf(tables[1], n, 5));
  for (const [x, z] of pairs) {
    const [dx, dz] = [x - tables[1].x, z - tables[1].z];
    assert.ok(dx * Math.cos(tables[1].angle) + dz * Math.sin(tables[1].angle) > 1.15, 'beside the topchan, not under it');
  }
  pairs.forEach((a, i) => pairs.slice(i + 1).forEach(b => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.24, 'a pair is 0.22 m wide')));
});
