import type { Quality } from '../../../../../engine/scene.ts';

export const KEY = 'graphics';
/** What a switch can be set to, with its name on the screen; the first of the levels below that is "Обычно" is the city as it always was. */
export const CHOICES = {
  shadows: ['Тени', [[false, 'нет'], [true, 'есть']]],
  people: ['Люди', [[0, 'нет'], [0.3, 'мало'], [1, 'как обычно'], [2, 'больше']]],
  cars: ['Машины', [[0, 'нет'], [0.3, 'мало'], [1, 'как обычно']]],
  trees: ['Деревья', [[false, 'нет'], [true, 'есть']]],
  far: ['Дальность', [[0.5, 'ближе'], [1, 'как обычно'], [1.5, 'дальше']]],
} as const;

export const NORMAL: Quality = { shadows: true, people: 1, cars: 1, trees: true, far: 1 };
export const LEVELS: [name: string, quality: Quality][] = [
  ['Легче', { shadows: false, people: 0.3, cars: 0.3, trees: true, far: 0.5 }],
  ['Обычно', NORMAL],
  ['Красивее', { shadows: true, people: 2, cars: 1, trees: true, far: 1.5 }],
];

/** What was chosen last time. A record that is broken, or old, costs nothing: what cannot be read stays as usual. */
export function parseGraphics(text: string | null): Quality {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? 'null');
  } catch {
    return { ...NORMAL };
  }
  return Object.fromEntries(Object.entries(CHOICES).map(([key, [, options]]) => {
    const value = (stored as Record<string, unknown> | null)?.[key];
    return [key, options.some(([option]) => option === value) ? value : NORMAL[key as keyof Quality]];
  })) as unknown as Quality;
}
