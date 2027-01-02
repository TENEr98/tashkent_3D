import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { StreetNames } from '../../engine/ground/names.ts';
import { project, type Pt } from './geo.ts';
import { joined, namesOf, russian, uzbek } from './streets.ts';

test('streets are written the way people say them', () => {
  for (const [listed, said] of [
    ['Амира Тимура проспект', 'проспект Амира Тимура'], ['Нукусская улица', 'Нукусская улица'], ['Ферганское шоссе', 'Ферганское шоссе'], ['Фуркат улица', 'улица Фуркат'],
    ['Бунёдкор проспект (дублёр)', 'проспект Бунёдкор'], ['Фидойилар 3-й проезд', '3-й проезд Фидойилар'], ['Ипакчи 9-проезд', '9-й проезд Ипакчи'], ['Навруз проезд 5', '5-й проезд Навруз'],
    ['проезд Акдарья1-й', '1-й проезд Акдарья'], ['улица Сариксув 3-й тупик', '3-й тупик Сариксув'], ['9 Мая улица', 'улица 9 Мая'], ['Сайилгох улица (Бродвей)', 'улица Сайилгох (Бродвей)'],
    ['Малая кольцевая дорога', 'Малая кольцевая дорога'], ['проспект Мирзо Улугбека', 'проспект Мирзо Улугбека'], ['Улица Маърифат', 'улица Маърифат'],
  ]) assert.equal(russian(listed), said);
  assert.equal(uzbek("Ulug'bek ko`chasi"), 'Ulugʻbek koʻchasi');
  assert.equal(uzbek("San'at\u200b ko’chasi"), 'Sanʼat koʻchasi');
  assert.equal(uzbek("Farg'ona Yo'li"), 'Fargʻona yoʻli');
});
test('numbers of roads and names of other things are not streets', () => {
  assert.equal(namesOf({ name: 'M39' }), null);
  assert.equal(namesOf({ name: 'Embassy of Russian Federation' }), null);
  assert.deepEqual(namesOf({ name: "Tarix ko'cha", 'name:ru': 'Тарих' }), ['улица Тарих', 'Tarix koʻcha']);
  assert.deepEqual(namesOf({ name: 'улица Исламабад' }), ['улица Исламабад', '']);
});
test('pieces of a street become one line whichever way they were drawn', () => {
  const lines = joined([[[0, 0], [10, 0]], [[20, 0], [10, 0]], [[20, 0], [30, 5]], [[100, 0], [110, 0]]] as Pt[][]);
  assert.deepEqual(lines.map(l => l.length).sort(), [2, 4]);
});
test('the avenues of Tashkent answer with their names', () => {
  const names = new StreetNames(JSON.parse(readFileSync(new URL('../../frontend/public/city/street-names.json', import.meta.url), 'utf8')));
  assert.ok(names.streets.length > 5000);
  // Points on the carriageways, from the map.
  for (const [lon, lat, said] of [[69.2841, 41.3206, 'проспект Амира Тимура'], [69.2405, 41.3176, 'проспект Навои'], [69.2178, 41.2937, 'проспект Бунёдкор']] as [number, number, string][]) {
    const [x, z] = project(lon, lat);
    const near = names.streets.filter(s => s.ru === said).flatMap(s => s.p.flatMap((v, i) => (i % 2 ? [] : [Math.hypot(v - x, s.p[i + 1] - z)])));
    assert.ok(near.length, said);
  }
});
