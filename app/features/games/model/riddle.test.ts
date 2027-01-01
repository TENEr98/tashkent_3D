import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answers, riddleOf, riddles, shareText, streak } from './riddle.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../../../public/city/${file}.json`, import.meta.url), 'utf8'));
const all = riddles(read('search'), read('parks'), read('transport'));

test('the year has a different place every day, the same for everybody', () => {
  assert.ok(all.length >= 370, `${all.length} places`);
  for (const year of ['2027', '2028']) {
    const days = Array.from({ length: year === '2028' ? 366 : 365 }, (_, i) => new Date(Date.UTC(Number(year), 0, 1 + i)).toISOString().slice(0, 10));
    const names = days.map(d => riddleOf(d, all).name);
    assert.equal(new Set(names).size, days.length, year);
  }
  assert.equal(riddleOf('2027-03-05', all).name, riddleOf('2027-03-05', riddles(read('search'), read('parks'), read('transport'))).name);
});

test('the right answer is one of four, and the four are the same for the date', () => {
  const date = '2027-01-01';
  const riddle = riddleOf(date, all);
  const four = answers(all, riddle, date);
  assert.equal(four.length, 4);
  assert.equal(new Set(four).size, 4);
  assert.ok(four.includes(riddle.name));
  assert.deepEqual(answers(all, riddle, date), four);
});

test('the streak counts the days played up to this one', () => {
  assert.equal(streak(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'], '2027-01-05'), 5);
  assert.equal(streak(['2026-12-31', '2027-01-01'], '2027-01-01'), 2);
  assert.equal(streak(['2027-01-01'], '2027-01-03'), 0);
});

test('the text for friends does not name the place', () => {
  const text = shareText('2027-01-01', 2, 5);
  assert.equal(text, 'Живой Ташкент, загадка 1 января: угадал со 2-й попытки, серия 5 дней\nhttps://view-tashkent3d.uz');
  assert.ok(!all.some(r => r.name.length > 3 && text.includes(r.name)));
  assert.match(shareText('2027-03-08', 1, 21), /с первой попытки, серия 21 день/);
  assert.match(shareText('2027-03-08', 0, 12), /не угадал, серия 12 дней/);
});
