// The page's side of the service worker.
import type { CityIndex } from '../../../../../engine/types.ts';
import { cellsAround } from '../../../shared/lib/around.ts';

export const LIMITS = [50, 100, 200, 300];
export interface Stored { used: number; limit: number; failed: number }

/** Names of the files of the city that a saved district cannot do without. */
const CORE = ['index', 'overview', 'transport', 'sites', 'sites-meta', 'washes', 'parks', 'districts', 'quarters', 'search', 'addresses', 'old-names', 'street-names'];

/** What to keep so that the district round a place opens without the network: its squares, the city as seen from afar, its own files and what the page has loaded. */
export function toKeep(base: string, { cells, regions = [] }: Pick<CityIndex, 'cells' | 'regions'>, x: number, z: number, loaded: string[]) {
  return [...new Set([...[...CORE, ...regions.map(name => `far/${name}`), ...cellsAround(cells, x, z, 1000)].map(file => `${base}city/${file}.json`), ...loaded])];
}

/** Everything of the site's own that this page has asked for. */
export const loaded = () => performance.getEntriesByType('resource').map(entry => entry.name).filter(url => url.startsWith(location.origin));

export async function ask(message: { type: 'state' | 'keep' | 'limit' | 'clear'; urls?: string[]; mb?: number }) {
  const { active } = await navigator.serviceWorker.ready;
  return new Promise<Stored>(done => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = e => done(e.data);
    active!.postMessage(message, [port2]);
  });
}

/** Only for the real site: the tools of the project serve their trial builds from 127.0.0.1 and want nothing kept. */
export function register() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  performance.setResourceTimingBufferSize(2000);
  addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(() => {
      // What was loaded before the worker took the page over is kept too: now and once the city has had time to stand.
      for (const after of [0, 30_000]) setTimeout(() => void ask({ type: 'keep', urls: loaded() }), after);
    }, error => console.error('No offline store', error));
  });
}
