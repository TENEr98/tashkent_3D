import type { Species } from '../../engine/models/models.ts';

/** Birds one really meets in Tashkent, and the months they are there. */
export const BIRDS: Species[] = [
  { name: 'сизый голубь', flying: { model: 'gliding', colour: '#8d98a5', size: 0.33 }, standing: { model: 'pigeon', colour: null, size: 0.33 }, months: [1, 12], height: 24, drops: 1 },
  { name: 'майна', flying: { model: 'gliding', colour: '#5b4030', size: 0.25 }, standing: { model: 'myna', colour: '#6a4a36', size: 0.25 }, months: [1, 12], height: 10 },
  { name: 'домовый воробей', flying: { model: 'sparrow', colour: null, size: 0.16 }, standing: null, months: [1, 12], height: 6 },
  { name: 'малая горлица', flying: { model: 'gliding', colour: '#b08a80', size: 0.26 }, standing: { model: 'pigeon', colour: '#e0b7a6', size: 0.26 }, months: [1, 12], height: 12, drops: 1 },
  { name: 'грач', flying: { model: 'gliding', colour: '#15161a', size: 0.46 }, standing: { model: 'rook', colour: null, size: 0.46 }, months: [11, 3], height: 38, drops: 1.5 },
  { name: 'чёрный стриж', flying: { model: 'gliding', colour: '#2a2521', size: 0.18 }, standing: null, months: [4, 8], height: 52 },
];
