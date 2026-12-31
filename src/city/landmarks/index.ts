import * as THREE from 'three';
import { humoArena, mdis, nestOne, stadium } from '../landmarks.ts';
import type { Building, Cell, Stadium, Transport } from '../types.ts';
import { CELL, cellOrigin, Kind } from '../types.ts';
import * as capital from './capital.ts';
import * as gates from './gates.ts';
import type { XZ } from './kit.ts';
import { MUSEUMS } from './museums.ts';
import * as old from './oldCity.ts';
import * as soviet from './soviet.ts';

export interface Landmark {
  name: string;
  /** Checked facts for the card. */
  about: string;
  /** Circles, x z radius, inside which the plain buildings of the map give way. */
  clear: [x: number, z: number, radius: number][];
  /** Where the front looks: one arrives from that side. */
  face: XZ;
  /** First year it can be seen in the history of the city; without it, always. */
  since?: number;
  /** No page for search engines: too small for one, or its picture is still to be taken. */
  page?: false;
  build(): THREE.Group;
}

// Facts not already sourced in content/tours.ts:
// Circus: https://tashkent.uz/en/city/interesting-places/80 ; hotel: https://tashkent.uz/en/city/interesting-places/4
// Friendship palace: https://tashkent.uz/en/city/interesting-places/79 ; chimes: https://tashkent.uz/en/city/interesting-places/58
// Sacred Heart: https://www.orexca.com/rus/uzbekistan/tashkent/catholic_church.htm ; Lutheran church: https://tashkent.uz/en/city/interesting-places/37
// Romanov palace: https://www.orexca.com/rus/uzbekistan/tashkent/historical_buildings.htm
// Mourning Mother: https://podrobno.uz/cat/obchestvo/u-monumenta-skorbyashchaya-mat-v-tashkente-pochtili-pamyat-pogibshikh-vo-vtoroy-mirovoy-voyne-fotore/
// Applied arts: https://en.wikipedia.org/wiki/State_Museum_of_Applied_Arts_of_Uzbekistan
export const LANDMARKS: Landmark[] = [
  { name: 'Медресе Барак-хана', face: [0.96, -0.28], about: 'Шестнадцатый век, ансамбль Хазрати Имам.', clear: [[-3405, -2839, 40]], build: old.barakKhan },
  { name: 'Мечеть Тилла Шейх', face: [-0.24, -0.97], about: 'Часть ансамбля Хазрати Имам на его площади.', clear: [[-3327, -2819, 16]], build: old.tillaSheikh },
  { name: 'Медресе Муйи Муборак', face: [-0.06, -1], about: 'Здесь до ноября 2025 года хранился Коран Усмана, одна из древнейших рукописей Корана. Теперь она в Центре исламской цивилизации.', clear: [[-3292, -2853, 14]], build: old.muyiMuborak },
  { name: 'Мечеть Хазрати Имам', face: [-0.95, 0.31], about: 'Соборную мечеть возвели в 2007 году. Два её минарета поднимаются на 53 метра.', clear: [[-3214, -2898, 46], [-3164, -2863, 6], [-3191, -2955, 6]], since: 2007, build: old.khastImam },
  { name: 'Площадь Хазрати Имам', face: [0.29, 0.96], about: 'Вокруг площади стоят медресе Барак-хана шестнадцатого века, мечеть Тилла Шейх, медресе Муйи Муборак и соборная мечеть 2007 года.', clear: [[-3312, -2885, 32], [-3345, -2868, 22], [-3275, -2885, 24]], build: old.imamSquare },
  { name: 'Мавзолей Каффаля Шаши', face: [0, -1], about: 'Здесь похоронен Абу Бакр Каффаль Шаши, богослов десятого века. Нынешнее здание построили в 1540-х годах.', clear: [[-3480, -2978, 14]], build: old.kaffalShashi },
  { name: 'Медресе Кукельдаш', face: [0.2, 0.98], about: 'Построено около 1570 года. Было караван-сараем, крепостью и музеем, в девяностых снова стало медресе.', clear: [[-3633, -1337, 48]], build: old.kukeldash },
  { name: 'Мечеть Ходжа Ахрар Вали', face: [0.95, -0.32], about: 'Соборная мечеть старого города рядом с базаром Чорсу.', clear: [[-3560, -1372, 26]], build: old.khojaAhrar },
  { name: 'Мечеть Минор', face: [0.72, -0.69], about: 'Белую мечеть, отделанную светлым мрамором, открыли 1 октября 2014 года.', clear: [[-377, -2674, 58]], since: 2014, build: old.minor },
  { name: 'Центр исламской цивилизации', face: [0.29, 0.96], about: 'Открыт в марте 2026 года. Здесь хранится Коран Усмана, одна из древнейших рукописей Корана.', clear: [[-3288, -2649, 88]], since: 2016, build: old.islamicCivilization },
  { name: 'Мавзолеи Шейхантаура', face: [0.26, 0.97], about: 'Мавзолей шейха Ховенди ат-Тахура и мавзолей Калдыргач-бия с гранёным шатром вместо купола.', clear: [[-1733, -1277, 7], [-1737, -1314, 6]], build: old.sheikhantaur },
  { name: 'Мавзолей Юнус-хана', face: [0, 1], about: 'Мавзолей правителя Ташкента Юнус-хана во дворе Исламской академии.', clear: [[-1865, -1300, 9]], build: old.yunusKhan },
  { name: 'Комплекс Сузук-ота', face: [0.24, 0.97], about: 'Мавзолей Сузук-ота с мечетью и галереями вокруг двора.', clear: [[-4510, -754, 32]], build: old.suzukOta },
  { name: 'Мавзолей Шейха Зайнуддина', face: [0.65, -0.76], about: 'Мавзолей шестнадцатого века. Рядом чиллахона, подземная келья для сорокадневного уединения.', clear: [[-6386, -1402, 18], [-6371, -1416, 11]], build: old.zayniddin },
  { name: 'Ташкентская телебашня', face: [0.2, 0.98], about: 'Высота 375 метров, выше в Узбекистане ничего нет. Строить начали в 1978 году, заработала в январе 1985-го. На высоте около ста метров есть смотровая площадка.', clear: [[428, -3810, 60]], build: soviet.tvTower },
  { name: 'Ташкентский цирк', face: [0.3, 0.95], about: 'Построен в 1976 году на площади Хадра. Купол держат 24 железобетонных ребра, под ним 3000 мест.', clear: [[-3072, -1447, 40], [-3070, -1494, 18], [-3065, -1514, 20], [-3067, -1530, 30]], build: soviet.circus },
  { name: 'Гостиница «Узбекистан»', face: [-1, 0.1], about: 'Семнадцатиэтажный корпус похож на книгу, раскрытую к скверу Амира Темура. Решётка на фасаде защищает от солнца. Памятник советского модернизма.', clear: [[250, 4, 25]], build: soviet.hotelUzbekistan },
  { name: 'Дворец «Дружба народов»', face: [1, 0.1], about: 'Построен в 1981 году по проекту Евгения Розанова и назван в честь тех, кто приехал помогать городу после землетрясения. С 2008 по 2018 год назывался «Истиклол».', clear: [[-3206, 309, 45]], build: soviet.friendshipPalace },
  { name: 'Государственный музей истории Узбекистана', face: [0.32, -0.95], about: 'Здание построили в 1970 году для музея Ленина по проекту Евгения Розанова и Всеволода Шестопалова. Сам музей основан в 1876 году.', clear: [[-864, -18, 42]], build: soviet.historyMuseum },
  { name: 'Театр оперы и балета имени Навои', face: [-0.96, -0.29], about: 'Открыт в 1947 году, архитектор Алексей Щусев. На стройке работали и японские военнопленные, о них напоминает памятная доска.', clear: [[-690, 241, 55]], build: soviet.navoiTheatre },
  { name: 'Ташкентские куранты', face: [-0.17, 0.98], about: 'Башню построили по проекту Адгама Мухамедшина. Часы для неё привезли из Алленштайна, это нынешний польский Ольштын, и с 9 мая 1947 года они бьют каждые 15 минут.', clear: [[8, 200, 16]], build: soviet.chimes },
  { name: 'Государственный музей искусств Узбекистана', face: [0.77, -0.64], about: 'Куб из стекла и светлых рёбер с рядом арок под крышей.', clear: [[-150, 955, 38]], build: soviet.artMuseum },
  { name: 'Дворец творчества молодёжи', face: [-0.3, 0.95], about: 'Бывший Дворец пионеров у Анхора.', clear: [[-581, -424, 30]], build: soviet.youthPalace },
  { name: 'Государственный музей истории Темуридов', face: [-0.55, 0.83], about: 'Круглое здание с ребристым куполом стоит у сквера Амира Темура.', clear: [[-60, -254, 40]], since: 1996, build: capital.timuridMuseum },
  { name: 'Сенат Олий Мажлиса', face: [0.3, -0.96], about: 'Верхняя палата парламента на площади Независимости.', clear: [[-620, 440, 75]], build: capital.senate },
  { name: 'Арка «Эзгулик»', face: [0.9, 0.4], about: 'Колоннада на площади Независимости. Над серединой летят аисты, символ мира.', clear: [[-890, -490, 48], [-912, -440, 26], [-874, -535, 26], [-915, -500, 22], [-950, -510, 26]], since: 2005, build: capital.ezgulikArch },
  { name: 'Монумент независимости', face: [0.94, 0.34], about: 'Золотой глобус с очертаниями Узбекистана, под ним мать с ребёнком.', clear: [[-1079, -560, 14], [-1055, -551, 12]], since: 1992, build: capital.independenceGlobe },
  { name: 'Скорбящая мать', face: [-0.98, -0.2], about: 'Памятник погибшим во Второй мировой войне открыт в 1999 году. Перед ним горит вечный огонь, в галереях по сторонам записаны имена погибших.', clear: [[-848, -761, 14], [-868, -764, 14], [-890, -770, 16], [-876, -803, 12], [-896, -751, 12], [-855, -793, 12], [-905, -811, 12], [-920, -760, 12]], since: 1999, build: capital.mourningMother },
  { name: 'Монумент «Мужество»', face: [0.2, 0.98], about: 'Память о землетрясении 26 апреля 1966 года. На расколотом чёрном кубе отмечено его время, 5:23. Скульптор Дмитрий Рябичев, открыт в 1976 году.', clear: [[-608, -1378, 28]], build: capital.courage },
  { name: 'Законодательная палата Олий Мажлиса', face: [1, 0], about: 'Нижняя палата парламента. Широкую крышу держат сорок колонн.', clear: [[-3425, 647, 60]], since: 1997, build: capital.parliament },
  { name: 'Дворец форумов «Узбекистан»', face: [-0.79, -0.61], about: 'Зал для международных встреч рядом со сквером Амира Темура. На куполе летят аисты.', clear: [[245, 207, 60]], since: 2009, build: capital.forumsPalace },
  { name: 'Государственная консерватория', face: [-1, 0.09], about: 'Полукруглый портик ведёт в концертные залы, в одном из них стоит орган.', clear: [[-2045, -315, 95]], since: 2002, build: capital.conservatory },
  { name: 'Узбекский национальный театр драмы', face: [-0.09, 1], about: 'Полукруглый фасад с высокими колоннами выходит на улицу Навои.', clear: [[-2877, -1250, 60]], build: capital.dramaTheatre },
  { name: 'Дворец искусств «Туркистан»', face: [-0.29, 0.96], about: 'Концертный зал с белыми стенами из пчелиных сот.', clear: [[-846, -1064, 60]], since: 1993, build: capital.turkiston },
  { name: 'Конгресс-холл', face: [0, 1], about: 'Зал для конференций в Tashkent City.', clear: [[-2567, -162, 60]], since: 2016, build: capital.congressHall },
  { name: 'Резиденция «Оксарой»', face: [-0.6, 0.8], about: 'Бывшая резиденция президента, теперь музей Ислама Каримова.', clear: [[-1662, 347, 42]], build: capital.oqsaroy },
  { name: 'Мемориал жертв репрессий', face: [0, 1], about: 'Ротонда над каналом Бозсу в память о людях, расстрелянных здесь в годы репрессий.', clear: [[704, -4050, 9]], since: 2000, build: capital.victimsMemorial },
  { name: 'Собор Святейшего Сердца Иисуса', face: [0, -1], about: 'Католический собор в готическом стиле, горожане зовут его польским костёлом. Строить начали в 1912 году, освятили 22 октября 2000-го.', clear: [[1360, 642, 36]], build: gates.sacredHeart },
  { name: 'Лютеранская кирха', face: [-1, -0.07], about: 'Построена в девяностых годах девятнадцатого века по проекту Алексея Бенуа из буро-жёлтого кирпича. Одно время была складом и концертным залом.', clear: [[1062, 57, 14]], build: gates.lutheranChurch },
  { name: 'Успенский кафедральный собор', face: [-0.9, 0.4], about: 'Главный православный храм Ташкента, голубые стены и золотые купола.', clear: [[-68, 2290, 28], [-90, 2278, 10]], build: gates.assumptionCathedral },
  { name: 'Северный вокзал', face: [-0.65, -0.76], about: 'Главный вокзал города. Отсюда уходят скоростные поезда «Афросиаб» в Самарканд и Бухару.', clear: [[620, 2200, 70], [668, 2222, 20], [525, 2290, 60]], build: gates.northStation },
  { name: 'Южный вокзал', face: [-0.54, -0.84], about: 'Второй пассажирский вокзал Ташкента.', clear: [[-4470, 5793, 30]], build: gates.southStation },
  { name: 'Аэропорт Ташкент', face: [-0.55, -0.84], about: 'Терминал международных рейсов имени Ислама Каримова.', clear: [[-1120, 5440, 62], [-1110, 5560, 75], [-1075, 5475, 60], [-1090, 5635, 30], [-1000, 5420, 75]], build: gates.airport },
  { name: 'Музей прикладного искусства', face: [-0.82, 0.57], about: 'Бывший дом дипломата Александра Половцова, перестроенный в восточном стиле. Музей основан в 1937 году.', clear: [[-1682, 1149, 30]], build: gates.appliedArts },
  { name: 'Дворец князя Романова', face: [-0.36, 0.93], about: 'Построен в 1891 году для великого князя Николая Константиновича, сосланного в Туркестан. Архитекторы Алексей Бенуа и Вильгельм Гейнцельман.', clear: [[-764, -326, 24]], build: gates.romanovPalace },
  { name: 'Замок Magic City', face: [1, -0.2], about: 'Сказочный замок в парке Magic City.', clear: [[-3029, 912, 38]], since: 2016, build: gates.magicCastle },
  { name: 'Памятник Алишеру Навои', face: [0.2, 0.98], about: 'Памятник поэту в Национальном парке его имени стоит в ротонде под голубым куполом.', clear: [[-3216, 846, 11], [-3212, 862, 14], [-3208, 882, 14]], since: 1991, build: capital.navoiMonument },
  { name: 'Резиденция президента', face: [0.94, 0.34], about: 'Белое здание у Анхора напротив площади Независимости.', clear: [[-1203, -338, 60], [-1175, -430, 50], [-1245, -235, 40]], build: capital.residence },
  { name: 'Медресе Абулкасыма', face: [0.14, 0.99], about: 'Медресе у Национального парка имени Навои. На карте оно подписано как медресе Абдулазиз-хана.', clear: [[-3318, 521, 26]], build: old.abulkasym },
  { name: 'Базар Чорсу', face: [0.35, 0.94], about: 'Название переводят с персидского как «перекрёсток» или «четыре стороны». Торгуют здесь много веков, диаметр купола больше восьмидесяти метров.', clear: [[-3727, -1709, 12]], build: soviet.chorsu },
  { name: 'Ряды базара Чорсу', face: [0.97, 0.26], about: 'Торговые ряды под навесами рядом с большим куполом.', clear: [[-3687, -1663, 4]], build: soviet.chorsuRows },
  { name: 'Humo Arena', face: [-1, 0.1], about: 'Ледовая арена открыта в марте 2019 года, около 12 500 зрителей. Названа в честь Хумо, птицы счастья.', clear: [[-2322, 384, 8]], since: 2016, build: humoArena },
  { name: 'Nest One', face: [0.3, 1], about: 'Самое высокое здание Узбекистана: 266,5 метра и 51 этаж.', clear: [[-2320, -76, 8]], since: 2016, build: nestOne },
  { name: 'MDIS Tashkent', face: [-0.5, -0.86], about: 'Ташкентский филиал сингапурского института MDIS.', clear: [[-6433, 4640, 8]], since: 2008, build: mdis },
  ...MUSEUMS,
];

const ARENAS: Record<string, string> = {
  Milliy: 'Открыт в 2012 году, тогда назывался «Бунёдкор».',
  Paxtakor: 'Домашний стадион футбольного клуба «Пахтакор».',
  Lokomotiv: 'Домашний стадион футбольного клуба «Локомотив».',
};
/** Stadiums come from the map, so their place is known only when it has loaded. */
export function arena(s: Stadium): Landmark {
  const [x, z] = middle(s.outer);
  return { name: `Стадион ${s.name}`, face: [0, 1], about: ARENAS[s.name] ?? 'Городской стадион.', clear: [[x / 10, z / 10, 0]], build: () => stadium(s) };
}

const middle = (p: number[]): XZ => {
  let [x, z] = [0, 0];
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return [(x * 2) / p.length, (z * 2) / p.length];
};
const covered = (x: number, z: number, circles = LANDMARKS.flatMap(l => l.clear)) => circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
/** Only the circles that reach a cell, for it has thousands of trees; the middle of a large building may lie in the next cell. */
const reaching = (ox: number, oz: number, edge = 300) => LANDMARKS.flatMap(l => l.clear).filter(([x, z, r]) => Math.abs(x - ox - CELL / 2) < CELL / 2 + edge + r && Math.abs(z - oz - CELL / 2) < CELL / 2 + edge + r);

/** Buildings of a cell without those a landmark stands in for. */
export function plain(key: string, cell: Cell) {
  const [ox, oz] = cellOrigin(key);
  const near = reaching(ox, oz);
  return cell.buildings.filter(b => {
    const [x, z] = middle(b.p);
    return !covered(ox + x / 10, oz + z / 10, near);
  });
}

/** Trees of a cell that do not grow through a landmark. */
export function openTrees(key: string, { trees }: Cell) {
  const [ox, oz] = cellOrigin(key);
  const near = reaching(ox, oz);
  return near.length ? trees.filter((_, i) => !covered(ox + trees[i - (i % 2)] / 10, oz + trees[i - (i % 2) + 1] / 10, near)) : trees;
}

/** Takes the generic monuments out of the places where a landmark has its own. */
export function clearThings({ things }: Transport) {
  for (const [kind, list] of Object.entries(things) as [keyof Transport['things'], number[]][]) {
    if (!/statue|sculpture|bust|obelisk|stele|flame|locomotive|plane|tank/.test(kind)) continue;
    things[kind] = list.filter((_, i) => !covered(list[i - (i % 4)], list[i - (i % 4) + 1]));
  }
}

/** What the card needs to know, in the shape of an ordinary building whose outline is the box round the model. */
export function card({ name, about, since }: Landmark, group: THREE.Group): Building {
  const { min, max } = new THREE.Box3().setFromObject(group);
  return { p: [min.x, min.z, max.x, min.z, max.x, max.z, min.x, max.z].map(v => Math.round(v * 10)), h: Math.round(max.y * 10), k: Kind.public, n: name, about, y: since };
}
