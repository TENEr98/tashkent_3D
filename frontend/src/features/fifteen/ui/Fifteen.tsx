import { useEffect, useRef, useState } from 'react';
import type { CityScene, Spot } from '../../../../../engine/scene.ts';
import { fifteen } from '../../../../../engine/traffic/fifteen.ts';
import { nearby } from '../../../../../engine/traffic/nearby.ts';
import type { Walkways } from '../../../../../engine/traffic/route.ts';
import type { ParksData } from '../../../../../engine/ground/parks-layout.ts';
import type { SearchEntry, Transport } from '../../../../../engine/types.ts';
import { EVERYDAY, type Everyday, placesOf } from '../../../entities/place/index.ts';
import { loadWalkways } from '../../../entities/street/index.ts';
import '../../../shared/ui/panel.css';

const json = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));
const LIST = Object.keys(EVERYDAY) as Everyday[];
/** The paths are drawn this many metres on foot around the visitor. */
const AROUND = 2000;
/** Four steps of one red-blue scale: told apart by people who do not see colours well. */
const STEPS = [
  { colour: '#b2182b', words: 'ни одного вида' },
  { colour: '#ef8a62', words: '1–2 вида' },
  { colour: '#67a9cf', words: '3–4 вида' },
  { colour: '#2166ac', words: '5–7 видов' },
];
const step = (kinds: number) => (kinds === 0 ? 0 : kinds <= 2 ? 1 : kinds <= 4 ? 2 : 3);

type Places = ReturnType<typeof placesOf>;
type Result = ReturnType<typeof fifteen<Everyday>>;

/** The seven kinds of places, each as a list of points, from the files of the city. */
const byKind = (places: Places) => Object.fromEntries(LIST.map(kind => [kind, places.filter(p => p.kind === kind)])) as Record<Everyday, Places>;

/** The fifteen-minute city around the visitor: every path shows how many of the seven kinds of places a quarter of an hour's walk reaches. */
export default function Fifteen({ scene, point, onClose }: { scene: CityScene; /** Where the map has been clicked. */ point: Spot | null; onClose(): void }) {
  const [state, setState] = useState<{ places: Places; ways: Walkways; result: Result } | null>(null);
  const [failed, setFailed] = useState(false);
  const [here, setHere] = useState<ReturnType<typeof nearby<Everyday>> | null>(null);

  useEffect(() => {
    let stale = false;
    Promise.all([json('search'), json('parks'), json('transport'), loadWalkways()]).then(([names, parks, transport, ways]: [SearchEntry[], ParksData, Transport, Walkways]) => {
      if (stale) return;
      const places = placesOf(names, parks, transport);
      setState({ places, ways, result: fifteen(ways, byKind(places), scene.whereAmI() ?? { x: 0, z: 0 }, AROUND) });
    }, error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [scene]);

  // The paths are drawn one colour per step, and cleared when the panel closes.
  useEffect(() => {
    if (!state) return;
    const lines = STEPS.map(() => [] as number[][]);
    for (const piece of state.result.pieces) lines[step(piece.kinds.length)].push(piece.line);
    STEPS.forEach((s, i) => scene.showPaths(`fifteen${i}`, lines[i], s.colour, 26));
    return () => STEPS.forEach((_, i) => scene.showPaths(`fifteen${i}`, null));
  }, [scene, state]);

  function redraw() {
    if (!state) return;
    setState({ ...state, result: fifteen(state.ways, byKind(state.places), scene.whereAmI() ?? { x: 0, z: 0 }, AROUND) });
  }
  function explain(at: { x: number; z: number }) {
    if (!state) return;
    setHere(nearby(state.ways, at, LIST, state.places));
    scene.mark('fifteen', at);
  }
  // A click on the map explains the colour there. One made before this panel was opened is not meant for it.
  const seen = useRef(point);
  useEffect(() => {
    scene.ask(true);
    return () => {
      scene.ask(false);
      scene.mark('fifteen', null);
    };
  }, [scene]);
  useEffect(() => {
    if (!state || !point || point === seen.current) return;
    seen.current = point;
    explain(point);
  }, [state, point]);

  return (
    <section className="history tool fifteen" aria-label="Город пятнадцати минут">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Город пятнадцати минут</h2>
      {failed && <p role="alert">Данные не загрузились. Откройте окно ещё раз позже.</p>}
      {!state && !failed && <p role="status">Считаем дороги…</p>}
      {state && (
        <>
          <p>Цвет дорожки: до скольких из семи видов мест отсюда 15 минут пешком.</p>
          <p className="ask">Щёлкните по карте, и мы скажем, что рядом с этим местом.</p>
          <ul className="fifteen-legend">
            {STEPS.map((s, i) => <li key={i}><i style={{ background: s.colour }} aria-hidden="true" />{s.words}</li>)}
          </ul>
          <div className="row">
            <button onClick={redraw}>Пересчитать вокруг меня</button>
            <button onClick={() => explain(scene.whereAmI() ?? { x: 0, z: 0 })}>Что рядом со мной</button>
          </div>
          {here && (
            <ul className="fifteen-list" aria-label="Что рядом">
              {here.found.map(f => (
                <li key={f.kind}>
                  <b>{EVERYDAY[f.kind]}</b>{' '}
                  {f.place ? `${f.place.name}, ${Math.round(f.place.minutes)} мин` : f.known ? 'за 15 минут нет' : 'нет в данных'}
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary>Как посчитано</summary>
            <p>Пешком по дорожкам карты со скоростью 4,5 км в час: 15 минут это 1125 метров. Школы, детские сады, поликлиники, магазины, парки, станции метро и остановки автобусов берутся из карты и из имён зданий. Где в данных нет места этого вида, пишем «нет в данных», а не «нет рядом»: карта не всё знает.</p>
          </details>
        </>
      )}
    </section>
  );
}
