import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameKey, oldNames } from './old-names.ts';

test('old_name tags: project numbers, stations and repeats go away', () => {
  assert.deepEqual(oldNames({ name: 'Bunyod', 'name:ru': 'Бунёд улица', old_name: 'Проектная Г-44 улица' }), []);
  assert.deepEqual(oldNames({ name: 'x', old_name: 'метро Максима Горького;улица Боткина;Боткина улица', 'old_name:uz': "Botkin ko'chasi" }), ['улица Боткина']);
  assert.deepEqual(oldNames({ name: 'Фуркат улица', old_name: 'Фурката улица' }), []);
  assert.deepEqual(oldNames({ name: 'x', old_name: 'Хамзы улицаКауфманский проспект' }), ['Хамзы улица', 'Кауфманский проспект']);
  assert.equal(nameKey("O'zar ko'chasi"), nameKey('Oʻzar'));
});
