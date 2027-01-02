import { useEffect, useRef, useState } from 'react';
import type { CityScene, Spot } from '../../../../../engine/scene.ts';
import { avenueShare, bikeWay, BIKE_KMH } from '../../../../../engine/traffic/cycle.ts';
import { childWay, CHILD_PACE } from '../../../../../engine/traffic/school.ts';
import type { Walkways } from '../../../../../engine/traffic/route.ts';
import type { ParksData } from '../../../../../engine/ground/parks-layout.ts';
import type { Crossing, Streets } from '../../../../../engine/traffic/streets.ts';
import type { SearchEntry, Transport, WalkEdge } from '../../../../../engine/types.ts';
import { type Everyday, placesOf } from '../../../entities/place/index.ts';
import { loadCity, loadWalkways } from '../../../entities/street/index.ts';
import '../../../shared/ui/panel.css';

const json = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));
type Place = ReturnType<typeof placesOf>[number];
export type TripMode = 'school' | 'bike';
const SHOWN = 5;
const GREEN = '#1a7f37';
const RED = '#d6336c';
/** Minutes as people say them: a short trip is less than a minute. */
const minutes = (m: number) => (m < 1 ? 'меньше минуты' : `${Math.round(m)} мин`);

interface Result {
  points: number[];
  length: number;
  minutes: number;
  /** School: metres that run beside an avenue. */
  along: number;
  /** School: crossings of avenues and the number without a light. */
  crossings: Crossing[];
  unlit: number;
  /** Bicycle: share of the way along avenues, and of the shortest way. */
  avenue: number;
  shortAvenue: number;
}

/** The way to school on foot, or the way on a bicycle to a place nearby: the route on the map, and what is on it. */
export function Trip({ mode, scene, point, onClose }: { mode: TripMode; scene: CityScene; /** Where the map has been clicked: the home of the child, or where the bicycle is to go. */ point: Spot | null; onClose(): void }) {
  const [from, setFrom] = useState(() => scene.whereAmI() ?? { x: 0, z: 0 });
  const [goal, setGoal] = useState<Place | null>(null);
  const [ready, setReady] = useState<{ options: Place[]; results: Map<Place, Result> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<Place | null>(null);

  const seen = useRef(point);
  useEffect(() => {
    scene.ask(true);
    return () => scene.ask(false);
  }, [scene]);
  useEffect(() => {
    if (!point || point === seen.current) return;
    seen.current = point;
    setChosen(null);
    if (mode === 'school') setFrom(point);
    else setGoal({ kind: 'park', name: 'точка на карте', x: point.x, z: point.z });
  }, [mode, point]);

  useEffect(() => {
    let stale = false;
    setReady(null);
    (async () => {
      const [names, parks, transport, ways] = await Promise.all([json('search'), json('parks'), json('transport'), loadWalkways()]) as [SearchEntry[], ParksData, Transport, Walkways];
      const places = placesOf(names, parks, transport);
      const kinds: Everyday[] = mode === 'school' ? ['school'] : ['school', 'metro', 'park'];
      const dist = (p: Place) => Math.hypot(p.x - from.x, p.z - from.z);
      // A large park has several gates of one name: the nearest will do.
      const nearest = places.filter(p => kinds.includes(p.kind)).sort((a, b) => dist(a) - dist(b)).filter((p, i, all) => all.findIndex(q => q.name === p.name) === i).slice(0, SHOWN);
      const candidates = goal ? [goal, ...nearest] : nearest;
      const city = await loadCity([from, ...candidates]);
      const results = new Map<Place, Result>();
      for (const place of candidates) {
        const r = compute(mode, ways, ways.edges as WalkEdge[], city.streets, from, place);
        if (r) results.set(place, r);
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
  }, [mode, from, goal]);
  useEffect(() => {
    // What was chosen before another start or goal is not among the new ways.
    if (ready && !(chosen && ready.results.has(chosen))) setChosen(ready.options[0] ?? null);
  }, [ready, chosen]);

  const shown = ready && chosen ? ready.results.get(chosen) ?? null : null;
  // The whole of the way is in sight.
  useEffect(() => {
    if (!shown) return;
    const side = (k: number) => { const all = shown.points.filter((_, i) => i % 2 === k); return [Math.min(...all), Math.max(...all)]; };
    const [[x0, x1], [z0, z1]] = [side(0), side(1)];
    scene.flyTo((x0 + x1) / 2, (z0 + z1) / 2, Math.max(320, Math.max(x1 - x0, z1 - z0) * 1.5));
  }, [scene, shown]);
  // The route is drawn while the panel is open; crossings are marked: green with a light, red without.
  useEffect(() => {
    if (!shown) return;
    // The longer the way, the higher one looks from, and the wider the line.
    scene.showRoute('trip', shown.points, mode === 'school' ? '#1fbf62' : '#ff7a1a', Math.max(30, shown.length / 14));
    shown.crossings.forEach((c, i) => scene.mark(`cross${i}`, c, c.light ? GREEN : RED, 60));
    return () => {
      scene.showRoute('trip', null);
      shown.crossings.forEach((_, i) => scene.mark(`cross${i}`, null));
    };
  }, [scene, shown, mode]);

  const title = mode === 'school' ? 'Дорога в школу' : 'На велосипеде';
  return (
    <section className="history tool trip" aria-label={title}>
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{title}</h2>
      <p className="ask">{mode === 'school' ? 'Щёлкните по карте там, где ваш дом: путь начнётся оттуда.' : 'Выберите место или щёлкните по карте, куда поедем.'}</p>
      {failed && <p role="alert">Данные не загрузились. Откройте окно ещё раз позже.</p>}
      {!ready && !failed && <p role="status">Считаем дорогу…</p>}
      {ready && ready.options.length === 0 && <p role="status">От этого места по улицам нет пути, который подходит. Отойдите на улицу и откройте окно снова.</p>}
      {ready && ready.options.length > 0 && (
        <div className="row" role="group" aria-label="Куда">
          {ready.options.map((p, i) => <button key={`${p.kind}${p.name}${i}`} aria-pressed={chosen === p} onClick={() => setChosen(p)}>{p.name}</button>)}
        </div>
      )}
      {shown && mode === 'school' && (
        <>
          <p role="status">
            До «{chosen?.name}»: {Math.round(shown.length)} м, примерно {minutes(shown.minutes)} пешком ({CHILD_PACE} км в час).
            Переходов магистрали: {shown.crossings.length}, из них без светофора: {shown.unlit}. Вдоль магистрали: {Math.round(shown.along)} м.
          </p>
          {shown.unlit > 0 && <p role="alert">Без перехода магистрали без светофора сюда не дойти.</p>}
          <ul className="fifteen-legend">
            <li><i style={{ background: GREEN }} aria-hidden="true" />переход со светофором</li>
            <li><i style={{ background: RED }} aria-hidden="true" />переход без светофора</li>
          </ul>
          <p><b>Пройдите этот путь вместе со взрослым и проверьте его.</b></p>
        </>
      )}
      {shown && mode === 'bike' && (
        <>
          <p role="status">
            До «{chosen?.name}» на велосипеде, {BIKE_KMH} км в час: {Math.round(shown.length)} м, примерно {minutes(shown.minutes)}.
            Магистралей в пути: {Math.round(shown.avenue * 100)}%, по кратчайшему пути: {Math.round(shown.shortAvenue * 100)}%.
          </p>
          <p>В данных карты нет велодорожек, запретов и ограничений для велосипедов. Они не учтены: смотрите по сторонам сами.</p>
        </>
      )}
    </section>
  );
}

/** The route and what is on it, for one trip. */
function compute(mode: TripMode, ways: Walkways, walk: WalkEdge[], streets: Streets, from: { x: number; z: number }, to: { x: number; z: number }): Result | null {
  if (mode === 'school') {
    const way = childWay(ways, walk, streets, from, to);
    if (!way) return null;
    return { points: way.route.points, length: way.route.length, minutes: way.route.length / (CHILD_PACE * 1000 / 60), along: way.along, crossings: way.crossings, unlit: way.unlit, avenue: 0, shortAvenue: 0 };
  }
  const way = bikeWay(ways, walk, streets, from, to);
  if (!way) return null;
  const shortest = ways.find(from, to, 'feet');
  return { points: way.route.points, length: way.route.length, minutes: way.minutes, along: 0, crossings: [], unlit: 0, avenue: way.avenue, shortAvenue: shortest ? avenueShare(shortest, streets) : 0 };
}
