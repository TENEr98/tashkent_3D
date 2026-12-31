import assert from 'node:assert/strict';
import { test } from 'node:test';
import { duration, metres, mistakeLinks, parseBest, side, siteOfHash, sunLoss, toLatLon } from './tools.ts';

test('minutes as people say them', () => {
  assert.deepEqual([0, 45, 60, 190, 59.7].map(duration), ['0 мин', '45 мин', '1 ч', '3 ч 10 мин', '1 ч']);
});

test('metres turn into kilometres', () => {
  assert.deepEqual([0, 347, 996, 1240].map(metres), ['0 м', '350 м', '1 км', '1,2 км']);
});

test('city metres back to degrees: east is +x, north is -z', () => {
  assert.deepEqual(toLatLon(0, 0), { lat: 41.3114, lon: 69.2797 });
  const { lat, lon } = toLatLon(8362, -11119.5);
  assert.ok(Math.abs(lat - 41.4114) < 1e-6);
  assert.ok(Math.abs(lon - 69.3797) < 1e-4);
});

test('the loss of sun is told honestly', () => {
  assert.match(sunLoss(0, 0), /и без нового дома/);
  assert.match(sunLoss(300, 300), /не отнимет/);
  assert.match(sunLoss(300, 0), /совсем лишится/);
  assert.match(sunLoss(380, 190), /3 ч 10 мин солнца, это 50%/);
});

test('the arrow in words', () => {
  assert.deepEqual([0, 90, -90, 180, -170].map(side), ['прямо', 'направо', 'налево', 'сзади', 'сзади']);
});

test('junk in the storage is no record', () => {
  assert.deepEqual([null, '', 'junk', '-5', 'Infinity', '12000'].map(parseBest), [0, 0, 0, 0, 0, 12000]);
});

test('a mistake report opens the same place and carries nothing about the visitor', () => {
  const { github, osm } = mistakeLinks('Дом №1 & двор', 1000.4, -2000, 'https://view-tashkent3d.uz/');
  const form = new URL(github).searchParams;
  assert.deepEqual([...form.keys()], ['template', 'title', 'link', 'coords']);
  assert.equal(form.get('title'), 'Ошибка: Дом №1 & двор');
  assert.equal(form.get('link'), 'https://view-tashkent3d.uz/#1000,-2000,1000,120,-1830');
  assert.equal(osm, `https://www.openstreetmap.org/edit#map=19/${form.get('coords')!.replace(', ', '/')}`);
});

test('a link to a site is told apart from a link to a view', () => {
  assert.deepEqual(['#site=2568', '#1,2,3,4,5', '#site=', '#site=1x', ''].map(siteOfHash), [2568, null, null, null, null]);
});
