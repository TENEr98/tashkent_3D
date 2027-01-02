import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { districtOf } from '../../../../../engine/ground/where.ts';
import { DISTRICT_IDS } from '../../../../tashkent/districts.ts';
import type { SiteCard } from '../../../../../engine/types.ts';
import { csv, ofDistrict } from './register.ts';

const city = (file: string) => JSON.parse(readFileSync(new URL(`../../../../public/city/${file}.json`, import.meta.url), 'utf8'));
const sites: SiteCard[] = city('sites');

test('the districts together hold every site of the map exactly once, each in its own', () => {
  const listed = Object.keys(DISTRICT_IDS).flatMap(d => ofDistrict(sites, d));
  assert.deepEqual(listed.map(s => s.id).sort(), sites.map(s => s.id).sort());
  const districts = city('districts');
  for (const s of sites) assert.equal(s.district, districtOf(districts, s.x, s.z)?.name, `site ${s.id}`);
});

test('the file opens in Excel as written and runs no formulas', () => {
  const site = { ...sites[0], district: 'Алмазарский', name: '=1+1', customer: 'ООО "Дом"; филиал', status: 'building' } as SiteCard;
  const file = csv([site], 'Алмазарский', '2026-12-31');
  assert.ok(file.startsWith('\uFEFF'));
  assert.ok(file.includes('Реестр проверен;31.12.2026\r\nИсточник;https://dshk.shaffofqurilish.uz\r\n'));
  assert.ok(file.includes(`'=1+1;"ООО ""Дом""; филиал";Строится;`));
});
