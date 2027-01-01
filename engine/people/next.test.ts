import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStep } from './walkers.ts';

test('the next step of a walker is a crossing, then the door or the stop at the end', () => {
  const walker = { doing: 'walk', until: 0, s: 10.8, waited: 0, way: { path: { length: 100 }, crossings: [{ from: 30, to: 40, main: true }] }, spot: { door: true }, end: { place: 'home' } };
  const step = (more: object) => nextStep({ ...walker, ...more } as Parameters<typeof nextStep>[0], 0);
  assert.equal(step({}), 'переход по зебре через 20 м');
  assert.equal(step({ s: 35.8 }), 'переходит дорогу');
  assert.equal(step({ s: 50.8 }), 'дверь через 50 м');
  assert.equal(step({ s: 50.8, spot: { door: false }, end: { place: 'stop' } }), 'остановка через 50 м');
  assert.equal(step({ doing: 'wait' }), 'остановка: ждёт автобус');
});
