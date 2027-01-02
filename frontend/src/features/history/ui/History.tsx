import { useEffect, useState } from 'react';
import type { CityIndex, OldStreet } from '../../../../../engine/types.ts';
import { OldList } from '../../../entities/street/index.ts';

const EVENTS: [year: number, text: string][] = [
  [1985, 'Достроена телебашня. До этого: землетрясение 1966 года, после которого центр построили заново, и первое в Средней Азии метро, 1977 год. В 1984 году открыта вторая линия, Узбекистанская.'],
  [1991, 'Независимость Узбекистана.'],
  [2001, 'Открыта Юнусабадская линия метро.'],
  [2014, 'Открыта мечеть Минор.'],
  [2016, 'После 2015: Tashkent City, ледовая арена Humo и надземное метро.'],
];
const LAST = 2016;

/** Which places were already built up in each year. */
export function History({ onYear, onStreet, onClose }: { onYear(year: number | null): void; onStreet(street: OldStreet): void; onClose(): void }) {
  const [names, setNames] = useState(false);
  const [year, setYear] = useState(1985);
  const [playing, setPlaying] = useState(true);
  const [years, setYears] = useState<CityIndex['years'] | null>(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}city/index.json`).then(r => r.json()).then((index: CityIndex) => setYears(index.years), console.error);
    return () => onYear(null);
  }, []);
  useEffect(() => onYear(names ? null : year), [year, names]);
  useEffect(() => {
    if (!playing) return;
    if (year >= LAST) return setPlaying(false);
    const timer = setTimeout(() => setYear(year + 1), 700);
    return () => clearTimeout(timer);
  }, [playing, year]);

  const entries = Object.entries(years ?? {}).map(([y, n]) => [Number(y), n]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  const built = entries.reduce((sum, [y, n]) => sum + (y <= year ? n : 0), 0);
  const toggle = <button className="toggle" aria-pressed={names} onClick={() => { setPlaying(false); setNames(!names); }}>Как назывались улицы</button>;
  if (names) {
    return (
      <section className="history names" aria-label="Как назывались улицы">
        <button className="close" onClick={onClose} aria-label="Закрыть историю">×</button>
        {toggle}
        <OldList onPick={onStreet} />
      </section>
    );
  }
  return (
    <section className="history" aria-label="Как рос город">
      <button className="close" onClick={onClose} aria-label="Закрыть историю">×</button>
      <h2>{year === 1985 ? 'До 1986' : year === LAST ? 'Сегодня' : year}</h2>
      <div className="row">
        <button onClick={() => { if (year >= LAST) setYear(1985); setPlaying(!playing); }}>{playing ? 'Пауза' : 'Показать рост'}</button>
        <input type="range" aria-label="Год" min={1985} max={LAST} value={year} onChange={e => { setPlaying(false); setYear(e.target.valueAsNumber); }} />
      </div>
      {total > 0 && <p><b>{Math.round((built / total) * 100)}%</b> нынешних зданий стоят на уже застроенных местах. Новые кварталы оранжевые.</p>}
      <p>{EVENTS.findLast(([y]) => y <= year)![1]}</p>
      {toggle}
      <p><small>Год застройки определён по снимкам со спутника (DLR). Это год места, а не самого дома.</small></p>
    </section>
  );
}
