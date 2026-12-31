import { useEffect, useMemo, useState } from 'react';
import type { OldStreet } from '../../engine/types.ts';
import { oldIndex } from './find.ts';

export async function loadOld(): Promise<OldStreet[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}city/old-names.json`);
  if (!res.ok) throw new Error(`old-names: HTTP ${res.status}`);
  return res.json();
}

export function OldStreetCard({ street, onClose }: { street: OldStreet; onClose(): void }) {
  return (
    <aside className="card oldstreet" aria-label="Выбранная улица">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{street.n}</h2>
      <p>Раньше эта улица или её часть называлась так:</p>
      <ul>
        {street.old.map(([name, id, year, source]) => (
          <li key={name}>
            <b>{name}</b>{year && `, до ${year} года`}
            <small>
              <a href={`https://www.openstreetmap.org/way/${id}`} target="_blank" rel="noreferrer" aria-label={`Источник названия «${name}»: OpenStreetMap`}>OpenStreetMap</a>
              {source && <>{' · '}<a href={source} target="_blank" rel="noreferrer" aria-label={`Источник года для «${name}»`}>откуда год</a></>}
            </small>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Every old name by letter; picking one flies to the street it became. */
export function OldList({ onPick }: { onPick(street: OldStreet): void }) {
  const [streets, setStreets] = useState<OldStreet[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [letter, setLetter] = useState('А');
  const rows = useMemo(() => oldIndex(streets ?? []), [streets]);
  const letters = useMemo(() => [...new Set(rows.map(r => r.letter))], [rows]);

  useEffect(() => {
    loadOld().then(setStreets, error => { console.error(error); setFailed(true); });
  }, []);

  if (!streets) return <p role="status">{failed ? 'Список не загрузился, откройте его ещё раз' : 'Загружаем названия…'}</p>;
  return (
    <>
      <div className="letters" role="group" aria-label="Первая буква старого названия">
        {letters.map(l => <button key={l} aria-pressed={l === letter} onClick={() => setLetter(l)}>{l}</button>)}
      </div>
      <ul>
        {rows.filter(r => r.letter === letter).map(r => (
          <li key={`${r.name} ${r.street.n} ${r.street.x} ${r.street.z}`}>
            <button onClick={() => onPick(r.street)}>{r.name}<small>теперь {r.street.n}</small></button>
          </li>
        ))}
      </ul>
    </>
  );
}
