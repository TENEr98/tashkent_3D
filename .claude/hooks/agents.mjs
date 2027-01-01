// Not more agents at once than the computer can take: TASHKENT_AGENTS, two unless told otherwise.
// One counts from the moment it is asked for, because several may be asked for in one breath, until it stops.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { input, say } from './common.mjs';

const { hook_event_name: event, session_id = 'session', agent_id, tool_use_id } = input;
const type = input.agent_type || input.tool_input?.subagent_type || 'агент';
// It only reads a page, and stands in for a tool.
if (type === 'web-fetch') process.exit(0);

const limit = Number(process.env.TASHKENT_AGENTS ?? 2);
const file = join(homedir(), '.cache', 'tashkent3d', 'agents', `${session_id}.json`);
mkdirSync(join(file, '..'), { recursive: true });
// The hooks of one message run side by side. A lock left by a crash is ignored after two seconds.
for (let tries = 0; tries < 100; tries++) try { mkdirSync(`${file}.lock`); break; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }
process.on('exit', () => rmSync(`${file}.lock`, { recursive: true, force: true }));

let agents = {};
try { agents = JSON.parse(readFileSync(file, 'utf8')); } catch { /* the first one */ }
// Asked for and not started in a minute: somebody said no. Never said goodbye: forgotten in six hours.
agents = Object.fromEntries(Object.entries(agents).filter(([, a]) => Date.now() - a.since < (a.asked ? 60_000 : 6 * 3600_000)));
const running = Object.values(agents).map(a => a.type);
const full = event === 'PreToolUse' && running.length >= limit;
if (event === 'PreToolUse' && !full) agents[tool_use_id] = { type, since: Date.now(), asked: true };
if (event === 'SubagentStart') {
  const asked = Object.keys(agents).filter(key => agents[key].asked);
  delete agents[asked.find(key => agents[key].type === type) ?? asked[0]];
  agents[agent_id] = { type, since: Date.now() };
}
if (event === 'SubagentStop') delete agents[agent_id];
// One stopped by hand does not say goodbye itself.
if (event === 'PostToolUse') delete agents[input.tool_input?.task_id];
writeFileSync(file, JSON.stringify(agents));
if (full) say({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Уже работают ${running.length}: ${running.join(', ')}. Больше ${limit} сразу нельзя, ноутбук виснет. Дождись одного из них.` } });
