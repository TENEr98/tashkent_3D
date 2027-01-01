import assert from 'node:assert/strict';
import { test } from 'node:test';
import { town } from '../example/town.ts';
import { open } from '../city.ts';
import { CALM, dayOrCalm, type Weather, weatherAt } from './weather.ts';

const hours = Array.from({ length: 24 }, (_, i): Weather => ({ ...CALM, temperature: i, windFrom: i === 8 ? 350 : 10, rain: i === 6 ? 2 : 0 }));

test('between the hours the weather goes over by degrees, the wind the short way round', () => {
  assert.equal(weatherAt(hours, 12.5)!.temperature, 12.5);
  assert.equal(weatherAt(hours, 7.5)!.windFrom, 0);
  assert.equal(weatherAt(hours, 23.75)!.temperature, 23);
});

test('the ground stays wet after rain and dries by degrees, sooner when it is hot', () => {
  const wet = (hour: number, at = hours) => weatherAt(at, hour)!.wet!;
  assert.deepEqual([wet(5), wet(6.5)], [0, 1]);
  assert.ok(wet(8) > wet(9) && wet(9) > wet(11) && wet(8) < 1 && wet(20) === 0);
  assert.ok(wet(9, hours.map(h => ({ ...h, temperature: h.temperature + 30 }))) < wet(9));
});

test('a request that fails gives calm weather and says so', async () => {
  open(town);
  const real = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new TypeError('offline'));
  const quiet = console.error;
  console.error = () => {};
  try {
    const { hours: day, calm } = await dayOrCalm('2026-07-15', new AbortController().signal);
    assert.deepEqual([calm, day.length, day[12]], [true, 24, CALM]);
  } finally {
    [globalThis.fetch, console.error] = [real, quiet];
  }
});
