// node tools/look/build.mjs <name> [--ref <commit>] [--only onix,tracker]
// A trial build for the other tools, in .studio/builds/<name>. --ref takes an older state, to compare before and after.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { MAIN, ROOT, studio } from '../studio.mjs';

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { ref: { type: 'string' }, only: { type: 'string' } } });
if (!name) throw new Error('node tools/look/build.mjs <имя> [--ref <коммит>] [--only onix,tracker]');
const out = studio('builds', name);
let root = ROOT;
if (values.ref) {
  root = studio('trees', name);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  execFileSync('sh', ['-c', `git archive "$1" | tar -x -C "$2"`, 'sh', values.ref, root], { cwd: ROOT });
  // An older state is looked at with the tools of today; those of its own that its build asks for stay.
  for (const folder of ['look', 'studio']) cpSync(join(ROOT, 'tools', folder), join(root, 'tools', folder), { recursive: true });
  symlinkSync(join(MAIN, 'node_modules'), join(root, 'node_modules'));
}
execFileSync('nice', ['npx', 'vite', 'build', '-c', 'tools/look/build.config.ts', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: 'inherit', env: { ...process.env, LOOK_ONLY: values.only ?? '' } });
if (values.ref) rmSync(root, { recursive: true, force: true });
console.log(out);
