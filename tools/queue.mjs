// One heavy program at a time on this computer: a browser that draws the city, or Blender. First come, first served, whichever
// agent or folder it was started from. It waits while the machine is busy or hot, and leaves nothing running behind.
//
//   node tools/queue.mjs [--mb 900] [--minutes 20] -- <program> [arguments]
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { cpus, homedir, loadavg } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOME = join(homedir(), '.cache', 'tashkent3d');
const [LINE, LOCK] = [join(HOME, 'queue'), join(HOME, 'lock')];
const BUSY = cpus().length * 1.5;
const GENTLE = { OMP_NUM_THREADS: '2', OPENBLAS_NUM_THREADS: '2', VECLIB_MAXIMUM_THREADS: '2', NUMBA_NUM_THREADS: '2', PYTHONDONTWRITEBYTECODE: '1' };
const pause = ms => new Promise(done => setTimeout(done, ms));
export const alive = pid => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const drop = file => { try { unlinkSync(file); } catch { /* somebody was faster */ } };

/** macOS says how hot it is: 0 fine, 2 and more means it already slows down. Elsewhere it is never hot. */
const heat = () => {
  try { return Number(execFileSync('notifyutil', ['-g', 'com.apple.system.thermalpressurelevel'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(' ').pop()); } catch { return 0; }
};
// A server of GitHub is rented for this work alone.
const reason = () => process.env.CI ? '' : (loadavg()[0] > BUSY ? `загрузка ${loadavg()[0].toFixed(0)}` : heat() > 1 ? 'компьютер горячий' : '');

let [ticket, mine] = [null, false];
export const release = () => {
  if (ticket) drop(join(LINE, ticket));
  ticket = null;
  try { if (mine && Number(readFileSync(LOCK, 'utf8')) === process.pid) unlinkSync(LOCK); } catch { /* already gone */ }
  mine = false;
};
process.on('exit', release);
const first = () => {
  for (const name of readdirSync(LINE).sort()) {
    if (alive(Number(name.split('-')[1]))) return name;
    drop(join(LINE, name));
  }
};

/** Is somebody at work? What was left by one who is no more is taken away. */
const busy = () => {
  try {
    if (alive(Number(readFileSync(LOCK, 'utf8')))) return true;
    drop(LOCK);
  } catch { /* nobody is */ }
  return false;
};

/** Resolves when it is our turn and the machine is free. */
export async function turn(say = console.error) {
  mkdirSync(LINE, { recursive: true });
  ticket = `${Date.now()}-${process.pid}`;
  writeFileSync(join(LINE, ticket), '');
  for (let told = ''; !mine; ) {
    const why = first() !== ticket || busy() ? 'очередь' : reason();
    if (why) {
      if (why.split(' ')[0] !== told) say(`жду: ${why}`);
      told = why.split(' ')[0];
      await pause(why === 'очередь' ? 300 : 700);
      continue;
    }
    try {
      writeFileSync(LOCK, String(process.pid), { flag: 'wx' });
      mine = true;
    } catch { /* somebody was faster */ }
  }
  drop(join(LINE, ticket));
  ticket = null;
}

/** Every process below this one, itself included, and the megabytes they take as ps counts them. */
export function family(pid) {
  const rows = execFileSync('ps', ['-Ao', 'pid=,ppid=,rss=']).toString().trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
  const found = [pid];
  for (const parent of found) for (const [child, of] of rows) if (of === parent && !found.includes(child)) found.push(child);
  return { pids: found, mb: rows.filter(([id]) => found.includes(id)).reduce((sum, [, , kb]) => sum + kb, 0) / 1024 };
}
export const stop = pid => { try { for (const id of family(pid).pids.reverse()) try { process.kill(id, 'SIGKILL'); } catch { /* gone */ } } catch { /* gone */ } };

/** Runs a program in turn, gently, and stops it with all its children when it takes too much memory or time. */
export async function run(program, args, { mb = 2000, minutes = 20 } = {}) {
  await turn();
  const child = spawn('nice', ['-n', '10', program, ...args], { stdio: 'inherit', env: { ...process.env, ...GENTLE } });
  let [peak, why, started] = [0, '', Date.now()];
  const watch = setInterval(() => {
    const now = family(child.pid).mb;
    peak = Math.max(peak, now);
    why = now > mb ? `остановлено: ${now.toFixed(0)} МБ памяти при пределе ${mb}` : Date.now() - started > minutes * 60_000 ? `остановлено: дольше ${minutes} минут` : '';
    if (why) stop(child.pid);
  }, 250);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => { stop(child.pid); process.exit(143); });
  const code = await new Promise(done => { child.on('exit', done); child.on('error', error => { why = error.message; done(1); }); });
  clearInterval(watch);
  release();
  console.error(`${why || `код ${code}`}, ${((Date.now() - started) / 1000).toFixed(0)} с, до ${peak.toFixed(0)} МБ`);
  return why ? 1 : code ?? 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cut = process.argv.indexOf('--');
  const options = process.argv.slice(2, cut);
  const [program, ...args] = process.argv.slice(cut + 1);
  if (cut < 0 || !program) {
    console.error('node tools/queue.mjs [--mb 900] [--minutes 20] -- <программа> [аргументы]');
    process.exit(2);
  }
  const option = name => (options.includes(name) ? Number(options[options.indexOf(name) + 1]) : undefined);
  process.exit(await run(program, args, { mb: option('--mb'), minutes: option('--minutes') }));
}
