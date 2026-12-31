// Not more agents at once than the computer can take: TASHKENT_AGENTS, two unless told otherwise. Counts them as they start and stop.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { input, say } from './common.mjs';

const limit = Number(process.env.TASHKENT_AGENTS ?? 2);
const folder = join(homedir(), '.cache', 'tashkent3d', 'agents');
const file = join(folder, `${input.session_id ?? 'session'}.json`);
mkdirSync(folder, { recursive: true });
let running = {};
try { running = JSON.parse(readFileSync(file, 'utf8')); } catch { /* the first one */ }
// One that never said goodbye, after a crash, is forgotten in six hours.
running = Object.fromEntries(Object.entries(running).filter(([, { since }]) => Date.now() - since < 6 * 3600_000));
const names = Object.values(running).map(a => a.type);
if (input.hook_event_name === 'SubagentStart') running[input.agent_id] = { type: input.agent_type || 'агент', since: Date.now() };
if (input.hook_event_name === 'SubagentStop') delete running[input.agent_id];
if (input.hook_event_name === 'PreToolUse' && names.length >= limit) say({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Уже работают ${names.length}: ${names.join(', ')}. Больше ${limit} сразу нельзя, ноутбук виснет. Дождись одного из них.` } });
writeFileSync(file, JSON.stringify(running));
