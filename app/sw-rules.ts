// What the service worker decides: how each address is answered and what is thrown out. Pure, so that it can be tested.

export type How = 'network' | 'cache' | 'refresh';

/**
 * The page: the network first, the store when there is none. Files with a hash in their name never change: the store first. Squares of the
 * city, models, pictures and sounds: the store at once, renewed behind the visitor's back. Other sites: not ours to keep (null).
 */
export function strategy(url: string, scope: string): How | null {
  if (!url.startsWith(scope)) return null;
  const path = url.slice(scope.length).split(/[?#]/)[0];
  if (path.startsWith('assets/')) return 'cache';
  return /^(city|models|textures|sky|sounds)\//.test(path) ? 'refresh' : 'network';
}

export interface Kept { url: string; size: number; /** When it was last asked for, ms. */ used: number }

/** Addresses to throw out, the longest unused first, until what is left fits into so many bytes. */
export function evict(kept: Kept[], limit: number) {
  let total = kept.reduce((sum, k) => sum + k.size, 0);
  const out: string[] = [];
  for (const { url, size } of [...kept].sort((a, b) => a.used - b.used)) {
    if (total <= limit) break;
    total -= size;
    out.push(url);
  }
  return out;
}
