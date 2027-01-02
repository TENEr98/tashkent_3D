import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { About } from '../../frontend/src/pages/models/model/about.ts';
import { ABOUT, measure, models } from './models-list.ts';

const about: Record<string, About> = JSON.parse(readFileSync(ABOUT, 'utf8'));
const credits = readFileSync(new URL('../../frontend/public/credits.html', import.meta.url), 'utf8');
/** Addresses that the page of credits already lists as not for commercial use. */
const notForSale = credits.split('<h2>').filter(part => part.split('</h2>')[0].includes('CC BY-NC')).join();

test('every model is in about.json, and about.json names no other', () => {
  assert.deepEqual(Object.keys(about).sort(), models());
});

test('every model has a name, an author and a licence we may use; another author is named in credits.html', () => {
  for (const [key, { title, author, licence, url }] of Object.entries(about)) {
    assert.ok(title && author, key);
    assert.ok(['CC0', 'CC BY', 'CC BY-NC', 'MIT'].includes(licence), `${key}: ${licence}`);
    if (licence === 'CC BY-NC') assert.ok(url && notForSale.includes(url), `${key}: новую модель «только некоммерчески» брать нельзя`);
    if (author !== 'Живой Ташкент') assert.ok(credits.includes(author), `${key}: ${author} не назван в credits.html`);
  }
});

test('a heavy file says why, and the numbers are those of the files', () => {
  for (const key of models()) {
    const { bytes, triangles, why } = about[key];
    assert.deepEqual({ bytes, triangles }, measure(key), `${key}: запустите node tools/checks/models-list.ts`);
    if (bytes > 1.5 * 2 ** 20) assert.ok(why, `${key}: файл больше 1,5 МБ, впишите why`);
  }
});
