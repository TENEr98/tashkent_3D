import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from './once.ts';

test('a file is loaded once and shared, and asked for again when it did not come', async () => {
  let asked = 0;
  const load = once(async () => {
    if (++asked === 1) throw new Error('the network is away');
    return { asked };
  });
  // Two who ask together share the failure as well.
  const both = await Promise.allSettled([load(), load()]);
  assert.deepEqual(both.map(r => r.status), ['rejected', 'rejected']);
  const first = await load();
  assert.equal(await load(), first);
  assert.equal(asked, 2);
});
