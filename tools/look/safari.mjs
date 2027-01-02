// node tools/look/safari.mjs <build> [<build> ...] [--view "x,z,cx,cy,cz"] [--drive | --metro] [--again] [--desk] [--shot name]
// The city in the engine of Safari, the only one there is on an iPhone. It is not like Chrome: there shaders are made anew for every visitor, and
// what Chrome forgives stops the picture for seconds. Every run is a first visit, with shaders this computer has never seen; --again is the second
// one. Says when the city stands and when all of its first picture is seen, how evenly it goes, and how much its processes hold.
// --metro goes down to a station at once: it has more shaders than a street, and says how long its name stood on the screen.
// Only on a Mac: the window is made of the system's own WebKit by tools/look/safari.swift.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { release, turn } from '../queue.mjs';
import { serve, sleep } from '../studio/browser.mjs';
import { ROOT, studio } from '../studio.mjs';

const { values, positionals: builds } = parseArgs({ allowPositionals: true, options: { view: { type: 'string' }, drive: { type: 'boolean' }, metro: { type: 'boolean' }, again: { type: 'boolean' }, desk: { type: 'boolean' }, shot: { type: 'string' } } });
if (!builds.length) throw new Error('node tools/look/safari.mjs <сборка> [<сборка> ...] [--view "x,z,cx,cy,cz"] [--drive | --metro] [--again] [--desk] [--shot имя]');
if (process.platform !== 'darwin') throw new Error('Движок Safari есть только на Mac');

const source = join(ROOT, 'tools/look/safari.swift'), tool = studio('measure', 'safari');
if (!existsSync(tool) || statSync(tool).mtimeMs < statSync(source).mtimeMs) execFileSync('swiftc', ['-O', '-o', tool, source, '-framework', 'Cocoa', '-framework', 'WebKit'], { stdio: ['ignore', 'inherit', 'pipe'] });

/** Runs in the page before everything else. */
const first = ({ phone, again }) => {
  const say = (...all) => webkit.messageHandlers.say.postMessage(all.map(v => (v instanceof Error ? `${v.message} ${v.stack?.split('\n')[0]}` : String(v))).join(' ').slice(0, 600));
  const { error } = console;
  console.error = (...all) => { say(...all); error.apply(console, all); };
  addEventListener('error', e => say(e.message, e.filename, e.lineno));
  addEventListener('unhandledrejection', e => say(e.reason));
  localStorage.setItem('tip', '1');
  if (phone) {
    const ask = window.matchMedia;
    window.matchMedia = query => (query.includes('pointer: coarse') ? { matches: true, media: query, addEventListener() {}, removeEventListener() {} } : ask.call(window, query));
  }
  if (!again) {
    // Too little to be seen, but for the computer every shader is a new one.
    const salt = `${(1 + Math.random() * 8).toFixed(6)}e-9`, P = WebGL2RenderingContext.prototype, { createShader, shaderSource } = P, kinds = new WeakMap();
    // Remembered and not asked for: a question would make the page wait for the video card.
    P.createShader = function (kind) {
      const shader = createShader.call(this, kind);
      kinds.set(shader, kind);
      return shader;
    };
    P.shaderSource = function (shader, text) {
      const out = kinds.get(shader) === this.VERTEX_SHADER ? 'gl_Position.x' : text.match(/out highp vec4 (\w+)/)?.[1].concat('.r'), end = text.lastIndexOf('}');
      shaderSource.call(this, shader, out ? `${text.slice(0, end)} ${out} += ${salt}; ${text.slice(end)}` : text);
    };
  }
  let gaps = [], last = 0, whole = 0;
  const tick = now => {
    if (!whole && window.__s?.standing && !window.__s.loading) whole = performance.now();
    if (whole && last) gaps.push(now - last);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__fresh = () => { gaps = []; };
  window.__report = () => {
    const sorted = gaps.toSorted((a, b) => a - b), at = share => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]);
    return { 'стоит с': +((performance.getEntriesByName('city-stands')[0]?.startTime ?? 0) / 1000).toFixed(1), 'всё видно с': +(whole / 1000).toFixed(1), 'кадр обычно мс': at(0.5), 'каждый сотый': at(0.99), 'худший': at(1), 'дольше 150 мс': gaps.filter(g => g > 150).length, ...(window.__hall && { 'зал через с': window.__hall }) };
  };
};
/** Half a minute at the wheel along the longest avenue nearby, by day. */
const drive = async () => {
  const wait = ms => new Promise(done => setTimeout(done, ms)), set = (input, value) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); };
  while (!window.__s?.standing || window.__s.loading) await wait(200);
  await wait(3000);
  document.querySelector('.moment.brief')?.click();
  await wait(300);
  set(document.querySelector('.moment input[type=date]'), '2026-06-15');
  await wait(300);
  set(document.querySelector('.moment input[type=range]'), 13);
  const s = window.__s, { x, z } = s.controls.target, road = [...s.actors.roads.paths].filter(r => r.width > 11 && !r.y && Math.hypot(r.p[0] - x, r.p[1] - z) < 2500).sort((a, b) => b.length - a.length)[0];
  s.enter('drive');
  window.__fresh();
  let way = 5, last = performance.now();
  const go = () => {
    const now = performance.now();
    way += Math.min(0.2, (now - last) / 1000) * 12;
    last = now;
    const { p, at } = road, d = way % (road.length - 10), i = at.findIndex(v => v > d) * 2, dx = (p[i] - p[i - 2]) / (at[i / 2] - at[i / 2 - 1]), dz = (p[i + 1] - p[i - 1]) / (at[i / 2] - at[i / 2 - 1]), on = d - at[i / 2 - 1];
    Object.assign(s.player.body, { x: p[i - 2] + dx * on - dz * 3, z: p[i - 1] + dz * on + dx * 3, heading: Math.atan2(dz, dx), speed: 12 });
    requestAnimationFrame(go);
  };
  go();
};
/** Down to the station that is nearest. */
const metro = async () => {
  const wait = ms => new Promise(done => setTimeout(done, ms)), button = () => document.querySelector('button.to-station');
  while (!window.__s?.standing || window.__s.loading) await wait(200);
  await wait(3000);
  if (!button()) document.querySelector('button[aria-label="Метро"]').click();
  while (!button()) await wait(100);
  window.__fresh();
  const from = performance.now();
  button().click();
  while (!document.querySelector('.station canvas') || document.querySelector('.coming')) await wait(50);
  window.__hall = +((performance.now() - from) / 1000).toFixed(1);
};

const pids = () => execFileSync('sh', ['-c', 'pgrep -f com.apple.WebKit || true'], { encoding: 'utf8' }).split('\n').filter(Boolean);
/** Megabytes of a process, with what the video card holds for it. */
const weigh = pid => { try { return Number(execFileSync('footprint', ['--noCategories', '-f', 'bytes', '-p', pid], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).match(/phys_footprint: (\d+)/)?.[1] ?? 0) / 2 ** 20; } catch { return 0; } };
const nameOf = pid => { try { return execFileSync('ps', ['-o', 'comm=', '-p', pid], { encoding: 'utf8' }).trim().split('.').at(-1); } catch { return ''; } };

const script = studio('measure', 'safari.js');
writeFileSync(script, `(${first})(${JSON.stringify({ phone: !values.desk, again: !!values.again })});${values.drive ? `(${drive})();` : values.metro ? `(${metro})();` : ''}`);
for (const build of builds) {
  const site = await serve(studio('builds', build)), view = values.view ?? (values.metro ? '-1180,300,-1180,420,820' : '0,0,260,190,420');
  await turn();
  const before = new Set(pids()), child = spawn(tool, [`${site.url}?look#${view}`, values.drive ? '45' : values.metro ? '30' : '16', values.shot ? studio('shots', `${values.shot}-${build}.png`) : '-', script], { env: { ...process.env, ...(values.desk && { DESK: '1' }) } });
  let told = '', alive = true, most = 0;
  const now = { WebContent: 0, GPU: 0 }, gone = new Promise(done => child.on('exit', () => done((alive = false))));
  child.stdout.on('data', data => (told += data));
  while (alive) {
    for (const pid of pids().filter(pid => !before.has(pid))) if (nameOf(pid) in now) now[nameOf(pid)] = weigh(pid) || now[nameOf(pid)];
    most = Math.max(most, now.WebContent);
    await sleep(700);
  }
  await gone;
  release();
  site.close();
  const report = told.match(/итог: (\{.*\})/)?.[1], row = { сборка: build, ...(report ? JSON.parse(report) : { беда: 'страница не ответила' }), 'страница МБ': Math.round(now.WebContent), 'самое большее': Math.round(most), 'видеокарта МБ': Math.round(now.GPU) };
  for (const line of told.split('\n').filter(l => l && !l.startsWith('итог:'))) console.log(line);
  console.log(Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(', '));
}
process.exit(0);
