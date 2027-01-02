import { useEffect, useState } from 'react';
import { nearby, PACE } from '../../../../../engine/traffic/nearby.ts';
import type { CityScene } from '../../../../../engine/scene.ts';
import { EVERYDAY, type Everyday, placesOf } from '../../../entities/place/index.ts';
import { metres } from '../../../shared/lib/measures.ts';
import '../../../shared/ui/panel.css';
import { loadWalkways } from '../../../entities/street/index.ts';

const LIST = Object.keys(EVERYDAY) as Everyday[];
const json = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));

/** What one can walk to from a house, and how far a quarter of an hour takes. */
export default function Nearby({ scene, from, onClose }: { scene: CityScene; from: { x: number; z: number }; onClose(): void }) {
  const [result, setResult] = useState<ReturnType<typeof nearby<Everyday>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<Everyday | null>(null);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let stale = false;
    setResult(null);
    setFailed(false);
    Promise.all([loadWalkways(), json('search'), json('parks'), json('transport')]).then(([ways, names, parks, transport]) => {
      // The count holds the page for a moment: let "Считаем" appear first.
      if (!stale) setTimeout(() => !stale && setResult(nearby(ways, from, LIST, placesOf(names, parks, transport))), 30);
    }, error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [from, turn]);

  useEffect(() => {
    scene.mark('from', { x: from.x, z: from.z }, '#0b6b78');
    return () => {
      scene.mark('from', null);
      scene.showPaths('area', null);
    };
  }, [scene, from]);
  useEffect(() => scene.showPaths('area', result?.area ?? null, '#4aa3ff', 26), [scene, result]);
  useEffect(() => {
    const way = result?.found.find(f => f.kind === shown)?.place;
    scene.showRoute('near', way?.points ?? null, '#ff8a1f', 50);
    if (way) scene.mark('to', { x: way.points.at(-2)!, z: way.points.at(-1)! }, '#ff8a1f');
    return () => {
      scene.showRoute('near', null);
      scene.mark('to', null);
    };
  }, [scene, result, shown]);

  return (
    <section className="history tool nearby" aria-label="Что рядом с домом">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Что рядом</h2>
      {!result && !failed && <p role="status">Считаем дорогу пешком…</p>}
      {failed && <div className="row" role="alert">Данные не загрузились. <button onClick={() => setTurn(t => t + 1)}>Попробовать ещё раз</button></div>}
      {result && (
        <ul>
          {result.found.map(({ kind, place, known }) => (
            <li key={kind}>
              {place ? (
                <button aria-pressed={shown === kind} onClick={() => setShown(shown === kind ? null : kind)}>
                  <b>{EVERYDAY[kind]}</b> {place.name}<span>{Math.max(1, Math.round(place.minutes))} мин, {metres(place.metres)}</span>
                </button>
              ) : <p><b>{EVERYDAY[kind]}</b> {known ? 'по дорожкам не дойти' : 'нет в данных'}</p>}
            </li>
          ))}
        </ul>
      )}
      <p><small>{String(PACE).replace('.', ',')} км/ч, по дорожкам OpenStreetMap. Голубым: куда можно дойти за 15 минут. Данные карты неполные.</small></p>
    </section>
  );
}
