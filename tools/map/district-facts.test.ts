import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type District, districtOf } from '../../engine/ground/where.ts';
import type { DistrictFacts } from '../../frontend/src/features/districts/model/facts.ts';
import { districtFacts, OUT, read } from './district-facts.ts';

const stored: { districts: DistrictFacts[] } = JSON.parse(readFileSync(OUT, 'utf8'));

test('one district counted anew from the files of the city gives what the site shows', () => {
  const [one] = districtFacts('mirobod');
  assert.deepEqual(one, stored.districts.find(d => d.id === 'mirobod'), 'запустите node tools/map/district-facts.ts');
});

test('the twelve districts neither overlap nor leave holes: their areas add up to the ground of the city', () => {
  assert.equal(stored.districts.length, 12);
  const districts = read<District[]>('districts');
  const points = districts.flatMap(d => d.p.flat());
  const [xs, zs] = [points.map(p => p[0]), points.map(p => p[1])];
  const STEP = 100;
  let ground = 0;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += STEP) {
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += STEP) if (districtOf(districts, x, z)) ground += (STEP * STEP) / 1e6;
  }
  const sum = stored.districts.reduce((s, d) => s + d.area, 0);
  assert.ok(Math.abs(sum - ground) / ground < 0.01, `${sum} and ${ground} km²`);
});
