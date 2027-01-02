import { useEffect, useState } from 'react';
import type { CityScene, Spot } from '../../../../../engine/scene.ts';
import { sunVector } from '../../../../../engine/sky/sun.ts';
import { PACE } from '../../../../../engine/traffic/nearby.ts';
import type { Walkways } from '../../../../../engine/traffic/route.ts';
import { Shade, shadedWay } from '../../../../../engine/traffic/shade.ts';
import { stroll } from '../../../../../engine/traffic/stroll.ts';
import type { Cell, CityIndex, Transport } from '../../../../../engine/types.ts';
import { cellsAround, thingsOf } from '../../../shared/lib/around.ts';
import { metres } from '../../../shared/lib/measures.ts';

const files = new Map<string, Promise<unknown>>();
/** Every file of the city is asked for once, while the panel and its neighbours live. */
function json<T>(file: string) {
  let found = files.get(file) as Promise<T> | undefined;
  if (!found) {
    files.set(file, (found = fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))))));
    found.catch(() => files.delete(file));
  }
  return found;
}

/** The squares round a place, with the big houses that the overview keeps apart. */
async function cellsOf(x: number, z: number, reach: number) {
  const [index, overview] = await Promise.all([json<CityIndex>('index'), json<Record<string, Cell>>('overview')]);
  const near = await Promise.all(cellsAround(index.cells, x, z, reach).map(async key => [key, await json<Cell>(key)] as const));
  return near.flatMap(([key, cell]): [string, Partial<Cell>][] => [[key, cell], [key, overview[key] ?? {}]]);
}

const minutes = (length: number) => Math.max(1, Math.round(length / ((PACE * 1000) / 60)));
const percent = (share: number) => `${Math.round(share * 100)}%`;
const TREES = <p><small>Большинство деревьев расставлено приблизительно. Тень посчитана для времени, что на часах города.</small></p>;

/** What is worked out anew when the ends or the hour change: undefined while counting, null when there is nothing. */
function useCounted<T>(count: () => Promise<T>, on: unknown[]) {
  const [result, setResult] = useState<T | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stale = false;
    setResult(undefined);
    setFailed(false);
    // A moment for "Считаем" to appear, and for the slider of the clock to stop.
    const timer = setTimeout(() => count().then(found => !stale && setResult(found), error => {
      console.error(error);
      if (!stale) setFailed(true);
    }), 60);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, on);
  return { result, failed };
}

interface Props { scene: CityScene; ways: Walkways; from: Spot; date: string; hour: number }

/** The ordinary way and the way in the shade, side by side. */
export function Shady({ scene, ways, from, to, date, hour }: Props & { to: Spot }) {
  const { result, failed } = useCounted(async () => {
    const cells = await cellsOf((from.x + to.x) / 2, (from.z + to.z) / 2, Math.hypot(to.x - from.x, to.z - from.z) / 2 + 600);
    const shade = new Shade(cells, sunVector(date, hour));
    return { found: shadedWay(ways, shade, from, to), night: shade.night };
  }, [ways, from, to, date, hour]);
  useEffect(() => {
    if (result?.found) {
      scene.showRoute('feet', result.found.short.points, '#8a94a0', 44);
      scene.showRoute('wheels', result.found.cool.points, '#2b6cff');
    }
    return () => {
      scene.showRoute('feet', null);
      scene.showRoute('wheels', null);
    };
  }, [scene, result]);

  if (failed) return <p>Не загрузилось. Передвиньте точку и попробуйте ещё раз.</p>;
  if (!result) return <p>Считаем тень…</p>;
  if (!result.found) return <p>Пешего пути между точками не нашлось.</p>;
  const { short, cool } = result.found;
  return (
    <>
      {([['Обычный (серый)', short], ['По тени (синий)', cool]] as const).map(([name, way]) => (
        <p key={name}><b>{name}:</b> {metres(way.length)}, {minutes(way.length)} мин, в тени {percent(way.shade)}</p>
      ))}
      {result.night ? <p>Солнце зашло: тень везде, обходить нечего.</p> : cool === short && <p>Тенистее обычного пути в пределах +30% не нашлось.</p>}
      {TREES}
    </>
  );
}

/** A ring from one place and back. */
export function Stroll({ scene, ways, from, date, hour }: Props) {
  const [long, setLong] = useState(30);
  const { result, failed } = useCounted(async () => {
    const [cells, transport] = await Promise.all([cellsOf(from.x, from.z, long * 30), json<Transport>('transport')]);
    const shade = new Shade(cells, sunVector(date, hour));
    return { ring: stroll(ways, shade, from, long, thingsOf(cells, transport, from)), night: shade.night };
  }, [ways, from, long, date, hour]);
  useEffect(() => {
    if (result?.ring) {
      scene.showRoute('wheels', result.ring.points, '#2b6cff', 60);
      // The ring goes far from the place that was clicked: it has to be seen whole.
      const [xs, zs] = [0, 1].map(k => result.ring!.points.filter((_, i) => i % 2 === k));
      const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      scene.flyTo((west + east) / 2, (north + south) / 2, Math.max(east - west, south - north) * 1.9);
    }
    return () => scene.showRoute('wheels', null);
  }, [scene, result]);

  const ring = result?.ring;
  const met = ring && ([['лавочек', ring.found.bench], ['фонтанов', ring.found.fountain], ['прудов и водоёмов', ring.found.water]] as const).filter(([, n]) => n);
  return (
    <>
      <div className="row" role="group" aria-label="Сколько гулять">
        {[30, 45, 60].map(m => <button key={m} aria-pressed={m === long} onClick={() => setLong(m)}>{m} мин</button>)}
      </div>
      {failed ? <p>Не загрузилось. Выберите время ещё раз.</p> : !result ? <p>Подбираем круг…</p> : !ring ? <p>Круга такой длины отсюда по дорожкам не нашлось.</p> : (
        <>
          <p><b>{metres(ring.length)}</b>, {minutes(ring.length)} мин, {result.night ? `под фонарями ${percent(ring.lit)}` : `в тени ${percent(ring.shade)}`}.</p>
          <p>{met!.length ? `По пути: ${met!.map(([word, n]) => `${word} ${n}`).join(', ')}.` : 'Лавочек, фонтанов и воды у этого круга на карте нет.'}</p>
        </>
      )}
      {TREES}
    </>
  );
}
