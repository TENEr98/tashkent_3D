import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { ROOT } from './studio.mjs';

const ask = (command, cwd = ROOT) => {
  const out = execFileSync('node', [`${ROOT}/.claude/hooks/bash.mjs`], { input: JSON.stringify({ cwd, tool_input: { command } }) }).toString();
  return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : 'pass';
};
test('heavy programs go through the queue, the data is not deleted, history is not rewritten', () => {
  for (const command of ['blender --background --python a.py', '/Applications/Blender.app/Contents/MacOS/Blender -b x.blend', 'chrome --headless=new http://a', 'rm -rf data-cache', 'cd x && rm -r .studio/refs/onix', 'git push --force origin main', 'npm test', "node --test 'engine/**/*.test.ts'", 'node --test engine/**/*.test.ts', 'ffmpeg -i a.mp4 -c:v libx264 b.mp4', 'ffmpeg -i a.mkv b.webm']) assert.equal(ask(command), 'deny', command);
  for (const command of ['tools/blender.sh a.py -- out', 'node tools/look/shots.mjs now', "git commit -m 'blender --background, --headless, rm -rf data-cache'", 'ls data-cache', 'rm -rf dist', 'git status', 'npm run ready', 'node --test engine/once.test.ts', 'node tools/queue.mjs -- npm test', 'node tools/queue.mjs -- ffmpeg -i a.mp4 -c:v libx264 b.mp4', 'ffmpeg -i a.mp4 -frames:v 1 a.jpg', 'ffprobe a.mp4']) assert.equal(ask(command), 'pass', command);
});
test('other projects are left alone', () => assert.equal(ask('chrome --headless; git push --force', tmpdir()), 'pass'));

test('two agents at once, also when three are asked for in one breath', async () => {
  const env = { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'agents-')), TASHKENT_AGENTS: '2' };
  const event = (hook_event_name, fields) => new Promise(done => {
    const child = spawn('node', [`${ROOT}/.claude/hooks/agents.mjs`], { env });
    let out = '';
    child.stdout.on('data', part => (out += part)).on('end', () => done(out ? JSON.parse(out).hookSpecificOutput.permissionDecision : 'pass'));
    child.stdin.end(JSON.stringify({ session_id: 's', hook_event_name, ...fields }));
  });
  const ask = id => event('PreToolUse', { tool_use_id: id, tool_input: { subagent_type: 'scout' } });
  assert.deepEqual((await Promise.all(['a', 'b', 'c'].map(ask))).sort(), ['deny', 'pass', 'pass']);
  for (const agent_id of ['1', '2']) await event('SubagentStart', { agent_id, agent_type: 'scout' });
  assert.equal(await ask('d'), 'deny');
  assert.equal(await event('PreToolUse', { tool_use_id: 'e', tool_input: { subagent_type: 'web-fetch' } }), 'pass', 'reading a page is not counted');
  await event('SubagentStop', { agent_id: '1', agent_type: 'scout' });
  assert.deepEqual([await ask('f'), await ask('g')], ['pass', 'deny']);
  await event('PostToolUse', { tool_name: 'TaskStop', tool_input: { task_id: '2' } });
  assert.equal(await ask('h'), 'pass', 'one stopped by hand is not running');
});

test('YAML cuts an unquoted description at " #", so they are quoted', () => {
  const files = globSync('.claude/{skills/*/SKILL,agents/*}.md', { cwd: ROOT });
  assert.ok(files.length >= 11);
  for (const file of files) assert.match(readFileSync(join(ROOT, file), 'utf8'), /^description: "[^"\n]+"$/m, file);
});
