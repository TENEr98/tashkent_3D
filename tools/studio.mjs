// Where pictures, trial builds and reference photographs live: .studio in the main checkout, the same for every worktree, never in git.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT }).toString().trim();
export const MAIN = dirname(common);
/** The folder of this worktree, for what two of them may build at the same time. */
export const HERE = basename(ROOT);
export const studio = (...parts) => {
  const path = join(MAIN, '.studio', ...parts);
  mkdirSync(dirname(path), { recursive: true });
  return path;
};
