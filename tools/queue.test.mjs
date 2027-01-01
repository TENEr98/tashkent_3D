import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { reason } from './queue.mjs';

const fine = { load: () => 1, heat: () => 0, memory: () => 80, battery: () => 100, idle: () => 0 };
test('heavy work waits while the computer is busy, hot, short of memory or on a low battery', { skip: !!process.env.CI }, () => {
  assert.equal(reason(fine), '');
  for (const [sense, value] of [['load', 99], ['heat', 2], ['memory', 9], ['battery', 30]]) assert.notEqual(reason({ ...fine, [sense]: () => value }), '', sense);
});

test('a program is stopped while the computer is hot, goes on when it has cooled, and its children do not stand in line again', { skip: !!process.env.CI || process.platform === 'win32' }, () => {
  const home = mkdtempSync(join(tmpdir(), 'queue-')), log = join(home, 'log');
  // It writes a line every 50 ms; the heat comes after half a second and is gone a second later.
  const work = `let n = 0; const t = setInterval(() => { require('fs').appendFileSync('${log}', Date.now() + '\\n'); if (++n === 20) { clearInterval(t); import('${new URL('./queue.mjs', import.meta.url)}').then(q => q.turn()).then(() => process.exit(7)); } }, 50);`;
  const code = `import { run } from '${new URL('./queue.mjs', import.meta.url)}';
    const from = Date.now(), feel = { load: () => 0, heat: () => (Date.now() - from > 500 && Date.now() - from < 1500 ? 2 : 0), memory: () => 99, battery: () => 100, idle: () => 0 };
    process.exit(await run(process.execPath, ['-e', ${JSON.stringify(work)}], { feel, every: 100 }));`;
  let status = 0;
  try { execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, HOME: home, TASHKENT_TURN: '' }, stdio: 'pipe', timeout: 20000 }); } catch (error) { ({ status } = error); }
  assert.equal(status, 7, 'the code of the program comes through');
  const times = readFileSync(log, 'utf8').trim().split('\n').map(Number), gaps = times.slice(1).map((t, i) => t - times[i]);
  assert.equal(times.length, 20);
  assert.ok(Math.max(...gaps) > 600, `the longest gap was ${Math.max(...gaps)} ms`);
});
