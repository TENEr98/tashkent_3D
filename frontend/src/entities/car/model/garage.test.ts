import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARS } from '../../../../tashkent/cars.ts';
import { colourName, GARAGE, keepRide, parseRide } from './garage.ts';

test('every car of the garage drives in the city, has lamps of its own and colours that can be told apart in words', () => {
  assert.ok(GARAGE.length >= 10);
  for (const { model, name, colours } of GARAGE) {
    const car = CARS.find(c => c.model === model)!;
    assert.ok(car.own || car.lamps, name);
    // None is lost for being called like another.
    assert.equal(new Set(colours.map(colourName)).size, new Set(car.colours ?? colours).size, name);
  }
  assert.ok(GARAGE.find(c => c.model === 'cobalt')!.colours.length >= 5);
});

test('the choice is kept until next time, and a strange note gives the first car', () => {
  const [first, ...rest] = GARAGE;
  for (const { model, colours } of rest) assert.deepEqual(parseRide(keepRide({ model, colour: colours.at(-1)! })), { model, colour: colours.at(-1) });
  for (const saved of [null, '', 'telega #000000', `${first.model} красный`]) assert.deepEqual(parseRide(saved), { model: first.model, colour: first.colours[0] });
});
