import type { Park, Prop } from '../../engine/ground/parks-layout.ts';

interface About {
  n?: string;
  k?: Park['k'];
  /** Written from the sources in the comment above. */
  f?: string[];
  /** Not on the map: the source says the park has rides, their kinds and places are made up. */
  extra?: [Prop, size: number][];
  /** Length of a roller coaster, metres. */
  coaster?: number;
}
const SEASON = 'Открытый аквапарк, работает в тёплое время года.';
/** By the number of the outline in OpenStreetMap. */
export const ABOUT: Record<string, About> = {
  // afisha.uz/ru/gorod/2026/06/09/water-parks: open in the summer of 2026, addresses
  way98828770: { n: 'Аквапарк «Ташкент-Лэнд»', k: 'water', f: [SEASON, 'Проспект Амира Темура, 107, рядом с парком аттракционов «Ташкент-Лэнд».'] },
  way173225255: { n: 'Аквапарк Aqualand', f: ['Есть горки, отдельные детский и подростковый бассейны.', 'Юнусабадский район, улица Чинабад, 61А.'] },
  way417170549: { n: 'Аквапарк Atlantis', f: ['Два бассейна и водные горки.', 'Сергелийский район, улица Шокирарык, 58.'] },
  way530266051: { n: 'Аквапарк Oasis', f: [SEASON, 'Чиланзарский район, проспект Бунёдкор, 4А.'] },
  relation5525307: { n: 'Аквапарк Limpopo', f: [SEASON, 'Улица Талимарджан, 134, на краю парка Фурката.'] },
  way698829592: { n: 'Аквапарк «Море»', f: [SEASON, 'Мирзо-Улугбекский район, улица Мавераннахр, 21.'] },
  // goldenpages.uz: the season of 2026 opened on 25 April
  way422417846: { n: 'Аквапарк «Солнечный город»', f: ['Сезон 2026 года открылся 25 апреля.'] },
  way400439121: { n: 'Аквапарк «Акапулько»', f: ['Улица Уйсозлар, 7.', 'Работал ли он летом 2026 года, не подтверждено.'] },
  relation9663306: { n: 'Бассейны AzizbekCity' },
  way84728218: { n: 'Бассейн «Чебурашка»' },
  way353584444: { n: 'Бассейн Grace Garden' },
  way609453661: { n: 'Бассейн Grace Garden' },
  way529254005: { n: 'Бассейн «Мохито и поваляцца»' },
  way1186827602: { n: 'Пляж Palma & Chilla', k: 'beach', f: ['Летний пляж на бывшем Комсомольском озере, в Национальном парке.', 'Шезлонги, зонты, столики и бар.'] },

  // otpusk.uz, orexca.com
  way89665703: { n: 'Парк аттракционов «Ташкент-Лэнд»', k: 'fun', f: ['Открыт в конце 1990-х рядом с Телебашней.'], coaster: 40, extra: [['chairs', 12], ['trampoline', 4], ['trampoline', 4], ['bouncy', 9]] },
  // people-travels.com: five zones, 13 rides for children; 2gis.uz lists a roller coaster, a Ferris wheel and trampolines
  way33197774: { n: 'Парк чудес «Локомотив»', k: 'fun', f: ['Стоит на месте бывшего парка «Зафар Диёр».', 'Разделён на пять зон, в детской 13 аттракционов.'], coaster: 48, extra: [['wheel', 38], ['carousel', 11], ['swans', 15], ['chairs', 13], ['pirate', 13], ['drop', 28], ['hammers', 13], ['disc', 11], ['bouncy', 9], ['bouncy', 8], ['trampoline', 4], ['trampoline', 4], ['trampoline', 4]] },
  // people-travels.com, otpusk.uz
  relation14642103: { n: 'Парк «Локомотив Анхор»', k: 'fun', f: ['Открыт 8 августа 2016 года на берегу Анхора.', 'Рядом стоит «Звезда Анхора», колесо обозрения высотой 72 метра.'] },
  // ru.wikipedia.org
  way537050782: { n: 'Парк «Ашхабад»', k: 'fun', f: ['Открыт 24 апреля 2018 года.', 'Здесь карусели, экстремальные качели, автодром и картинг.'], coaster: 56, extra: [['carousel', 12], ['swans', 15], ['pirate', 13], ['hammers', 13], ['autodrome', 18], ['chairs', 13], ['disc', 11], ['bouncy', 9], ['trampoline', 4], ['trampoline', 4]] },
  // weproject.media, afisha.uz/ru/gorod/2022/06/24/telman
  relation1277955: { n: 'Центральный парк (бывший Тельмана)', k: 'fun', f: ['Открыт в 1934 году, один из старейших в городе.', 'Раньше носил имена Тельмана и Мирзо Улугбека.'], extra: [['chairs', 12], ['disc', 10], ['swans', 14], ['bouncy', 9], ['trampoline', 4], ['trampoline', 4]] },
  relation1843508: { n: 'Dream Park (бывший Гафура Гуляма)', k: 'fun', f: ['Основан в 1967 году.', 'Два искусственных озера, малое прозвали «Бубликом» из-за острова посередине.'], extra: [['trampoline', 4], ['trampoline', 4], ['bouncy', 9]] },
  relation8727172: { n: 'Парк Дружбы (Бабура)', f: ['Открыт в 1932 году, раньше назывался парком Кирова.'] },
  relation10747375: { n: 'Парк развлечений «Дустлик»', k: 'fun', extra: [['carousel', 11], ['chairs', 12], ['bouncy', 9], ['trampoline', 4], ['trampoline', 4]] },
  // advantour.com
  way1054961278: { n: 'Magic City', k: 'fun', f: ['Открыт 1 июня 2021 года, занимает 21 гектар.', 'Башни замка у музыкального фонтана поднимаются до 60 метров.', 'По парку ходит прогулочный поезд.'], extra: [['carousel', 12], ['swans', 14]] },
  way749136173: { n: 'Tashkent City Park', extra: [['carousel', 12]] },
  way32003705: { n: 'Национальный парк имени Алишера Навои', f: ['Заложен в 1930-е годы на месте карьеров кирпичного завода.', 'На бывшем Комсомольском озере катаются на катамаранах.'] },
  // otpusk.uz
  relation19701833: { n: 'Аллея литераторов', f: ['Бронзовые памятники узбекским писателям во главе с Алишером Навои.'] },
  // people-travels.com
  way1472538448: { n: 'Экопарк имени Бабура', f: ['Открыт 10 июня 2017 года.'] },
  // en.wikipedia.org/wiki/Victory_Park,_Tashkent
  way908354621: { n: 'Парк Победы', f: ['Открыт 9 мая 2020 года, к 75-летию Победы.'] },
  // otpusk.uz
  way31963687: { n: 'Японский сад', f: ['Официально открыт 25 августа 2001 года.'] },
  relation2529374: { n: 'Ботанический сад имени Русанова', f: ['Занимает 66 гектаров.', 'Его создание начал ботаник Фёдор Русанов.'] },
  // advantour.com, ru.wikipedia.org
  relation5519342: { n: 'Ташкентский зоопарк', k: 'zoo', f: ['Основан в 1924 году, на нынешнем месте с 1997-го.', 'Занимает 22,7 гектара рядом с Ботаническим садом.'], extra: [['giraffe', 26], ['elephant', 30], ['zebra', 24]] },
  way551598285: { n: 'Парк «Богишамол»', k: 'fun', extra: [['carousel', 11], ['trampoline', 4], ['trampoline', 4]] },
  way83775296: { n: 'Грин-парк', k: 'fun' },
  relation5525308: { n: 'Парк имени Фурката', extra: [['carousel', 11], ['trampoline', 4]] },
  way1099443923: { n: 'Парк «Навруз»', k: 'fun' },
  way32642963: { n: 'Парк имени Абдуллы Кадыри' },
};
/** Rides whose name on the map says what they are. */
export const NAMED: Record<string, Prop> = { Волна: 'disc', Молотки: 'hammers' };
/** Species of the zoo by a word of the Uzbek name on the map; there are no models for birds and small animals. */
export const SPECIES: [RegExp, Prop, size: number][] = [[/yoʻlbars|yo'lbars/i, 'tiger', 2.4], [/arslon/i, 'lioness', 2.2], [/ayigʻi/i, 'bear', 1.9], [/gippopotam/i, 'hippo', 3.4]];
