import { useEffect, useRef, useState } from 'react';
import type { Route, Walkways } from '../../../../../engine/traffic/route.ts';
import type { CityScene, Spot } from '../../../../../engine/scene.ts';
import { Shady, Stroll } from './Cool.tsx';
import { duration, metres } from '../../../shared/lib/measures.ts';
import { toLatLon } from '../../../shared/lib/mistake.ts';
import '../../../shared/ui/panel.css';
import { loadWalkways as load } from '../../../entities/street/index.ts';

const minutes = (length: number, kmh: number) => duration(Math.max(1, length / (kmh * 1000 / 60)));
const gap = (a: Spot, x: number, z: number) => Math.hypot(a.x - x, a.z - z);

const MODES = [['wheels', 'Без ступенек'], ['shade', 'По тени'], ['stroll', 'Прогулка']] as const;

/** Ways on foot: without steps for prams and wheelchairs, in the shade, and a round walk. */
export function Access({ scene, point, goal, date, hour, onClose }: { scene: CityScene; point: Spot | null; /** Where the way is to lead, when it was asked for from a card. */ goal?: Spot | null; date: string; hour: number; onClose(): void }) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('wheels');
  const [ways, setWays] = useState<Walkways | null>(null);
  const [failed, setFailed] = useState(false);
  const [from, setFrom] = useState<Spot | null>(null);
  const [to, setTo] = useState<Spot | null>(goal ?? null);
  const [found, setFound] = useState<{ wheels: Route | null; feet: Route | null } | null>(null);
  // A click made before this panel was opened is not an answer to it.
  const seen = useRef(point);
  const alive = useRef(true);

  function start() {
    setFailed(false);
    load().then(w => alive.current && setWays(w), error => {
      console.error(error);
      if (alive.current) setFailed(true);
    });
  }
  useEffect(() => {
    alive.current = true;
    start();
    return () => {
      alive.current = false;
      scene.ask(false);
      for (const name of ['from', 'to']) scene.mark(name, null);
      for (const name of ['feet', 'wheels']) scene.showRoute(name, null);
    };
  }, [scene]);
  useEffect(() => scene.ask(!from || (!to && mode !== 'stroll')), [scene, from, to, mode]);

  useEffect(() => {
    if (!point || point === seen.current) return;
    seen.current = point;
    if (!from) setFrom(point);
    else if (!to && mode !== 'stroll') setTo(point);
  }, [point]);

  useEffect(() => {
    scene.mark('from', from && { x: from.x, z: from.z }, '#0b6b78');
    scene.mark('to', to && mode !== 'stroll' ? { x: to.x, z: to.z } : null, '#ff8a1f');
  }, [scene, from, to, mode]);

  useEffect(() => {
    setFound(null);
    scene.showRoute('feet', null);
    scene.showRoute('wheels', null);
    if (!ways || !from || !to || mode !== 'wheels') return;
    // The search holds the page for a moment: let "Ищем дорогу" appear first.
    const timer = setTimeout(() => {
      const [wheels, feet] = [ways.find(from, to, 'wheels'), ways.find(from, to, 'feet')];
      // The green line comes last, so it lies over the grey one where they share a street.
      if (feet && feet.points.join() !== wheels?.points.join()) scene.showRoute('feet', feet.points, '#8a94a0');
      if (wheels) scene.showRoute('wheels', wheels.points, '#1fbf62');
      setFound({ wheels, feet });
    }, 50);
    return () => clearTimeout(timer);
  }, [scene, ways, from, to, mode]);

  const end = to && toLatLon(to.x, to.z);
  return (
    <section className="history tool" aria-label="Пешие маршруты">
      <button className="close" onClick={onClose} aria-label="Закрыть маршрут">×</button>
      <h2>Пешие маршруты</h2>
      <div className="row modes-of-way" role="group" aria-label="Какой путь">
        {MODES.map(([id, name]) => <button key={id} aria-pressed={id === mode} onClick={() => setMode(id)}>{name}</button>)}
      </div>
      {mode === 'wheels' && <p>Для колясок, детских и инвалидных.</p>}
      <div role="status">
        {!from ? <p className="ask">Щёлкните по карте: откуда идём?</p> : !to && mode !== 'stroll' && <p className="ask">Теперь щёлкните, куда.</p>}
        {!ways && !failed && <p>Загружаем дорожки города, около 9 МБ…</p>}
        {mode === 'wheels' && ways && from && to && !found && <p>Ищем дорогу…</p>}
        {mode === 'wheels' && found && from && to && <Found {...found} from={from} to={to} />}
        {mode === 'shade' && ways && from && to && <Shady scene={scene} ways={ways} from={from} to={to} date={date} hour={hour} />}
        {mode === 'stroll' && ways && from && <Stroll scene={scene} ways={ways} from={from} date={date} hour={hour} />}
      </div>
      {failed && <div className="row" role="alert">Дорожки не загрузились. <button onClick={start}>Попробовать ещё раз</button></div>}
      {from && (
        <div className="row">
          {to && mode !== 'stroll' && <button onClick={() => { setFrom(to); setTo(from); }}>Поменять местами</button>}
          <button onClick={() => { setFrom(null); setTo(null); }}>Начать заново</button>
        </div>
      )}
      {mode === 'wheels' && <p><small>Бордюры и пандусы на карте почти не отмечены: на весь город 6 бордюров. Маршрут обходит известные ступени, но не обещает пути без препятствий.</small></p>}
      {mode === 'wheels' && end && <p><a href={`https://www.openstreetmap.org/note/new#map=19/${end.lat.toFixed(6)}/${end.lon.toFixed(6)}`} target="_blank" rel="noreferrer">Отметить ступени, пандус или бордюр на карте</a></p>}
    </section>
  );
}

function Found({ wheels, feet, from, to }: { wheels: Route | null; feet: Route | null; from: Spot; to: Spot }) {
  if (!wheels) return <p>Пути без известных ступеней не нашлось. Попробуйте точки рядом с улицей.</p>;
  if (!wheels.length) return <p>Точки слишком близко друг к другу, выберите подальше.</p>;
  const { points } = wheels;
  const off = Math.max(gap(from, points[0], points[1]), gap(to, points.at(-2)!, points.at(-1)!));
  const longer = feet ? wheels.length - feet.length : 0;
  const flights = feet ? feet.steps + feet.ramps : 0;
  return (
    <>
      <p><b>{metres(wheels.length)}</b>, около {minutes(wheels.length, 3.5)} на коляске (зелёная линия).</p>
      {feet && (
        <p>
          {longer >= 10 ? `Это на ${metres(longer)} длиннее обычного пути` : 'Это не длиннее обычного пути'}: пешком {metres(feet.length)}, около {minutes(feet.length, 4.8)}.{' '}
          {flights ? `Лестниц на обычном пути: ${flights}${feet.ramps ? `, из них с пандусом: ${feet.ramps}` : ''}.` : 'Известных лестниц на обычном пути нет.'}
        </p>
      )}
      {wheels.ramps > 0 && <p>На маршруте есть лестницы с пандусом: {wheels.ramps}.</p>}
      <p>О покрытии и доступности <b>{Math.round((1 - wheels.known) * 100)}%</b> пути карта ничего не знает.</p>
      {off > 50 && <p>Линия проходит не у самой точки: до неё ещё {metres(off)} по прямой, и об этом отрезке мы ничего не знаем.</p>}
    </>
  );
}
