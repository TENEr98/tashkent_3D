// A trial build of this folder for the studio: made anew only when the code has changed, the three used last are kept.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, studio } from '../studio.mjs';

const KEEP = 3;
const PAGE = 'tools/studio/page/index.html';
/** All that the page is built of. */
const CODE = ['engine', 'frontend/tashkent', 'tools/studio/page', 'tools/studio/angles.ts', 'package-lock.json'];
const digest = parts => { const hash = createHash('sha256'); for (const part of parts) hash.update(part).update('\0'); return hash.digest('hex').slice(0, 16); };

/** Changes with every change of the code, also of what is not in git yet. */
const code = root => digest(execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...CODE], { cwd: root }).toString().trim().split('\n').sort()
  .filter(file => !/\.test\.|\.md$/.test(file) && existsSync(join(root, file))).flatMap(file => [file, readFileSync(join(root, file))]));
/** Changes when a model, a picture or a part of the map does: they are not built, the page takes them as they are. */
const things = folder => digest(readdirSync(folder, { recursive: true }).sort().map(file => { const { size, mtimeMs } = statSync(join(folder, file)); return `${file} ${size} ${mtimeMs}`; }));

const vite = (root, out) => execFileSync('nice', [process.execPath, join(root, 'node_modules/vite/bin/vite.js'), 'build', '-c', 'tools/studio/page/build.config.ts', '--outDir', out], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });

/** Gives what the browser needs to open the city as it is in this folder: where the files are, which page, and a stamp that says whether anything has changed. */
export function trial(say = console.error, { root = ROOT, builds = studio('builds'), build = vite } = {}) {
  const name = `studio-${code(root)}`;
  const out = join(builds, name);
  if (!existsSync(join(out, PAGE))) {
    say('собираю: код изменился');
    // Under another name until it is whole: somebody else may be building the same.
    const half = `${out}-${process.pid}`;
    build(root, half);
    try { renameSync(half, out); } catch { rmSync(half, { recursive: true, force: true }); }
  }
  utimesSync(out, new Date(), new Date());
  const old = readdirSync(builds).filter(n => n.startsWith('studio-') && n !== name).map(n => ({ n, used: statSync(join(builds, n)).mtimeMs })).sort((a, b) => b.used - a.used).slice(KEEP - 1);
  for (const { n } of old) rmSync(join(builds, n), { recursive: true, force: true });
  return { folders: [out, join(root, 'frontend/public')], page: PAGE, stamp: things(join(root, 'frontend/public')) };
}
