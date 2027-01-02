import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hoursOf, label, mayStay, openAt, parseOpening } from './hours.ts';

const monday = { weekday: 0, rest: false, month: 10 }, sunday = { weekday: 6, rest: true, month: 10 };

test('the hours of the map are read as they are written, and what is not understood is not made up', () => {
  assert.deepEqual(parseOpening('24/7', monday), [[0, 24]]);
  assert.deepEqual(parseOpening('Mo-Su 09:00-03:00', sunday), [[9, 27]]);
  assert.deepEqual(parseOpening('Mo-Fr 09:00-13:00,14:00-17:30; Sa 10:00-14:00', monday), [[9, 13], [14, 17.5]]);
  assert.deepEqual(parseOpening('Mo-Fr 09:00-18:00', sunday), []);
  assert.deepEqual(parseOpening('09:00-18:00; PH off', { weekday: 2, rest: true }), []);
  for (const odd of ['sunrise-sunset', 'Apr-Sep 08:00-20:00', 'по договоренности', '']) assert.equal(parseOpening(odd, monday), null, odd);
  assert.ok(openAt([[9, 27]], 2) && openAt([[9, 27]], 23) && !openAt([[9, 27]], 5));
});

test('at eleven at night the school is shut and the pharmacy on duty is open; assumed hours are called so', () => {
  assert.ok(!openAt(hoursOf('school', monday).spans, 23) && !openAt(hoursOf('pharmacy', monday).spans, 23));
  const duty = hoursOf('pharmacy', monday, '24/7');
  assert.ok(openAt(duty.spans, 23) && !duty.assumed);
  assert.equal(label(hoursOf('shop', monday), 21), 'открыто до 22:30, часы предположены');
  assert.equal(label(duty, 23), 'открыто круглосуточно, часы из OpenStreetMap');
  assert.equal(label(hoursOf('clinic', monday, 'Mo-Fr 08:00-17:00'), 6), 'закрыто, откроется в 8:00, часы из OpenStreetMap');
});

test('most of the hours the map of the city has can be read', () => {
  const rows: [number, number, string][] = JSON.parse(readFileSync(new URL('../frontend/public/city/hours.json', import.meta.url), 'utf8'));
  const read = rows.filter(([, , text]) => parseOpening(text, monday)).length;
  assert.ok(rows.length > 2000 && read > rows.length * 0.9, `${read} of ${rows.length}`);
});

test('round the clock of a whole day the last guest is gone before the door shuts', () => {
  for (const kind of ['teahouse', 'cafe', 'shop', 'clinic', 'bazaar', 'park']) {
    const { spans } = hoursOf(kind, monday);
    const [[from, to]] = spans;
    for (let hour = from; hour < to; hour += 0.1) assert.ok(hour + mayStay(spans, hour) / 3600 <= Math.max(hour, to - 1 / 30) + 1e-9, `${kind} at ${hour}`);
  }
  assert.equal(mayStay(hoursOf('pharmacy', monday, '24/7').spans, 23), Infinity);
  assert.equal(mayStay([[9, 27]], 1), 2 * 3600 - 120);
});
