import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { ask, keep, VERSION } from './keeper.mjs';

const nap = ms => new Promise(done => setTimeout(done, ms));
const quiet = () => {};
const job = (at, page = 'a.html', stamp = '1') => ({ folders: [tmpdir()], page, stamp, order: { at } });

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
/** An order whose command can be interrupted. */
const raw = (port, body, headers = {}) => new Promise((done, fail) => { const asked = request({ host: '127.0.0.1', port, method: 'POST', headers }, response => done({ response, asked })); asked.on('error', fail); asked.end(JSON.stringify(body)); });

test('two at once get a picture each, out of one browser with one city, one after another', async () => {
  let drawing = 0;
  const { did, order, server } = await studio({ take: async ({ at }) => { assert.equal(++drawing, 1); await nap(20); drawing--; return `picture of ${at}`; } });
  assert.deepEqual(await Promise.all([order(1), order(2)]), ['picture of 1', 'picture of 2']);
  assert.deepEqual(did, ['turn', 'open', 'Page.navigate a.html', 'turn']);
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

test('after a while of silence it goes, and every order puts that off', async () => {
  const { did, order } = await studio({ silence: 80 });
  await order(1);
  await nap(50);
  await order(2);
  await nap(50);
  assert.ok(!did.includes('leave'));
  await nap(60);
  assert.equal(did.at(-1), 'leave');
});

test('after the last picture the rubbish goes out, and a browser too heavy goes at once', async () => {
  const light = await studio({ take: async ({ at }) => { await nap(10); return `picture of ${at}`; } });
  await Promise.all([light.order(1), light.order(2)]);
  await nap(20);
  assert.deepEqual([light.tidied, light.did.includes('leave')], [['HeapProfiler.collectGarbage'], false]);
  light.server.close();
  const heavy = await studio({ megabytes: 3100 });
  assert.equal(await heavy.order(1), 'picture of 1');
  await nap(20);
  assert.equal(heavy.did.at(-1), 'leave');
});

test('an interrupted command leaves nothing behind', async () => {
  const { did, port } = await studio({ take: () => new Promise(() => {}) });
  const { asked } = await raw(port, { ...job(1), version: VERSION });
  await nap(20);
  assert.ok(did.includes('open'));
  asked.destroy();
  await nap(20);
  assert.equal(did.at(-1), 'leave');
});

test('unless somebody else is waiting', async () => {
  const { did, port, order, server } = await studio({ take: async ({ at }) => { await nap(40); return `picture of ${at}`; } });
  const { asked } = await raw(port, { ...job(1), version: VERSION });
  await nap(10);
  const second = order(2);
  await nap(10);
  asked.destroy();
  assert.equal(await second, 'picture of 2');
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
  assert.equal((await raw(port, job(1), { origin: 'https://example.com' })).response.statusCode, 403);
  const { response } = await raw(port, { ...job(1), version: 'older' });
  assert.equal(response.statusCode, 409);
  await nap(20);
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
