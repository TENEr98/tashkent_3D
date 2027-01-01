// The overview of the city, big houses and main roads, cut into regions of sixteen squares: whoever opens the city gets what is around at once
// and not all of its eight hundred square kilometres, and a phone never holds more than it can see through the haze.
import { CELL, type Cell, type Mark } from '../types.ts';

/** Squares along the side of a region. */
export const SIDE = 4;
export interface Region { cells: Record<string, Cell>; /** Lane lines, by square. */ marks: Record<string, Mark[]> }

/** The region a square lies in, both by their names. */
export const regionOf = (key: string) => key.split('_').map(v => Math.floor(Number(v) / SIDE)).join('_');
/** Metres from a place to the nearest edge of a region, 0 inside. */
export function regionAway(name: string, x: number, z: number) {
  const [a, b] = name.split('_').map(v => Number(v) * SIDE * CELL), long = SIDE * CELL;
  return Math.hypot(Math.max(a - x, 0, x - a - long), Math.max(b - z, 0, z - b - long));
}
/** The regions that touch a square or its neighbours: what grows and shines there depends on the main roads around. */
export const regionsAbout = (key: string) => {
  const [a, b] = key.split('_').map(Number);
  return [...new Set([-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => regionOf(`${a + i}_${b + j}`))))];
};
/** Cuts the overview up. Done once, when the data of the city are made. */
export function cut(overview: Record<string, Cell>, marks: Record<string, Mark[]>) {
  const regions = new Map<string, Region>(), at = (key: string) => { const name = regionOf(key); return regions.get(name) ?? regions.set(name, { cells: {}, marks: {} }).get(name)!; };
  for (const [key, cell] of Object.entries(overview)) at(key).cells[key] = Object.fromEntries(Object.entries(cell).filter(([, list]) => !Array.isArray(list) || list.length)) as unknown as Cell;
  for (const [key, list] of Object.entries(marks)) if (list.length) at(key).marks[key] = list;
  return regions;
}
