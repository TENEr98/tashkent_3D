import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOURS } from './tours.ts';

const stops = TOURS.flatMap(tour => tour.stops.map(stop => ({ ...stop, name: `${tour.id}: ${stop.title}` })));

test('tour ids are unique', () => {
  assert.equal(new Set(TOURS.map(tour => tour.id)).size, TOURS.length);
});
test('every stop is inside the city', () => {
  for (const { name, x, z, distance } of stops) {
    assert.ok(x >= -14_000 && x <= 12_000 && z >= -13_000 && z <= 17_000, name);
    assert.ok(distance >= 25 && distance <= 14_000, name);
  }
});
test('dates, hours and years are valid', () => {
  for (const { name, date, hour, year } of stops) {
    if (date !== undefined) assert.equal(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10), date, name);
    if (hour !== undefined) assert.ok(hour >= 0 && hour < 24, name);
    if (year !== undefined) assert.ok(Number.isInteger(year) && year >= 1985 && year <= 2016, name);
  }
});
test('the right answer is one of the options', () => {
  for (const { name, question } of stops) if (question) assert.ok(question.options[question.right], name);
});
