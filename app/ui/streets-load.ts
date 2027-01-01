// The cells around a trip and the traffic lights of the city, read into Streets. Cells that the city does not have are skipped.
import { CELL, cellKey } from '../../engine/types.ts';
import { Streets, type CellRoad } from '../../engine/traffic/streets.ts';

const base = import.meta.env.BASE_URL;
let lights: Promise<number[]> | null = null;
const signals = () => (lights ??= fetch(`${base}city/transport.json`).then(r => r.json()).then(t => t.signals as number[]));

/** A margin round the trip, metres: a way may leave the straight line. */
const MARGIN = 400;

export async function loadStreets(points: { x: number; z: number }[]): Promise<Streets> {
  const [x0, x1] = [Math.min(...points.map(p => p.x)) - MARGIN, Math.max(...points.map(p => p.x)) + MARGIN];
  const [z0, z1] = [Math.min(...points.map(p => p.z)) - MARGIN, Math.max(...points.map(p => p.z)) + MARGIN];
  const keys: [number, number][] = [];
  for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) keys.push([cx, cz]);
  const streets = new Streets();
  await Promise.all(keys.map(async ([cx, cz]) => {
    const res = await fetch(`${base}city/${cellKey(cx * CELL, cz * CELL)}.json`);
    if (!res.ok) return;
    const cell = await res.json();
    streets.add(cell.roads as CellRoad[], cx * CELL, cz * CELL);
  }));
  streets.signals(await signals());
  return streets;
}
