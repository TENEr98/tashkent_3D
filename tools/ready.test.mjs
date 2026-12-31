import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import test from 'node:test';
import { priv } from './ready.mjs';

const added = line => priv(`+++ b/src/a.ts\n+${line}`, ['секретный-домен']);
test('private things are found in what is about to be sent, and ordinary lines are not', () => {
  for (const line of [`const p = '${homedir()}/x'`, 'cd /private/tmp/a', 'write to somebody@mail.ru', 'ssh root@93.184.216.34', 'https://секретный-домен/']) assert.equal(added(line).length > 0, true, line);
  for (const line of ['const version = "1.2.3"', 'http://127.0.0.1:8137', 'Co-Authored-By: Claude <noreply@anthropic.com>', 'M 10.5.2.1 4', 'import x from "@vitejs/plugin-react"']) assert.deepEqual(added(line), [], line);
  assert.deepEqual(priv(`+++ b/src/a.ts\n-cd /private/tmp/a\n cd /private/tmp/b`), [], 'only new lines count');
});
