// A quiet browser run from Node. It goes away together with the process that opened it.
import { execFile, spawn } from 'node:child_process';
import { createReadStream, existsSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { family, HOME, stop } from '../queue.mjs';

export const sleep = ms => new Promise(done => setTimeout(done, ms));
const CHROMES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const chrome = process.env.CHROME ?? CHROMES.find(existsSync);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

/** The file of a folder that an address asks for; null when there is none or when it lies outside. */
export function fileIn(folder, address) {
  const root = resolve(folder), file = resolve(root, `.${address.endsWith('/') ? `${address}index.html` : address}`);
  return file.startsWith(root + sep) && existsSync(file) && statSync(file).isFile() ? file : null;
}
/** Serves files from the first of the folders that has them. */
export async function serve(...folders) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url.split('?')[0]);
    let file = null;
    for (const folder of folders) file ??= fileIn(folder, path);
    if (!file) return void response.writeHead(404).end();
    // A pressed copy beside a file goes in its place, as the real site does it: otherwise a slow network looks three times as slow.
    const pressed = /\bbr\b/.test(request.headers['accept-encoding'] ?? '') && existsSync(`${file}.br`);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', ...(pressed && { 'content-encoding': 'br' }) });
    createReadStream(pressed ? `${file}.br` : file).pipe(response);
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.on('listening', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

const leave = () => process.exit(143);
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];

/**
 * Opens a browser with one page. `nice` is how readily it lets other programs go first, up to 20; `flags` are more of Chrome's own;
 * `hear` is told what the page complains about. When the browser dies, whatever is still waited for fails, and `closed` is true.
 */
export async function launch({ size: [width, height] = [1400, 900], nice = 0, flags = [], hear = console.error } = {}) {
  if (!chrome) throw new Error('Не нашёл Chrome. Укажи путь: CHROME=/путь/к/chrome');
  const profile = join(HOME, `chrome-${process.pid}`);
  const port = 20000 + (process.pid % 20000);
  const child = spawn('nice', ['-n', String(nice), chrome, '--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : process.env.CI ? ['--enable-unsafe-swiftshader'] : []), `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, ...flags, 'about:blank'], { stdio: 'ignore' });
  let count = 0;
  const waiting = new Map();
  const page = {
    closed: false,
    send: (method, params = {}) => new Promise((done, fail) => {
      if (page.closed) return fail(new Error('Браузер закрылся'));
      waiting.set(++count, { done, fail });
      socket.send(JSON.stringify({ id: count, method, params }));
    }),
    async run(code) {
      const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result?.value;
    },
    /** Megabytes of all its processes together. macOS counts what the video card holds for them as well; elsewhere it is what ps says. */
    async weigh() {
      const { pids, mb } = family(child.pid);
      const told = await new Promise(done => execFile('footprint', ['--noCategories', '-f', 'bytes', ...pids.flatMap(pid => ['-p', String(pid)])], (_, text) => done(text ?? '')));
      return [...told.matchAll(/phys_footprint: (\d+)/g)].reduce((sum, [, bytes]) => sum + Number(bytes) / 2 ** 20, 0) || mb;
    },
    close() {
      if (page.closed) return;
      page.closed = true;
      for (const { fail } of waiting.values()) fail(new Error('Браузер закрылся'));
      process.off('exit', page.close);
      for (const signal of SIGNALS) process.off(signal, leave);
      stop(child.pid);
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
  process.on('exit', page.close);
  for (const signal of SIGNALS) process.once(signal, leave);

  let target;
  for (let i = 0; i < 300 && !target; i++) {
    await sleep(50);
    target = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(list => list.find(t => t.type === 'page'), () => null);
  }
  if (!target) {
    page.close();
    throw new Error('Браузер не открылся');
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(done => (socket.onopen = done));
  socket.onclose = page.close;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      waiting.get(message.id)?.done(message.result ?? message);
      waiting.delete(message.id);
    } else if (message.method === 'Inspector.targetCrashed') page.close();
    // What a program writes as an error: the video card's complaints about shaders come this way.
    else if (message.method === 'Runtime.consoleAPICalled') { if (message.params.type === 'error') hear(`страница: ${message.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 1500)}`); }
    // What the page complains about, but not the noise of the tools.
    else if (/exceptionThrown|entryAdded/.test(message.method) && !/favicon|DevTools/.test(data)) hear(`страница: ${message.params.entry?.text ?? message.params.exceptionDetails?.exception?.description ?? JSON.stringify(message.params).slice(0, 400)}`);
  };
  for (const domain of ['Runtime', 'Log', 'Page', 'Inspector']) await page.send(`${domain}.enable`);
  return page;
}
