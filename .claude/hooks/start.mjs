// A new session begins with what is going on: what is not pushed, which branches wait, whether something heavy runs.
import { execFileSync } from 'node:child_process';
import { cpus, loadavg } from 'node:os';
import { git, HERE, say } from './common.mjs';

const lines = [];
try {
  const ahead = git(HERE, 'log', '--oneline', 'origin/main..main').split('\n').filter(Boolean);
  lines.push(`main: ${git(HERE, 'log', '--oneline', '-1', 'main')}${ahead.length ? `, не отправлено коммитов: ${ahead.length}` : ', всё отправлено'}`);
  const trees = git(HERE, 'worktree', 'list', '--porcelain').split('\n\n').map(block => ({ path: block.match(/^worktree (.+)$/m)?.[1], branch: block.match(/^branch refs\/heads\/(.+)$/m)?.[1] })).filter(t => t.branch && t.branch !== 'main');
  for (const { path, branch } of trees) {
    const [own, loose] = [Number(git(HERE, 'rev-list', '--count', `main..${branch}`)), git(path, 'status', '--porcelain').split('\n').filter(Boolean).length];
    if (own || loose) lines.push(`${branch}: ${[own && `коммитов не в main: ${own}`, loose && `незаписанных файлов: ${loose}`, git(HERE, 'log', '-1', '--format=%cr, «%s»', branch)].filter(Boolean).join(', ')}`);
  }
  const heavy = execFileSync('ps', ['-Ao', 'pid=,etime=,command=']).toString().split('\n').filter(row => /Blender.*--background|--headless=new/.test(row) && !/--type=/.test(row)).map(row => row.trim().slice(0, 110));
  if (heavy.length) lines.push(`Уже работает тяжёлое: ${heavy.join('; ')}`);
  if (loadavg()[0] > cpus().length * 1.5) lines.push(`Ноутбук загружен: ${loadavg()[0].toFixed(0)}`);
} catch (error) { lines.push(`состояние не прочитано: ${error.message.split('\n')[0]}`); }
say({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `Живой Ташкент, ${HERE}\n${lines.join('\n')}` } });
