import * as THREE from 'three';
import { humoArena, mdis, nestOne, stadium } from './arenas.ts';
import type { Building, Cell, Stadium, Transport } from '../../engine/types.ts';
import { cellOrigin, Kind } from '../../engine/types.ts';
import * as capital from './capital.ts';
import * as gates from './gates.ts';
import type { XZ } from './kit.ts';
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
  build(): THREE.Group;
}

// Sources stand above each place; see also the head of content/tours.ts.
export const LANDMARKS: Landmark[] = [
  // https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm
  { name: 'Медресе Барак-хана', face: [0.96, -0.28], about: 'Шестнадцатый век, ансамбль Хазрати Имам.', clear: [[-3405, -2839, 40]], build: old.barakKhan },
  // https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm
  { name: 'Мечеть Тилла Шейх', face: [-0.24, -0.97], about: 'Часть ансамбля Хазрати Имам на его площади.', clear: [[-3327, -2819, 16]], build: old.tillaSheikh },
  // https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm, https://kun.uz/ru/news/2025/11/15/koran-usmana-perenesli-v-tsentr-islamskoy-tsivilizatsii-v-tashkente
  { name: 'Медресе Муйи Муборак', face: [-0.06, -1], about: 'Здесь до ноября 2025 года хранился Коран Усмана, одна из древнейших рукописей Корана. Теперь она в Центре исламской цивилизации.', clear: [[-3292, -2853, 14]], build: old.muyiMuborak },
  // https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm, https://EN.wikipedia.com/wiki/Hazrati_Imam_Complex
  { name: 'Мечеть Хазрати Имам', face: [-0.95, 0.31], about: 'Соборную мечеть возвели в 2007 году. Два её минарета поднимаются на 53 метра.', clear: [[-3214, -2898, 46], [-3164, -2863, 6], [-3191, -2955, 6]], since: 2007, build: old.khastImam },
  // https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm, https://tashkent.uz/en/city/interesting-places/11
  { name: 'Площадь Хазрати Имам', face: [0.29, 0.96], about: 'Вокруг площади стоят медресе Барак-хана шестнадцатого века, мечеть Тилла Шейх, медресе Муйи Муборак и соборная мечеть 2007 года.', clear: [[-3312, -2885, 32], [-3345, -2868, 22], [-3275, -2885, 24]], build: old.imamSquare },
  // https://en.wikipedia.org/wiki/Qaffol_Shoshi_mausoleum, https://www.orexca.com/rus/uzbekistan/tashkent/ensemble_khazret_imam.htm
  { name: 'Мавзолей Каффаля Шаши', face: [0, -1], about: 'Здесь похоронен Абу Бакр Каффаль Шаши, богослов десятого века. Нынешнее здание построили в 1540-х годах.', clear: [[-3480, -2978, 14]], build: old.kaffalShashi },
  // https://en.wikipedia.org/wiki/Kukeldash_Madrasah_(Tashkent), https://www.orexca.com/rus/uzbekistan/tashkent/medreseh_kukeldash.htm
  { name: 'Медресе Кукельдаш', face: [0.2, 0.98], about: 'Построено около 1570 года. Было караван-сараем, крепостью и музеем, в девяностых снова стало медресе.', clear: [[-3633, -1337, 48]], build: old.kukeldash },
  // https://tashkent.uz/en/city/interesting-places/16, https://www.advantour.com/rus/uzbekistan/tashkent/khoja-ahrar-mosque.htm
  { name: 'Мечеть Ходжа Ахрар Вали', face: [0.95, -0.32], about: 'Соборная мечеть старого города рядом с базаром Чорсу.', clear: [[-3560, -1372, 26]], build: old.khojaAhrar },
  // https://www.advantour.com/rus/uzbekistan/tashkent/minor-mosque.htm, https://www.orexca.com/rus/uzbekistan/tashkent/minor-mosque.htm
  { name: 'Мечеть Минор', face: [0.72, -0.69], about: 'Белую мечеть, отделанную светлым мрамором, открыли 1 октября 2014 года.', clear: [[-377, -2674, 58]], since: 2014, build: old.minor },
  // https://www.afisha.uz/ru/gorod/2026/03/18/opening, https://kun.uz/ru/news/2025/11/15/koran-usmana-perenesli-v-tsentr-islamskoy-tsivilizatsii-v-tashkente
  { name: 'Центр исламской цивилизации', face: [0.29, 0.96], about: 'Открыт в марте 2026 года. Здесь хранится Коран Усмана, одна из древнейших рукописей Корана.', clear: [[-3288, -2649, 88]], since: 2016, build: old.islamicCivilization },
  // https://www.orexca.com/rus/uzbekistan/tashkent/complex_shayhantahur.htm, https://www.orexca.com/rus/uzbekistan/tashkent/kaldirgach_mausoleum.htm
  { name: 'Мавзолеи Шейхантаура', face: [0.26, 0.97], about: 'Мавзолей шейха Ховенди ат-Тахура и мавзолей Калдыргач-бия с гранёным шатром вместо купола.', clear: [[-1733, -1277, 7], [-1737, -1314, 6]], build: old.sheikhantaur },
  // https://www.advantour.com/rus/uzbekistan/tashkent/yunus-khan.htm, https://www.orexca.com/rus/uzbekistan/tashkent/complex_shayhantahur.htm
  { name: 'Мавзолей Юнус-хана', face: [0, 1], about: 'Мавзолей правителя Ташкента Юнус-хана в ансамбле Шейхантаур.', clear: [[-1865, -1300, 9]], build: old.yunusKhan },
  // https://visittashkent.uz/en/places/suzuk-ota.html, https://uzbekistan.travel/en/o/suzuk-ota
  { name: 'Комплекс Сузук-ота', face: [0.24, 0.97], about: 'Мавзолей Сузук-ота с мечетью и галереями вокруг двора.', clear: [[-4510, -754, 32]], build: old.suzukOta },
  // https://en.wikipedia.org/wiki/Mausoleum_of_Sheikh_Zaynudin, https://www.advantour.com/rus/uzbekistan/tashkent/zayniddin-bobo-masouleum.htm
  { name: 'Мавзолей Шейха Зайнуддина', face: [0.65, -0.76], about: 'Мавзолей, по разным данным, XIV–XVI веков. Рядом чиллахона, подземная келья для сорокадневного уединения.', clear: [[-6386, -1402, 18], [-6371, -1416, 11]], build: old.zayniddin },
  // https://en.wikipedia.org/wiki/Tashkent_Tower, https://www.orexca.com/rus/uzbekistan/tashkent/tv_tower.htm
  { name: 'Ташкентская телебашня', face: [0.2, 0.98], about: 'Высота 375 метров, выше в Узбекистане ничего нет. Строить начали в 1978 году, заработала в январе 1985-го. На высоте около ста метров есть смотровая площадка.', clear: [[428, -3810, 60]], build: soviet.tvTower },
  // https://tashkent.uz/en/city/interesting-places/80, https://www.whitemad.pl/en/the-state-circus-in-tashkent-modernism-inspired-by-culture/
  { name: 'Ташкентский цирк', face: [0.3, 0.95], about: 'Построен в 1976 году на площади Хадра. Опоры купола вынесены наружу, под ним около 3000 мест.', clear: [[-3072, -1447, 40], [-3070, -1494, 18], [-3065, -1514, 20], [-3067, -1530, 30]], build: soviet.circus },
  // https://tashkent.uz/en/city/interesting-places/4
  { name: 'Гостиница «Узбекистан»', face: [-1, 0.1], about: 'Семнадцатиэтажный корпус похож на книгу, раскрытую к скверу Амира Темура. Решётка на фасаде защищает от солнца. Памятник советского модернизма.', clear: [[250, 4, 25]], build: soviet.hotelUzbekistan },
  // https://tashkent.uz/en/city/interesting-places/79, https://en.wikipedia.org/wiki/Peoples%27_Friendship_Palace
  { name: 'Дворец «Дружба народов»', face: [1, 0.1], about: 'Построен в 1981 году по проекту Евгения Розанова и назван в честь тех, кто приехал помогать городу после землетрясения. С 2008 по 2018 год назывался «Истиклол».', clear: [[-3206, 309, 45]], build: soviet.friendshipPalace },
  // https://tashkent.uz/en/city/interesting-places/105, https://dome.mit.edu/handle/1721.3/172485
  { name: 'Государственный музей истории Узбекистана', face: [0.32, -0.95], about: 'Здание построили в 1970 году для музея Ленина по проекту Евгения Розанова и Всеволода Шестопалова. Сам музей основан в 1876 году.', clear: [[-864, -18, 42]], build: soviet.historyMuseum },
  // https://en.wikipedia.org/wiki/Navoi_Theater, https://tashkent.uz/en/city/interesting-places/62
  { name: 'Театр оперы и балета имени Навои', face: [-0.96, -0.29], about: 'Открыт в 1947 году, архитектор Алексей Щусев. На стройке работали и японские военнопленные, о них напоминает памятная доска.', clear: [[-690, 241, 55]], build: soviet.navoiTheatre },
  // https://www.orexca.com/rus/uzbekistan/tashkent/chiming_clock.htm, https://tashkent.uz/en/city/interesting-places/58
  { name: 'Ташкентские куранты', face: [-0.17, 0.98], about: 'Башню построили по проекту Адгама Мухамедшина. Часы для неё привезли из Алленштайна, это нынешний польский Ольштын, и с 9 мая 1947 года они бьют каждые 15 минут.', clear: [[8, 200, 16]], build: soviet.chimes },
  // https://en.wikipedia.org/wiki/Museum_of_Arts_of_Uzbekistan, https://tashkent.uz/en/city/interesting-places/104
  { name: 'Государственный музей искусств Узбекистана', face: [0.77, -0.64], about: 'Куб из стекла и светлых рёбер с рядом арок под крышей.', clear: [[-150, 955, 38]], build: soviet.artMuseum },
  // https://www.orexca.com/rus/uzbekistan/tashkent/palace_of_youth_creativity.htm, https://tashkent.uz/en/city/interesting-places/122
  { name: 'Дворец творчества молодёжи', face: [-0.3, 0.95], about: 'Выставочные залы и творческие мастерские на проспекте Мустакиллик. Открыт в 2008 году.', clear: [[-581, -424, 30]], build: soviet.youthPalace },
  // https://academy.uz/en/page/pdf/gosudarstvennyj-muzej-istorii-temuridov-akademii-nauk-respubliki-uzbekistan, https://www.orexca.com/rus/uzbekistan/tashkent/museum_amir_temur.htm
  { name: 'Государственный музей истории Темуридов', face: [-0.55, 0.83], about: 'Круглое здание с ребристым куполом стоит у сквера Амира Темура.', clear: [[-60, -254, 40]], since: 1996, build: capital.timuridMuseum },
  // https://sanat.orexca.com/2011/2011-2/shukur_askarov-2/, https://en.wikipedia.org/wiki/Mustaqillik_Maydoni
  { name: 'Сенат Олий Мажлиса', face: [0.3, -0.96], about: 'Верхняя палата парламента на площади Независимости.', clear: [[-620, 440, 75]], build: capital.senate },
  // https://en.wikipedia.org/wiki/Mustaqillik_Maydoni, https://eurasia.travel/ru/uzbekistan/tashkent/independence-square/
  { name: 'Арка «Эзгулик»', face: [0.9, 0.4], about: 'Колоннада на площади Независимости. Над серединой летят аисты, символ мира.', clear: [[-890, -490, 48], [-912, -440, 26], [-874, -535, 26], [-915, -500, 22], [-950, -510, 26]], since: 2005, build: capital.ezgulikArch },
  // https://en.wikipedia.org/wiki/Monument_to_the_Independence_of_Uzbekistan, https://en.wikipedia.org/wiki/Mustaqillik_Maydoni
  { name: 'Монумент независимости', face: [0.94, 0.34], about: 'Золотой глобус с очертаниями Узбекистана, под ним мать с ребёнком.', clear: [[-1079, -560, 14], [-1055, -551, 12]], since: 1992, build: capital.independenceGlobe },
  // https://yuz.uz/ru/news/otgoloski-bestsennx-zaslug, https://podrobno.uz/cat/obchestvo/u-monumenta-skorbyashchaya-mat-v-tashkente-pochtili-pamyat-pogibshikh-vo-vtoroy-mirovoy-voyne-fotore/
  { name: 'Скорбящая мать', face: [-0.98, -0.2], about: 'Памятник погибшим во Второй мировой войне открыт в 1999 году. Перед ним горит вечный огонь, имена погибших внесены в Книгу памяти.', clear: [[-848, -761, 14], [-868, -764, 14], [-890, -770, 16], [-876, -803, 12], [-896, -751, 12], [-855, -793, 12], [-905, -811, 12], [-920, -760, 12]], since: 1999, build: capital.mourningMother },
  // https://uzbekistan.travel/en/o/monument-courage-in-tashkent, https://www.advantour.com/uzbekistan/tashkent/courage-monument.htm
  { name: 'Монумент «Мужество»', face: [0.2, 0.98], about: 'Память о землетрясении 26 апреля 1966 года. На расколотом чёрном кубе отмечено его время, 5:23. Скульптор Дмитрий Рябичев, открыт в 1976 году.', clear: [[-608, -1378, 28]], build: capital.courage },
  // https://tashkent.uz/en/city/interesting-places/126, https://sanat.orexca.com/2011/2011-2/shukur_askarov-2/
  { name: 'Законодательная палата Олий Мажлиса', face: [1, 0], about: 'Нижняя палата парламента. Широкую крышу держат 36 колонн высотой 18 метров.', clear: [[-3425, 647, 60]], since: 1997, build: capital.parliament },
  // https://tashkent.uz/en/city/interesting-places/5, https://sanat.orexca.com/2011/2011-2/shukur_askarov-2/
  { name: 'Дворец форумов «Узбекистан»', face: [-0.79, -0.61], about: 'Зал для международных встреч рядом со сквером Амира Темура. На куполе летят аисты.', clear: [[245, 207, 60]], since: 2009, build: capital.forumsPalace },
  // https://tashkent.uz/en/city/interesting-places/124, https://sanat.orexca.com/2011/2011-2/shukur_askarov-2/
  { name: 'Государственная консерватория', face: [-1, 0.09], about: 'Полукруглый портик ведёт в концертные залы, в одном из них стоит орган.', clear: [[-2045, -315, 95]], since: 2002, build: capital.conservatory },
  // https://tashkent.uz/en/city/interesting-places/66, https://sanat.orexca.com/2011/2011-2/shukur_askarov-2/
  { name: 'Узбекский национальный театр драмы', face: [-0.09, 1], about: 'Полукруглый фасад с высокими колоннами выходит на улицу Навои.', clear: [[-2877, -1250, 60]], build: capital.dramaTheatre },
  // https://tashkent.uz/en/city/interesting-places/101, https://en.wikipedia.org/wiki/Turkiston_Palace
  { name: 'Дворец искусств «Туркистан»', face: [-0.29, 0.96], about: 'Белоснежный концертный зал, фасад украшен нишами в виде сталактитов.', clear: [[-846, -1064, 60]], since: 1993, build: capital.turkiston },
  // https://president.uz/ru/2919, https://EN.wikipedia.com/wiki/Tashkent_City
  { name: 'Конгресс-холл', face: [0, 1], about: 'Зал для конференций в Tashkent City.', clear: [[-2567, -162, 60]], since: 2016, build: capital.congressHall },
  // https://en.wikipedia.org/wiki/Ok_Saroy_Presidential_Palace, https://uza.uz/ar/posts/v-tashkente-otkryt-pamyatnik-pervomu-prezidentu-respubliki-u-31-08-2017
  { name: 'Резиденция «Оксарой»', face: [-0.6, 0.8], about: 'Бывшая резиденция президента, теперь музей Ислама Каримова.', clear: [[-1662, 347, 42]], build: capital.oqsaroy },
  // https://www.advantour.com/rus/uzbekistan/tashkent/museum-of-repression.htm, https://www.orexca.com/rus/uzbekistan/tashkent/monument_victims_repressions.htm
  { name: 'Мемориал жертв репрессий', face: [0, 1], about: 'Ротонда над каналом Бозсу в память о людях, расстрелянных здесь в годы репрессий.', clear: [[704, -4050, 9]], since: 2000, build: capital.victimsMemorial },
  // https://www.orexca.com/rus/uzbekistan/tashkent/catholic_church.htm, https://ru.ruwiki.ru/wiki/%D0%A1%D0%BE%D0%B1%D0%BE%D1%80_%D0%A1%D0%B2%D1%8F%D1%82%D0%B5%D0%B9%D1%88%D0%B5%D0%B3%D0%BE_%D0%A1%D0%B5%D1%80%D0%B4%D1%86%D0%B0_%D0%98%D0%B8%D1%81%D1%83%D1%81%D0%B0_(%D0%A2%D0%B0%D1%88%D0%BA%D0%B5%D0%BD%D1%82)
  { name: 'Собор Святейшего Сердца Иисуса', face: [0, -1], about: 'Католический собор в готическом стиле, горожане зовут его польским костёлом. Строить начали в 1912 году, освятили 22 октября 2000-го.', clear: [[1360, 642, 36]], build: gates.sacredHeart },
  // https://www.orexca.com/rus/uzbekistan/tashkent/kirha.htm, https://tashkent.uz/en/city/interesting-places/37
  { name: 'Лютеранская кирха', face: [-1, -0.07], about: 'Построена в девяностых годах девятнадцатого века по проекту Алексея Бенуа из буро-жёлтого кирпича. Одно время была складом и концертным залом.', clear: [[1062, 57, 14]], build: gates.lutheranChurch },
  // https://www.orexca.com/rus/uzbekistan/tashkent/uspenskiy_church.htm, https://tonkosti.ru/Успенский_собор_в_Ташкенте
  { name: 'Успенский кафедральный собор', face: [-0.9, 0.4], about: 'Кафедральный собор с золотыми куполами, главный православный храм Ташкента.', clear: [[-68, 2290, 28], [-90, 2278, 10]], build: gates.assumptionCathedral },
  // https://www.kupibilet.ru/gid/uzbekistan/tashkent/kak-dobratsa
  { name: 'Северный вокзал', face: [-0.65, -0.76], about: 'Главный вокзал города. Отсюда уходят скоростные поезда «Афросиаб» в Самарканд и Бухару.', clear: [[620, 2200, 70], [668, 2222, 20], [525, 2290, 60]], build: gates.northStation },
  // https://anhor.uz/news/s-yuzhnogo-vokzala-otpravilsya-v-puty-perviy-sostav/
  { name: 'Южный вокзал', face: [-0.54, -0.84], about: 'Второй пассажирский вокзал Ташкента.', clear: [[-4470, 5793, 30]], build: gates.southStation },
  // https://www.flydubai.com/ru/destinations/airports/tashkent-airport
  { name: 'Аэропорт Ташкент', face: [-0.55, -0.84], about: 'Терминал международных рейсов имени Ислама Каримова.', clear: [[-1120, 5440, 62], [-1110, 5560, 75], [-1075, 5475, 60], [-1090, 5635, 30], [-1000, 5420, 75]], build: gates.airport },
  // https://en.wikipedia.org/wiki/State_Museum_of_Applied_Arts_of_Uzbekistan, https://www.orexca.com/rus/uzbekistan/tashkent/museum_applied_arts.htm
  { name: 'Музей прикладного искусства', face: [-0.82, 0.57], about: 'Бывший дом дипломата Александра Половцова, перестроенный в восточном стиле. Музей основан в 1937 году.', clear: [[-1682, 1149, 30]], build: gates.appliedArts },
  // https://en.wikipedia.org/wiki/Romanov_Palace, https://www.orexca.com/rus/uzbekistan/tashkent/historical_buildings.htm
  { name: 'Дворец князя Романова', face: [-0.36, 0.93], about: 'Построен в 1891 году для великого князя Николая Константиновича, сосланного в Туркестан. Архитекторы Алексей Бенуа и Вильгельм Гейнцельман.', clear: [[-764, -326, 24]], build: gates.romanovPalace },
  // https://www.afisha.uz/gorod/2021/06/01/magic-city/
  { name: 'Замок Magic City', face: [1, -0.2], about: 'Сказочный замок в парке Magic City.', clear: [[-3029, 912, 38]], since: 2016, build: gates.magicCastle },
  // https://president.uz/ru/lists/view/414
  { name: 'Памятник Алишеру Навои', face: [0.2, 0.98], about: 'Памятник поэту в Национальном парке его имени стоит в ротонде под голубым куполом.', clear: [[-3216, 846, 11], [-3212, 862, 14], [-3208, 882, 14]], since: 1991, build: capital.navoiMonument },
  // No page found that confirms the wording.
  { name: 'Резиденция президента', face: [0.94, 0.34], about: 'Белое здание у Анхора напротив площади Независимости.', clear: [[-1203, -338, 60], [-1175, -430, 50], [-1245, -235, 40]], build: capital.residence },
  // https://tashkent.uz/en/city/interesting-places/19, https://www.openstreetmap.org/relation/2564519
  { name: 'Медресе Абулкасыма', face: [0.14, 0.99], about: 'Медресе у Национального парка имени Навои. На карте оно подписано как медресе Абдулазиз-хана.', clear: [[-3318, 521, 26]], build: old.abulkasym },
  // https://en.wikipedia.org/wiki/Chorsu_Bazaar, https://www.orexca.com/rus/uzbekistan/tashkent/chorsu.htm
  { name: 'Базар Чорсу', face: [0.35, 0.94], about: 'Название переводят с персидского как «перекрёсток» или «четыре стороны». Торгуют здесь много веков, диаметр купола больше восьмидесяти метров.', clear: [[-3727, -1709, 12]], build: soviet.chorsu },
  // https://www.orexca.com/rus/uzbekistan/tashkent/chorsu.htm
  { name: 'Ряды базара Чорсу', face: [0.97, 0.26], about: 'Торговые ряды под навесами рядом с большим куполом.', clear: [[-3687, -1663, 4]], build: soviet.chorsuRows },
  // https://president.uz/ru/lists/view/2433, https://en.wikipedia.org/wiki/Humo_Arena
  { name: 'Humo Arena', face: [-1, 0.1], about: 'Ледовая арена открыта в марте 2019 года, около 12 500 зрителей. Названа в честь Хумо, птицы счастья.', clear: [[-2322, 384, 8]], since: 2016, build: humoArena },
  // https://www.skyscrapercenter.com/building/nest-one/40870, https://en.wikipedia.org/wiki/Nest_One
  { name: 'Nest One', face: [0.3, 1], about: 'Самое высокое здание Узбекистана: 266,5 метра и 51 этаж.', clear: [[-2320, -76, 8]], since: 2016, build: nestOne },
  // https://www.mdis.uz/en/menu/overview, https://kun.uz/en/news/2016/05/28/mdis-in-tashkent-will-promote-deepening-of-relations-between-uzbekistan-and-singapore
  { name: 'MDIS Tashkent', face: [-0.5, -0.86], about: 'Ташкентский филиал сингапурского института MDIS.', clear: [[-6433, 4640, 8]], since: 2008, build: mdis },
];

const ARENAS: Record<string, string> = {
  // https://en.wikipedia.org/wiki/Milliy_Stadium
  Milliy: 'Открыт в 2012 году, тогда назывался «Бунёдкор».',
  // https://en.wikipedia.org/wiki/Pakhtakor_Stadium
  Paxtakor: 'Домашний стадион футбольного клуба «Пахтакор».',
  // https://en.wikipedia.org/wiki/TTYMI_Stadium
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
const covered = (x: number, z: number) => LANDMARKS.some(l => l.clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r));

/** Buildings of a cell without those a landmark stands in for. */
export function plain(key: string, cell: Cell) {
  const [ox, oz] = cellOrigin(key);
  return cell.buildings.filter(b => {
    const [x, z] = middle(b.p);
    return !covered(ox + x / 10, oz + z / 10);
  });
}

/** Trees of a cell that do not grow through a landmark. */
export function openTrees(key: string, { trees }: Cell) {
  const [ox, oz] = cellOrigin(key);
  return trees.filter((_, i) => !covered(ox + trees[i - (i % 2)] / 10, oz + trees[i - (i % 2) + 1] / 10));
}

/** Takes the generic monuments out of the places where a landmark has its own. */
export function clearThings({ things }: Transport) {
  for (const [kind, list] of Object.entries(things) as [keyof Transport['things'], number[]][]) {
    if (!/statue|sculpture|bust|obelisk|stele|flame/.test(kind)) continue;
    things[kind] = list.filter((_, i) => !covered(list[i - (i % 4)], list[i - (i % 4) + 1]));
  }
}

/** What the card needs to know, in the shape of an ordinary building whose outline is the box round the model. */
export function card({ name, about, since }: Landmark, group: THREE.Group): Building {
  const { min, max } = new THREE.Box3().setFromObject(group);
  return { p: [min.x, min.z, max.x, min.z, max.x, max.z, min.x, max.z].map(v => Math.round(v * 10)), h: Math.round(max.y * 10), k: Kind.public, n: name, about, y: since };
}

/** Where a model stands in the way of somebody on foot, between the knee and the head: points every third of a metre, x and z by turns. */
export function footprint(group: THREE.Object3D) {
  const points: number[] = [];
  const seen = new Set<number>();
  const one = new THREE.Matrix4();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry;
    const p = position.array;
    for (let copy = 0; copy < (o instanceof THREE.InstancedMesh ? o.count : 1); copy++) {
      const m = (o instanceof THREE.InstancedMesh ? (o.getMatrixAt(copy, one), one.premultiply(o.matrixWorld)) : o.matrixWorld).elements;
      /** A coordinate of the vertex that starts at i: 0 is x, 1 is y, 2 is z. */
      const at = (i: number, k: number) => m[k] * p[i] + m[k + 4] * p[i + 1] + m[k + 8] * p[i + 2] + m[k + 12];
      const corner = (i: number) => (index ? index.getX(i) : i) * 3;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        const corners = [corner(i), corner(i + 1), corner(i + 2)];
        const [ya, yb, yc] = [at(corners[0], 1), at(corners[1], 1), at(corners[2], 1)];
        if (Math.max(ya, yb, yc) < 0.4 || Math.min(ya, yb, yc) > 1.6) continue;
        for (const height of [0.4, 0.95, 1.6]) {
          // The line in which a level plane cuts the triangle.
          const cut: number[] = [];
          for (const [s, t, from, to] of [[0, 1, ya, yb], [1, 2, yb, yc], [2, 0, yc, ya]]) if (from > height !== to > height) {
            const k = (height - from) / (to - from);
            for (const axis of [0, 2]) cut.push(at(corners[s], axis) * (1 - k) + at(corners[t], axis) * k);
          }
          if (cut.length < 4) continue;
          const parts = Math.ceil(Math.hypot(cut[2] - cut[0], cut[3] - cut[1]) / 0.35) || 1;
          for (let k = 0; k <= parts; k++) {
            const [x, z] = [cut[0] + ((cut[2] - cut[0]) * k) / parts, cut[1] + ((cut[3] - cut[1]) * k) / parts];
            const key = Math.floor(x * 3) * 200_003 + Math.floor(z * 3);
            if (seen.has(key)) continue;
            seen.add(key);
            points.push(x, z);
          }
        }
      }
    }
  });
  return points;
}
