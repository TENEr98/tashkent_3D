import type { Entrance } from '../engine/metro/stationEntrances.ts';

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

/** https://daryo.uz/2026/05/01/tashkent-nadzemnoe-metro-grafik-raboty/, read on 1 January 2027: the ring above ground stops an hour earlier. */
export const hours = (line: string): [number, number] => [5, line === 'Кольцевая' ? 23 : 24];

/** Seconds between trains in rush hours, from the operator's announcement of 28 December 2026. */
export const INTERVALS: Record<string, number> = { Чиланзарская: 180, Узбекистанская: 240, Юнусабадская: 420, Кольцевая: 540 };

/** Passages between stations of different lines: https://ru.wikipedia.org/wiki/Ташкентский_метрополитен, read on 1 January 2027. */
export const CHANGES: [string, string][] = [['Пахтакор', 'Алишер Навои'], ['Сквер Амира Тимура', 'Юнyc Раджаби'], ['Айбек', 'Минг Урик'], ['Дустлик', 'Технопарк'], ['Чинара', 'Кипчак']];
