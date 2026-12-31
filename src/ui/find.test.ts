import assert from 'node:assert/strict';
import { test } from 'node:test';
import { find, findAddress, prepare, prepareStreets } from './find.ts';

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
