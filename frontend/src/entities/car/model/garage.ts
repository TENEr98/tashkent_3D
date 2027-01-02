import { CARS } from '../../../../tashkent/cars.ts';
import type { ModelName } from '../../../../../engine/models/assets.ts';

export interface Ride { model: ModelName; colour: string }
/** What one may sit down in: the cars of these streets as people here call them, the commonest first, and a few that are fun. */
const NAMES: [ModelName, string][] = [
  ['cobalt', 'Кобальт'], ['gentra', 'Джентра'], ['onix', 'Оникс'], ['tracker', 'Трекер'], ['spark', 'Спарк'], ['matiz', 'Матиз'], ['nexia', 'Нексия'],
  ['damas', 'Дамас'], ['tico', 'Тико'], ['k5', 'Киа К5'], ['gclass', 'Гелендваген'], ['v2107', 'Жигули'], ['bus', 'Автобус'],
];
/** What one has to know before one sets off. */
const NOTES: Partial<Record<ModelName, string>> = { bus: 'Встаньте у остановки: двери откроются сами, люди зайдут и выйдут' };
/** For cars whose own colours are not known. */
const USUAL = ['#f7f7f5', '#1b1c1e', '#aeb3b8', '#d0241c', '#1d5fd0', '#f5b800'];
/** Colours in words: a swatch alone says nothing to a screen reader. */
const WORDS: [css: string, word: string][] = [
  ['#f5f5f3', 'белый'], ['#b9bec2', 'серебристый'], ['#8a949c', 'серый'], ['#5b6065', 'тёмно-серый'], ['#3f4348', 'графитовый'], ['#17181b', 'чёрный'], ['#a89c8c', 'бежевый'], ['#cdc3a8', 'песочный'],
  ['#8fa6bd', 'голубой'], ['#1c2740', 'тёмно-синий'], ['#23508f', 'синий'], ['#1d5fd0', 'ярко-синий'], ['#5a4a3f', 'коричневый'], ['#a3121f', 'красный'], ['#d0241c', 'ярко-красный'], ['#7a1f24', 'вишнёвый'],
  ['#11596c', 'бирюзовый'], ['#1f8068', 'зелёный'], ['#f5b800', 'жёлтый'], ['#6e392f', 'кирпичный'],
];
const parts = (css: string) => [1, 3, 5].map(i => parseInt(css.slice(i, i + 2), 16));
const apart = (a: string, b: string) => Math.hypot(...parts(a).map((v, i) => v - parts(b)[i]));
export const colourName = (css: string) => WORDS.reduce((best, word) => (apart(css, word[0]) < apart(css, best[0]) ? word : best))[1];

/** Every car with its own colours, each colour once, and what it can do. */
export const GARAGE = NAMES.map(([model, name]) => {
  const { colours, colour, top, brisk } = CARS.find(c => c.model === model)!;
  return { model, name, top: top!, brisk: brisk!, note: NOTES[model], colours: colour ? [colour] : [...new Map((colours ?? USUAL).map(css => [colourName(css), css])).values()] };
});

export const KEY = 'car';
/** The choice of last time; the first car in white when there is none or it is not known any more. */
export function parseRide(saved: string | null): Ride {
  const [model, colour] = (saved ?? '').split(' ');
  const car = GARAGE.find(c => c.model === model) ?? GARAGE[0];
  return { model: car.model, colour: car.colours.includes(colour) ? colour : car.colours[0] };
}
export const keepRide = ({ model, colour }: Ride) => `${model} ${colour}`;
