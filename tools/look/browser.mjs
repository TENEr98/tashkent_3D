// A quiet browser that opens the city, takes pictures and always goes away. One at a time: see ../queue.mjs.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { HOME, release, stop, turn } from '../queue.mjs';

export const sleep = ms => new Promise(done => setTimeout(done, ms));
const CHROMES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const chrome = process.env.CHROME ?? CHROMES.find(existsSync);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

/** Serves files from the first of the folders that has them. */
export async function serve(...folders) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url.split('?')[0]);
    const file = folders.map(folder => resolve(folder, `.${path.endsWith('/') ? `${path}index.html` : path}`)).find((f, i) => f.startsWith(resolve(folders[i])) && existsSync(f) && statSync(f).isFile());
    if (!file) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.on('listening', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** Opens `url` and hands a page to `work`. `phone` is 390 px wide with touch. Nothing may take longer than `minutes`. */
export async function open(url, work, { size = [1400, 900], phone = false, minutes = 5 } = {}) {
  if (!chrome) throw new Error('Не нашёл Chrome. Укажи путь: CHROME=/путь/к/chrome');
  await turn();
  const profile = join(HOME, `chrome-${process.pid}`);
  const port = 20000 + (process.pid % 20000);
  const [width, height] = phone ? [390, 844] : size;
  const child = spawn(chrome, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  const leave = () => { stop(child.pid); release(); rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); };
  process.on('exit', leave);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(143));
  const late = setTimeout(() => { console.error(`дольше ${minutes} минут, закрываю браузер`); process.exit(3); }, minutes * 60_000);
  try {
    let target;
    for (let i = 0; i < 60 && !target; i++) {
      await sleep(250);
      target = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(list => list.find(t => t.type === 'page'), () => null);
    }
    if (!target) throw new Error('Браузер не открылся');
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(done => (socket.onopen = done));
    let count = 0;
    const waiting = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) return void waiting.get(message.id)?.(message.result ?? message);
      // What the page complains about, but not the noise of the tools.
      if (/exceptionThrown|entryAdded/.test(message.method) && !/favicon|DevTools/.test(data)) console.error('страница:', JSON.stringify(message.params).slice(0, 400));
    };
    const send = (method, params = {}) => new Promise(done => { waiting.set(++count, done); socket.send(JSON.stringify({ id: count, method, params })); });
    for (const domain of ['Runtime', 'Log', 'Page']) await send(`${domain}.enable`);
    if (phone) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    }
    const run = async code => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result?.value;
    };
    const shot = async file => {
      mkdirSync(dirname(file), { recursive: true });
      const jpeg = /\.jpe?g$/.test(file);
      writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', jpeg ? { format: 'jpeg', quality: 80 } : {})).data, 'base64'));
      return file;
    };
    const go = async address => { await send('Page.navigate', { url: address }); await sleep(400); };
    await go(url);
    await work({ send, run, shot, go });
  } finally {
    clearTimeout(late);
    leave();
    process.off('exit', leave);
  }
}
