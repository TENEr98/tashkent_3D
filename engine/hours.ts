// When places are open. What the map says is taken as it stands; where it says nothing, the usual hours of such a place are assumed,
// and whoever shows them says so. Which days are days off is the city's to tell (holidays, see city.ts).

/** From and to, o'clock; `to` above 24 runs past midnight. */
export type Spans = [from: number, to: number][];
export interface Day { /** Monday is 0. */ weekday: number; /** A weekend or a public holiday. */ rest: boolean; month: number }
export interface Hours { spans: Spans; assumed: boolean }

/** Assumed: open and close. A kind of place that is not here is never shut. */
const USUAL: Record<string, [number, number]> = {
  work: [7.8, 19.5], plant: [6.5, 20], site: [7, 19], school: [7.3, 18.5], kindergarten: [7, 19], university: [8, 19], shop: [8, 22.5], bazaar: [5.5, 20], pharmacy: [8, 22], clinic: [8, 18],
  mosque: [4.5, 21.5], church: [7, 19], teahouse: [10, 23], cafe: [9, 23], sight: [8, 20], park: [6, 23], bench: [6, 23], playground: [8, 21.5], stop: [6, 23], metro: [5, 24],
};
/** Shut on weekends and holidays. */
const RESTING = ['work', 'school', 'kindergarten', 'university', 'clinic', 'site'];

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const clock = (text: string) => {
  const [, h, m] = /^(\d{1,2}):(\d\d)$/.exec(text) ?? [];
  return h === undefined ? NaN : Number(h) + Number(m) / 60;
};

/**
 * The opening_hours of OpenStreetMap for one day, as far as the map of a city uses them: "24/7", "09:00-18:00", "Mo-Sa 09:00-13:00,14:00-18:00; Su off",
 * "PH off". Null for what is written otherwise (sunrise, months, weeks): then nothing is known.
 */
export function parseOpening(text: string, { weekday, rest }: Pick<Day, 'weekday' | 'rest'>): Spans | null {
  if (text.trim() === '24/7') return [[0, 24]];
  // A holiday is one only when it does not fall on an ordinary weekend.
  const holiday = rest && weekday < 5;
  let spans: Spans = [];
  let read = false;
  for (const rule of text.split(';').map(r => r.trim()).filter(Boolean)) {
    // Day after day from the beginning of the rule; what follows them is the hours.
    const listed: [from: string, to?: string][] = [];
    let at = 0;
    for (let day; (day = /^(Mo|Tu|We|Th|Fr|Sa|Su|PH)(?: *- *(Mo|Tu|We|Th|Fr|Sa|Su))? *,? */.exec(rule.slice(at))); at += day[0].length) listed.push([day[1], day[2]]);
    const times = rule.slice(at);
    const here = !listed.length || listed.some(([from, to = from]) => {
      if (from === 'PH') return holiday;
      const [a, b] = [DAYS.indexOf(from), DAYS.indexOf(to)];
      return a <= b ? weekday >= a && weekday <= b : weekday >= a || weekday <= b;
    });
    const off = /^(off|closed)$/.test(times);
    const found: Spans = off ? [] : times.split(',').map((span): [number, number] => {
      const [from, to] = span.trim().split('-').map(t => clock(t.trim()));
      return [from, to <= from ? to + 24 : to];
    });
    if (!off && (!times || found.some(([a, b]) => Number.isNaN(a) || Number.isNaN(b)))) return null;
    read = true;
    if (here) spans = found;
  }
  return read ? spans : null;
}

/** The hours of a place of this kind on this day; `known` is what the map says of this very one. */
export function hoursOf(kind: string, day: Day, known?: string): Hours {
  const told = known ? parseOpening(known, day) : null;
  if (told) return { spans: told, assumed: false };
  if (day.rest && RESTING.includes(kind)) return { spans: [], assumed: true };
  // Summer holidays.
  if (day.month > 5 && day.month < 9 && (kind === 'school' || kind === 'university')) return { spans: [], assumed: true };
  return { spans: [USUAL[kind] ?? [0, 24]], assumed: true };
}

export const openAt = (spans: Spans, hour: number) => spans.some(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);

/** Till when a guest who came now may stay, seconds from now: gone two minutes before the door shuts. Infinity where nothing shuts tonight. */
export function mayStay(spans: Spans, hour: number) {
  const span = spans.find(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);
  if (!span || span[1] - span[0] >= 24) return Infinity;
  return Math.max(0, (span[1] - (hour < span[0] ? hour + 24 : hour)) * 3600 - 120);
}

const time = (hour: number) => `${Math.floor(hour % 24)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
/** For a card. Nothing is promised: assumed hours are called so. */
export function label({ spans, assumed }: Hours, hour: number) {
  const now = spans.find(([from, to]) => (hour >= from && hour < to) || hour + 24 < to);
  const next = spans.map(([from]) => from).filter(from => from > hour).sort((a, b) => a - b)[0];
  const words = now
    ? now[1] - now[0] >= 24 ? 'открыто круглосуточно' : `открыто до ${time(now[1])}`
    : next !== undefined ? `закрыто, откроется в ${time(next)}` : 'сегодня больше не откроется';
  return `${words}, ${assumed ? 'часы предположены' : 'часы из OpenStreetMap'}`;
}
