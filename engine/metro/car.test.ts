import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carAt, CARS, DOORS, inTrain, PITCH } from './car.ts';

const shut = { x: 0, way: 1 };

test('the cabs are at both ends of a train, whichever way it goes', () => {
  for (const way of [1, -1]) {
    const cars = Array.from({ length: CARS }, (_, i) => carAt(10, way, i));
    assert.ok(Math.abs(cars[0].x - 10 - way * 1.5 * PITCH) < 1e-9, 'the first car is the one ahead');
    // The cab is where the own x of a car is least: on the first car it looks ahead, on the last one back.
    assert.equal(-cars[0].turn, way);
    assert.equal(-cars.at(-1)!.turn, -way);
  }
});

test('one walks along a car and by the doors to the wall, not over the sofas and not into the next car', () => {
  const { x } = carAt(0, 1, 2);
  const at = (u: number, w: number) => inTrain(x + u, w, shut, 0, -1);
  for (let u = -7.3; u < 8.8; u += 0.1) assert.ok(at(u, 0), `${u}`);
  assert.equal(at(0, 0.9), null, 'a sofa');
  assert.ok(at(DOORS[1], 1) && at(DOORS[1], -1));
  assert.equal(at(-7.5, 0), null, 'the cab');
  assert.equal(at(9.5, 0), null, 'between two cars');
});

test('one gets in and out by an open door on the side of the platform only', () => {
  for (const way of [1, -1]) for (const side of [1, -1]) for (let i = 0; i < CARS; i++) {
    const car = carAt(0, way, i);
    for (const door of DOORS) {
      const x = car.x + door * car.turn;
      const through = (open: number, hand: number) => [1.1, 1.3, 1.6, 1.9].every(w => inTrain(x, w * hand, { x: 0, way }, open, side)?.car === i);
      assert.ok(through(1, side));
      assert.ok(!through(0, side) && !through(1, -side));
      assert.equal(inTrain(x + 1.2, 1.4 * side, { x: 0, way }, 1, side), null, 'the wall beside the door');
    }
  }
});
