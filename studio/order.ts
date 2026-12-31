// What to take a picture of, and when.
import { parseArgs } from 'node:util';
import type { Weather } from '../engine/sky/weather.ts';

/** One shape for the command line and, later, for files with scenes. */
export interface Order {
  /** x and z of a place, or a view as in the address of the site: x, z, then the camera x, y, z. Metres from the middle of the city. */
  at: number[];
  /** Millimetres, as of a full-frame camera; without it the city is seen as visitors see it. */
  lens?: number;
  /** 2026-06-15 */
  date: string;
  /** O'clock: 21.5 is half past nine in the evening. */
  hour: number;
  /** Never asked of the internet; null is a clear day. */
  weather: Weather | null;
  /** The city as it stood by the end of this year. */
  year?: number;
  /** Seconds the streets live before the picture. */
  after: number;
  /** Points across and down. */
  size: [width: number, height: number];
  /** Where to put the picture; .png or .jpg. */
  out?: string;
}

export const HELP = `npm run shoot -- <место> [--time 21:30] [--date 2026-01-15] [--weather '{"rain":2,"cloud":90}'] [--year 1985]
                          [--lens 50] [--after 5] [--size 1400x900] [--out вечер.jpg] [--town]

Место это пара чисел x,z в метрах от сквера Амира Темура (x на восток, z на юг), снимок сверху:  npm run shoot -- -3613,-1646
или пять чисел вида из адреса сайта после #:  npm run shoot -- 330,-760,372,2,-742`;

/** Calm and clear, so that an order names only what is different. */
const CLEAR: Weather = { temperature: 20, cloud: 0, rain: 0, snow: 0, snowDepth: 0, wind: 6, windFrom: 90, pm25: null, aqi: null };
const PLACE = /^-?\d[\d.]*(,-?\d[\d.]*)+$/;

/** Reads the command line. Whatever is wrong with it is said in Russian. */
export function read(args: string[]): { order: Order; town: boolean } {
  const wrong = (what: string) => new Error(`${what}\n\n${HELP}`);
  // Many places begin with a minus, which would be taken for an option.
  const places = args.map(a => a.replace(/\s/g, '')).filter(a => PLACE.test(a));
  const text = { type: 'string' } as const;
  const { values, positionals } = (() => {
    try {
      return parseArgs({ args: args.filter(a => !PLACE.test(a.replace(/\s/g, ''))), allowPositionals: true, options: { time: text, date: text, weather: text, year: text, lens: text, after: text, size: text, out: text, town: { type: 'boolean' } } });
    } catch (error) {
      throw wrong(`Не понял: ${args.find(a => a.startsWith('--') && (error as Error).message.includes(a.split('=')[0])) ?? args.join(' ')}`);
    }
  })();
  const number = (name: 'year' | 'lens' | 'after', low: number, high: number) => {
    if (values[name] === undefined) return undefined;
    const value = Number(values[name]);
    if (!(value >= low && value <= high)) throw wrong(`--${name} это число от ${low} до ${high}`);
    return value;
  };
  if (positionals.length) throw wrong(`«${positionals.join(' ')}»: место пока задаётся только числами, слова появятся в задаче #379`);
  if (places.length !== 1) throw wrong(places.length ? 'Место нужно одно' : 'Какое место снять?');
  const at = places[0].split(',').map(Number);
  if (![2, 5].includes(at.length) || !at.every(Number.isFinite)) throw wrong(`${places[0]}: нужно два числа или пять`);
  const time = (values.time ?? '13').match(/^(\d{1,2})(?::([0-5]\d)|(\.\d+))?$/);
  const hour = time ? Number(time[1]) + Number(time[2] ?? 0) / 60 + Number(time[3] ?? 0) : NaN;
  if (!(hour < 24)) throw wrong('--time это часы, например 21:30');
  const date = values.date ?? '2026-06-15';
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) !== date) throw wrong('--date это день, например 2026-01-15');
  const size = (values.size ?? '1400x900').split('x').map(Number) as [number, number];
  if (size.length !== 2 || !size.every(v => v >= 16 && v <= 4096)) throw wrong('--size это ширина и высота, например 1400x900, не больше 4096');
  if (values.out && !/\.(jpe?g|png)$/.test(values.out)) throw wrong('--out это файл .jpg или .png');
  let weather: Weather | null = null;
  if (values.weather) try {
    weather = { ...CLEAR, ...JSON.parse(values.weather) };
  } catch {
    throw wrong(`--weather пока числами: '{"rain":2,"cloud":90}'. Слова появятся в задаче #382`);
  }
  const strange = Object.entries(weather ?? {}).find(([key, value]) => !(key in CLEAR) || (value !== null && typeof value !== 'number'));
  if (strange) throw wrong(`--weather: не понял ${strange[0]}, есть ${Object.keys(CLEAR).join(', ')}`);
  return { order: { at, lens: number('lens', 10, 1000), date, hour, weather, year: number('year', 1985, 2100), after: number('after', 0, 600) ?? 5, size, out: values.out }, town: !!values.town };
}
