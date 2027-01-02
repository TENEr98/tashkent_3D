import { duration } from '../../../shared/lib/measures.ts';

/** What a new house does to a window that had `before` minutes of sun and keeps `after`. */
export function sunLoss(before: number, after: number) {
  if (!before) return 'В этот день прямого солнца здесь нет и без нового дома.';
  if (after >= before) return 'В этот день новый дом не отнимет солнце у этого окна.';
  if (!after) return 'В этот день окно совсем лишится прямого солнца.';
  return `В этот день окно потеряет ${duration(before - after)} солнца, это ${Math.max(1, Math.round((1 - after / before) * 100))}%.`;
}
