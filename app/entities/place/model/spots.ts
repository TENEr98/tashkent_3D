import { LANDMARKS } from '../../../../tashkent/landmarks/index.ts';

/** A place to go to: one of the famous ones, or one too small for a model of its own. */
export interface Spot {
  kind: string;
  name: string;
  x: number;
  z: number;
  about: string;
  sources: string[];
  checked?: string;
  closed?: string;
}

/** The lists of the site, and what people call such a place when they look for all of them. */
export const KINDS = [
  { id: 'museum', title: 'Музеи', words: ['музей', 'музеи', 'museum', 'muzey', 'галерея'] },
  { id: 'hotel', title: 'Гостиницы', words: ['гостиница', 'гостиницы', 'отель', 'отели', 'hotel', 'mehmonxona'] },
  { id: 'restaurant', title: 'Рестораны', words: ['ресторан', 'рестораны', 'кафе', 'restoran', 'restaurant', 'чайхана', 'choyxona'] },
  { id: 'hall', title: 'Тойхоны', words: ['тойхона', 'тойхоны', 'toʻyxona', 'toyxona', 'банкетный зал', 'свадьба'] },
];

const osm = (path: string) => `https://www.openstreetmap.org/${path}`;
const museum = (name: string, x: number, z: number, about: string, ...sources: string[]): Spot => ({ kind: 'museum', name, x, z, about, sources, checked: '2027-01-01' });

export const SPOTS: Spot[] = [
  // Only those of which somebody has written; the others are found by the search of the map.
  ...LANDMARKS.filter(l => l.kind && l.sources?.length).map(({ kind, name, clear: [[x, z]], about, sources = [], checked, closed }) => ({ kind: kind!, name, x, z, about, sources, checked, closed })),
  museum('Клуб-музей Анны Ахматовой «Мангалочий дворик»', -1386, 1569, 'Ахматова жила в Ташкенте в эвакуации с 1941 по 1944 год. Её домов уже нет, память о ней хранит этот клуб-музей: вечера, встречи и концерты.', 'https://www.orexca.com/rus/uzbekistan/tashkent/museum_akhmatova.htm'),
  museum('Вагон-музей', 901, 1790, 'Вагон с выставкой внутри, стоит в музее железнодорожной техники.', osm('way/192205777')),
  museum('Bonum Factum Gallery', 1194, 704, 'Частная галерея современного искусства.', 'https://www.afisha.uz/ru/places/bonum-factum-gallery', osm('node/5012624322')),
  museum('Галерея ZERO LINE', 948, -599, 'Частная галерея: выставки, лекции и вечера, картины узбекских художников.', 'https://www.afisha.uz/ru/places/zero-line-gallery', osm('node/5354996144')),
  museum('Hlmrdv Gallery', 238, 2055, 'Частная галерея, по данным карты.', osm('node/10857620505')),
  museum('Human House', -1210, 2471, 'Частная галерея, по данным карты.', osm('way/963189790')),
  // Small ones of which only the map tells.
  museum('Magic Museum', -3032, 893, 'Небольшой музей в парке Magic City, по данным карты.', osm('node/10694833450')),
  museum('Музей тыквы', 8029, -4163, 'Маленький музей на окраине города, по данным карты.', osm('node/9843799119')),
  museum('Музей Республиканской клинической больницы № 1', 310, 1039, 'Музей при больнице, по данным карты.', osm('node/4831208821')),
  museum('Музей Автодорожного колледжа', -5453, 1281, 'Музей при колледже, по данным карты.', osm('node/4697494396')),
];
