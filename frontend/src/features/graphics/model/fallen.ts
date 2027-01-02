import type { Quality } from '../../../../../engine/scene.ts';
import { KEY, LEVELS } from './graphics.ts';

// A phone that runs short of memory closes the page without a word and opens it anew, or the video card lets go of the picture. Whoever meets
// this once gets the light city the next moment, by himself and without a question; what he had chosen for the graphics is only replaced, he may
// choose again.

const [RUNS, FELL] = ['runs', 'fell'];
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Called when the page opens: did it fall the last time in this tab? From now on until `left` it counts as running. */
export function opened(tab: Store) {
  const fell = tab.getItem(RUNS) !== null;
  tab.setItem(RUNS, '1');
  return fell;
}
/** The visitor leaves, loads the page anew by himself, or looks at something else: phones close pages nobody looks at, and that is no fall. */
export const left = (tab: Store) => tab.removeItem(RUNS);
/** He looks at it again. */
export const back = (tab: Store) => tab.setItem(RUNS, '1');

/** Turns the graphics down after a fall. False when that has been done already: then somebody has to be told. */
export function lighter(tab: Store, kept: Store) {
  if (tab.getItem(FELL) !== null) return false;
  tab.setItem(FELL, '1');
  kept.setItem(KEY, JSON.stringify(LEVELS[0][1] satisfies Quality));
  return true;
}
