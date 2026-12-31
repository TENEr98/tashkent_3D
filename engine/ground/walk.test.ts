import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kind } from '../types.ts';
import { blocked, freeSpot, obstacles, openHeading, view } from './walk.ts';

const yard = { p: [0, 0, 300, 0, 300, 300, 0, 300], o: [[100, 100, 200, 100, 200, 200, 100, 200]], h: 90, k: Kind.block };
const bridge = { p: [500, 0, 600, 0, 600, 100, 500, 100], m: 50, h: 90, k: Kind.block };
const cells = [obstacles(1000, 1000, [yard, bridge])];

test('walls and rooms block, streets, courtyards and passages under buildings do not', () => {
  assert.ok(blocked(cells, 1005, 1005));
  assert.ok(blocked(cells, 999.7, 1015), 'shoulder in the wall');
  assert.ok(blocked(cells, 1010.2, 1015), 'shoulder in the courtyard wall');
  assert.ok(!blocked(cells, 1015, 1015), 'courtyard');
  assert.ok(!blocked(cells, 998, 1015), 'street');
  assert.ok(!blocked(cells, 1055, 1005), 'under the bridge');
});

test('a walk that starts inside a building is moved outside', () => {
  const spot = freeSpot(cells, 1005, 1005);
  assert.ok(!blocked(cells, ...spot));
  assert.ok(Math.hypot(spot[0] - 1005, spot[1] - 1005) < 14);
});

test('a walk starts looking along the street, not at a wall', () => {
  const heading = openHeading(cells, 994, 1015, 0); // the building is right ahead, to the east
  assert.ok(view(cells, 994, 1015, 0) < 8);
  assert.ok(view(cells, 994, 1015, heading) >= 45);
});
