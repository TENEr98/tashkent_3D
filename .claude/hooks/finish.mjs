// When the work or an agent stops: nothing of ours keeps running, and the code that was left behind at least compiles.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { git, input, project, say } from './common.mjs';

const home = join(homedir(), '.cache', 'tashkent3d');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
try {
  const list = column => new Map(execFileSync('ps', ['-Ao', `pid=,${column}=`], { maxBuffer: 1 << 26 }).toString().split('\n').map(row => row.trim().match(/^(\d+)\s+(.*)$/)).filter(Boolean).map(([, pid, text]) => [Number(pid), text]));
  // The program itself must be a browser: a shell that only mentions such a folder is somebody's work.
  const programs = list('comm');
  for (const [pid, command] of list('command')) {
    const owner = command.match(/--user-data-dir=\S*\.cache\/tashkent3d\/chrome-(\d+)/)?.[1];
    if (owner && /chrom/i.test(programs.get(pid) ?? '') && !alive(Number(owner))) try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ }
  }
  for (const name of readdirSync(home)) if (name.startsWith('chrome-') && !alive(Number(name.slice(7)))) rmSync(join(home, name), { recursive: true, force: true });
  if (!alive(Number(readFileSync(join(home, 'lock'), 'utf8')))) rmSync(join(home, 'lock'), { force: true });
} catch { /* nothing was left */ }

if (input.stop_hook_active || input.hook_event_name === 'SessionEnd') process.exit(0);
const root = project(input.cwd ?? process.cwd());
if (!root || !/\.tsx?$/m.test(git(root, 'status', '--porcelain'))) process.exit(0);
try {
  execFileSync('npx', ['tsc', '--noEmit'], { cwd: root, stdio: 'pipe' });
} catch (error) {
  const text = `${error.stdout ?? ''}`.trim();
  if (/error TS/.test(text)) say({ decision: 'block', reason: `Код в ${root} не собирается, исправь перед тем, как закончить:\n${text.split('\n').slice(0, 15).join('\n')}` });
}
