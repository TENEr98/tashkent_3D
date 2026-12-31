// What the hooks share. They act only inside this project, and an error of theirs never stops the work.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
export const say = fields => { process.stdout.write(JSON.stringify(fields)); process.exit(0); };
/** The checkout or worktree of this project that the folder is in, or null. */
export function project(folder) {
  try {
    const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: folder, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return existsSync(join(root, 'package.json')) && JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name === 'tashkent3d' ? root : null;
  } catch { return null; }
}
/** The checkout these hooks lie in: a session may have been started a folder above it. */
export const HERE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const git = (root, ...args) => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).toString().trimEnd();
