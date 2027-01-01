import { type Building, Kind } from '../../engine/types.ts';
import { Mistake } from './Mistake.tsx';
import { Sources } from './Sources.tsx';

const KIND = { [Kind.house]: 'Дом', [Kind.block]: 'Многоэтажное здание', [Kind.public]: 'Общественное здание', [Kind.tower]: 'Высотное здание' };

export function BuildingCard({ building: b, at, onClose, onFly, onWalk, onNear, onInside, onWindow, onNearby }: { building: Building; at: { x: number; z: number }; onClose(): void; onFly(): void; onWalk(): void; onNear(name: string): void; onInside(): void; onWindow?(): void; onNearby(): void }) {
  return (
    <aside className="card" aria-label="Выбранное здание">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{b.n ?? b.a ?? KIND[b.k]}</h2>
      <dl>
        {b.n && b.a && <><dt>Адрес</dt><dd>{b.a}</dd></>}
        {(b.n || b.a) && <><dt>Тип</dt><dd>{KIND[b.k]}</dd></>}
        {b.l && <><dt>Этажей</dt><dd>{b.l}</dd></>}
        <dt>Высота</dt>
        <dd>{b.e ? 'примерно ' : ''}{Math.round(b.h / 10)} м</dd>
      </dl>
      {b.closed && <p className="news">{b.closed}</p>}
      {b.about && <p>{b.about}</p>}
      {b.sources && <Sources urls={b.sources} checked={b.checked} />}
      <div className="row">
        <button onClick={onFly}>Подлететь</button>
        <button onClick={onWalk}>Встать здесь</button>
        {!b.about && <button onClick={onInside}>Заглянуть внутрь</button>}
      </div>
      {onWindow && <div className="row"><button onClick={onWindow}>Вид из окна</button></div>}
      <div className="row">
        <button onClick={onNearby}>Что рядом</button>
        <button onClick={() => onNear(b.a ?? b.n ?? 'Выбранный дом')}>Что строится рядом</button>
      </div>
      {b.e && <p>Этажность этого здания в открытых данных не указана.</p>}
      <Mistake name={b.n ?? b.a ?? KIND[b.k]} at={at} />
    </aside>
  );
}
