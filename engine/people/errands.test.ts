import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chance, dayOff, errand, flow, formation, guestsAt, homeward, isOpen, type Occasion, phrase, type Place, placeOf, type When } from './errands.ts';
import { open } from '../city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

const at = (hour: number, more: Partial<When> = {}): When => ({ hour, rest: false, month: 10, ...more });
const PLACES: Place[] = ['home', 'work', 'plant', 'site', 'school', 'university', 'shop', 'bazaar', 'clinic', 'mosque', 'teahouse', 'cafe', 'park', 'playground', 'stop', 'metro'];
/** What a thousand people who live here do at this hour. */
const homes = (now: When) => Array.from({ length: 1000 }, (_, i) => errand('home', now, i * 7919)!);
const share = <T>(list: T[], which: (t: T) => boolean) => list.filter(which).length / list.length;

test('in the morning they go to work and school, in the evening home', () => {
  const [morning, evening] = [homes(at(7.9)), homes(at(18.5))];
  assert.ok(share(morning, e => e.from === 'home' && ['work', 'plant', 'school', 'kindergarten', 'university'].includes(e.to)) > 0.7);
  assert.ok(share(evening, e => e.to === 'home') > 0.6);
  assert.ok(share(evening, e => ['work', 'plant', 'school', 'kindergarten', 'university'].includes(e.from) && e.to === 'home') > 0.3);
});

test('at three in the morning hardly anybody is out', () => {
  const all = (hour: number) => PLACES.reduce((sum, p) => sum + flow(p, at(hour)).people, 0);
  assert.ok(all(3) <= all(13) * 0.05, `${all(3)} against ${all(13)}`);
  assert.ok(flow('home', at(3)).people <= flow('home', at(13)).people * 0.05);
});

test('the same hour and place give the same errand, another place another one', () => {
  assert.deepEqual(errand('metro', at(8), 4242), errand('metro', at(8), 4242));
  assert.ok(new Set(homes(at(13)).map(e => `${e.who}${e.from}${e.to}`)).size > 6);
  assert.ok(Math.abs(Array.from({ length: 5000 }, (_, i) => chance(i, 3)).reduce((a, b) => a + b) / 5000 - 0.5) < 0.02);
});

test('nobody goes to a place that is shut, and the last ones are out before it closes', () => {
  assert.ok(isOpen('school', at(9)) && !isOpen('school', at(23)) && !isOpen('school', at(9, { month: 7 })) && !isOpen('school', at(9, { rest: true })));
  // An ordinary pharmacy shuts at ten; those on duty are told by their own hours, see hours.ts.
  assert.ok(isOpen('pharmacy', at(21)) && !isOpen('pharmacy', at(23)));
  assert.equal(share(homes(at(8, { rest: true })), e => e.to === 'school' || e.to === 'work'), 0);
  for (const place of PLACES) for (let hour = 0; hour < 24; hour += 0.25) for (let i = 0; i < 20; i++) {
    const e = errand(place, at(hour), i * 31 + hour * 100);
    if (!e) continue;
    assert.ok(e.out || isOpen(place, at(hour + 0.6)), `${place} at ${hour}: comes too late`);
    assert.ok(!e.out || isOpen(place, at(hour)), `${place} at ${hour}: leaves after closing`);
  }
});

test('friends come to a teahouse together, at noon and in the evening, in the heat after sunset', () => {
  const guests = Array.from({ length: 400 }, (_, i) => errand('teahouse', at(12.3), i)!).filter(e => !e.out);
  assert.ok(guests.every(e => e.party >= 2 && e.party <= 5) && new Set(guests.map(e => e.party)).size === 4);
  assert.equal(flow('teahouse', at(16)).people, 0);
  assert.ok(flow('teahouse', at(20.5, { month: 7 })).people > flow('teahouse', at(18, { month: 7 })).people * 1.5);
});

test('names of the map tell what a place is, and a street named after a school is a street', () => {
  const kinds: [string, Place | null][] = [['Детский сад №26', 'kindergarten'], ["188 maktab", 'school'], ['Шерхон чайхана', 'teahouse'], ['Алнур чойхона Alnur choyxona', 'teahouse'], ['миллий таомлар', 'teahouse'], ['Kamolon Osh markazi', 'teahouse'], ['Сартарошхона hairdresser', 'shop'],
    ['Korzinka', 'shop'], ['Dori Darmon', 'pharmacy'], ['Поликлиника №23', 'clinic'], ['соборная мечеть', 'mosque'], ['QUYLUQ GURUCH BOZOR', 'bazaar'], ['Кафе', 'cafe'], ['ИНТЕРНЕТ КАФЕ', null], ['Мактаб улица', null], ['Eski bozor mahallasi', null], ['Бывший центр плова', null], ['Маткосимова Саодат', null]];
  for (const [name, place] of kinds) assert.equal(placeOf(name), place, name);
});

test('weekends and fixed holidays are days off', () => {
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-09-01', '2027-09-02'].map(dayOff), [false, true, true, true, false]);
});

test('those who stand together do not stand in one another', () => {
  for (const stand of ['circle', 'row', 'crowd'] as const) for (let n = 2; n < 9; n++) {
    const places = Array.from({ length: n }, (_, i) => formation(stand, i, n));
    places.forEach((a, i) => places.slice(i + 1).forEach(b => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5, `${stand} ${n}`)));
  }
});

test('guests of an occasion gather before it and leave towards its end', () => {
  const wedding: Occasion = { x: 0, z: 0, from: 18, to: 22, guests: 40, who: ['clerk'], stand: 'crowd', walk: 'party', words: ['на свадьбу', 'на свадьбе', 'со свадьбы'] };
  assert.deepEqual([17, 17.75, 18, 21, 22].map(h => guestsAt(wedding, h)), [0, 20, 40, 40, 0]);
});

test('the card says it in plain words', () => {
  const work = { who: 'clerk', from: 'work', to: 'home', out: true, far: ['home'], party: 1 } as const;
  assert.equal(phrase({ ...work, far: ['home'] }, 'home', 'walk'), 'Идёт с работы домой');
  assert.equal(phrase({ ...work, far: ['home'] }, 'metro', 'walk'), 'Идёт с работы к метро, дальше домой');
  assert.equal(phrase({ ...work, far: ['home'] }, 'stop', 'wait'), 'Ждёт автобус, едет домой');
  const tea = { who: 'pensioner', from: 'home', to: 'teahouse', out: false, far: ['home'], party: 3 } as const;
  assert.equal(phrase({ ...tea, far: ['home'] }, 'teahouse', 'walk'), 'Идёт с друзьями в чайхану');
  assert.equal(homeward({ ...tea, far: ['home'] }, at(21)).to, 'home');
});
