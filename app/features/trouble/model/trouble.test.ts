import assert from 'node:assert/strict';
import { test } from 'node:test';
import { report, troubleOf } from './trouble.ts';

test('the three kinds of failure are told apart', () => {
  assert.equal(troubleOf(new TypeError('Failed to fetch')), 'network');
  assert.equal(troubleOf(new Error('overview.json: HTTP 404')), 'network');
  assert.equal(troubleOf(new RangeError('Array buffer allocation failed')), 'graphics');
  assert.equal(troubleOf(new Error('webglcontextlost')), 'graphics');
});

test('the report has no page address, no names and no place', () => {
  const error = new Error('https://city.example/#-3613,-1646,1,2,3 file -4_-2.json: HTTP 503, at 41.3111, 69.2797, someone@example.uz');
  const text = report({ kind: 'network', error, browser: 'Firefox/130', screen: [390, 844, 3], card: 'Apple GPU', time: new Date(0) });
  for (const secret of ['city.example', '3613', '1646', '-4_-2', '41.3', '69.2', 'someone', '#']) assert.ok(!text.includes(secret), secret);
  for (const kept of ['HTTP 503', 'Firefox/130', '390×844', 'Apple GPU', '1970-01-01T00:00:00.000Z', 'файл не пришёл']) assert.ok(text.includes(kept), kept);
});
