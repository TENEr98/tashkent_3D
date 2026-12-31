import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beside, eyes, FULL, look, outside, placed, pouring, sipping, type Table } from './seat.ts';

const tables: Table[] = [{ x: 100, z: 50, angle: 0 }, { x: -20, z: 7, angle: 2.4 }, { x: 3, z: 3, angle: -3 }];

test('the guest sits at the far end and looks out over the table, with the eyes above it and under the roof', () => {
  for (const t of tables) {
    const [x, y, z] = eyes(t);
    const [ox, oz] = outside(t);
    // From the seat to the open side the table lies in between.
    assert.ok(Math.abs(Math.atan2(oz - z, ox - x) - Math.atan2(Math.sin(t.angle), Math.cos(t.angle))) < 1e-9);
    assert.ok(Math.hypot(x - t.x, z - t.z) < 1, 'still on the topchan');
    assert.ok(Math.hypot(ox - t.x, oz - t.z) > 2, 'gets up outside of it');
    assert.ok(y > 1.2 && y < 1.5);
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

test('a sip brings the bowl up and back, pouring fills it to the half and no further', () => {
  assert.deepEqual([sipping(0).lift, sipping(1).lift, sipping(0.5).lift], [0, 0, 1]);
  assert.deepEqual([sipping(0).drunk, sipping(1).drunk], [0, 1]);
  assert.deepEqual([pouring(0).over, pouring(1).over, pouring(0.5).over], [0, 0, 1]);
  assert.deepEqual([pouring(0).filled, pouring(1).filled], [0, 1]);
  assert.equal(FULL, 0.5);
});
