import type { ModelName } from './assets.ts';
import type { Own } from './models.ts';

export interface Car {
  model: ModelName;
  /** Tickets in the lottery: how many of these there are for each Porsche. */
  often: number;
  /** Length, height and width, metres. */
  size: [number, number, number];
  /** The colour it was photographed in; without it the body takes any. */
  colour?: string;
  /** The colours it is mostly bought in. */
  colours?: string[];
  /** A light copy for the middle distance. */
  far?: ModelName;
  /** Made for this city: has its own lamps in models.ts. */
  own?: Own;
}
/** White, silver, grey, black, beige and light blue; mostly white. Never 7 or 14 of them: see colourOf. */
const COBALT = ['#f4f4f2', '#b9bec2', '#f4f4f2', '#f4f4f2', '#5b6065', '#f4f4f2', '#1b1d1f', '#f4f4f2', '#f4f4f2', '#a89c8c', '#f4f4f2', '#f4f4f2', '#8fb0c6'];
/** Half of them white; black and dark blue are for those who like it solemn. */
const GENTRA = ['#f4f4f2', '#15181d', '#f4f4f2', '#aeb3b8', '#f4f4f2', '#1c2740', '#f4f4f2', '#f4f4f2', '#15181d', '#f4f4f2', '#5a4a3f', '#f4f4f2', '#1c2740'];
const ONIX = ['#f4f4f2', '#b9bec2', '#f4f4f2', '#f4f4f2', '#17181b', '#f4f4f2', '#f4f4f2', '#5b6065', '#f4f4f2', '#1f4f7d', '#f4f4f2', '#8e1424', '#f4f4f2'];
const SPARK = ['#f4f4f2', '#f4f4f2', '#3f4348', '#f4f4f2', '#f4f4f2', '#8a949c', '#f4f4f2', '#f4f4f2', '#a3121f', '#f4f4f2', '#f4f4f2', '#c3c7ca', '#f4f4f2', '#f4f4f2', '#23508f', '#f4f4f2', '#f4f4f2'];
const TRACKER = ['#f4f4f2', '#5b6065', '#f4f4f2', '#11596c', '#f4f4f2', '#1b1d1f', '#f4f4f2', '#7a1f24', '#b4b8bc', '#f4f4f2', '#5b6065', '#f4f4f2', '#27364a'];
/** Lighter and gayer than its big sister. The sandy sills of the Best go with pale colours only. */
const MATIZ = ['#f4f4f2', '#b9bcbd', '#f4f4f2', '#8fa6bd', '#f4f4f2', '#cdc3a8', '#f4f4f2', '#b9bcbd', '#f4f4f2', '#2f4f9a', '#f4f4f2', '#1f8068', '#b9bcbd', '#f4f4f2', '#5d6266', '#f4f4f2', '#8e2a2f'];
/** What drives in Tashkent, the commonest first. Cobalt, Gentra and Matiz as in the register of January 2022
 * (stat.uz: 332, 334 and 296 thousand), with fewer of the last two now; the rest by eye. A phone meets only the first ten lines. */
export const CARS: Car[] = [
  { model: 'cobalt', often: 36, size: [4.48, 1.51, 1.74], far: 'cobalt-far', own: 'cobalt', colours: COBALT },
  { model: 'gentra', often: 32, size: [4.51, 1.44, 1.73], far: 'gentra-far', own: 'gentra', colours: GENTRA },
  { model: 'nexia', often: 28, size: [4.48, 1.39, 1.66] },
  { model: 'aveo', often: 22, size: [4.31, 1.43, 1.69], colour: '#eef0f0' },
  { model: 'cobalt-ltz', often: 18, size: [4.48, 1.51, 1.74], far: 'cobalt-far', own: 'cobalt', colours: COBALT },
  { model: 'gentra-ltz', often: 18, size: [4.51, 1.44, 1.73], far: 'gentra-far', own: 'gentra', colours: GENTRA },
  { model: 'spark', often: 18, size: [3.64, 1.51, 1.6], far: 'spark-far', own: 'spark', colours: SPARK },
  { model: 'damas', often: 14, size: [3.5, 1.9, 1.4] },
  { model: 'matiz', often: 10, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matiz', colours: MATIZ },
  { model: 'tico', often: 8, size: [3.34, 1.25, 1.54] },
  { model: 'spark-ltz', often: 8, size: [3.64, 1.51, 1.6], far: 'spark-far', own: 'spark', colours: SPARK },
  { model: 'tracker', often: 7, size: [4.27, 1.63, 1.79], far: 'tracker-far', own: 'tracker', colours: TRACKER },
  { model: 'k5', often: 7, size: [4.91, 1.48, 1.97] },
  { model: 'matiz-old', often: 6, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matiz', colours: MATIZ },
  { model: 'tucson', often: 6, size: [4.47, 1.64, 1.85] },
  { model: 'cobalt-taxi', often: 6, size: [4.48, 1.51, 1.74], far: 'cobalt-taxi-far', own: 'cobalt', colour: '#f5b800' },
  { model: 'onix', often: 6, size: [4.48, 1.47, 1.73], far: 'onix-far', own: 'onix', colours: ONIX },
  { model: 'sportage', often: 5, size: [4.44, 1.77, 1.87] },
  { model: 'landcruiser', often: 4, size: [4.95, 1.89, 2.09] },
  { model: 'v2107', often: 4, size: [4.13, 1.47, 1.57], colour: '#6e392f' },
  { model: 'eclass', often: 4, size: [4.87, 1.45, 1.95] },
  { model: 'gentra-taxi', often: 4, size: [4.51, 1.44, 1.73], far: 'gentra-taxi-far', own: 'gentra', colour: '#f5b800' },
  { model: 'tracker-premier', often: 4, size: [4.27, 1.63, 1.79], far: 'tracker-far', own: 'tracker', colours: TRACKER },
  { model: 'matiz-best', often: 3, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matizBest', colours: ['#f4f4f2', '#b9bcbd', '#cdc3a8'] },
  { model: 'x5', often: 3, size: [4.94, 1.78, 2.11] },
  { model: 'sprinter', often: 3, size: [6.6, 2.81, 2.39], colour: '#e4e6e6' },
  { model: 'logan', often: 3, size: [4.25, 1.75, 1.75], colour: '#7d3f39' },
  { model: 'tahoe', often: 3, size: [5.35, 1.91, 2.23] },
  { model: 'niva', often: 3, size: [3.74, 1.87, 1.77], colour: '#3d4a78' },
  { model: 'polo', often: 3, size: [4.38, 1.43, 1.78] },
  { model: 'onix-premier', often: 3, size: [4.48, 1.47, 1.73], far: 'onix-far', own: 'onixPremier', colours: ONIX },
  { model: 'matiz-taxi', often: 2, size: [3.49, 1.48, 1.5], far: 'matiz-taxi-far', own: 'matiz', colour: '#f4f4f2' },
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
  { model: 'tracker-redline', often: 1, size: [4.27, 1.63, 1.79], far: 'tracker-redline-far', own: 'tracker', colours: TRACKER },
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

const PAINT = ['#f4f4f2', '#f4f4f2', '#f4f4f2', '#eceeee', '#c9cdd0', '#8f9599', '#2a2d30', '#3a5a86', '#8c2f2b', '#d8d2c0'];
export const colourOf = (car: Car, number: number) => {
  const list = car.colours ?? PAINT;
  return car.colour ?? list[(Math.abs(Math.round(number)) * 7) % list.length];
};

const tickets = (list: Car[]) => list.flatMap(car => Array<Car>(car.often).fill(car));
const all = tickets(CARS);
/** A phone downloads only the commonest. */
const few = tickets(CARS.slice(0, 10));
/** The car with this number: always the same one. */
export const carOf = (number: number, light = false) => {
  const from = light ? few : all;
  return from[(Math.abs(Math.round(number)) * 7919) % from.length];
};
