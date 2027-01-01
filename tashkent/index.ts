import type { City } from '../engine/city.ts';
import { BIRDS } from './birds.ts';
import { CARS } from './cars.ts';
import { ARENAS, LANDMARKS } from './landmarks/index.ts';
import { MAHALLA } from './mahalla.ts';
import { CAR, CHANGES, entrance, hours, INTERVALS, says } from './metro.ts';
import { AT } from './place.ts';
import { TREES } from './trees.ts';
import { SWANS } from './yard.ts';

/** Squares of the centre, then the television tower, the rotunda of Navoi and Hazrati Imam. */
const SQUARES: [x: number, z: number][] = [[0, 0], [-950, -150], [-690, 170], [-440, -490], [-2650, -345], [330, -4250], [-3208, 882], [-3330, -2860]];

/** Tashkent, as the engine has to be told about it. */
export const tashkent: City = {
  name: 'Ташкент',
  at: AT,
  async load(file, signal) {
    const res = await fetch(`${import.meta.env.BASE_URL}city/${file}`, { signal });
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    return res.json();
  },
  landmarks: LANDMARKS,
  walls: MAHALLA,
  flowerbed: SWANS,
  trees: TREES,
  stadiums: ARENAS,
  cars: CARS,
  birds: BIRDS,
  metro: { entrance, intervals: INTERVALS, exit: 'Chiqish · Выход · Exit', hours, shut: ['YOPIQ · ЗАКРЫТО', '5:00 dan · откроем в 5:00'], changes: CHANGES, car: CAR, says },
  /** Wedding parties: on which evenings, in which halls and for how many, see customs/weddings.ts. The rest of a wedding is not shown yet. */
  async occasions(date) {
    const [{ occasionOf, weddingsOn }, { WEDDING_HALLS }, quarters] = await Promise.all([import('./customs/weddings.ts'), import('./landmarks/weddingHalls.ts'), tashkent.load<[name: string, uz: string, x: number, z: number][]>('quarters.json', new AbortController().signal)]);
    const homes = quarters.map(([name, , x, z]) => ({ name, x, z }));
    const halls = WEDDING_HALLS.map(({ name, clear: [[x, z]] }) => ({ name, x, z }));
    return weddingsOn(date, homes, halls, SQUARES.map(([x, z]) => ({ x, z }))).flatMap(w => w.scenes.filter(s => s.kind === 'party').map(s => ({ ...occasionOf(s), inside: true as const })));
  },
  // Those of the lunar calendar are announced every year and are not here.
  holidays: ['01-01', '03-08', '03-21', '05-09', '09-01', '10-01', '12-08'],
  /**
   * The main tree of 2027 stands on the square before the Alisher Navoi National Library (metres from Amir Temur Square):
   * https://uz.sputniknews.ru/20261201/v-tsentre-tashkenta-ustanavlivayut-glavnuyu-novogodnyuyu-elku-62421898.html
   * https://uz.kursiv.media/2026-12-01/glavnaya-novogodnyaya-elka-tashkenta/
   * The library itself is OpenStreetMap relation 14662350; the tree is on the open ground south of its front.
   * Both say the real one is 35 m; ours is 30 m.
   */
  newYear: { tree: { x: -470, z: -524 }, /* Squares of the centre. */ rockets: SQUARES.slice(0, 5) },
  /**
   * Months with water, April to October. Fountain Day, the official start, is 1 May (yuz.uz/ru/news/1-maya-v-uzbekistane-otmechaetsya-den-fontanov-),
   * the one in Tashkent City park has started on 21 March (afisha.uz/ru/gorod/2024/03/20/tashkent-city-park). By 21 November the season is over
   * (podrobno.uz, "Хокимият Ташкента организовал полив улиц и включил фонтаны"); no source names the closing day, October is an assumption.
   */
  fountains: [4, 10],
  signs: {
    // Invented: no real brands.
    posters: [['Живой Ташкент', '#0d6b78', '#ffffff'], ['Место для рекламы', '#f2c230', '#1d1d1d'], ['Toshkent, seni sevaman!', '#c8323c', '#ffffff'], ['Берегите деревья', '#2f7d46', '#f6ffe9'], ['Плов по пятницам', '#e8e0cf', '#7a2d18']],
    hospital: 'SHIFOXONA/Больница', police: 'MILITSIYA/Милиция', fire: '101/Пожарная часть', wash: 'AVTOMOYKA',
  },
  fare: { money: 'сум', start: 5000, metre: 4, crash: 1000, step: 500 },
};
