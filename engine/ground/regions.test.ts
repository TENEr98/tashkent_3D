import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BARE, type Cell, type CityIndex, type Mark } from '../types.ts';
import { cut, type Region, regionAway, regionOf, regionsAbout } from './regions.ts';

const read = <T>(file: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${file}`, import.meta.url), 'utf8')) as T;

test('a region knows its squares, and how far it is', () => {
  assert.deepEqual(['0_0', '3_3', '4_-1', '-1_-4', '-5_7'].map(regionOf), ['0_0', '0_0', '1_-1', '-1_-1', '-2_1']);
  assert.equal(regionAway('0_0', 100, 3999), 0);
  assert.equal(regionAway('1_0', 1000, 2000), 3000);
  assert.equal(regionAway('-1_-1', 300, 400), 500);
  assert.deepEqual(regionsAbout('1_1'), ['0_0']);
  assert.deepEqual(regionsAbout('0_0').sort(), ['-1_-1', '-1_0', '0_-1', '0_0']);
});
test('the regions in the folder are the overview of the city, whole and nothing twice', () => {
  const overview = read<Record<string, Cell>>('overview.json'), marks = read<Record<string, Mark[]>>('marks.json'), { regions } = read<CityIndex>('index.json');
  assert.deepEqual(new Set(regions), new Set(cut(overview, marks).keys()), 'заново: node tools/map/regions.ts');
  assert.deepEqual(readdirSync(new URL('../../frontend/public/city/far', import.meta.url)).sort(), regions!.map(r => `${r}.json`).sort());
  const [cells, lanes]: [Record<string, Cell>, Record<string, Mark[]>] = [{}, {}];
  for (const name of regions!) {
    assert.ok(existsSync(new URL(`../../frontend/public/city/far/${name}.json`, import.meta.url)));
    const region = read<Region>(`far/${name}.json`);
    for (const [key, cell] of Object.entries(region.cells)) { assert.ok(!cells[key]); cells[key] = { ...BARE, ...cell }; }
    Object.assign(lanes, region.marks);
  }
  for (const [key, cell] of Object.entries(overview)) assert.deepEqual(cells[key], { ...BARE, ...cell }, key);
  assert.equal(Object.keys(cells).length, Object.keys(overview).length);
  assert.deepEqual(lanes, marks);
});
