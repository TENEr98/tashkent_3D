import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { ask, keep, VERSION } from './keeper.mjs';

const quiet = () => {};
const job = (at, page = 'a.html', stamp = '1') => ({ folders: [tmpdir()], page, stamp, order: { at } });
/** Waits for a sign, not for so many milliseconds: the tests run beside others on a busy computer. */
async function until(yes) {
  const from = performance.now();
  while (!yes() && performance.now() - from < 10_000) await new Promise(setImmediate);
  assert.ok(yes(), `did not come: ${yes}`);
}
/** Something that happens when the test says so. */
const gate = () => { let open; const passed = new Promise(done => { open = done; }); return { open, passed }; };

/** A keeper whose browser only writes down what it is asked for. `take` makes the picture. */
async function studio({ silence = 60_000, megabytes = 100, take = async order => `picture of ${order.at}` } = {}) {
  const [did, tidied] = [[], []];
  const open = async () => {
    did.push('open');
    const page = {
      closed: false,
      send: async (method, params) => (params ? did.push(`${method} ${params.url.split('/').pop()}`) : tidied.push(method)),
      weigh: async () => megabytes,
      run: async code => (code.startsWith('shoot(') ? take(JSON.parse(code.slice(6, -1)), page) : true),
      close() { page.closed = true; did.push('close'); },
    };
    return page;
  };
  const server = keep({ port: 0, silence, open, wait: async () => did.push('turn'), leave: () => { did.push('leave'); server.close(); } });
  await once(server, 'listening');
  const { port } = server.address();
  return { did, tidied, port, server, order: (...what) => ask(job(...what), quiet, { port, start: () => assert.fail('it is there already') }) };
}
/** An order that has been taken, as its command sees it: it can be interrupted, or read to the end. */
const raw = (port, body, headers = {}) => new Promise((done, fail) => {
  const asked = request({ host: '127.0.0.1', port, method: 'POST', headers }, response => done({ status: response.statusCode, interrupt: () => asked.destroy(), read: async () => { let text = ''; for await (const part of response) text += part; return text; } }));
  asked.on('error', fail);
  asked.end(JSON.stringify(body));
});
const taken = (port, at) => raw(port, { ...job(at), version: VERSION });

test('two at once get a picture each, out of one browser with one city, one after another', async () => {
  let drawing = 0;
  const { did, port, server, tidied } = await studio({ take: async ({ at }) => { assert.equal(++drawing, 1); await both.passed; drawing--; return `picture of ${at}`; } });
  const both = gate();
  const orders = await Promise.all([taken(port, 1), taken(port, 2)]);
  both.open();
  const [one, two] = await Promise.all(orders.map(o => o.read()));
  assert.ok(one.includes('picture of 1') && two.includes('picture of 2'));
  assert.deepEqual(did, ['turn', 'open', 'Page.navigate a.html', 'turn']);
  await until(() => tidied.length);
  assert.deepEqual(tidied, ['HeapProfiler.collectGarbage'], 'the rubbish goes out once, after the last picture');
  assert.ok(!did.includes('leave'), 'and the browser waits for more');
  server.close();
});

test('the city is opened again when the code or a model has changed, and then in a new browser', async () => {
  const { did, order, server } = await studio();
  await order(1);
  await order(1, 'a.html', '2');
  await order(1, 'a.html?town', '2');
  await order(2, 'a.html?town', '2');
  assert.deepEqual(did.filter(d => d !== 'turn'), ['open', 'Page.navigate a.html', 'close', 'open', 'Page.navigate a.html', 'close', 'open', 'Page.navigate a.html?town']);
  server.close();
});

test('after a minute of silence it goes, and every order puts that off', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { did, tidied, order } = await studio();
  await order(1);
  await until(() => tidied.length === 1);
  t.mock.timers.tick(50_000);
  await order(2);
  await until(() => tidied.length === 2);
  t.mock.timers.tick(59_000);
  assert.ok(!did.includes('leave'));
  t.mock.timers.tick(1000);
  assert.equal(did.at(-1), 'leave');
});

test('a browser that is too heavy after a picture goes at once', async () => {
  const { did, order } = await studio({ megabytes: 3100 });
  assert.equal(await order(1), 'picture of 1');
  await until(() => did.includes('leave'));
});

test('an interrupted command leaves nothing behind', async () => {
  const { did, port } = await studio({ take: () => new Promise(() => {}) });
  const order = await taken(port, 1);
  await until(() => did.includes('open'));
  order.interrupt();
  await until(() => did.includes('leave'));
});

test('unless somebody else is waiting', async () => {
  const first = gate();
  const { did, port, server } = await studio({ take: async ({ at }) => { if (at === 1) await first.passed; return `picture of ${at}`; } });
  const [one, two] = [await taken(port, 1), await taken(port, 2)];
  await until(() => did.includes('open'));
  one.interrupt();
  first.open();
  assert.ok((await two.read()).includes('picture of 2'));
  assert.ok(!did.includes('leave'));
  server.close();
});

test('what goes wrong in the page is told, and the next order gets a new page', async () => {
  let times = 0;
  const { did, order, server } = await studio({ take: async () => { if (!times++) throw new Error('5_3.json: HTTP 404'); return 'picture'; } });
  await assert.rejects(order(1), /5_3\.json: HTTP 404/);
  assert.equal(await order(1), 'picture');
  assert.equal(did.filter(d => d.startsWith('Page.navigate')).length, 2);
  server.close();
});

test('a browser that has died is replaced', async () => {
  const { did, order, server } = await studio({ take: async (_, page) => { page.closed = true; return 'picture'; } });
  await order(1);
  await order(1);
  assert.equal(did.filter(d => d === 'open').length, 2);
  server.close();
});

test('a studio of another version makes room, a page of the internet is not let in', async () => {
  const { did, port } = await studio();
  assert.equal((await raw(port, job(1), { origin: 'https://example.com' })).status, 403);
  assert.equal((await raw(port, { ...job(1), version: 'older' })).status, 409);
  await until(() => did.includes('leave'));
  assert.deepEqual(did, ['leave']);
});

test('whoever comes first starts it, and is told what it waits for', async () => {
  const heard = [];
  let server;
  const free = keep({ port: 0, leave: quiet });
  await once(free, 'listening');
  const { port } = free.address();
  free.close();
  const start = () => { server ??= keep({ port, open: async () => ({ send: quiet, run: async () => 'picture', weigh: async () => 0, close: quiet }), wait: async say => say('жду: очередь'), leave: quiet }); };
  assert.equal(await ask(job(1), text => heard.push(text), { port, start }), 'picture');
  assert.deepEqual(heard, ['жду: очередь', 'открываю город']);
  server.close();
});
