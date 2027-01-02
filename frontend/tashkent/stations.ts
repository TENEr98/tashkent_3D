// How the inside of every metro station looks, as data; station.ts builds it.
// Made after photographs looked at for reference only: nothing is copied, and portraits are left as plain medallions.
// Sizes are judged by eye from the same photographs.

import type { Design } from '../../engine/metro/design.ts';

const commons = (category: string) => `https://commons.wikimedia.org/wiki/Category:${encodeURIComponent(category.replaceAll(' ', '_'))}`;
const file = (name: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replaceAll(' ', '_'))}`;

const GREY = ['#b9b8b2', '#c6c4bd', '#aeada8'];
const WHITE = ['#dcdcd8', '#e6e5e0', '#cfd0cd'];
const SAND = ['#d3c4a2', '#c9b48c', '#ddd2b6', '#c2ad8a'];
const PEACH = ['#d9bfa3', '#cda98a', '#e2d0b6', '#c7b598'];
const BLACK = '#26262a';
const RED = '#6b3a30';

/** Stations of the ring and of the southern stretch stand on a viaduct under the same steel arch. */
const elevated = (latin: string, source = '', closed = false): Design => ({
  latin,
  ceiling: { kind: 'canopy', closed },
  wall: { stone: ['#c9cdcf'], plinth: '#8b9094', letters: '#23408f' },
  floor: { pattern: 'plain', colours: ['#b4b5b3', '#74777a', '#9a9c9c'] },
  source: source || commons('Stations of Circle Line (Tashkent Metro)'),
  sure: !!source,
});

/** Keys are the names in transport.json. */
export const DESIGNS: Record<string, Design> = {
  // Чиланзарская
  Чинара: {
    latin: 'CHINOR',
    ceiling: { kind: 'vault', css: '#a9b0b5', skin: 'lattice' },
    wall: { stone: ['#8e9599', '#9aa1a5'], plinth: '#4a4f54', letters: '#1f3f95' },
    floor: { pattern: 'plain', colours: ['#a3a5a6', '#5d6063', '#8d8f90'] },
    source: commons('Chinor (Tashkent Metro)'), sure: true,
  },
  Янгихаёт: elevated('YANGIHAYOT', commons('Yangihayot (Tashkent Metro)'), true),
  Сергели: { ...elevated('SERGELI'), source: commons('Yangihayot (Tashkent Metro)') },
  Узгариш: { ...elevated("O'ZGARISH"), source: commons('Yangihayot (Tashkent Metro)') },
  Чаштепа: elevated('CHOSHTEPA', file('Choshtepa bekati.jpg'), true),
  Алмазар: {
    latin: 'OLMAZOR',
    columns: { sides: 4, step: 6.25, rings: [[0, 0.5, '#d9d6cb'], [3.7, 0.5, '#6a3a34'], [3.82, 0.5, '#d9d6cb'], [4, 0.5, '#6a3a34'], [4.12, 0.5, '#d9d6cb'], [4.6, 0.5, '#d9d6cb']] },
    ceiling: { kind: 'beams', css: '#e4e3dd', cornice: 'gold' },
    wall: { stone: ['#d5cfa8', '#c9bf94', '#dcd8bd', '#cdb691'], plinth: BLACK, letters: '#8a6a2c' },
    floor: { pattern: 'zigzag', colours: ['#a9aaa2', '#34363a', '#8e8f88'] },
    source: commons('Olmazor (Tashkent Metro)'), sure: true,
  },
  Чиланзар: {
    latin: 'CHILONZOR',
    ceiling: { kind: 'vault', css: '#e8e9e8', ribs: { step: 12.5, width: 0.5, art: 'plain', css: '#cfd1d0' } },
    wall: { stone: ['#d9d6cc', '#c9c4b8', '#e2e0d8'], plinth: BLACK, letters: '#6e6a60', panels: 'majolica' },
    floor: { pattern: 'plain', colours: ['#a5876c', '#7d6350', '#b89a7c'] },
    lamps: 'ring', source: commons('Chilonzor (Tashkent Metro)'), sure: true,
  },
  'Мирзо Улугбек': {
    latin: "MIRZO ULUG'BEK",
    columns: { sides: 4, step: 6.25, rings: [[0, 0.42, '#5a3524'], [4.6, 0.72, '#6d4027']] },
    ceiling: { kind: 'beams', css: '#d5d6cf', cornice: 'tubes' },
    wall: { stone: ['#c3c088', '#b3ad78', '#d0cda0', '#a9a06c'], plinth: '#4a2f24', letters: '#6b4a1e' },
    floor: { pattern: 'frames', colours: ['#a7aca2', '#2e3032', '#8c9088'] },
    light: 0.85, source: 'https://metrotashkent.narod.ru/pic/line1/50let/stpic_50let.htm', sure: true,
  },
  Новза: {
    latin: 'NOVZA',
    model: 'novza', build: () => import('./stations/novza.ts'),
    ceiling: { kind: 'vault', css: '#8f9090', ribs: { step: 12.5, width: 0.3, art: 'plain', css: '#4a3a30' } },
    wall: { stone: SAND, plinth: BLACK, letters: '#4a3a30', motif: 'frieze' },
    floor: { pattern: 'stripes', colours: ['#9b9c9a', '#7b4a3c', '#8a8b89'] },
    lamps: 'hexagons', light: 1, source: 'https://ru.wikipedia.org/wiki/Новза_(станция_метро)', sure: true,
    about: 'Открыта в 1977 году, до 2015 года называлась «Хамза». Архитекторы А. Лошкарёв, А. Хуршудов и Г. Чернов, художники Ш. Абдурашидов и А. Бухарбаев. Мозаика в вестибюле по произведениям Хамзы, рисунок здесь свой, по мотивам. Верхние залы построены примерно.',
  },
  'Миллий Бог': {
    latin: "MILLIY BOG'",
    columns: { sides: 4, step: 6.25, rings: [[0, 0.55, '#c8a57c'], [4.6, 0.55, '#c8a57c']] },
    ceiling: { kind: 'beams', css: '#e2e2de', cornice: 'lattice' },
    wall: { stone: ['#7d4a42', '#8a544a', '#70423b'], plinth: BLACK, letters: '#d9b36a' },
    floor: { pattern: 'zigzag', colours: ['#9a9a90', '#2b2c2e', '#7f8078'] },
    source: file('Milliy bogʻ metro bekati 13.jpg'), sure: true,
  },
  'Дружба Народов': {
    latin: "XALQLAR DO'STLIGI",
    columns: { sides: 16, step: 6.25, fluted: true, rings: [[0, 0.5, '#c4c6c4'], [3.4, 0.5, '#cfd1ce'], [4.7, 1.1, '#d8d9d6']] },
    ceiling: { kind: 'domes', css: '#a9aca6', dome: 'plain', domeCss: '#c9cbc5', spring: 4.1, rise: 0.7 },
    wall: { stone: WHITE, plinth: BLACK, letters: '#b08a3c', panels: 'friendship' },
    floor: { pattern: 'stars', colours: ['#a3a5a3', '#2f3133', '#8a8c8a'] },
    source: commons("Xalqlar Do‘stligi"), sure: true,
  },
  Пахтакор: {
    latin: 'PAXTAKOR',
    model: 'paxtakor', build: () => import('./stations/paxtakor.ts'),
    columns: { sides: 24, step: 6.25, rings: [[0, 0.56, '#2a2624'], [0.3, 0.55, '#d5b48c'], [3.6, 0.55, '#3b2f2a'], [3.68, 0.6, '#4b3a30'], [4.5, 1.05, '#8a6a48'], [4.6, 1.08, '#8a6a48']] },
    ceiling: { kind: 'beams', css: '#e8e8e4' },
    wall: { stone: PEACH, plinth: BLACK, letters: '#26262a', motif: 'cotton' },
    floor: { pattern: 'diamonds', colours: ['#aeaaa0', '#2b2c30', '#c0bcb0'] },
    light: 1.15, source: 'https://ru.wikipedia.org/wiki/Пахтакор_(станция_метро)', sure: true,
    about: 'Открыта 6 ноября 1977 года. Архитекторы Ф. Турсунов, А. Садыков, Т. Садыков. Хлопковая мозаика братьев Жарских и бегун с огнём Владимира Бурмакина показаны по мотивам, рисунок свой. Верхние залы примерные.',
  },
  'Мустакиллик майдони': {
    latin: 'MUSTAQILLIK MAYDONI',
    model: 'mustaqillik-maydoni', build: () => import('./stations/mustaqillik-maydoni.ts'),
    columns: { sides: 8, step: 6.25, rings: [[0, 0.5, '#bfc1be'], [3.7, 0.46, '#e4e4e0'], [4.3, 0.75, '#f0f0ec'], [4.7, 0.75, '#f0f0ec'], [5.2, 1.5, '#f4f4f0']] },
    ceiling: { kind: 'domes', css: '#d3d3cd', dome: 'plain', domeCss: '#f2f1ea', spring: 5, rise: 0.25 },
    wall: { stone: PEACH, plinth: '#5a3a34', letters: '#6a5030' },
    floor: { pattern: 'stars', colours: ['#a9a8a4', '#5a4a46', '#8a5a4c'] },
    lamps: 'crystal', light: 1.9, source: commons('Mustaqillik maydoni (Tashkent Metro)'), sure: true,
    about: 'Открыта в 1977 году. Архитекторы Л. Адамов, А. Адылова, С. Адылов и Л. Попов, люстры Ирены Липене. Верхние залы построены примерно.',
  },
  'Сквер Амира Тимура': {
    latin: 'AMIR TEMUR XIYOBONI',
    columns: { sides: 4, step: 6.25, rings: [[0, 0.5, '#d8c6b2'], [4.6, 0.5, '#d8c6b2']] },
    ceiling: { kind: 'beams', css: '#dcdcd8' },
    wall: { stone: ['#d9b8a0', '#cfa48c', '#e3cdb6', '#c39a86'], plinth: '#4a3d38', letters: '#6a5030' },
    floor: { pattern: 'stripes', colours: ['#a8a7a2', '#4a4a4c', '#8f8e8a'] },
    source: commons('Amir Temur Xiyoboni'), sure: true,
  },
  'Хамид Алимджан': {
    latin: 'HAMID OLIMJON',
    model: 'hamid-olimjon', build: () => import('./stations/hamid-olimjon.ts'),
    ceiling: { kind: 'vault', css: '#eceae6', ribs: { step: 12, width: 2.9, art: 'ceramic', css: '#2f7a5a' } },
    wall: { stone: SAND, plinth: '#33241e', letters: '#6a5030', motif: 'frieze' },
    floor: { pattern: 'plain', colours: ['#8f918f', '#5c5e5e', '#a2a4a2'] },
    lamps: 'torch', light: 2.1, source: 'https://ru.wikipedia.org/wiki/Хамида_Алимджана_(станция_метро)', sure: true,
    about: 'Открыта 18 августа 1980 года. Архитекторы Я. Мансуров, В. Русанов, А. Табибов, Х. Убайдуллаев и В. Махмудов, керамика М. Усманова и И. Шермухамедова, торшеры Ирены Липиене, скульптор И. Джаббаров. Букеты на арках и панно в торцах показаны по мотивам, рисунок свой. Горельеф поэта не показан: его снимка не нашлось. Второй торец, верхние залы и лестницы построены примерно.',
  },
  Пушкин: {
    latin: 'PUSHKIN',
    columns: { sides: 4, step: 6.25, rings: [[0, 0.52, '#cdb9a0'], [4.6, 0.52, '#d9c9b2']] },
    ceiling: { kind: 'coffers', css: '#dad6c4', sides: 6, r: 0.62, count: [4, 4], back: '#bdb8a4' },
    wall: { stone: ['#cbc4b2', '#bdb39c', '#d6d0c0'], plinth: BLACK, letters: '#5a4a30' },
    floor: { pattern: 'plain', colours: ['#8a8a86', '#5e5e5c', '#9c9c98'] },
    lamps: 'candles', source: 'https://www.alamy.com/tashkent-uzbekistan-march-24-2025-inside-the-pushkin-metro-station-interior-image665369350.html', sure: true,
  },
  'Буюк Ипак Йули': {
    latin: "BUYUK IPAK YO'LI",
    ceiling: { kind: 'vault', css: '#d3d3d2' },
    wall: { stone: ['#c9beab', '#8f8a78', '#d8d0c0', '#a58f7a'], plinth: '#5a3a34', letters: '#4a3a2a', motif: 'mosaic' },
    floor: { pattern: 'diamonds', colours: ['#b3aea6', '#9a5f4c', '#c2beb6'] },
    lamps: 'skylight', source: 'https://www.alamy.com/interior-of-buyuk-ipak-yoli-station-in-the-tashkent-metro-in-uzbekistan-image223194074.html', sure: true,
  },

  // Узбекистанская
  Беруни: {
    latin: 'BERUNIY',
    model: 'beruniy', build: () => import('./stations/beruniy.ts'),
    ceiling: { kind: 'vault', css: '#e2e3e3', skin: 'pyramids' },
    wall: { stone: WHITE, plinth: BLACK, letters: '#8a6a2c' },
    floor: { pattern: 'diamonds', colours: ['#c0beb6', '#4c4e52', '#b07c64'] },
    lamps: 'gold', light: 1.9, source: 'https://ru.wikipedia.org/wiki/Беруни_(станция_метро)', sure: true,
    about: 'Открыта в 1991 году. Архитекторы Ф. Музаффарова и А. Табибов, люстры Ш. Жалиловой, надпись в верхнем зале А. Хатамова. Афиши на щитах придуманы, верхние залы построены примерно.',
  },
  Тинчлик: {
    latin: 'TINCHLIK',
    model: 'tinchlik', build: () => import('./stations/tinchlik.ts'),
    columns: { sides: 4, step: 6.25, strip: '#c08a74', rings: [[0, 0.52, '#8a5a4a'], [0.25, 0.5, '#8f959a'], [4.3, 0.5, '#a4a9ac']] },
    ceiling: { kind: 'nave', css: '#e9eaea' },
    wall: { stone: SAND, plinth: '#6a4a40', letters: '#6a5030', motif: 'relief' },
    floor: { pattern: 'diamonds', colours: ['#b3b2ac', '#5a5d62', '#c2c1ba'] },
    lamps: 'candles', light: 1.3, source: 'https://ru.wikipedia.org/wiki/Тинчлик_(станция_метро)', sure: true,
    about: 'Открыта в 1991 году. Архитекторы Я. Мансуров и С. Козимов, керамика Р. Мухамаджонова и А. Каюмова, люстры А. Флита. Рельеф на стенах сложен по мотивам, рисунок и порядок свои. Верхние залы построены примерно.',
  },
  Чорсу: {
    latin: 'CHORSU',
    model: 'chorsu', build: () => import('./stations/chorsu.ts'),
    ceiling: { kind: 'vault', css: '#eceae4', ribs: { step: 6.25, width: 1.3, art: 'plain', css: '#dcb98c' } },
    wall: { stone: ['#e0ddd2', '#d3cfc2'], plinth: '#3a3c42', letters: '#27346e', motif: 'waves' },
    floor: { pattern: 'cross', colours: ['#bcb9ac', '#3a3c42', '#a5a296'] },
    light: 1.35, source: 'https://ru.wikipedia.org/wiki/Чорсу_(станция_метро)', sure: true,
    about: 'Открыта в 1989 году. Архитекторы А. Лошкарёв, А. Хуршудов и С. Козимов, керамика Ю. Кима. Рельефы в торцах и водопад на лестнице показаны по мотивам, рисунок свой. Верхние залы построены примерно.',
  },
  'Гафур Гулям': {
    latin: "G'AFUR G'ULOM",
    model: 'gafur-gulom', build: () => import('./stations/gafur-gulom.ts'),
    columns: { sides: 20, step: 6.25, fluted: true, rings: [[0, 0.5, '#123c3a'], [3.3, 0.48, '#17504b'], [4, 0.6, '#1e6a5e'], [4.5, 0.95, '#174f58'], [4.6, 1, '#d9d9d2']] },
    ceiling: { kind: 'coffers', css: '#e6e4dc', sides: 24, r: 0.6, count: [4, 4], back: '#fff8e6', glow: true },
    wall: { stone: ['#d3c4a4', '#c4b08c', '#ddd2bc', '#b9a380'], plinth: '#5c322c', letters: '#e6d9b8', motif: 'band' },
    floor: { pattern: 'stripes', colours: ['#b4b2ac', '#2c2e34', '#a5664e'] },
    light: 1.05, source: 'https://ru.wikipedia.org/wiki/Гафура_Гуляма_(станция_метро)', sure: true,
    about: 'Открыта в 1989 году. Архитекторы А. Табибов и Ф. Музаффаров, керамика Сапарнияза Султанмуратова. Деревья на стенах показаны по мотивам, рисунок свой. Верхние залы построены примерно.',
  },
  'Алишер Навои': {
    latin: 'ALISHER NAVOIY',
    model: 'alisher-navoiy', build: () => import('./stations/alisher-navoiy.ts'),
    columns: { sides: 4, step: 6.25, rings: [[0, 0.56, '#a8a49a'], [2.7, 0.5, '#c4c0b6'], [3, 0.5, '#c4c0b6']] },
    ceiling: { kind: 'domes', css: '#7fa3bd', dome: 'flowers', domeCss: '#dfe8ea', arches: '#c3c0b8', spring: 2.9, rise: 1.7 },
    wall: { stone: ['#b9b3a4', '#a39a8a', '#c7c1b0', '#aea48e'], plinth: '#4a2c26', letters: '#33302a', panels: 'poems' },
    floor: { pattern: 'stars', colours: ['#a5694a', '#2f3436', '#b9b6aa'] },
    light: 1.35, source: 'https://ru.wikipedia.org/wiki/Алишера_Навои_(станция_метро)', sure: true,
    about: 'Открыта 8 декабря 1984 года. Архитекторы В. Махмудов и Я. Мансуров, орнамент Р. Мухамаджонова и А. Рахимова, панно Чингиза Ахмарова, керамика А. Шаймурадова. Сцены поэм Навои и роспись куполов показаны по мотивам, рисунок свой. Крайние панно и верхние залы примерные.',
  },
  Узбекистан: {
    latin: "O'ZBEKISTON",
    model: 'ozbekiston', build: () => import('./stations/ozbekiston.ts'),
    ceiling: { kind: 'vault', css: '#e2e0d8', ribs: { step: 7.5, width: 0.9, art: 'relief', css: '#f2f0ea' } },
    wall: { stone: ['#a9ada4', '#969c92', '#b9bcb2'], plinth: BLACK, letters: '#c9a24e', motif: 'frieze' },
    floor: { pattern: 'plain', colours: ['#aeada4', '#7d7d76', '#bab9b0'] },
    lamps: 'cotton', light: 1.7, source: commons('Oʻzbekiston'), sure: true,
    about: 'Открыта в 1984 году. Архитекторы Р. Файзуллаев, С. Адылов, А. Табибов и Ф. Музаффарова, светильники В. Дудина, керамика Р. Мухамаджанова, ганч А. Султанова. Мозаики Абдумалика Бухарбаева показаны по мотивам, рисунок свой. Верхние залы построены примерно.',
  },
  Космонавтов: {
    latin: 'KOSMONAVTLAR',
    model: 'kosmonavtlar', build: () => import('./stations/kosmonavtlar.ts'),
    columns: { sides: 10, step: 6.25, rings: [[0, 0.45, '#1c1f20'], [0.2, 0.42, '#23493d'], [1.6, 0.42, '#2f5a4a'], [3.1, 0.42, '#1f4439'], [4.4, 0.42, '#356350']] },
    ceiling: { kind: 'coffers', css: '#a3a29b', sides: 28, r: 0.95, count: [2, 1], back: '#fff3d6', glow: true, middle: 'milkyway' },
    wall: { stone: ['#0c1030'], plinth: '#15161a', letters: '#1b1d22', motif: 'cosmos', panels: 'cosmos' },
    floor: { pattern: 'frames', colours: ['#c4c1b4', '#2b3036', '#9b9a90'] },
    light: 1, source: 'https://ru.wikipedia.org/wiki/Космонавтлар', sure: true,
    about: 'Открыта в 1984 году. Архитекторы С. Сутягин и С. Соколов, оформление Н. Ситнековой. Медальоны Арнольда Гана показаны по мотивам, рисунок свой. Верхние залы построены примерно.',
  },
  Айбек: {
    latin: 'OYBEK',
    model: 'oybek', build: () => import('./stations/oybek.ts'),
    columns: { sides: 4, step: 6.25, strip: '#2f5a44', rings: [[0, 0.55, '#2a2826'], [0.2, 0.52, '#d0c3a8'], [4.3, 0.52, '#d0c3a8']] },
    ceiling: { kind: 'nave', css: '#eeefee' },
    wall: { stone: SAND, plinth: BLACK, letters: '#4a3a20' },
    floor: { pattern: 'frames', colours: ['#aeb0ae', '#3a3d42', '#9b9d9b'] },
    light: 2.1, source: 'https://ru.wikipedia.org/wiki/Айбек_(станция_метро)', sure: true,
    about: 'Открыта 8 декабря 1984 года. Архитектор Ф. Музаффарова, керамика М. Мамажонова. Панно скульптора Озада Хабибуллина над лестницами показаны по мотивам, рисунок свой. Лестница посреди платформы ведёт к переходу на Юнусабадскую линию, это написано на табличке над ней; что за дверью внизу, не показано. Верхние залы построены примерно.',
  },
  Ташкент: {
    latin: 'TOSHKENT',
    model: 'toshkent', build: () => import('./stations/toshkent.ts'),
    columns: { sides: 4, step: 6.25, rings: [[0, 0.52, '#cbb99a'], [3.4, 0.52, '#6f93b5'], [3.55, 0.6, '#27457a'], [4.3, 0.72, '#8fb0c8'], [4.6, 0.72, '#8fb0c8']] },
    ceiling: { kind: 'beams', css: '#eceae2' },
    wall: { stone: PEACH, plinth: BLACK, letters: '#27457a', panels: 'blue' },
    floor: { pattern: 'stripes', colours: ['#c4bca8', '#2e3034', '#b0a894'] },
    light: 1.4, source: 'https://ru.wikipedia.org/wiki/Ташкент_(станция_метро)', sure: true,
    about: 'Открыта 8 декабря 1984 года под площадью Северного вокзала. Архитектор А. Табибов, керамические панно Сапарнияза Султанмуратова, рельеф над лестницей О. Хабибуллина. Панно и рельеф показаны по мотивам, рисунок свой: на щите вместо герба 1981 года город, солнце, хлопок и гвоздика. Рельеф у второй лестницы и верхние залы построены примерно.',
  },
  Машиносозлар: {
    latin: 'MASHINASOZLAR',
    model: 'mashinasozlar', build: () => import('./stations/mashinasozlar.ts'),
    columns: { sides: 4, step: 6, rings: [[0, 0.5, '#8f6552'], [3.67, 0.5, '#8f6552']] },
    ceiling: { kind: 'nave', css: '#dfe2dc' },
    wall: { stone: ['#a5a8a6', '#959997', '#b3b6b3'], plinth: BLACK, letters: '#4a4c4c', motif: 'dado' },
    floor: { pattern: 'plain', colours: ['#a19f96', '#6a6962', '#b0aea4'] },
    lamps: 'ice', light: 1.35, source: 'https://ru.wikipedia.org/wiki/Машинасозлар_(станция_метро)', sure: true,
    about: 'Открыта в 1987 году. Архитектор А. Одилова, светильники из литого стекла В. Гана. Второй вестибюль открыли в декабре 2025 года. Верхние залы построены примерно, у старого выхода стекло над лестницей в жизни снято.',
  },
  Дустлик: {
    latin: "DO'STLIK",
    model: 'dostlik', build: () => import('./stations/dostlik.ts'),
    ceiling: { kind: 'vault', css: '#d9dfe6', ribs: { step: 12, width: 4.7, art: 'lattice', css: '#8f887c' } },
    wall: { stone: ['#857d76', '#77726f', '#94897e', '#6a6664'], plinth: '#1f1e20', letters: '#d9d5c8' },
    floor: { pattern: 'diamonds', colours: ['#b0afaa', '#5a5c60', '#9c9b96'] },
    light: 1.2, source: 'https://ru.wikipedia.org/wiki/Дустлик_(станция_метро)', sure: true,
    about: 'Открыта в 1987 году. Архитекторы О. Айдинова, А. Дашкевич и Б. Курбанходжаев. Восемь поясов из гнутого металла, в ячейках горят лампы. Афиши придуманы, верхние залы построены примерно.',
  },

  // Юнусабадская
  Туркистан: {
    latin: 'TURKISTON',
    columns: { sides: 24, step: 6.25, strip: '#2b3a6a', rings: [[0, 0.5, '#c9ccce'], [0.2, 0.42, '#eef0f0'], [3.7, 0.42, '#f2f3f3'], [4.2, 0.6, '#f2f3f3'], [4.8, 1.3, '#f2f3f3']] },
    ceiling: { kind: 'domes', css: '#eceeed', dome: 'star', domeCss: '#5a6068', spring: 4.6, rise: 0.3 },
    wall: { stone: ['#dccfb4', '#d6c8aa', '#e0d5bd'], plinth: BLACK, letters: '#7a5a2c', panels: 'gold' },
    floor: { pattern: 'stripes', colours: ['#c9cacb', '#77797c', '#a9abad'] },
    light: 1.1, source: file('Станция метро Туркистон.jpg'), sure: true,
  },
  Юнусабад: {
    latin: 'YUNUSOBOD',
    columns: { sides: 24, step: 6.25, strip: '#a5814e', rings: [[0, 0.62, '#5a4a3e'], [0.2, 0.5, '#e9ebeb'], [4.6, 0.5, '#f0f1f1']] },
    ceiling: { kind: 'grid', css: '#26282c' },
    wall: { stone: ['#cfc8b8', '#d8d2c4', '#c5bda9'], plinth: '#3a3f42', letters: '#e6e6e0', motif: 'band' },
    floor: { pattern: 'plain', colours: ['#b3a48e', '#8c7f6c', '#c0b29c'] },
    light: 0.9, source: commons('Yunusobod'), sure: true,
  },
  Шахристан: {
    latin: 'SHAHRISTON',
    side: true,
    columns: { sides: 4, step: 6.25, rings: [[0, 0.4, '#5a3530'], [4.1, 0.4, '#2a2220'], [4.2, 0.45, '#3a2c28'], [4.6, 0.75, '#3a2c28']] },
    ceiling: { kind: 'beams', css: '#e2e1da' },
    wall: { stone: ['#cfc4a8', '#c4b898', '#d8cfb8'], plinth: BLACK, letters: '#4a3a24' },
    floor: { pattern: 'plain', colours: ['#a9a594', '#7a776a', '#b5b1a0'] },
    source: commons('Shahriston (Tashkent Metro)'), sure: true,
  },
  Бадамзар: {
    latin: 'BODOMZOR',
    ceiling: { kind: 'vault', css: '#eeefef', skin: 'straps' },
    wall: { stone: ['#e6e7e6', '#eeefee'], plinth: '#6b3a2c', letters: '#2b2a2a' },
    floor: { pattern: 'stars', colours: ['#c9beaa', '#4c4a4c', '#b08a74'] },
    lamps: 'tree', source: commons('Bodomzor'), sure: true,
  },
  Минор: {
    latin: 'MINOR',
    columns: { sides: 4, step: 6.25, rings: [[0, 0.46, '#5c332c'], [4.6, 0.46, '#6b3d34']] },
    ceiling: { kind: 'beams', css: '#e6e4da' },
    wall: { stone: ['#d3c8ac', '#c9bb9c', '#dcd3bc'], plinth: BLACK, letters: '#5c332c', motif: 'pilasters' },
    floor: { pattern: 'stripes', colours: ['#a7a69e', '#33363a', '#a0674e'] },
    lamps: 'fans', source: commons('Minor (Tashkent Metro)'), sure: true,
  },
  'Абдулла Кадыри': {
    latin: 'ABDULLA QODIRIY',
    columns: { sides: 4, step: 6.25, rings: [[0, 0.62, '#5a4030'], [0.15, 0.6, '#c8b79a'], [4.2, 0.6, '#c8b79a']] },
    ceiling: { kind: 'nave', css: '#f0f0ee' },
    wall: { stone: ['#c4b48e', '#b5a47c', '#cfc2a0'], plinth: BLACK, letters: '#c9a878', motif: 'band' },
    floor: { pattern: 'stripes', colours: ['#a5a6a2', '#4a4d50', '#a5745a'] },
    lamps: 'brass', source: file('Abdulla Qodirii station of Tashkent metro on Yunusabad Line in Tashkent Uzbekistan.jpg'), sure: true,
  },
  // The y and c in the first word are Latin letters in the map itself.
  'Юнyc Раджаби': {
    latin: 'YUNUS RAJABIY',
    columns: { sides: 8, step: 6.25, rings: [[0, 0.62, '#8a6442'], [0.5, 0.66, '#a07a52'], [0.6, 0.5, '#a9acab'], [3.3, 0.46, '#8a6442'], [3.45, 0.75, '#fff2d0'], [3.85, 0.85, '#8a6442'], [4, 0.55, '#a07a52'], [4.4, 0.6, '#dcdcd8']] },
    ceiling: { kind: 'nave', css: '#e9eae9' },
    wall: { stone: ['#d3d5d6', '#c4c7c8', '#dee0e0'], plinth: '#3a2c28', letters: '#a5803c', motif: 'dado' },
    floor: { pattern: 'diamonds', colours: ['#b3b3ae', '#3a3d42', '#c4c4be'] },
    lamps: 'gold', source: file('Yunus Rajabiy metro station 2023.jpg'), sure: true,
  },
  'Минг Урик': {
    latin: "MING O'RIK",
    columns: { sides: 4, step: 6.25, rings: [[0, 0.6, '#5a4038'], [0.15, 0.55, '#dcb498'], [4.6, 0.55, '#e3c0a6']] },
    ceiling: { kind: 'coffers', css: '#ecdcd2', sides: 4, r: 1.3, count: [1, 1], back: '#f4e6dc', middle: 'crystal' },
    wall: { stone: ['#a9ada2', '#9a9f94', '#b7baae'], plinth: BLACK, letters: '#7a3a2c', motif: 'pilasters' },
    floor: { pattern: 'diamonds', colours: ['#c9c4b8', '#a5654c', '#d3cfc4'] },
    source: file('Ming Orik.jpg'), sure: true,
  },

  // Кольцевая
  Кипчак: elevated('QIPCHOQ'),
  Туран: elevated('TURON'),
  Курувчилар: elevated('QURUVCHILAR'),
  Ханабад: elevated('XONOBOD'),
  Таларык: elevated('TOLARIQ'),
  Киёт: elevated('QIYOT'),
  Матонат: elevated('MATONAT'),
  Куйлюк: elevated("QO'YLIQ", 'https://metrotashkent.narod.ru/pic/line_circle/kuylyuk/stpic3_kuylyuk.htm'),
  Янгиабад: elevated('YANGIOBOD'),
  Рахат: elevated('ROHAT'),
  Алмас: elevated('OLMOS'),
  Тузель: elevated('TUZEL', 'https://metrotashkent.narod.ru/pic/line_circle/tuzel/stpic6_tuzel.htm'),
  Яшнабад: elevated('YASHNOBOD'),
  Технопарк: { ...elevated('TEXNOPARK', commons('Texnopark (Tashkent Metro)')), side: true, ceiling: { kind: 'hall' } },
};

/** Plain look for a station nobody has described yet. */
export const PLAIN: Omit<Design, 'latin'> = {
  columns: { sides: 4, step: 6.25, rings: [[0, 0.5, '#bdbab2'], [4.6, 0.5, '#cbc8c0']] },
  ceiling: { kind: 'beams', css: '#dededa' },
  wall: { stone: GREY, plinth: BLACK, letters: RED },
  floor: { pattern: 'plain', colours: ['#a5a5a1', '#6a6a68', '#b2b2ae'] },
  source: '', sure: false,
};
export const designOf = (name: string): Design => DESIGNS[name] ?? { ...PLAIN, latin: name };

/** Stations modelled after photographs of their own. */
export const OWN_DESIGN = Object.keys(DESIGNS).filter(name => DESIGNS[name].sure);
