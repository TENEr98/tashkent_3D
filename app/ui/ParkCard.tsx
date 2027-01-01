import type { Park } from '../../engine/ground/parks-layout.ts';
import { Mistake } from './Mistake.tsx';

const KIND = { park: 'Парк', fun: 'Парк с аттракционами', water: 'Аквапарк', zoo: 'Зоопарк', beach: 'Пляж' };

export function ParkCard({ park, at, onClose }: { park: Park; at: { x: number; z: number }; onClose(): void }) {
  return (
    <aside className="card" aria-label="Выбранный парк">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{park.n}</h2>
      <dl><dt>Что это</dt><dd>{KIND[park.k]}</dd></dl>
      {park.f?.map(f => <p key={f}>{f}</p>)}
      <Mistake name={park.n} at={at} />
    </aside>
  );
}
