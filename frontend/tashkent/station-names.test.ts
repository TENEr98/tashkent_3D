import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Transport } from '../../engine/types.ts';
import { STATION_NAMES } from './station-names.ts';
import { DESIGNS } from './stations.ts';

const { metro } = JSON.parse(readFileSync(new URL('../public/city/transport.json', import.meta.url), 'utf8')) as Transport;
const PAIRS: [string, string][] = [["o'", 'ў'], ["g'", 'ғ'], ['sh', 'ш'], ['ch', 'ч'], ['yo', 'ё'], ['yu', 'ю'], ['ya', 'я'], ...[...'abvgdezijklmnoprstufxqhy'].map((l, i): [string, string] => [l, 'абвгдезижклмнопрстуфхқҳй'[i]])];
/** Uzbek from Latin letters into Cyrillic, as its two alphabets match. */
function turned(text: string) {
  let out = '';
  for (let rest = text.toLowerCase(); rest;) {
    // "yo'" is one sound more than "yo".
    const [from, to] = PAIRS.find(([l]) => rest.startsWith(l) && !(l === 'yo' && rest[2] === "'")) ?? [rest[0], rest[0]];
    out += to;
    rest = rest.slice(from.length);
  }
  return out;
}

test('every station on the map is named in Uzbek, in both alphabets, and in Russian', () => {
  const all = metro.flatMap(l => l.stops.map(([name]) => name));
  assert.equal(all.length, 50);
  assert.deepEqual(Object.keys(STATION_NAMES).sort(), all.sort());
  for (const [key, { uz, cyr }] of Object.entries(STATION_NAMES)) {
    assert.equal(turned(uz), cyr.toLowerCase().replace('ь', ''), key);
    assert.equal(DESIGNS[key]?.latin, uz.toUpperCase(), key);
  }
});
