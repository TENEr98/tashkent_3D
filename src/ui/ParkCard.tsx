import type { Park } from '../city/parks-layout.ts';

const KIND = { park: 'Парк', fun: 'Парк с аттракционами', water: 'Аквапарк', zoo: 'Зоопарк', beach: 'Пляж' };

export function ParkCard({ park, onClose }: { park: Park; onClose(): void }) {
  return (
    <aside className="card" aria-label="Выбранный парк">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{park.n}</h2>
      <dl><dt>Что это</dt><dd>{KIND[park.k]}</dd></dl>
      {park.f?.map(f => <p key={f}>{f}</p>)}
    </aside>
  );
}
