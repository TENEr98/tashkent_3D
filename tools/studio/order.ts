// What to take a picture of, and when.
import { parseArgs } from 'node:util';
import type { Weather } from '../../engine/sky/weather.ts';
import { reads, SIDE_WORDS, sideOf, WORDS } from './angles.ts';

/** One shape for the command line and, later, for files with scenes. */
export interface Order {
  /** A name, an address or a station; or metres from the middle of the city: x and z of a place, or a view as in the address of the site, x, z, then the camera x, y, z. */
  at: string | number[];
  /** How to show it, in the words of angles.ts, and from which side. */
  view?: string;
  side?: string;
  /** A sheet of eight drafts from all sides instead of one picture. */
  around?: boolean;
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
  /** A name among the drafts, or a file with its folder; .jpg unless it says .png. */
  out?: string;
}

export const HELP = `npm run shoot -- <место> [--view улица] [--side сзади] [--around] [--time 21:30] [--date 2026-01-15]
                          [--weather '{"rain":2,"cloud":90}'] [--year 1985] [--lens 50] [--format 9:16] [--size 1400x900]
                          [--after 5] [--out вечер-чорсу] [--town]
npm run shoot -- again вечер-чорсу    то же самое после правки: было, стало и карта отличий

Место: Чорсу, "Амира Темура 15", "станция Космонавтов", ссылка из браузера или метры от сквера Амира Темура -3613,-1646 (x на восток, z на юг)
--view:   ${WORDS}, или номер с листа --around
--side:   ${SIDE_WORDS}`;

/** Points of the picture for the shapes it is shown in: a screen, a phone, a square. */
const FORMATS: Record<string, [number, number]> = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };

/** Calm and clear, so that an order names only what is different. */
const CLEAR: Weather = { temperature: 20, cloud: 0, rain: 0, snow: 0, snowDepth: 0, wind: 6, windFrom: 90, pm25: null, aqi: null };
const PLACE = /^-?\d[\d.]*(,-?\d[\d.]*)+$/;
/** "Поделиться видом" on the site gives the address with the view after the #. Some programs write commas in their own way. */
const viewOf = (link: string) => { const view = link.replace(/%2c/gi, ',').split('#')[1] ?? ''; return PLACE.test(view) && view.split(',').length === 5 ? view : null; };

/** Reads the command line. Whatever is wrong with it is said in Russian. */
export function read(args: string[]): { order: Order; town: boolean } {
  const wrong = (what: string) => new Error(`${what}\n\n${HELP}`);
  const blind = args.find(a => /^https?:/.test(a) && !viewOf(a));
  if (blind) throw wrong(`${blind}: в ссылке нет вида. На сайте нажмите «Поделиться видом», тогда после # будет пять чисел`);
  args = args.map(a => (/^https?:/.test(a) ? viewOf(a)! : a));
  // Many places begin with a minus, which would be taken for an option.
  const places = args.map(a => a.replace(/\s/g, '')).filter(a => PLACE.test(a));
  const text = { type: 'string' } as const;
  const { values, positionals } = (() => {
    try {
      return parseArgs({ args: args.filter(a => !PLACE.test(a.replace(/\s/g, ''))), allowPositionals: true, options: { view: text, side: text, around: { type: 'boolean' }, time: text, date: text, weather: text, year: text, lens: text, after: text, size: text, format: text, out: text, town: { type: 'boolean' } } });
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
  // Without quotes a name comes in pieces.
  const words = positionals.join(' ').trim();
  if (places.length + (words ? 1 : 0) !== 1) throw wrong(places.length ? 'Место нужно одно' : 'Какое место снять?');
  const at = words || places[0].split(',').map(Number);
  if (typeof at !== 'string' && (![2, 5].includes(at.length) || !at.every(Number.isFinite))) throw wrong(`${places[0]}: нужно два числа или пять`);
  if (values.town && typeof at === 'string') throw wrong('--town: в городке нет названий, место задаётся числами');
  if (values.view !== undefined && !reads(values.view)) throw wrong(`--view: не понял «${values.view}», есть ${WORDS}`);
  if (values.around && !reads(`${values.view ?? ''} 1`)) throw wrong(`--around: лист бывает из видов общий, сверху, улица, крупно и снизу, а не «${values.view}»`);
  // Without a front to turn to it is found out later: that depends on the place.
  if (values.side !== undefined && sideOf(values.side, 0) === null) throw wrong(`--side: не понял «${values.side}», есть ${SIDE_WORDS}`);
  const time = (values.time ?? '13').match(/^(\d{1,2})(?::([0-5]\d)|(\.\d+))?$/);
  const hour = time ? Number(time[1]) + Number(time[2] ?? 0) / 60 + Number(time[3] ?? 0) : NaN;
  if (!(hour < 24)) throw wrong('--time это часы, например 21:30');
  const date = values.date ?? '2026-06-15';
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) !== date) throw wrong('--date это день, например 2026-01-15');
  if (values.format !== undefined && (!FORMATS[values.format] || values.size !== undefined)) throw wrong(values.size ? '--format и --size вместе не нужны' : `--format это ${Object.keys(FORMATS).join(', ')}`);
  const size = FORMATS[values.format ?? ''] ?? ((values.size ?? '1400x900').split('x').map(Number) as [number, number]);
  if (size.length !== 2 || !size.every(v => v >= 16 && v <= 4096)) throw wrong('--size это ширина и высота, например 1400x900, не больше 4096');
  if (values.out && !/(\.(jpe?g|png)|(^|\/)[^./]+)$/.test(values.out)) throw wrong('--out это имя, .jpg или .png');
  let weather: Weather | null = null;
  if (values.weather) try {
    weather = { ...CLEAR, ...JSON.parse(values.weather) };
  } catch {
    throw wrong(`--weather пока числами: '{"rain":2,"cloud":90}'. Слова появятся в задаче #382`);
  }
  const strange = Object.entries(weather ?? {}).find(([key, value]) => !(key in CLEAR) || (value !== null && typeof value !== 'number'));
  if (strange) throw wrong(`--weather: не понял ${strange[0]}, есть ${Object.keys(CLEAR).join(', ')}`);
  return { order: { at, view: values.view, side: values.side, around: values.around, lens: number('lens', 24, 200), date, hour, weather, year: number('year', 1985, 2100), after: number('after', 0, 600) ?? 5, size, out: values.out }, town: !!values.town };
}
