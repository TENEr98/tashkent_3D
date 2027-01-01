import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EVERYDAY, placesOf } from './kinds.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../../../public/city/${file}.json`, import.meta.url), 'utf8'));

test('the files of the city give places of every kind, and a metro door is called by its station', () => {
  const places = placesOf(read('search'), read('parks'), read('transport'));
  for (const kind of Object.keys(EVERYDAY)) assert.ok(places.filter(p => p.kind === kind).length > 20, kind);
  assert.ok(!places.some(p => p.kind === 'school' && /колледж|музыкальн|автошкол/i.test(p.name)));
  assert.ok(places.some(p => p.kind === 'metro' && p.name === 'Чорсу'));
  assert.ok(places.some(p => p.kind === 'stop' && p.name.startsWith('автобусы ')));
});
