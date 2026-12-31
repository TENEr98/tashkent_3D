// Weddings of the city for a day: who, where, at what hour. Rules only: no picture, no chance; the same day is the same every time.
// Basis: docs/customs.md. What it has no source for is marked "assumed".

export interface At { x: number; z: number; name?: string }
export type SceneKind = 'osh' | 'fetch' | 'walk' | 'party' | 'home';
export interface Scene { kind: SceneKind; x: number; z: number; /** O'clock. */ from: number; to: number; guests: number; /** «на свадьбу», «на свадьбе», «со свадьбы». */ words: [string, string, string] }
export interface Wedding { id: string; bride: At; groom: At; hall: At; scenes: Scene[]; /** Cars of the cortege. */ cars: number; /** Colour of the limousine: black ones are seen more often. */ limousine: 'black' | 'white'; /** Stops of the cortege in turn, and when it leaves each. */ route: { x: number; z: number; leave: number }[] }

/** 0..1, always the same for the same numbers. The same as in incidents.ts. */
export function chance(seed: number, salt = 0) {
  let h = Math.imul(seed ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Ramadan in Uzbekistan, first and last day of the fast. No weddings then (docs/customs.md [13]).
 * 2025: https://kun.uz/en/news/2025/02/27/uzbekistan-announces-march-1-as-the-start-of-ramadan-2025
 *       https://president.uz/ru/lists/view/7976 (Ramazan hayit 30 March)
 * 2026: https://anhor.uz/news/ramazan-8/ (start), https://president.uz/ru/lists/view/9019 (hayit 20 March)
 * 2027 on: calculated by the Umm al-Qura calendar, one day wider on both sides, as the moon is yet to be sighted.
 */
export const RAMADAN: [from: string, to: string][] = [
  ['2025-03-01', '2025-03-29'],
  ['2026-02-19', '2026-03-19'],
  ['2027-02-07', '2027-03-09'], // calculated
  ['2028-01-27', '2028-02-26'], // calculated
  ['2029-01-15', '2029-02-14'], // calculated
  ['2030-01-04', '2030-02-04'], // calculated
  ['2030-12-25', '2031-01-24'], // calculated
];
const lunarMonth = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'UTC' });
function ramadan(date: string) {
  if (date >= '2025' && date < '2031') return RAMADAN.some(([from, to]) => date >= from && date <= to);
  const t = Date.parse(date);
  return [-1, 0, 1].some(d => lunarMonth.format(t + d * 864e5) === '9');
}

/** A car in town, metres an hour; the way by the streets against the straight line (assumed). */
const SPEED = 25_000;
const DETOUR = 1.3;
/** No more than MOST weddings at once inside a circle of this radius, metres. */
const RADIUS = 2000;
const MOST = 3;

const WORDS: Record<SceneKind, Scene['words']> = {
  osh: ['на свадебный ош', 'на свадебном оше', 'со свадебного оша'],
  fetch: ['за невестой', 'у дома невесты', 'от дома невесты'],
  walk: ['на свадебную прогулку', 'на свадебной прогулке', 'со свадебной прогулки'],
  party: ['на свадьбу', 'на свадьбе', 'со свадьбы'],
  home: ['встречать невесту', 'на встрече невесты', 'со встречи невесты'],
};

const gap = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z);
const ride = (a: At, b: At) => (gap(a, b) * DETOUR) / SPEED;
/** Hours to whole five minutes. */
const late = (h: number) => Math.ceil(h * 12 - 1e-6) / 12;
const early = (h: number) => Math.floor(h * 12 + 1e-6) / 12;

/** Is there a circle of RADIUS holding `p` and MOST of the others? Such a circle can always be pushed against two of the points. */
function crowded(p: At, others: At[]) {
  const all = [p, ...others.filter(o => gap(o, p) <= 2 * RADIUS)];
  if (all.length <= MOST) return false;
  const full = (c: At) => gap(c, p) <= RADIUS + 0.01 && all.filter(o => gap(c, o) <= RADIUS + 0.01).length > MOST;
  return all.some((a, i) => full(a) || all.slice(0, i).some(b => {
    const d = gap(a, b);
    if (!d || d > 2 * RADIUS) return false;
    const k = Math.sqrt(RADIUS ** 2 - (d / 2) ** 2) / d;
    return [k, -k].some(s => full({ x: (a.x + b.x) / 2 - (b.z - a.z) * s, z: (a.z + b.z) / 2 + (b.x - a.x) * s }));
  }));
}

/** Would this wedding be one too many somewhere, at some moment of the day? */
function tooMany(scenes: Scene[], weddings: Wedding[]) {
  const theirs = weddings.flatMap(w => w.scenes);
  return scenes.some(s => [s, ...theirs].some(({ from: t }) =>
    t >= s.from && t < s.to && crowded(s, theirs.filter(o => o.from <= t && t < o.to))));
}

/** All weddings of a day. homes: private houses of the mahallas, halls: wedding halls, sights: places for the photographs, mourning: days of mourning, YYYY-MM-DD. */
export function weddingsOn(date: string, homes: At[], halls: At[], sights: At[], mourning: string[] = []): Wedding[] {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  // Friday to Sunday: assumed for Tashkent, docs/customs.md has one article about the oasis.
  if (![5, 6, 0].includes(day) || mourning.includes(date) || ramadan(date)) return [];

  let seed = 0;
  for (const c of date) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0;
  let salt = 0;
  const roll = () => chance(seed, salt++);
  const between = (least: number, most: number) => least + Math.floor(roll() * (most - least + 1));
  const pick = <T>(list: T[]) => list[Math.floor(roll() * list.length)];
  const some = <T>(list: T[], fits: (x: T) => boolean) => {
    for (let i = 0; i < 100 && list.length; i++) {
      const x = pick(list);
      if (fits(x)) return x;
    }
  };

  // Assumed: more in summer and autumn (June to November).
  const month = Number(date.slice(5, 7));
  const busy = month >= 6 && month <= 11;
  const want = day === 5 ? (busy ? between(8, 10) : between(6, 8)) : busy ? between(16, 20) : between(12, 16);

  const weddings: Wedding[] = [];
  const free = [...halls];
  const taken = new Set<At>();
  for (let tries = 0; tries < want * 20 && weddings.length < want && free.length; tries++) {
    const hall = pick(free);
    const groom = some(homes, h => !taken.has(h) && gap(h, hall) <= 8000);
    if (!groom) continue;
    const bride = some(homes, h => !taken.has(h) && gap(h, groom) >= 1500 && gap(h, groom) <= 9000 && (!h.name || h.name !== groom.name));
    if (!bride) continue;
    const near = sights.filter(s => gap(s, bride) <= 8000);
    const sight = near.length ? pick(near) : [...sights].sort((a, b) => gap(a, bride) - gap(b, bride))[0];

    const stops: { kind: SceneKind; at: At; from: number; to: number; guests: number }[] = [];
    const add = (kind: SceneKind, at: At, from: number, to: number, guests: number) => stops.push({ kind, at, from, to, guests });
    // Osh 06:00-09:00 [8][9]; not before 06:30, so that the first guests are not in the street before six. Guests: the law [1].
    add('osh', groom, 6.5 + between(0, 2) / 4, 9, between(80, 250));
    // Hours of the fetch and of the walk have no source: assumed. The groom comes with 20-30 friends [12].
    const fetch = 10 + between(0, 4) / 4;
    add('fetch', bride, fetch, fetch + 1, between(30, 50));
    const walk = 15 + between(0, 4) / 4;
    if (sight) add('walk', sight, walk, walk + 0.75, between(8, 12));
    // The banquet from about 18:00 [6][9], over before 23:00 [1]; later if the cortege is still on the way.
    const party = Math.max(18 + between(0, 4) / 4, late(sight ? walk + 0.75 + ride(sight, hall) : fetch + 1 + ride(bride, hall)));
    const end = 21.5 + between(0, 2) / 4;
    add('party', hall, party, end, between(100, 200));
    const home = late(end + ride(hall, groom));
    add('home', groom, home, home + 1 / 3, between(10, 30));

    const scenes = stops.map(({ kind, at, from, to, guests }): Scene => ({ kind, x: at.x, z: at.z, from, to, guests, words: WORDS[kind] }));
    if (tooMany(scenes, weddings)) continue;

    free.splice(free.indexOf(hall), 1);
    taken.add(groom).add(bride);
    // The cortege leaves the groom's, the bride's and the walk just in time, and the hall when the party is over.
    const route = scenes.map((s, i) => {
      const next = scenes[i + 1];
      return { x: s.x, z: s.z, leave: !next || s.kind === 'party' ? s.to : early(next.from - ride(s, next)) };
    });
    // The law allows three cars [1]; the city shows what is seen in life, a limousine and big cars behind it.
    weddings.push({ id: `${date}:${weddings.length}`, bride, groom, hall, scenes, cars: between(5, 8), limousine: roll() < 0.7 ? 'black' : 'white', route });
  }
  return weddings;
}

/** What of it goes on nearby now. */
export function near(weddings: Wedding[], x: number, z: number, hour: number, radius: number): { wedding: Wedding; scene: Scene }[] {
  return weddings.flatMap(wedding => wedding.scenes
    .filter(s => s.from <= hour && hour < s.to && gap(s, { x, z }) <= radius)
    .map(scene => ({ wedding, scene })));
}

/** The shape of Occasion in errands.ts, which brings the guests and takes them away. */
export interface Occasion {
  x: number;
  z: number;
  from: number;
  to: number;
  guests: number;
  who: ('student' | 'worker' | 'clerk' | 'seller' | 'pensioner' | 'parent')[];
  stand: 'circle' | 'row' | 'crowd';
  walk: 'alone' | 'party' | 'procession';
  words: [to: string, at: string, from: string];
}

// Who stands how is assumed; only that the morning osh is for men has a source [8].
const CROWD: Record<SceneKind, Pick<Occasion, 'who' | 'stand' | 'walk'>> = {
  osh: { who: ['pensioner', 'worker', 'clerk'], stand: 'crowd', walk: 'alone' },
  fetch: { who: ['student', 'clerk', 'worker'], stand: 'circle', walk: 'procession' },
  walk: { who: ['student', 'clerk'], stand: 'circle', walk: 'procession' },
  party: { who: ['clerk', 'parent', 'pensioner', 'student', 'seller'], stand: 'crowd', walk: 'party' },
  home: { who: ['parent', 'pensioner', 'clerk'], stand: 'row', walk: 'procession' },
};

export function occasionOf({ kind, x, z, from, to, guests, words }: Scene): Occasion {
  return { x, z, from, to, guests, words, ...CROWD[kind] };
}
