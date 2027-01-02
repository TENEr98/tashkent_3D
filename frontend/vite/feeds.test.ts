import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SiteCard } from '../../engine/types.ts';
import { siteOfHash } from '../src/entities/site/model/link.ts';
import { feeds } from './feeds.ts';
import { whatChanged } from '../../tools/map/register.ts';

const before = { id: 7, name: 'Дом <А> & Б', customer: '', district: 'Юнусабадский', status: 'building', deadline: '2026-05-01', blocks: [9] } as SiteCard;
const items = (xml: string) => xml.split('<item>').slice(1);

test('one change gives one entry that says what was and what is, and leads to its site', () => {
  const what = whatChanged(before, { status: 'stopped', deadline: before.deadline, blocks: before.blocks });
  const all = feeds([{ ...before, changes: [{ date: '2026-12-28', what }] }, { ...before, id: 8 }], '2026-12-31');
  assert.equal(all.length, 13, 'twelve districts and the one site that changed');
  for (const path of ['feeds/district-yunusobod.xml', 'feeds/site-7.xml']) {
    const { xml } = all.find(f => f.path === path)!;
    assert.equal(items(xml).length, 1, path);
    assert.ok(xml.includes('Стройка остановлена (было: строится): Дом &lt;А&gt; &amp; Б'), path);
    assert.equal(siteOfHash(new URL(items(xml)[0].match(/<link>(.*)<\/link>/)![1]).hash), 7);
  }
  assert.equal(items(all.find(f => f.path === 'feeds/district-sergeli.xml')!.xml).length, 0);
});
