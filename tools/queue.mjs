// One heavy program at a time on this computer: a browser that draws the city, Blender, all the tests, a film. First come, first
// served, whichever agent or folder it was started from. The computer belongs to its owner: heavy work waits while it is busy, hot,
// short of memory or on a low battery, runs on the economical cores while somebody sits at it, stops when it gets hot and goes on
// when it has cooled, and leaves nothing running behind.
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

/** What a program of macOS says, or `other` where there is none. */
const told = (other, read, program, ...args) => {
  try { return read(execFileSync(program, args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString()) ?? other; } catch { return other; }
};
/** How the computer feels. */
export const SENSES = {
  load: () => loadavg()[0],
  /** 0 fine, 2 and more: it already slows down. */
  heat: () => told(0, text => Number(text.trim().split(' ').pop()), 'notifyutil', '-g', 'com.apple.system.thermalpressurelevel'),
  /** Free memory and the charge of the battery, percent; on the mains it is always full. */
  memory: () => told(100, Number, 'sysctl', '-n', 'kern.memorystatus_level'),
  battery: () => told(100, text => (/AC Power/.test(text) ? 100 : Number(text.match(/(\d+)%/)?.[1] ?? 100)), 'pmset', '-g', 'batt'),
  /** Seconds since somebody touched the keyboard or the mouse. */
  idle: () => told(Infinity, text => Number(text.match(/"HIDIdleTime" = (\d+)/)?.[1] ?? NaN) / 1e9 || undefined, 'ioreg', '-c', 'IOHIDSystem', '-d', '4'),
};
/** Somebody who has not touched it for so long is not there, seconds. */
const AWAY = 300;
// A server of GitHub is rented for this work alone.
export const reason = (feel = SENSES) => process.env.CI ? '' : feel.load() > BUSY ? `загрузка ${feel.load().toFixed(0)}` : feel.heat() > 1 ? 'компьютер горячий' : feel.memory() < 15 ? 'мало памяти' : feel.battery() < 50 ? 'батарея, а не сеть' : '';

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
export async function turn(say = console.error, feel = SENSES) {
  // What is started by a program whose turn it is belongs to that turn.
  if (process.env.TASHKENT_TURN) return;
  mkdirSync(LINE, { recursive: true });
  ticket = `${Date.now()}-${process.pid}`;
  writeFileSync(join(LINE, ticket), '');
  for (let last = ''; !mine; ) {
    const why = first() !== ticket || busy() ? 'очередь' : reason(feel);
    if (why) {
      if (why.split(' ')[0] !== last) say(`жду: ${why}`);
      last = why.split(' ')[0];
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
export async function run(program, args, { mb = 2000, minutes = 20, feel = SENSES, every = 4000 } = {}) {
  await turn(console.error, feel);
  const child = spawn('nice', ['-n', '10', program, ...args], { stdio: 'inherit', env: { ...process.env, ...GENTLE, TASHKENT_TURN: '1' } });
  let [peak, why, started, rested, resting, spared, looked] = [0, '', Date.now(), 0, 0, null, 0];
  const all = signal => { for (const id of family(child.pid).pids) try { process.kill(id, signal); } catch { /* gone */ } };
  const wake = () => {
    all('SIGCONT');
    rested += Date.now() - resting;
    resting = 0;
  };
  const watch = setInterval(() => {
    const { pids, mb: now } = family(child.pid), at = Date.now();
    peak = Math.max(peak, now);
    why = now > mb ? `остановлено: ${now.toFixed(0)} МБ памяти при пределе ${mb}` : at - started - rested - (resting && at - resting) > minutes * 60_000 ? `остановлено: дольше ${minutes} минут` : '';
    if (why) return stop(child.pid);
    if (process.env.CI || at - looked < every) return;
    looked = at;
    const hot = feel.heat();
    if (hot > 1 && !resting) {
      resting = at;
      all('SIGSTOP');
      console.error('пауза: компьютер горячий');
    } else if (resting && hot < 1) {
      wake();
      console.error('остыл, продолжаю');
    }
    // While the owner is there, the fast cores are theirs.
    const spare = feel.idle() < AWAY;
    if (spare !== spared) for (const id of pids) told(null, String, 'taskpolicy', spare ? '-b' : '-B', '-p', String(id));
    spared = spare;
  }, 250);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => { stop(child.pid); process.exit(143); });
  const code = await new Promise(done => { child.on('exit', done); child.on('error', error => { why = error.message; done(1); }); });
  clearInterval(watch);
  release();
  console.error(`${why || `код ${code}`}, ${((Date.now() - started) / 1000).toFixed(0)} с${rested > 1000 ? `, из них пауза ${(rested / 1000).toFixed(0)} с` : ''}, до ${peak.toFixed(0)} МБ`);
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
