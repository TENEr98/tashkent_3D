import type { Entrance } from '../../engine/metro/stationEntrances.ts';
import { designOf } from './stations.ts';

/** What the photographs show; `canopy` stations of Commons: Bodomzor, Shahriston, narod.ru: Yunusobod. */
const SEEN: Record<string, Entrance> = {
  Чиланзар: 'stairs', Пахтакор: 'stairs', Космонавтов: 'stairs', Узбекистан: 'stairs', Айбек: 'stairs', Дустлик: 'stairs', 'Сквер Амира Тимура': 'stairs', 'Мустакиллик майдони': 'stairs',
  Бадамзар: 'canopy', Шахристан: 'canopy', Юнусабад: 'canopy',
  Тузель: 'house', Алмас: 'house', Кипчак: 'house', Технопарк: 'house',
  Янгихаёт: 'lift',
};
/** The rest look like the stations of the same line that were seen; the southern stretch stands on a viaduct. */
const USUAL: Record<string, Entrance> = { Юнусабадская: 'canopy', Кольцевая: 'house' };
const SOUTH = new Set(['Чинара', 'Сергели', 'Узгариш', 'Чаштепа']);
export const entrance = (station: string, line: string): Entrance => SEEN[station] ?? (SOUTH.has(station) ? 'lift' : USUAL[line] ?? 'stairs');

/** https://daryo.uz/2026/05/01/tashkent-nadzemnoe-metro-grafik-raboty/, read on 1 January 2027: the ring above ground stops an hour earlier.
 * In the night of the New Year all lines run till one: https://ru.wikipedia.org/wiki/Ташкентский_метрополитен */
export const hours = (line: string, date = ''): [number, number] => [5, date.endsWith('-12-31') ? 25 : line === 'Кольцевая' ? 23 : 24];

/** Seconds between trains in rush hours, from the operator's announcement of 28 December 2026. */
export const INTERVALS: Record<string, number> = { Чиланзарская: 180, Узбекистанская: 240, Юнусабадская: 420, Кольцевая: 540 };

/** Passages between stations of different lines: https://ru.wikipedia.org/wiki/Ташкентский_метрополитен, read on 1 January 2027. */
export const CHANGES: [string, string][] = [['Пахтакор', 'Алишер Навои'], ['Сквер Амира Тимура', 'Юнyc Раджаби'], ['Айбек', 'Минг Урик'], ['Дустлик', 'Технопарк'], ['Чинара', 'Кипчак']];

const SPOKEN: Record<'closing' | 'arrives' | 'last', (uz: string, ru: string) => [uz: string, ru: string]> = {
  // The first half stands on https://uz.wikipedia.org/wiki/Toshkent_metropoliteni, read on 1 January 2027; the rest and the Russian are ours.
  closing: (uz, ru) => [`Ehtiyot boʻling, eshiklar yopiladi. Keyingi bekat: ${uz}`, `Осторожно, двери закрываются. Следующая станция: ${ru}`],
  arrives: (uz, ru) => [`${uz} bekati`, `Станция ${ru}`],
  last: (uz, ru) => [`${uz} bekati. Poyezd boshqa bormaydi`, `Станция ${ru}. Конечная, поезд дальше не идёт`],
};
/** MUSTAQILLIK MAYDONI as it is written in a sentence. */
const spoken = (latin: string) => latin.toLowerCase().replaceAll("'", 'ʻ').replace(/(^|\s)\S/g, letter => letter.toUpperCase());
export const says = (what: 'closing' | 'arrives' | 'last', station: string) => {
  const [uz, ru] = SPOKEN[what](spoken(designOf(station).latin), `«${station}»`);
  return [{ lang: 'uz', text: uz }, { lang: 'ru', text: ru }];
};

// ---------- in the cars ----------

const TURQUOISE = '#0f8fa3', GOLD = '#d7a437', NIGHT = '#16324f';
/** Four pictures for the frames in the cars, all drawn here: welcome, tea, the domes of the old town, and a cotton flower with a request to passengers. */
function poster(c: CanvasRenderingContext2D, w: number, h: number, n: number) {
  const words = (text: string, y: number, size: number, css: string, weight = 700) => {
    c.fillStyle = css;
    c.textAlign = 'center';
    do c.font = `${weight} ${size--}px "Helvetica Neue", Arial, sans-serif`; while (c.measureText(text).width > w - 50);
    c.fillText(text, w / 2, y);
  };
  const star = (x: number, y: number, r: number) => {
    c.beginPath();
    for (let i = 0; i < 16; i++) c[i ? 'lineTo' : 'moveTo'](x + Math.cos((i * Math.PI) / 8) * (i % 2 ? r * 0.72 : r), y + Math.sin((i * Math.PI) / 8) * (i % 2 ? r * 0.72 : r));
    c.closePath();
  };
  const band = (y: number, css: string) => { c.fillStyle = css; for (let x = 32; x < w; x += 64) { star(x, y, 22); c.fill(); } };
  if (n === 0) {
    c.fillStyle = TURQUOISE;
    c.fillRect(0, 0, w, h);
    band(40, '#ffffff33');
    band(h - 40, '#ffffff33');
    words('Xush kelibsiz!', 240, 74, '#ffffff');
    words('Добро пожаловать!', 330, 54, '#ffffff', 600);
    words('Welcome!', 410, 54, '#ffffff', 600);
    words('Toshkent', 540, 64, '#ffe08a');
  } else if (n === 1) {
    c.fillStyle = '#f6ecd6';
    c.fillRect(0, 0, w, h);
    // A teapot with cotton on it, and a bowl.
    c.fillStyle = '#1f3f95';
    c.beginPath(); c.ellipse(220, 330, 120, 104, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(318, 300); c.quadraticCurveTo(410, 290, 418, 214); c.lineTo(440, 220); c.quadraticCurveTo(430, 340, 326, 372); c.fill();
    c.lineWidth = 24; c.strokeStyle = '#1f3f95'; c.beginPath(); c.arc(104, 322, 62, 1, 5.2); c.stroke();
    c.beginPath(); c.ellipse(220, 226, 54, 18, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(220, 204, 14, 0, 7); c.fill();
    c.fillStyle = '#ffffff';
    for (const [x, y] of [[220, 312], [188, 346], [252, 346]]) { c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill(); }
    c.beginPath(); c.moveTo(330, 440); c.quadraticCurveTo(346, 520, 400, 520); c.quadraticCurveTo(454, 520, 470, 440); c.closePath(); c.fillStyle = '#1f3f95'; c.fill();
    c.beginPath(); c.ellipse(400, 440, 70, 14, 0, 0, 7); c.fillStyle = '#b98a3c'; c.fill();
    words('Bir piyola choy', 110, 58, NIGHT);
    words('Пиала чая ждёт гостя', 620, 42, NIGHT, 600);
  } else if (n === 2) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#26466f');
    sky.addColorStop(1, '#f0b46c');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#c99a63';
    c.fillRect(0, 470, w, 213);
    for (const [x, r] of [[130, 74], [256, 96], [388, 74]]) {
      c.fillStyle = '#b07f4c';
      c.fillRect(x - r * 0.86, 388, r * 1.72, 130);
      c.fillStyle = '#1b9aaa';
      c.beginPath(); c.moveTo(x - r, 392); c.bezierCurveTo(x - r * 1.1, 392 - r * 0.9, x - r * 0.3, 392 - r * 1.3, x, 392 - r * 1.62); c.bezierCurveTo(x + r * 0.3, 392 - r * 1.3, x + r * 1.1, 392 - r * 0.9, x + r, 392); c.fill();
    }
    c.fillStyle = '#7d5230';
    for (let x = 40; x < w; x += 74) { c.beginPath(); c.moveTo(x, 683); c.lineTo(x, 590); c.quadraticCurveTo(x + 24, 556, x + 48, 590); c.lineTo(x + 48, 683); c.fill(); }
    words('Eski shahar', 110, 66, '#ffffff');
    words('Старый город', 176, 44, '#ffe7c2', 600);
  } else {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = TURQUOISE;
    c.fillRect(0, 0, w, 120);
    words('Joy bering!', 82, 62, '#ffffff');
    c.fillStyle = '#eef4f2';
    c.beginPath(); c.arc(256, 320, 150, 0, 7); c.fill();
    c.strokeStyle = '#5e7f4a'; c.lineWidth = 12; c.beginPath(); c.moveTo(256, 470); c.quadraticCurveTo(240, 410, 256, 360); c.stroke();
    for (const [x, y] of [[256, 262], [204, 306], [308, 306], [226, 352], [286, 352]]) { c.beginPath(); c.arc(x, y, 46, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#d5ddd8'; c.lineWidth = 3; c.stroke(); }
    words('Уступите место старшим,', 560, 38, NIGHT, 600);
    words('мамам с детьми и гостям', 608, 38, NIGHT, 600);
    c.fillStyle = GOLD;
    c.fillRect(0, h - 30, w, 30);
  }
}
/** The number is made up. */
export const CAR = { number: '7146', doors: ['ESHIKKA SUYANMANG', 'НЕ ПРИСЛОНЯТЬСЯ'] as [string, string], poster };
