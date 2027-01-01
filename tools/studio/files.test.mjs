import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { said } from '../look/city.mjs';
import { fileIn } from './browser.mjs';

test('the test server gives files of its folder and of no other', () => {
  const home = mkdtempSync(join(tmpdir(), 'serve-')), site = join(home, 'site');
  mkdirSync(site);
  mkdirSync(`${site}-secret`);
  for (const file of ['site/index.html', 'site-secret/key', 'note']) writeFileSync(join(home, file), 'x');
  assert.equal(fileIn(site, '/'), join(site, 'index.html'));
  for (const address of ['/../note', '/../site-secret/key', '/..', '/none']) assert.equal(fileIn(site, address), null, address);
});
test('a value in the code of a page stays a value', () => {
  const sly = '</script>\u2028"); alert(1); ("';
  assert.ok(!/[<>\u2028]/.test(said(sly)));
  assert.equal(JSON.parse(said(sly)), sly);
});
