// Before a command: heavy programs go through the queue, only a checked commit is pushed and only after a yes, the data stays.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { git, HERE, input, project, say } from './common.mjs';

const command = input.tool_input?.command ?? '';
const decide = (permissionDecision, permissionDecisionReason) => say({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } });
// Words inside quotes are talk, not commands: a commit message may mention anything.
const bare = command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\2\b/g, ' ').replace(/'[^']*'/g, "''");
const said = /tashkent3d/.test(command) || !!project(input.cwd ?? process.cwd());
if (!said) process.exit(0);

if (/\bblender\b[^|;&\n]*(\s-b\b|--background)/i.test(bare) && !/tools\/(blender\.sh|queue\.mjs)/.test(bare)) decide('deny', 'Blender запускай так: tools/blender.sh <скрипт.py> -- <аргументы>. Он встанет в очередь и не перегрузит ноутбук.');
if (/--headless\b/.test(bare)) decide('deny', 'Браузер запускай инструментами tools/look (shots, cars, stations, six, beside, cost): они работают по одному и сами закрывают его.');
const queued = /tools\/queue\.mjs/.test(bare);
if (!queued && (/\bnpm\s+(run\s+)?test\b/.test(bare) || /\bnode\b[^|;&\n]*\s--test\b(?![^|;&\n]*\.test\.m?[jt]s)/.test(bare) || /\*[^|;&\n]*\.test\./.test(bare))) decide('deny', 'Все тесты сразу нагружают ноутбук: node tools/queue.mjs -- npm test. Один файл можно так: node --test путь/файл.test.ts.');
if (!queued && /\bffmpeg\b[^|;&\n]*(\s-c:v\b|libx26[45]|\.(mp4|mov|webm|mkv)\s*($|[|;&\n]))/.test(bare)) decide('deny', 'Видео кодируй через очередь: node tools/queue.mjs -- ffmpeg … Она бережёт ноутбук.');
if (/\brm\b[^|;&\n]*\s-\w*[rf]\w*[^|;&\n]*(data-cache|\.studio\/refs)/.test(bare)) decide('deny', 'data-cache и .studio/refs не удаляем: карту и фотографии пришлось бы собирать заново.');

if (/\bgit\b[^|;&\n]*\bpush\b/.test(bare)) {
  const path = bare.match(/\bgit\b[^|;&\n]*?\s-C\s+(\S+)/)?.[1]?.replace(/^~/, homedir());
  const root = project(path && !path.startsWith('$') ? path : input.cwd ?? process.cwd()) ?? HERE;
  if (/\s(--force\b|-f\b|--force-with-lease|--mirror|--delete)/.test(bare)) decide('deny', 'Переписывать историю на GitHub нельзя.');
  const branch = bare.match(/\bpush\b(?:\s+-\S+)*\s+\S+\s+([\w./-]+)/)?.[1] ?? 'HEAD';
  const commit = git(root, 'rev-parse', branch.split(':')[0]);
  const news = git(root, 'log', '--format=%s', `origin/main..${commit}`).split('\n').filter(Boolean);
  if (!news.length) process.exit(0);
  if (!existsSync(join(homedir(), '.cache', 'tashkent3d', 'ready', commit))) decide('deny', `Коммит ${commit.slice(0, 7)} не проверен. Сначала npm run ready в той папке, где он записан.`);
  decide('ask', `Отправить на GitHub ${news.length} коммитов? ${news.slice(0, 6).join('; ')}${news.length > 6 ? ` и ещё ${news.length - 6}` : ''}`);
}
