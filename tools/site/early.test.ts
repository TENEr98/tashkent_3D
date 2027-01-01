import assert from 'node:assert/strict';
import { test } from 'node:test';
import { early } from './early.ts';

const REGIONS = ['0_0', '-1_0', '0_-1', '-1_-1', '1_0', '2_0'];
function asked(search: string, hash: string) {
  const links: { rel: string; href: string }[] = [];
  new Function('document', 'location', early('/', ['assets/city.js'], REGIONS))({ createElement: () => ({}), head: { appendChild: (link: { rel: string; href: string }) => links.push(link) } }, { search, hash });
  return links.map(l => l.href);
}
test('the page asks at once for the scripts and for the part of the map one is going to see', () => {
  assert.deepEqual(asked('', ''), ['/assets/city.js', '/city/index.json', '/city/far/0_0.json', '/city/far/-1_0.json', '/city/far/0_-1.json', '/city/far/-1_-1.json']);
  assert.deepEqual(asked('', '#7000,3000,7100,300,3200'), ['/assets/city.js', '/city/index.json', '/city/far/1_0.json', '/city/far/2_0.json']);
});
test('a link to a site or to a teahouse is understood later, and other pages need no city', () => {
  assert.deepEqual(asked('', '#site-12'), ['/assets/city.js']);
  assert.deepEqual(asked('?embed', ''), []);
  assert.deepEqual(asked('?models', ''), []);
});
