import assert from 'node:assert/strict';
import { test } from 'node:test';
import { back, left, lighter, opened } from './fallen.ts';
import { KEY, LEVELS, parseGraphics } from './graphics.ts';

const store = () => { const all = new Map<string, string>(); return { getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => void all.set(k, v), removeItem: (k: string) => void all.delete(k) }; };

test('a page that was closed by the phone is known by what it left behind, one that was left is not', () => {
  const tab = store();
  assert.equal(opened(tab), false);
  left(tab);
  assert.equal(opened(tab), false, 'loaded anew by the visitor');
  assert.equal(opened(tab), true, 'nobody said goodbye');
  left(tab);
  assert.equal(opened(tab), false, 'closed by the phone while another page was looked at');
  left(tab);
  back(tab);
  assert.equal(opened(tab), true, 'closed while it was looked at again');
});
test('the graphics are turned down once, the second time somebody has to be told', () => {
  const [tab, kept] = [store(), store()];
  assert.equal(lighter(tab, kept), true);
  assert.deepEqual(parseGraphics(kept.getItem(KEY)), LEVELS[0][1]);
  assert.equal(lighter(tab, kept), false);
});
