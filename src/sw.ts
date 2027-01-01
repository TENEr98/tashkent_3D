// The service worker of the built site. The build puts this file and sw-rules.ts together into sw.js, with VERSION and CORE in front.
import { evict, strategy } from './sw-rules.ts';

declare const VERSION: string;
declare const CORE: string[];
interface Waited extends Event { waitUntil(done: Promise<unknown>): void }
interface Asked extends Waited { request: Request; respondWith(answer: Promise<Response>): void }
const sw = self as unknown as {
  registration: { scope: string };
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', listener: (event: Waited) => void): void;
  addEventListener(type: 'fetch', listener: (event: Asked) => void): void;
  addEventListener(type: 'message', listener: (event: Waited & { data: { type: string; urls?: string[]; mb?: number }; ports: MessagePort[] }) => void): void;
};

const scope = sw.registration.scope;
const core = `core-${VERSION}`;
const PLACES = 'places';
/** The limit and the times of the last use lie in the store itself: a worker is stopped whenever the browser likes. */
const NOTES = `${scope}__notes`;

let notes: Promise<{ limit: number; used: Record<string, number>; size: Record<string, number>; total: number }> | null = null;
const read = () =>
  (notes ??= (async () => {
    const places = await caches.open(PLACES);
    const saved = await (await places.match(NOTES))?.json();
    const size: Record<string, number> = {};
    for (const request of await places.keys()) {
      if (request.url === NOTES) continue;
      size[request.url] = Number((await places.match(request))?.headers.get('x-size') ?? 0);
    }
    return { limit: saved?.limit ?? 300, used: saved?.used ?? {}, size, total: Object.values(size).reduce((a, b) => a + b, 0) };
  })());

let writing: Promise<void> | null = null;
/** Written down once a second at most. */
const write = () =>
  (writing ??= new Promise<void>(done => setTimeout(done, 1000)).then(async () => {
    writing = null;
    const { limit, used } = await read();
    await (await caches.open(PLACES)).put(NOTES, new Response(JSON.stringify({ limit, used })));
  }));

async function trim() {
  const all = await read();
  const places = await caches.open(PLACES);
  for (const url of evict(Object.entries(all.size).map(([url, size]) => ({ url, size, used: all.used[url] ?? 0 })), all.limit * 2 ** 20)) {
    all.total -= all.size[url];
    delete all.size[url];
    delete all.used[url];
    await places.delete(url);
  }
}

/** Puts one file of a place into the store, with its size and the version of the site that asked for it. */
async function keep(url: string, response: Response) {
  const body = await response.blob();
  const headers = new Headers(response.headers);
  headers.set('x-size', String(body.size));
  headers.set('x-version', VERSION);
  await (await caches.open(PLACES)).put(url, new Response(body, { status: 200, headers }));
  const all = await read();
  all.total += body.size - (all.size[url] ?? 0);
  all.size[url] = body.size;
  all.used[url] = Date.now();
  if (all.total > all.limit * 2 ** 20) await trim();
  await write();
}

async function fetched(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (response.status === 200) await keep(url, response.clone());
  return response;
}

sw.addEventListener('install', event => event.waitUntil(caches.open(core).then(cache => cache.addAll(CORE.map(path => scope + path)))));

// A new worker waits until the old pages are closed, then the old shell goes.
sw.addEventListener('activate', event =>
  event.waitUntil(
    caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('core-') && n !== core).map(n => caches.delete(n)))).then(() => sw.clients.claim()),
  ),
);

sw.addEventListener('fetch', event => {
  const { request } = event;
  const how = request.method === 'GET' ? strategy(request.url, scope) : null;
  if (!how) return;
  const url = request.url;
  event.respondWith(
    (async () => {
      if (how === 'refresh') {
        const saved = await (await caches.open(PLACES)).match(url);
        // Data saved by an older site may not suit the new code: then the network is asked first.
        if (saved && saved.headers.get('x-version') === VERSION) {
          (await read()).used[url] = Date.now();
          event.waitUntil(fetched(url, { cache: 'no-cache' }).catch(() => write()));
          return saved;
        }
        return fetched(url).catch(error => saved ?? Promise.reject(error));
      }
      const cache = await caches.open(core);
      // The page is one file whatever view is in its address.
      const key = request.mode === 'navigate' ? url.split(/[?#]/)[0] : url;
      if (how === 'cache') {
        const saved = await cache.match(key);
        if (saved) return saved;
      }
      try {
        const response = await fetch(request);
        if (response.status === 200) event.waitUntil(cache.put(key, response.clone()));
        return response;
      } catch (error) {
        const saved = (await cache.match(key)) ?? (request.mode === 'navigate' ? await cache.match(scope) : undefined);
        if (saved) return saved;
        throw error;
      }
    })(),
  );
});

sw.addEventListener('message', event => {
  const { type, urls = [], mb } = event.data;
  event.waitUntil(
    (async () => {
      const all = await read();
      const places = await caches.open(PLACES);
      let failed = 0;
      if (type === 'keep') {
        for (const url of urls) {
          if (strategy(url, scope) !== 'refresh') continue;
          if (all.size[url] !== undefined && (await places.match(url))?.headers.get('x-version') === VERSION) all.used[url] = Date.now();
          else await fetched(url).then(r => r.ok || failed++, () => failed++);
        }
      }
      if (type === 'limit' && mb) {
        all.limit = mb;
        await trim();
      }
      if (type === 'clear') {
        await caches.delete(PLACES);
        Object.assign(all, { used: {}, size: {}, total: 0 });
      }
      await write();
      event.ports[0]?.postMessage({ used: all.total, limit: all.limit, failed });
    })(),
  );
});
