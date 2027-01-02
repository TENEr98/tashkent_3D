import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Here, Whereabouts } from './where.ts';

const data = (name: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${name}.json`, import.meta.url), 'utf8'));
// The real border of Yakkasaray and Mirabad crosses the line z = 1000 near x = -1110.
const BORDER = -1110;

test('a walk over a real border, a stand on it and the way back announce each district once', () => {
  const where = new Whereabouts(data('districts'), []);
  const said: [number, string][] = [];
  let now = 0;
  const stay = (x: number, seconds = 1) => {
    for (let i = 0; i < seconds; i++, now++) {
      const here = where.at(x, 1000, now);
      if (here) said.push([now, here.district]);
    }
  };
  for (let x = BORDER - 60; x <= BORDER + 60; x += 3) stay(x);
  for (let i = 0; i < 40; i++) stay(BORDER + (i % 2 ? 30 : -30), 1 + (i % 7));
  for (let x = BORDER + 60; x >= BORDER - 60; x -= 3) stay(x);
  assert.deepEqual(said.map(s => s[1]), ['Яккасарайский', 'Мирабадский']);
  assert.equal(said[0][0], 2);
  assert.ok(said[1][0] - said[0][0] >= 10);

  // Gone for long enough, the first district is news again.
  stay(BORDER + 300, 90);
  stay(BORDER - 300, 5);
  assert.equal(said.at(-1)![1], 'Яккасарайский');
});

test('the nearest quarter within 500 m is named, not more often than every 10 seconds', () => {
  const where = new Whereabouts(data('districts'), [['Первая', 'Birinchi', BORDER - 1000, 1000], ['Вторая', 'Ikkinchi', BORDER - 2000, 1000]]);
  const at = (x: number, from: number, to: number) => {
    const said: [number, Here][] = [];
    for (let now = from; now <= to; now++) {
      const here = where.at(x, 1000, now);
      if (here) said.push([now, here]);
    }
    return said;
  };
  assert.deepEqual(at(BORDER - 1100, 0, 4).map(s => [s[0], s[1].quarter]), [[2, 'Первая']]);
  assert.deepEqual(at(BORDER - 1900, 5, 20).map(s => [s[0], s[1].quarter]), [[12, 'Вторая']]);
  // Far from both: the district alone is already known.
  assert.deepEqual(at(BORDER - 100, 21, 40), []);
});
