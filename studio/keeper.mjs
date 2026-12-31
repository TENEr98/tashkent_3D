// The one browser of the studio, with the city open in it. The first order starts this process, later ones find it; it serves them one after another.
// Between orders it holds neither the queue nor the processor. After a minute of silence it closes the browser and goes: a new one opens the city in seconds.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, openSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME, release, turn } from '../tools/queue.mjs';
import { launch, serve, sleep } from './browser.mjs';

const ME = fileURLToPath(import.meta.url);
const LOG = join(HOME, 'studio.log');
/** Always the same, so there cannot be two keepers: the system gives a port to one only, and takes it back however its owner ends. */
const PORT = 47_000 + ((process.getuid?.() ?? 0) % 1000);
/** A keeper started from another state of these files finishes its work and makes room. */
export const VERSION = createHash('sha256').update(['keeper.mjs', 'browser.mjs', '../tools/queue.mjs'].map(file => readFileSync(new URL(file, import.meta.url))).join()).digest('hex');
const MINUTE = 60_000;
/** Nothing of the city is asked of the internet, so the browser does not get there at all. */
const FLAGS = ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--disable-background-networking', '--disable-component-update', '--disable-extensions', '--force-device-scale-factor=1'];

/** Runs until nobody has ordered anything for `silence`. `heaviest` is how many megabytes the browser may take after a picture. What may differ in a test comes from outside. */
export function keep({ port = PORT, silence = MINUTE, longest = 3 * MINUTE, heaviest = 3000, open = launch, wait = turn, leave = process.exit } = {}) {
  let [browser, site, shown, hear] = [null, null, '', () => {}];
  let [jobs, line, timer, retired] = [0, Promise.resolve(), undefined, false];

  /** Opens the page of this job, unless it is open already. Another city gets a new browser: in the old one the memory of the first would stay taken. */
  async function enter({ folders, page, stamp }) {
    const wanted = JSON.stringify([folders, page, stamp]);
    if (shown === wanted && !browser.closed) return;
    shown = '';
    hear('открываю город');
    browser?.close();
    site?.close();
    browser = await open({ nice: 10, flags: FLAGS, hear: text => hear(text) });
    site = await serve(...folders);
    await browser.send('Page.navigate', { url: site.url + page });
    while (!(await browser.run('!!window.shoot'))) await sleep(50);
    shown = wanted;
  }

  /** After the last picture: what was needed only on the way goes out, and a browser that has grown too heavy goes at once. */
  async function tidy() {
    try {
      await browser.send('HeapProfiler.collectGarbage');
      if ((await browser.weigh()) > heaviest && !jobs) leave(0);
    } catch { /* it has gone by itself */ }
  }

  const server = createServer(async (asked, response) => {
    // A page of the internet could knock at this port as well, but it cannot do so without naming itself.
    if (asked.method !== 'POST' || asked.headers.origin) return void response.writeHead(403).end();
    let body = '';
    for await (const part of asked.setEncoding('utf8')) body += part;
    const job = JSON.parse(body);
    if (retired || job.version !== VERSION) {
      retired = true;
      return void response.writeHead(409).end(() => jobs || leave(0));
    }
    jobs++;
    clearTimeout(timer);
    response.writeHead(200, { 'content-type': 'application/x-ndjson' });
    response.flushHeaders(); // the order is taken, however long it has to wait
    const tell = message => response.write(`${JSON.stringify(message)}\n`);
    let given = false;
    const over = new Promise(done => response.on('close', done)).then(() => {
      // The command was interrupted. It leaves nothing behind, unless somebody else is waiting.
      if (!given && jobs === 1) leave(0);
    });
    line = line.then(async () => {
      const late = () => browser?.close();
      let limit;
      try {
        await wait(text => tell({ text }));
        if (response.destroyed) return;
        hear = text => tell({ text });
        limit = setTimeout(late, longest).unref();
        await enter(job);
        tell({ answer: await browser.run(`shoot(${JSON.stringify(job.order)})`) });
      } catch (error) {
        // Whatever has gone wrong in the page, the next order gets a new one.
        shown = '';
        tell({ error: error.message });
      } finally {
        clearTimeout(limit);
        release();
        given = !response.destroyed;
        response.end();
        await over;
        if (--jobs) return;
        if (retired) leave(0);
        timer = setTimeout(leave, silence, 0).unref();
        void tidy();
      }
    });
  });
  server.on('error', () => leave(0)); // somebody was faster
  server.on('close', () => site?.close());
  server.listen(port, '127.0.0.1');
  return server;
}

const begin = () => {
  mkdirSync(HOME, { recursive: true });
  const log = openSync(LOG, 'w');
  spawn(process.execPath, [ME], { detached: true, cwd: HOME, stdio: ['ignore', log, log] }).unref();
};

/** The lines of a stream; it ends quietly when the other side is gone. */
async function* lines(stream) {
  let rest = '';
  try {
    for await (const part of stream.setEncoding('utf8')) {
      rest += part;
      if (!part.includes('\n')) continue;
      const whole = rest.split('\n');
      rest = whole.pop();
      yield* whole;
    }
  } catch { /* said by whoever reads */ }
}

/** Hands a job over, `{ folders, page, stamp, order }`, and gives the answer of the page. `say` hears what is going on until then. */
export async function ask(job, say = console.error, { port = PORT, start = begin } = {}) {
  const body = JSON.stringify({ ...job, version: VERSION });
  for (let tries = 0, told = false; tries < 400; await sleep(50)) {
    const response = await new Promise(done => request({ host: '127.0.0.1', port, method: 'POST' }, done).on('error', () => done(null)).end(body));
    if (response?.statusCode === 200) {
      for await (const line of lines(response)) {
        const { text, error, answer } = JSON.parse(line);
        if (error) throw new Error(error);
        if (!text) return answer;
        say(text);
      }
      throw new Error(`Студия закрылась, не закончив снимок. Что она успела сказать: ${LOG}`);
    }
    response?.resume();
    if (response && !told) say('жду: студия из другой папки закончит и освободит место');
    told ||= !!response;
    if (!response && tries++ % 100 === 0) start();
  }
  throw new Error(`Студия не открылась. Причина: ${LOG}`);
}

if (process.argv[1] === ME) keep();
