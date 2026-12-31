import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Taxi } from './taxi.ts';

const pick = (x: number, z: number, min: number) => ({ x: x + min, z });
test('a trip pays only after stopping at both ends, and crashes cost money', () => {
  const taxi = new Taxi(0, 0, pick);
  taxi.update(1, { x: 150, z: 0, speed: 15 }, false);
  assert.equal(taxi.state.stage, 'pickup', 'racing past does not count');
  taxi.update(1, { x: 150, z: 0, speed: 0 }, false);
  assert.equal(taxi.state.stage, 'ride');
  taxi.update(1, { x: 300, z: 0, speed: 10 }, true);
  taxi.update(1, { x: 650, z: 0, speed: 1 }, false);
  assert.deepEqual([taxi.state.stage, taxi.state.trips, taxi.state.money], ['pickup', 1, 6000]);
});
test('time runs out once and for all', () => {
  const taxi = new Taxi(0, 0, pick);
  for (let i = 0; i < 100; i++) taxi.update(1, { x: 0, z: 0, speed: 0 }, false);
  assert.deepEqual([taxi.state.stage, taxi.state.left], ['over', 0]);
});
