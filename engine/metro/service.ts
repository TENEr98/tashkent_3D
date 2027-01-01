import { addDays } from '../sky/weather.ts';
import type { Line, Stop } from './line.ts';
import { GATHER, lasts, runAt, STOP } from './timetable.ts';

// One timetable for a whole line: the train on the viaduct, the train at the platform and the clock over the tunnel all read it.
// Seconds are those of the city's day, and go on past 86 400 when a night does.

/** From when to when a line runs on a day, o'clock; more than 24 when the night goes on into the next day. */
export type Hours = (date: string) => readonly [opens: number, shuts: number];

/** Seconds from one train to the next: `rush` is what the operator promises for the busiest hours, how much longer it is at others is our guess. */
export function every(rush: number, hour: number) {
  const h = ((hour % 24) + 24) % 24;
  return rush * ((h >= 7 && h < 10) || (h >= 17 && h < 20) ? 1 : h >= 7 && h < 22 ? 1.5 : 2);
}
/**
 * The stretch in which a line works now, or the next one, in seconds of the day `date`. After midnight it may still be that of the day before,
 * and a city left running overnight counts its hours on past 24.
 */
export function spanAt(hours: Hours, date: string, hour: number): [from: number, to: number] {
  const days = [-1, 0, 1, 2].map(day => hours(addDays(date, day)).map(h => (h + day * 24) * 3600) as [number, number]), now = hour * 3600;
  return days.find(([from, to]) => now >= from && now < to) ?? days.find(([from]) => from > now)!;
}
export const isOpen = (hours: Hours, date: string, hour: number) => spanAt(hours, date, hour)[0] <= hour * 3600;

/** How a hall sees its trains: seconds between them, what to add to the clock for trainAt() on each track, and from when to when one may stand there. */
export interface Times { cycle: number; late: number[]; from: number[]; until: number[] }

export class LineTimes {
  readonly line: Line;
  /** By way: stops in the order of the trains, and seconds from the time a train stands at the first of them until it stands at each. */
  private runs: Record<1 | -1, { stops: Stop[]; due: number[]; all: number }>;
  constructor(line: Line) {
    this.line = line;
    const run = (stops: Stop[]) => {
      let t = 0;
      const due = stops.map((stop, i) => (t += i ? STOP + lasts(Math.abs(stop.s - stops[i - 1].s)) : 0));
      return { stops, due, all: t + STOP };
    };
    this.runs = { [1]: run(line.stops), [-1]: run([...line.stops].reverse()) };
  }
  /** `span`: seconds of the day between which the line works; the last train has come to its end before that. */
  times(stop: Stop, ways: number[], cycle: number, [from, to]: readonly [number, number] = [-Infinity, Infinity]): Times {
    const seen = ways.map(way => { const { stops, due, all } = this.runs[way > 0 ? 1 : -1]; return { due: due[stops.indexOf(stop)], all, shift: way > 0 ? 0 : cycle / 2 }; });
    return { cycle, late: seen.map(s => GATHER - s.due - s.shift), from: seen.map(s => from + s.due), until: seen.map(s => to - s.all + s.due) };
  }
  /** Every train of the line at a moment: metres from its start to the front of the train, and which way it goes. */
  trains(clock: number, cycle: number, [from, to]: readonly [number, number] = [-Infinity, Infinity]) {
    const found: { s: number; way: 1 | -1 }[] = [];
    for (const way of [1, -1] as const) {
      const { stops, due, all } = this.runs[way], last = stops.length - 1, since = clock - (way > 0 ? 0 : cycle / 2);
      for (let t = ((since % cycle) + cycle) % cycle; t < all; t += cycle) {
        if (clock - t < from || clock - t + all > to) continue;
        let i = last;
        while (due[i] > t) i--;
        const gone = t - due[i] - STOP;
        found.push({ way, s: stops[i].s + (i < last ? way * runAt(Math.abs(stops[i + 1].s - stops[i].s), gone).s : 0) });
      }
    }
    return found;
  }
}
