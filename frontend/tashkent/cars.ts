import type { Livery } from '../../engine/models/bus.ts';
import type { Car } from '../../engine/traffic/cars.ts';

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
  { model: 'cobalt', often: 36, size: [4.48, 1.51, 1.74], far: 'cobalt-far', own: 'cobalt', colours: COBALT, since: 2012, top: 169, brisk: 11.7 },
  { model: 'gentra', often: 32, size: [4.51, 1.44, 1.73], far: 'gentra-far', own: 'gentra', colours: GENTRA, since: 2013, top: 180, brisk: 11.9 },
  { model: 'nexia', often: 28, size: [4.48, 1.39, 1.66], lamps: [[0.29, 0.6, 0.35, 0.715, 0.72, 0.715, 0.745, 0.6], [0.395, 0.66, 0.52, 0.885, 0.775, 0.88, 0.81, 0.66]], since: 1996, once: 40, top: 175, brisk: 12.5 },
  { model: 'aveo', often: 22, size: [4.31, 1.43, 1.69], lamps: [[0.49, 0.615, 0.52, 0.745, 0.78, 0.755, 0.82, 0.62], [0.52, 0.73, 0.63, 1, 0.73, 1, 0.8, 0.73]], colour: '#eef0f0', since: 2016 },
  { model: 'cobalt-ltz', often: 18, size: [4.48, 1.51, 1.74], far: 'cobalt-far', own: 'cobalt', colours: COBALT, since: 2012 },
  { model: 'gentra-ltz', often: 18, size: [4.51, 1.44, 1.73], far: 'gentra-far', own: 'gentra', colours: GENTRA, since: 2013 },
  { model: 'spark', often: 18, size: [3.64, 1.51, 1.6], far: 'spark-far', own: 'spark', colours: SPARK, since: 2013, top: 161, brisk: 12.4 },
  { model: 'damas', often: 14, size: [3.5, 1.9, 1.4], lamps: [[0.33, 0.83, 0.3, 0.95, 0.68, 0.97, 0.68, 0.83], [0.59, 0.75, 0.59, 1.03, 0.69, 1.03, 0.69, 0.75]], since: 1996, once: 20, top: 115, brisk: 24.5 },
  { model: 'matiz', often: 10, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matiz', colours: MATIZ, since: 2001, once: 40, top: 144, brisk: 17 },
  { model: 'tico', often: 8, size: [3.34, 1.25, 1.54], lamps: [[0.38, 0.505, 0.4, 0.625, 0.6, 0.625, 0.625, 0.505], [0.56, 0.46, 0.565, 0.665, 0.645, 0.665, 0.655, 0.46]], since: 1996, once: 30, top: 143, brisk: 17 },
  { model: 'spark-ltz', often: 8, size: [3.64, 1.51, 1.6], far: 'spark-far', own: 'spark', colours: SPARK, since: 2013 },
  { model: 'tracker', often: 7, size: [4.27, 1.63, 1.79], far: 'tracker-far', own: 'tracker', colours: TRACKER, since: 2022, top: 180, brisk: 11 },
  { model: 'k5', often: 7, size: [4.91, 1.48, 1.97], lamps: [[0.57, 0.625, 0.57, 0.69, 0.88, 0.775, 0.9, 0.67], [0.3, 0.935, 0.3, 0.985, 0.79, 0.98, 0.81, 0.84]], since: 2020, top: 210, brisk: 8.6 },
  { model: 'matiz-old', often: 6, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matiz', colours: MATIZ, since: 2001 },
  { model: 'tucson', often: 6, size: [4.47, 1.64, 1.85], lamps: [[0.52, 0.8, 0.46, 0.89, 0.83, 1, 0.82, 0.85], [0.36, 1.08, 0.35, 1.15, 0.78, 1.17, 0.82, 1.01]], since: 2015 },
  { model: 'cobalt-taxi', often: 6, size: [4.48, 1.51, 1.74], far: 'cobalt-taxi-far', own: 'cobalt', colour: '#f5b800', since: 2012 },
  { model: 'onix', often: 6, size: [4.48, 1.47, 1.73], far: 'onix-far', own: 'onix', colours: ONIX, since: 2022, top: 187, brisk: 10.4 },
  { model: 'sportage', often: 5, size: [4.44, 1.77, 1.87], lamps: [[0.43, 0.745, 0.46, 0.87, 0.71, 0.97, 0.69, 0.83], [0.46, 1.05, 0.42, 1.18, 0.79, 1.19, 0.78, 1.05]], since: 2011 },
  { model: 'landcruiser', often: 4, size: [4.95, 1.89, 2.09], lamps: [[0.55, 0.895, 0.51, 1.075, 0.88, 1.08, 0.9, 0.94], [0.51, 1.07, 0.56, 1.225, 0.89, 1.235, 0.92, 1.01]], since: 2008 },
  { model: 'v2107', often: 4, size: [4.13, 1.47, 1.57], lamps: [[0.37, 0.625, 0.37, 0.785, 0.72, 0.785, 0.72, 0.625], [0.32, 0.605, 0.32, 0.725, 0.675, 0.725, 0.68, 0.605]], colour: '#6e392f', once: 36, top: 150, brisk: 17 },
  { model: 'eclass', often: 4, size: [4.87, 1.45, 1.95], lamps: [[0.49, 0.565, 0.53, 0.67, 0.82, 0.79, 0.865, 0.66], [0.45, 0.745, 0.54, 0.89, 0.83, 0.92, 0.845, 0.745]], since: 2009 },
  { model: 'gentra-taxi', often: 4, size: [4.51, 1.44, 1.73], far: 'gentra-taxi-far', own: 'gentra', colour: '#f5b800', since: 2013 },
  { model: 'tracker-premier', often: 4, size: [4.27, 1.63, 1.79], far: 'tracker-far', own: 'tracker', colours: TRACKER, since: 2022 },
  { model: 'matiz-best', often: 3, size: [3.49, 1.48, 1.5], far: 'matiz-far', own: 'matizBest', colours: ['#f4f4f2', '#b9bcbd', '#cdc3a8'], since: 2005 },
  { model: 'x5', often: 3, size: [4.94, 1.78, 2.11], lamps: [[0.56, 0.775, 0.5, 0.875, 0.9, 0.95, 0.92, 0.79], [0.4, 1.09, 0.42, 1.15, 0.72, 1.2, 0.74, 1.04]], since: 2020 },
  { model: 'sprinter', often: 3, size: [6.6, 2.81, 2.39], lamps: [[0.64, 0.91, 0.74, 1.12, 0.97, 1.21, 0.95, 0.94], [0.87, 0.87, 0.87, 1.42, 1.02, 1.43, 1.04, 0.87]], colour: '#e4e6e6', since: 2006 },
  { model: 'logan', often: 3, size: [4.25, 1.75, 1.75], lamps: [[0.43, 0.63, 0.52, 0.79, 0.73, 0.8, 0.765, 0.67], [0.55, 0.695, 0.6, 1.04, 0.7, 1.045, 0.75, 0.695]], colour: '#7d3f39', since: 2004 },
  { model: 'tahoe', often: 3, size: [5.35, 1.91, 2.23], lamps: [[0.6, 1.04, 0.6, 1.14, 0.92, 1.15, 0.93, 1.05], [0.76, 0.98, 0.76, 1.36, 0.87, 1.36, 0.93, 0.98]], since: 2021 },
  { model: 'niva', often: 3, size: [3.74, 1.87, 1.77], lamps: [[0.628, 0.805, 0.095], [0.69, 0.61, 0.7, 0.86, 0.84, 0.86, 0.85, 0.61], [0.48, 0.995, 0.48, 1.045, 0.71, 1.045, 0.71, 0.995]], colour: '#3d4a78', once: 8 },
  { model: 'polo', often: 3, size: [4.38, 1.43, 1.78], lamps: [[0.42, 0.65, 0.41, 0.75, 0.76, 0.795, 0.76, 0.655], [0.52, 0.68, 0.59, 0.89, 0.7, 0.895, 0.77, 0.67]], since: 2010 },
  { model: 'onix-premier', often: 3, size: [4.48, 1.47, 1.73], far: 'onix-far', own: 'onixPremier', colours: ONIX, since: 2022 },
  { model: 'matiz-taxi', often: 2, size: [3.49, 1.48, 1.5], far: 'matiz-taxi-far', own: 'matiz', colour: '#f4f4f2', since: 2001 },
  { model: 'tesla3', often: 2, size: [4.69, 1.46, 1.91], lamps: [[0.5, 0.69, 0.49, 0.72, 0.77, 0.87, 0.8, 0.73], [0.42, 0.87, 0.5, 0.98, 0.82, 0.99, 0.825, 0.845]], since: 2018 },
  { model: 'sclass', often: 2, size: [5.12, 1.47, 1.87], lamps: [[0.54, 0.605, 0.54, 0.76, 0.83, 0.81, 0.85, 0.66], [0.54, 0.7, 0.67, 0.955, 0.78, 0.96, 0.81, 0.73]], since: 2013 },
  { model: 'gclass', often: 2, size: [4.66, 1.95, 1.88], lamps: [[0.632, 0.875, 0.095], [0.56, 0.65, 0.56, 0.74, 0.81, 0.74, 0.81, 0.65]], since: 1992, top: 210, brisk: 5.9 },
  { model: 'w124', often: 2, size: [4.74, 1.41, 1.72], lamps: [[0.37, 0.59, 0.42, 0.745, 0.75, 0.75, 0.79, 0.6], [0.41, 0.65, 0.51, 0.815, 0.73, 0.815, 0.765, 0.65]], since: 1992 },
  { model: 'cx5', often: 2, size: [4.55, 1.64, 1.97], lamps: [[0.52, 0.735, 0.53, 0.81, 0.84, 0.915, 0.83, 0.78], [0.56, 0.99, 0.49, 1.07, 0.8, 1.14, 0.82, 1]], since: 2012 },
  { model: 'mazda3', often: 2, size: [4.58, 1.48, 1.83], lamps: [[0.53, 0.72, 0.56, 0.775, 0.8, 0.835, 0.78, 0.73], [0.33, 0.92, 0.3, 0.975, 0.78, 0.99, 0.8, 0.89]], colour: '#17181a', since: 2009 },
  { model: 'duster', often: 2, size: [4.32, 1.68, 1.8], lamps: [[0.42, 0.74, 0.46, 0.915, 0.71, 0.92, 0.72, 0.8], [0.61, 0.89, 0.61, 1.18, 0.7, 1.18, 0.735, 0.89]], since: 2011 },
  { model: 'accord', often: 2, size: [4.93, 1.46, 1.96], lamps: [[0.51, 0.625, 0.53, 0.73, 0.83, 0.81, 0.85, 0.69], [0.32, 0.87, 0.32, 0.935, 0.8, 0.94, 0.81, 0.785]], since: 2008 },
  { model: 'octavia', often: 2, size: [4.66, 1.46, 1.82], lamps: [[0.44, 0.61, 0.47, 0.755, 0.78, 0.76, 0.79, 0.64], [0.51, 0.745, 0.565, 0.95, 0.755, 0.935, 0.77, 0.73]], since: 2013 },
  { model: 'passat', often: 2, size: [4.7, 1.45, 1.69], lamps: [[0.47, 0.635, 0.48, 0.725, 0.73, 0.73, 0.77, 0.64], [0.53, 0.69, 0.56, 0.97, 0.67, 0.955, 0.745, 0.685]], since: 2000 },
  { model: 'rangerover', often: 2, size: [5, 1.79, 1.93], lamps: [[0.51, 0.845, 0.49, 0.99, 0.86, 1, 0.85, 0.85], [0.67, 0.79, 0.68, 1.09, 0.8, 1.09, 0.86, 0.8]], since: 2013 },
  { model: 'granta', often: 2, size: [4.26, 1.5, 1.74], lamps: [[0.44, 0.65, 0.46, 0.8, 0.71, 0.82, 0.73, 0.68], [0.47, 0.78, 0.48, 1, 0.62, 1.01, 0.68, 0.77]], colour: '#8f8a86', since: 2011 },
  { model: 'lancer', often: 2, size: [4.57, 1.6, 1.88], lamps: [[0.45, 0.67, 0.49, 0.74, 0.82, 0.77, 0.82, 0.645], [0.37, 0.9, 0.42, 0.99, 0.76, 1.02, 0.75, 0.9]], since: 2007 },
  { model: 'uaz452', often: 2, size: [4.36, 2.06, 2.05], lamps: [[0.532, 1.005, 0.095], [0.8, 0.88, 0.8, 1.09, 0.885, 1.09, 0.885, 0.88], [0.65, 0.79, 0.05]], colour: '#49553d', once: 10 },
  { model: 'v2104', often: 2, size: [4.12, 1.45, 1.56], lamps: [[0.36, 0.63, 0.36, 0.79, 0.7, 0.79, 0.7, 0.63], [0.52, 0.665, 0.52, 0.89, 0.69, 0.89, 0.695, 0.665]], colour: '#4d5590', once: 14 },
  { model: 'tracker-redline', often: 1, size: [4.27, 1.63, 1.79], far: 'tracker-redline-far', own: 'tracker', colours: TRACKER, since: 2022 },
  { model: 'teslas', often: 1, size: [4.97, 1.44, 1.97], lamps: [[0.52, 0.655, 0.52, 0.69, 0.84, 0.8, 0.83, 0.68], [0.42, 0.835, 0.5, 0.92, 0.8, 0.955, 0.835, 0.84]], since: 2013 },
  { model: 'taycan', often: 1, size: [4.96, 1.41, 1.94], lamps: [[0.62, 0.68, 0.66, 0.76, 0.88, 0.75, 0.87, 0.65], [0.1, 0.85, 0.1, 0.89, 0.8, 0.89, 0.83, 0.84]], since: 2020 },
  { model: 'bmw7', often: 1, size: [5.07, 1.43, 1.88], lamps: [[0.46, 0.61, 0.5, 0.71, 0.8, 0.76, 0.84, 0.66], [0.37, 0.74, 0.43, 0.85, 0.78, 0.925, 0.79, 0.745]], since: 2009 },
  { model: 'q7', often: 1, size: [5.05, 1.75, 2.05], lamps: [[0.48, 0.835, 0.44, 0.955, 0.89, 0.985, 0.87, 0.85], [0.46, 0.985, 0.39, 1.1, 0.85, 1.12, 0.86, 0.985]], since: 2015 },
  { model: 'a4', often: 1, size: [4.54, 1.7, 1.67], lamps: [[0.41, 0.585, 0.43, 0.695, 0.74, 0.7, 0.79, 0.59], [0.59, 0.67, 0.6, 0.935, 0.7, 0.94, 0.75, 0.67]], colour: '#1c2547', since: 2000 },
  { model: 'p911', often: 1, size: [4.52, 1.31, 1.66], lamps: [[0.585, 0.67, 0.585, 0.85, 0.68, 0.87, 0.735, 0.68], [0.02, 0.8, 0.02, 0.825, 0.74, 0.825, 0.76, 0.765]], colour: '#26252c', since: 2020 },
  { model: 'pajero', often: 1, size: [4, 1.72, 1.7], lamps: [[0.43, 0.775, 0.43, 0.93, 0.74, 0.94, 0.74, 0.8], [0.65, 0.74, 0.65, 1.06, 0.75, 1.06, 0.765, 0.74]], colour: '#6a2c27', since: 1999 },
  { model: 'evoque', often: 1, size: [4.36, 1.65, 1.84], lamps: [[0.6, 0.93, 0.6, 0.965, 0.91, 1.06, 0.9, 0.95], [0.59, 1, 0.59, 1.12, 0.8, 1.12, 0.81, 1]], colour: '#585355', since: 2011 },
  { model: 'passatb3', often: 1, size: [4.57, 1.44, 1.78], lamps: [[0.33, 0.6, 0.33, 0.71, 0.67, 0.71, 0.67, 0.6], [0.42, 0.735, 0.42, 0.805, 0.74, 0.855, 0.755, 0.735], [0.68, 0.585, 0.68, 0.71, 0.73, 0.71, 0.73, 0.585]], since: 1992 },
  { model: 'uaz469', often: 1, size: [4.03, 2.1, 1.58], lamps: [[0.58, 0.93, 0.07], [0.595, 0.75, 0.595, 0.96, 0.7, 0.96, 0.7, 0.75]], colour: '#7c7d68', once: 6 },
  { model: 'oka', often: 1, size: [3.2, 1.37, 1.38], lamps: [[0.38, 0.6, 0.38, 0.7, 0.59, 0.7, 0.585, 0.6], [0.537, 0.6, 0.542, 0.82, 0.622, 0.82, 0.642, 0.6]], since: 1988, once: 4 },
  { model: 'mosk', often: 1, size: [4.12, 1.47, 1.35], lamps: [[0.53, 0.72, 0.075], [0.38, 0.665, 0.38, 0.735, 0.64, 0.735, 0.64, 0.665]], colour: '#4d6f8e', once: 24 },
  // Nobody meets this one by lot: buses keep to their routes. A visitor may drive it.
  { model: 'bus', often: 0, size: [12.17, 3.3, 2.55], colour: '#868d93', lamps: [[0.68, 0.58, 0.68, 0.765, 0.99, 0.765, 0.99, 0.58], [1.07, 0.56, 1.07, 1.1, 1.19, 1.1, 1.19, 0.56], [0.85, 0.58, 0.85, 0.655, 0.99, 0.655, 0.99, 0.58]], top: 80, brisk: 34, since: 2022 },
];

/**
 * The electric Yutong ZK6126BEVG: with 524 of them the commonest bus of the city (tashtrans.uz/podvizhnoj-sostav-tashkentskix-avtoparkov, gazeta.uz/ru/2025/10/14/buses).
 * A silver frame, black sides, a green line under the roof and a green sign on the sides; blue seats, some of them red. Colours by eye from photographs.
 */
export const BUSES: Livery = { frame: '#73777a', panel: '#0b0d10', line: '#2fae4e', seats: ['#1f5aa8', '#9c2a33'], floor: '#3b4a55', rails: '#d9b53a', board: '#ff8c28' };
