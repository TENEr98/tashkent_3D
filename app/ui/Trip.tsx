import { useEffect, useState } from 'react';
import type { CityScene } from '../../engine/scene.ts';
import { bikeWay, avenueShare, BIKE_KMH } from '../../engine/traffic/cycle.ts';
import { childWay, CHILD_PACE } from '../../engine/traffic/school.ts';
import type { Walkways } from '../../engine/traffic/route.ts';
import type { ParksData } from '../../engine/ground/parks-layout.ts';
import type { SearchEntry, Transport } from '../../engine/types.ts';
import { type Kind, placesOf } from './places.ts';
import { loadStreets } from './streets-load.ts';
import { loadWalkways } from './walkways.ts';
import './tools.css';

const json = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));
type Place = ReturnType<typeof placesOf>[number];
export type TripMode = 'school' | 'bike';
const SHOWN = 5;

/** The way to school on foot, or the way on a bicycle to a place nearby: the route on the map, and what is on it. */
export function Trip({ mode, scene, onClose }: { mode: TripMode; scene: CityScene; onClose(): void }) {
  const [from] = useState(() => scene.whereAmI() ?? { x: 0, z: 0 });
  const [ready, setReady] = useState<{ options: Place[]; results: Map<Place, Shown> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<Place | null>(null);

  useEffect(() => {
    let stale = false;
    (async () => {
      const [names, parks, transport, ways] = await Promise.all([json('search'), json('parks'), json('transport'), loadWalkways()]) as [SearchEntry[], ParksData, Transport, Walkways];
      const places = placesOf(names, parks, transport);
      const kinds: Kind[] = mode === 'school' ? ['school'] : ['school', 'metro', 'park'];
      const dist = (p: Place) => Math.hypot(p.x - from.x, p.z - from.z);
      const candidates = places.filter(p => kinds.includes(p.kind)).sort((a, b) => dist(a) - dist(b)).slice(0, SHOWN);
      // The streets are read once for all of them; only the places a way leads to are offered.
      const streets = await loadStreets([from, ...candidates]);
      const results = new Map<Place, Shown>();
      for (const place of candidates) {
        const shown = compute(mode, ways, streets, from, place);
        if (shown.route) results.set(place, shown);
      }
      if (stale) return;
      setReady({ options: candidates.filter(p => results.has(p)), results });
    })().catch(error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [mode, from]);
  useEffect(() => {
    if (ready && !chosen) setChosen(ready.options[0] ?? null);
  }, [ready, chosen]);

  const shown = ready && chosen ? ready.results.get(chosen) ?? null : null;
  // The route is drawn while the panel is open; its crossings are marked with points of danger.
  useEffect(() => {
    if (!shown?.route) return;
    scene.showRoute('trip', shown.points, mode === 'school' ? '#1fbf62' : '#2166ac', 30);
    shown.danger.forEach((d, i) => scene.mark(`danger${i}`, d, '#d6336c', 60));
    return () => {
      scene.showRoute('trip', null);
      for (let i = 0; i < shown.danger.length; i++) scene.mark(`danger${i}`, null);
    };
  }, [scene, shown, mode]);

  const title = mode === 'school' ? 'Дорога в школу' : 'На велосипеде';
  return (
    <section className="history tool trip" aria-label={title}>
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{title}</h2>
      {failed && <p role="alert">Данные не загрузились. Откройте окно ещё раз позже.</p>}
      {!ready && !failed && <p role="status">Считаем дорогу…</p>}
      {ready && ready.options.length === 0 && <p role="status">От этого места по улицам нет пути, который подходит. Отойдите на улицу и откройте окно снова.</p>}
      {ready && ready.options.length > 0 && (
        <div className="row" role="group" aria-label="Куда">
          {ready.options.map((p, i) => <button key={`${p.kind}${p.name}${i}`} aria-pressed={chosen === p} onClick={() => setChosen(p)}>{p.name}</button>)}
        </div>
      )}
      {shown?.route && (
        <>
          <p role="status">
            {mode === 'school'
              ? `До «${chosen?.name}»: ${Math.round(shown.length)} м, примерно ${minutes(shown.length / (CHILD_PACE * 1000 / 60))} пешком (${CHILD_PACE} км в час). Переходов через дорогу: ${shown.danger.length}, из них со светофором: ${shown.lit}. Вдоль магистрали: ${Math.round(shown.along)} м.`
              : `До «${chosen?.name}» на велосипеде, ${BIKE_KMH} км в час: ${Math.round(shown.length)} м, примерно ${minutes(shown.length / (BIKE_KMH * 1000 / 60))}. Магистралей в пути: ${Math.round(shown.avenue * 100)}%, по кратчайшему пути: ${Math.round(shown.shortAvenue * 100)}%.`}
          </p>
          {mode === 'school' && <p><b>Пройдите этот путь вместе со взрослым и проверьте его.</b> Красные точки — переходы через дорогу.</p>}
          {mode === 'bike' && <p>В данных карты нет велодорожек, запретов и ограничений для велосипедов: они не учтены. Вести по этому пути и смотреть самому.</p>}
        </>
      )}
    </section>
  );
}

type Shown = ReturnType<typeof compute>;
/** Minutes as people say them: a short trip is less than a minute. */
const minutes = (m: number) => (m < 1 ? 'меньше минуты' : `${Math.round(m)} мин`);
/** The route and what is on it, for one trip. */
function compute(mode: TripMode, ways: Walkways, streets: Awaited<ReturnType<typeof loadStreets>>, from: { x: number; z: number }, to: { x: number; z: number }) {
  if (mode === 'school') {
    const way = childWay(ways, ways.edges, streets, from, to);
    if (!way) return { route: null, length: 0, points: [], danger: [], lit: 0, along: 0, avenue: 0, shortAvenue: 0 };
    return {
      route: way.route, length: way.route.length, points: way.route.points, along: way.along, avenue: 0, shortAvenue: 0,
      danger: way.crossings.map(c => ({ x: c.x, z: c.z })), lit: way.crossings.filter(c => c.light).length,
    };
  }
  const way = bikeWay(ways, ways.edges, streets, from, to);
  if (!way) return { route: null, length: 0, points: [], danger: [], lit: 0, along: 0, avenue: 0, shortAvenue: 0 };
  const shortest = ways.find(from, to, 'feet');
  return {
    route: way.route, length: way.route.length, points: way.route.points, along: 0, danger: [], lit: 0,
    avenue: way.avenue, shortAvenue: shortest ? avenueShare(shortest, ways.edges, streets) : 0,
  };
}
