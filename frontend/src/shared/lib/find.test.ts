import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import type { OldStreet } from '../../../../engine/types.ts';
import { KINDS, SPOTS } from '../../entities/place/model/spots.ts';
import { find, findAddress, findOld, kindOf, oldIndex, prepare, prepareOld, prepareStreets, withRest } from './find.ts';

const places = prepare([['Chorsu bozori metro', 1, 1], ['Chorsu bozori', 2, 2], ['Проспект Амира Темура', 3, 3, "Amir Temur shoh ko'chasi"], ['Қўйлиқ', 4, 4]]);
const names = (q: string) => find(places, q).map(e => e[0]);

test('finds across alphabets, shortest name first', () => {
  assert.deepEqual(names('чорсу'), ['Chorsu bozori', 'Chorsu bozori metro']);
  assert.deepEqual(names('Amir kochasi'), ['Проспект Амира Темура']);
  assert.deepEqual(names("qo'yliq"), ['Қўйлиқ']);
});

test('a street named after somebody is found by the name as people say it', () => {
  assert.deepEqual(names('Амира Темура'), ['Проспект Амира Темура'], 'as it is written, when it is');
  const all = { 'Amir Temur shoh': [['15', 2, -559], ['1', 3, 3]], 'Проспект Амира Темура': [['7', 4, 4]] } as Parameters<typeof findAddress>[0];
  const streets = prepareStreets(all);
  assert.deepEqual(findAddress(all, streets, 'Амира Темура 15').map(e => e[0]), ['Amir Temur shoh, 15']);
  assert.deepEqual(findAddress(all, streets, 'Амира Темура 7').map(e => e[0]), ['Проспект Амира Темура, 7']);
});

test('what is called so itself comes before what only has it among its other names', () => {
  assert.deepEqual(find(prepare([['Мечеть', 1, 1, 'Yunusobod Юнусабад'], ['Юнусабад рынок', 2, 2], ['Юнусабад', 3, 3]]), 'Юнусабад').map(e => e[1]), [3, 2, 1]);
});

test('of the same names the one in the middle of the city comes first', () => {
  const squares = prepare([['Сквер', 5000, 5000], ['Сквер', 15, 20], ['Сквер', -2000, 129], ['Сквер', 16, 20]]);
  assert.deepEqual(find(squares, 'сквер').map(e => e[1]), [15, -2000, 5000], 'and one place mapped twice is said once');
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
  const streets: OldStreet[] = JSON.parse(readFileSync(new URL('../../../public/city/old-names.json', import.meta.url), 'utf8'));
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

test('the word for museums gives every museum of the map once, and a name still gives one place', () => {
  for (const word of ['музей', 'Музеи', 'музе', 'muzey']) assert.equal(kindOf(KINDS, word)?.id, 'museum', word);
  assert.equal(kindOf(KINDS, 'отель')?.id, 'hotel');
  for (const word of ['музей природы', 'муз', '', 'Чорсу']) assert.equal(kindOf(KINDS, word), undefined, word);
  const map = JSON.parse(readFileSync(new URL('../../../public/city/search.json', import.meta.url), 'utf8')) as Parameters<typeof prepare>[0];
  const museums = SPOTS.filter(s => s.kind === 'museum');
  // A restaurant that is called a museum of plov, and nothing else, comes from the map alone.
  assert.deepEqual(withRest(museums, find(prepare(map), 'музей', 60)).map(([name]) => name), ['Музей Плова']);
});

test('every museum and hotel says where its facts come from and when they were compared', () => {
  assert.ok(SPOTS.filter(s => s.kind === 'museum').length > 40 && SPOTS.filter(s => s.kind === 'hotel').length > 12);
  assert.equal(new Set(SPOTS.map(s => s.name)).size, SPOTS.length);
  for (const { name, about, sources, checked } of SPOTS) {
    assert.ok(about && sources.length && sources.every(url => URL.canParse(url)), name);
    assert.match(checked ?? '', /^20\d\d-\d\d-\d\d$/, name);
  }
});
