import type { ModelName } from './assets.ts';

export interface Car {
  model: ModelName;
  /** Tickets in the lottery: how many of these there are for each Porsche. */
  often: number;
  /** Length, height and width, metres. */
  size: [number, number, number];
  /** The colour it was photographed in; without it the body takes any. */
  colour?: string;
}
/** What drives in Tashkent, the commonest first. An estimate by eye: there are no open statistics by model. */
export const CARS: Car[] = [
  { model: 'nexia', often: 34, size: [4.48, 1.39, 1.66] },
  { model: 'damas', often: 16, size: [3.5, 1.9, 1.4] },
  { model: 'aveo', often: 26, size: [4.31, 1.43, 1.69], colour: '#eef0f0' },
  { model: 'tico', often: 10, size: [3.34, 1.25, 1.54] },
  { model: 'k5', often: 8, size: [4.91, 1.48, 1.97] },
  { model: 'tucson', often: 6, size: [4.47, 1.64, 1.85] },
  { model: 'sportage', often: 5, size: [4.44, 1.77, 1.87] },
  { model: 'landcruiser', often: 4, size: [4.95, 1.89, 2.09] },
  { model: 'v2107', often: 4, size: [4.13, 1.47, 1.57], colour: '#6e392f' },
  { model: 'eclass', often: 4, size: [4.87, 1.45, 1.95] },
  { model: 'x5', often: 3, size: [4.94, 1.78, 2.11] },
  { model: 'sprinter', often: 3, size: [6.6, 2.81, 2.39], colour: '#e4e6e6' },
  { model: 'logan', often: 3, size: [4.25, 1.75, 1.75], colour: '#7d3f39' },
  { model: 'tahoe', often: 3, size: [5.35, 1.91, 2.23] },
  { model: 'niva', often: 3, size: [3.74, 1.87, 1.77], colour: '#3d4a78' },
  { model: 'polo', often: 3, size: [4.38, 1.43, 1.78] },
  { model: 'tesla3', often: 2, size: [4.69, 1.46, 1.91] },
  { model: 'sclass', often: 2, size: [5.12, 1.47, 1.87] },
  { model: 'gclass', often: 2, size: [4.66, 1.95, 1.88] },
  { model: 'w124', often: 2, size: [4.74, 1.41, 1.72] },
  { model: 'cx5', often: 2, size: [4.55, 1.64, 1.97] },
  { model: 'mazda3', often: 2, size: [4.58, 1.48, 1.83], colour: '#17181a' },
  { model: 'duster', often: 2, size: [4.32, 1.68, 1.8] },
  { model: 'accord', often: 2, size: [4.93, 1.46, 1.96] },
  { model: 'octavia', often: 2, size: [4.66, 1.46, 1.82] },
  { model: 'passat', often: 2, size: [4.7, 1.45, 1.69] },
  { model: 'rangerover', often: 2, size: [5, 1.79, 1.93] },
  { model: 'granta', often: 2, size: [4.26, 1.5, 1.74], colour: '#8f8a86' },
  { model: 'lancer', often: 2, size: [4.57, 1.6, 1.88] },
  { model: 'uaz452', often: 2, size: [4.36, 2.06, 2.05], colour: '#49553d' },
  { model: 'v2104', often: 2, size: [4.12, 1.45, 1.56], colour: '#4d5590' },
  { model: 'teslas', often: 1, size: [4.97, 1.44, 1.97] },
  { model: 'taycan', often: 1, size: [4.96, 1.41, 1.94] },
  { model: 'bmw7', often: 1, size: [5.07, 1.43, 1.88] },
  { model: 'q7', often: 1, size: [5.05, 1.75, 2.05] },
  { model: 'a4', often: 1, size: [4.54, 1.7, 1.67], colour: '#1c2547' },
  { model: 'p911', often: 1, size: [4.52, 1.31, 1.66], colour: '#26252c' },
  { model: 'pajero', often: 1, size: [4, 1.72, 1.7], colour: '#6a2c27' },
  { model: 'evoque', often: 1, size: [4.36, 1.65, 1.84], colour: '#585355' },
  { model: 'passatb3', often: 1, size: [4.57, 1.44, 1.78] },
  { model: 'uaz469', often: 1, size: [4.03, 2.1, 1.58], colour: '#7c7d68' },
  { model: 'oka', often: 1, size: [3.2, 1.37, 1.38] },
  { model: 'mosk', often: 1, size: [4.12, 1.47, 1.35], colour: '#4d6f8e' },
];

/** Every ninth. */
export const isLorry = (i: number) => i % 9 === 4;
/** How much longer than a common car at each end, and half the width, for the car with this number. */
export function sizeFor(i: number, urgent: boolean, light = false) {
  if (isLorry(i) || urgent) return { long: 1.35, wide: 1.2 };
  const [length, , width] = carOf(i, light).size;
  return { long: Math.max(0, length / 2 - 2.3), wide: width / 2 };
}

const PAINT = ['#f4f4f2', '#f4f4f2', '#f4f4f2', '#eceeee', '#c9cdd0', '#8f9599', '#2a2d30', '#3a5a86', '#8c2f2b', '#d8d2c0'];
export const colourOf = (car: Car, number: number) => car.colour ?? PAINT[(Math.abs(Math.round(number)) * 7) % PAINT.length];

const tickets = (list: Car[]) => list.flatMap(car => Array<Car>(car.often).fill(car));
const all = tickets(CARS);
/** A phone downloads only the commonest. */
const few = tickets(CARS.slice(0, 10));
/** The car with this number: always the same one. */
export const carOf = (number: number, light = false) => {
  const from = light ? few : all;
  return from[(Math.abs(Math.round(number)) * 7919) % from.length];
};
