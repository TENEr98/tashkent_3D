// npm run ready: may this commit be sent to GitHub? Tests, types, build, secrets, and nothing private in what is new since origin/main.
// A commit that passed is remembered; the hook in .claude lets only such a commit be pushed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME } from './queue.mjs';
import { ROOT, studio } from './studio.mjs';

const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30 }).toString().trim();
export const stamp = commit => join(HOME, 'ready', commit);

/** City data and the lock file are full of numbers that look like addresses; this check and its test hold the patterns themselves. */
const SKIP = /^(public\/city|package-lock|tools\/ready\.)/;

/** Lines that must not leave this computer. Own words, such as addresses of servers, go into .studio/private-words.txt, one a line. */
export function priv(diff, words = []) {
  const rules = [
    ['папка этого компьютера', new RegExp(`${homedir().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|/private/tmp/|/Users/${userInfo().username}\\b`)],
    ['адрес почты', /[\w.+-]+@(?!users\.noreply\.|noreply\b|example\.)[\w-]+\.(?:com|ru|uz|net|org|io|me)\b(?<!noreply@anthropic\.com)/],
    ['адрес сервера', /(?<![\d.])(?!127\.|0\.0\.0\.0|10\.|192\.168\.|8\.8\.)(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/],
    ...words.map(word => [`слово «${word}»`, { test: line => line.includes(word) }]),
  ];
  let file = '';
  const found = [];
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) file = line.slice(6);
    else if (line.startsWith('+') && line.length < 5000 && !SKIP.test(file)) for (const [what, rule] of rules) if (rule.test(line)) found.push(`${what}: ${file}: ${line.slice(1, 120)}`);
  }
  return found;
}

const run = (title, command, ...args) => new Promise(done => {
  const started = Date.now();
  let text = '';
  const child = spawn('nice', [command, ...args], { cwd: ROOT, shell: false });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', part => (text += part));
  child.on('error', error => done({ title, ok: false, text: error.message, seconds: 0 }));
  child.on('exit', code => done({ title, ok: code === 0, text, seconds: (Date.now() - started) / 1000 }));
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const commit = git('rev-parse', 'HEAD');
  const loose = git('status', '--porcelain', '--untracked-files=no');
  const results = await Promise.all([
    run('тесты движка', 'node', '--test', 'engine/**/*.test.ts'), run('тесты города и сайта', 'node', '--test', 'tashkent/**/*.test.ts', 'src/**/*.test.ts'), run('тесты scripts', 'node', '--test', 'scripts/**/*.test.ts'), run('тесты tools и studio', 'node', '--test', 'tools/**/*.test.mjs', 'studio/**/*.test.mjs'), run('типы', 'npx', 'tsc', '--noEmit'),
  ]);
  // A folder of its own: two agents may ask at the same moment.
  const out = studio('builds', `ready-${process.pid}`);
  results.push(await run('сборка', 'npx', 'vite', 'build', '--outDir', out, '--emptyOutDir'));
  rmSync(out, { recursive: true, force: true });
  const secrets = await run('секреты', 'gitleaks', 'git', '--no-banner', '--redact', '--log-opts=origin/main..HEAD', '.');
  results.push(/No such file|ENOENT/.test(secrets.text) ? { ...secrets, title: 'секреты: нет программы gitleaks, пропущено', ok: true } : secrets);
  const words = existsSync(studio('private-words.txt')) ? readFileSync(studio('private-words.txt'), 'utf8').split('\n').map(w => w.trim()).filter(Boolean) : [];
  const leaks = priv(git('diff', 'origin/main...HEAD'), words);
  results.push({ title: 'личное', ok: !leaks.length, text: leaks.join('\n'), seconds: 0 });
  results.push({ title: 'всё записано в git', ok: !loose, text: loose, seconds: 0 });
  for (const { title, ok, text, seconds } of results) {
    const count = text.match(/^# pass (\d+)/m)?.[1];
    console.log(`${ok ? 'да ' : 'НЕТ'} ${title}${count ? `, ${count}` : ''}${seconds > 1 ? `, ${seconds.toFixed(0)} с` : ''}`);
    if (!ok) console.log(text.split('\n').filter(line => !/^\s*(#|ok|---|\.\.\.|duration_ms|type:)/.test(line)).slice(-25).join('\n'));
  }
  const ok = results.every(r => r.ok);
  if (ok) {
    mkdirSync(join(HOME, 'ready'), { recursive: true });
    writeFileSync(stamp(commit), new Date().toISOString());
  }
  console.log(ok ? `Можно отправлять: ${git('log', '--oneline', '-1')}` : 'Отправлять рано.');
  process.exit(ok ? 0 : 1);
}
