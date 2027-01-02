import { cityNow } from '../sky/sun.ts';
import { city } from '../city.ts';
import type { ModelName } from '../models/assets.ts';
import type { Own } from '../models/models.ts';
import type { Glass } from './lamps.ts';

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
  /** Where the lamps of any other are: a headlight, a tail lamp and, when it stands apart from the headlight, the indicator. */
  lamps?: [Glass, Glass, Glass?];
  /** First year it could be met here; without one, before 1985. Give or take a year for the imported. */
  since?: number;
  /** Tickets back in 1985, for those that have grown rare. */
  once?: number;
  /** Kilometres an hour at most, and seconds from standing to a hundred, for those a visitor may drive. */
  top?: number;
  brisk?: number;
}
/** Every ninth. */
export const isLorry = (i: number) => i % 9 === 4;
/** Couriers on scooters: every seventeenth. */
export const isCourier = (i: number) => i % 17 === 5 && !isLorry(i) && i % 13 !== 6;
/** Their boxes, in colours one sees in the city; no firm is named. */
export const BOXES = ['#f0c419', '#f0c419', '#6a3aa2', '#2c9c55', '#1fa8a0'];
/** How much longer than a common car at each end, and half the width, for the car with this number. */
export function sizeFor(i: number, urgent: boolean, light = false) {
  if (isLorry(i) || urgent) return { long: 1.35, wide: 1.2 };
  if (isCourier(i)) return { long: -1.32, wide: 0.4 };
  const [length, , width] = carOf(i, light).size;
  return { long: Math.max(0, length / 2 - 2.3), wide: width / 2 };
}

const PAINT = ['#f4f4f2', '#f4f4f2', '#f4f4f2', '#eceeee', '#c9cdd0', '#8f9599', '#2a2d30', '#3a5a86', '#8c2f2b', '#d8d2c0'];
export const colourOf = (car: Car, number: number) => {
  const list = car.colours ?? PAINT;
  return car.colour ?? list[(Math.abs(Math.round(number)) * 7) % list.length];
};

/** What drives in a city that says nothing of its cars. */
const PLAIN: Car[] = [{ model: 'nexia', often: 3, size: [4.48, 1.39, 1.66] }, { model: 'octavia', often: 2, size: [4.66, 1.46, 1.82] }, { model: 'sportage', often: 1, size: [4.44, 1.77, 1.87] }];
/** The slider of history ends here: its last step is today. */
const PRESENT = 2016;
/** The cars of a past year: what came later is not there yet, and what has grown rare is still common. */
const carsOf = (year: number) => {
  const today = Number(cityNow().date.slice(0, 4));
  const back = (today - year) / (today - 1985);
  return (city.cars ?? PLAIN).filter(({ since = 0 }) => since <= year)
    .map(car => ({ ...car, often: Math.round(car.often + ((car.once ?? car.often) - car.often) * back) }))
    .sort((a, b) => b.often - a.often);
};
/** What is known of this kind of car, if it drives here. */
export const carNamed = (model: string) => (city.cars ?? PLAIN).find(car => car.model === model);
const tickets = (list: Car[]) => list.flatMap(car => Array<Car>(car.often).fill(car));
/** A phone downloads only the commonest. */
const draw = (list: Car[]) => ({ all: tickets(list), few: tickets(list.slice(0, 10)) });
let past: number | null = null;
let lots: ReturnType<typeof draw> | null = null;
/** From now on the streets are those of `year`; null is today. */
export const driveIn = (year: number | null) => { [past, lots] = [year, null]; };
/** The car with this number: always the same one. */
export const carOf = (number: number, light = false) => {
  lots ??= draw(past === null || past >= PRESENT ? city.cars ?? PLAIN : carsOf(past));
  const from = light ? lots.few : lots.all;
  return from[(Math.abs(Math.round(number)) * 7919) % from.length];
};
