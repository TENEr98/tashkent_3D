import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { trial } from './trial.mjs';

/** A folder with a little code and one model; `built` counts what was built. */
function project() {
  const root = mkdtempSync(join(tmpdir(), 'trial-'));
  const write = (file, text) => { mkdirSync(join(root, file, '..'), { recursive: true }); writeFileSync(join(root, file), text); };
  execFileSync('git', ['init', '-q'], { cwd: root });
  write('engine/scene.ts', 'one');
  write('frontend/public/models/onix.glb', 'model');
  const [builds, built] = [mkdtempSync(join(tmpdir(), 'builds-')), []];
  const build = (_, out) => { built.push(out); mkdirSync(join(out, 'tools/studio/page'), { recursive: true }); writeFileSync(join(out, 'tools/studio/page/index.html'), ''); };
  return { root, write, builds, built, make: () => trial(() => {}, { root, builds, build }) };
}

test('a build is made anew only when the code has changed', () => {
  const { write, built, make } = project();
  const first = make();
  assert.deepEqual(make(), first);
  write('engine/scene.test.ts', 'a test');
  write('engine/README.md', 'words');
  assert.deepEqual(make(), first, 'tests and words are not code');
  assert.equal(built.length, 1);
  write('engine/new.ts', 'not in git yet');
  assert.notEqual(make().folders[0], first.folders[0]);
  assert.equal(built.length, 2);
});

test('a new model is seen without a build', () => {
  const { write, built, make } = project();
  const first = make();
  write('frontend/public/models/onix.glb', 'a better model');
  const next = make();
  assert.equal(next.folders[0], first.folders[0]);
  assert.notEqual(next.stamp, first.stamp);
  assert.equal(built.length, 1);
});

test('the three builds used last are kept, and nothing else is touched', () => {
  const { write, builds, built, make } = project();
  mkdirSync(join(builds, 'now'));
  const names = [];
  for (const [i, code] of ['one', 'two', 'three', 'four'].entries()) {
    write('engine/scene.ts', code);
    names.push(make().folders[0]);
    // An hour between them. The first one is used once more before the last is made.
    utimesSync(names[i], i, i === 0 ? 10_000 : i * 3600);
  }
  assert.deepEqual(readdirSync(builds).map(n => join(builds, n)).sort(), [names[0], names[2], names[3], join(builds, 'now')].sort());
  write('engine/scene.ts', 'one');
  make();
  assert.equal(built.length, 4, 'and the old one serves again');
  rmSync(builds, { recursive: true });
});
