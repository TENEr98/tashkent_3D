import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evict, strategy } from './sw-rules.ts';

test('each address is answered in its own way, and other sites are left alone', () => {
  const how = (path: string) => strategy(`https://t.uz/app/${path}`, 'https://t.uz/app/');
  assert.deepEqual(['', '?state#1,2', 'assets/index-abc.js', 'city/0_0.json', 'models/a.glb', 'textures/x.jpg', 'credits.html'].map(how), ['network', 'network', 'cache', 'refresh', 'refresh', 'refresh', 'network']);
  assert.equal(strategy('https://api.open-meteo.com/v1/forecast', 'https://t.uz/app/'), null);
});

test('the longest unused go first, until the rest fits', () => {
  const kept = [{ url: 'a', size: 60, used: 3 }, { url: 'b', size: 50, used: 1 }, { url: 'c', size: 40, used: 2 }];
  assert.deepEqual(evict(kept, 150), []);
  assert.deepEqual(evict(kept, 100), ['b']);
  assert.deepEqual(evict(kept, 60), ['b', 'c']);
  assert.deepEqual(evict(kept, 0), ['b', 'c', 'a']);
});
