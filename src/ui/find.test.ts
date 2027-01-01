import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import type { OldStreet } from '../../engine/types.ts';
import { find, findAddress, findOld, oldIndex, prepare, prepareOld, prepareStreets } from './find.ts';

const places = prepare([['Chorsu bozori metro', 1, 1], ['Chorsu bozori', 2, 2], ['Проспект Амира Темура', 3, 3, "Amir Temur shoh ko'chasi"], ['Қўйлиқ', 4, 4]]);
const names = (q: string) => find(places, q).map(e => e[0]);

test('finds across alphabets, shortest name first', () => {
  assert.deepEqual(names('чорсу'), ['Chorsu bozori', 'Chorsu bozori metro']);
  assert.deepEqual(names('Amir kochasi'), ['Проспект Амира Темура']);
  assert.deepEqual(names("qo'yliq"), ['Қўйлиқ']);
});

test('an empty query or no match gives nothing', () => {
  assert.deepEqual(names('  '), []);
  assert.deepEqual(names('париж'), []);
});

test('finds a house by street and number in any spelling', () => {
  const all = { "Farobiy ko'chasi": [['4', 1, 1], ['448 А', 2, 2]], 'Шота Руставели улица': [['12', 3, 3]] } as Parameters<typeof findAddress>[0];
  const streets = prepareStreets(all);
  const at = (q: string) => findAddress(all, streets, q).map(e => e[1]);
  assert.deepEqual(at('Фаробий 448а'), [2]);
  assert.deepEqual(at('ул. Фаробий, 4'), [1, 2], 'the exact house first');
  assert.deepEqual(at('shota rustaveli 12'), [3]);
  assert.deepEqual(at('Фаробий'), []);
});

test('old names everybody in Tashkent knows lead to the street they became', () => {
  const streets: OldStreet[] = JSON.parse(readFileSync(new URL('../../public/city/old-names.json', import.meta.url), 'utf8'));
  const old = prepareOld(streets);
  for (const [typed, now] of [
    ['Пушкинская', 'Мустакиллик проспект'],
    ['улица Энгельса', 'Амира Темура проспект'],
    ['Карла Маркса', 'Сайилгох улица'],
    ['Луначарского', 'Буюк Ипак Йули улица'],
    ['Ленинградская', 'Матбуотчилар улица'],
    ['Дружбы народов', 'Бунёдкор проспект'],
    ['улица Ленина', 'Буюк Туран улица'],
    ['Свердлова', 'Паризод улица'],
    ['Гайдара', 'Янгизамон улица'],
    ['Жуковская', 'Шастри улица'],
    ['pushkina', 'Мустакиллик проспект'],
  ]) assert.ok(findOld(old, typed, 9).some(f => f.street.n === now), `${typed} -> ${now}`);
  assert.deepEqual(findOld(old, 'Парижская площадь'), []);
  assert.deepEqual(findOld(old, ' '), []);

  assert.ok(streets.length >= 100);
  for (const s of streets) {
    assert.ok(s.old.length, s.n);
    for (const [name, id, year, source] of s.old) assert.ok(name && id > 0 && !year === !source, `${s.n}: ${name}`);
  }
  assert.deepEqual(oldIndex([{ n: 'a', x: 0, z: 0, old: [['улица Энгельса', 1], ['1-й проезд Бехтерева', 2]] }]).map(r => r.letter), ['Б', 'Э']);
});
