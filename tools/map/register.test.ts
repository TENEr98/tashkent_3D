import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SiteCard } from '../../engine/types.ts';
import { type Listed, wanted, whatChanged } from './register.ts';

const site = { status: 'building', deadline: '2026-05-01', blocks: [9, 9] } as SiteCard;
test('changes are told in words, and no change says nothing', () => {
  assert.deepEqual(whatChanged(site, site), []);
  assert.deepEqual(whatChanged(site, { status: 'stopped', deadline: '2027-05-01', blocks: [12, 9, 9] }), ['Стройка остановлена (было: строится)', 'Срок изменён: был 01.05.2026, стал 01.05.2027', 'Этажность изменена: было 9, стало 12', 'Блоков было 2, стало 3']);
  assert.deepEqual(whatChanged(site, { ...site, blocks: [] }), [], 'an empty list of blocks is a gap in the data');
});

test('private people never get through', () => {
  const listed = (customer: string): Listed => ({ object_id: 1, region_soato: 1726, object_status: 2, max_floor: 5, lat: '41.3', long: '69.28', object_json: JSON.stringify({ organization_name: customer }), blocks: '[]', dedline: null, apartment_count: 0 });
  assert.ok(wanted(listed('"GOLDEN HOUSE" MCHJ')));
  for (const name of ['KARIMOV ALISHER BOTIROVICH', 'Каримова Нодира Ботировна', 'YTT KARIMOV ALI VALI O‘G‘LI', '', 'MCHJ KARIMOV ALI VALIYEVICH']) assert.ok(!wanted(listed(name)), name);
});
