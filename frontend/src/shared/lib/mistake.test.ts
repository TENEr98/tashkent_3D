import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mistakeLinks, toLatLon } from './mistake.ts';

test('city metres back to degrees: east is +x, north is -z', () => {
  assert.deepEqual(toLatLon(0, 0), { lat: 41.3114, lon: 69.2797 });
  const { lat, lon } = toLatLon(8362, -11119.5);
  assert.ok(Math.abs(lat - 41.4114) < 1e-6);
  assert.ok(Math.abs(lon - 69.3797) < 1e-4);
});

test('a mistake report opens the same place and carries nothing about the visitor', () => {
  const { github, osm } = mistakeLinks('Дом №1 & двор', 1000.4, -2000, 'https://view-tashkent3d.uz/');
  const form = new URL(github).searchParams;
  assert.deepEqual([...form.keys()], ['template', 'title', 'link', 'coords']);
  assert.equal(form.get('title'), 'Ошибка: Дом №1 & двор');
  assert.equal(form.get('link'), 'https://view-tashkent3d.uz/#1000,-2000,1000,120,-1830');
  assert.equal(osm, `https://www.openstreetmap.org/edit#map=19/${form.get('coords')!.replace(', ', '/')}`);
});
