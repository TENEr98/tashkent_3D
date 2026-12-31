import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { ROOT } from './studio.mjs';

const ask = (command, cwd = ROOT) => {
  const out = execFileSync('node', [`${ROOT}/.claude/hooks/bash.mjs`], { input: JSON.stringify({ cwd, tool_input: { command } }) }).toString();
  return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : 'pass';
};
test('heavy programs go through the queue, the data is not deleted, history is not rewritten', () => {
  for (const command of ['blender --background --python a.py', '/Applications/Blender.app/Contents/MacOS/Blender -b x.blend', 'chrome --headless=new http://a', 'rm -rf data-cache', 'cd x && rm -r .studio/refs/onix', 'git push --force origin main']) assert.equal(ask(command), 'deny', command);
  for (const command of ['tools/blender.sh a.py -- out', 'node tools/look/shots.mjs now', "git commit -m 'blender --background, --headless, rm -rf data-cache'", 'ls data-cache', 'rm -rf dist', 'git status']) assert.equal(ask(command), 'pass', command);
});
test('other projects are left alone', () => assert.equal(ask('chrome --headless; git push --force', tmpdir()), 'pass'));
