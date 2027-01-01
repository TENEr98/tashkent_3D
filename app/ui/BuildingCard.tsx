import { type Building, Kind } from '../../engine/types.ts';
import { FROM, type Heard } from '../../engine/traffic/noise.ts';
import type { Handlers } from './actions.ts';
import { Card } from './Card.tsx';
import { Mistake } from './Mistake.tsx';
import { Sources } from './Sources.tsx';

const KIND = { [Kind.house]: 'Дом', [Kind.block]: 'Многоэтажное здание', [Kind.public]: 'Общественное здание', [Kind.tower]: 'Высотное здание' };

/** A house, or a famous place: that one has a story and its sources. */
export function BuildingCard({ building: b, at, on, onClose, heard }: { building: Building; at: { x: number; z: number }; on: Handlers; onClose(): void; /** The noise at the house, when it has been worked out. */ heard?: Heard | null }) {
  return (
    <Card
      label="Выбранное здание" title={b.n ?? b.a ?? KIND[b.k]} kind={b.about ? 'monument' : 'house'} on={on} onClose={onClose}
      facts={[
        b.n && b.a && ['Адрес', b.a],
        (b.n || b.a) && ['Тип', KIND[b.k]],
        b.l && ['Этажей', b.l],
        ['Высота', `${b.e ? 'примерно ' : ''}${Math.round(b.h / 10)} м`],
        heard && ['Шум', `${heard.level}${heard.main ? `, ${FROM[heard.main]}` : ''}`],
      ]}
    >
      {b.closed && <p className="news">{b.closed}</p>}
      {b.about && <p>{b.about}</p>}
      {b.sources && <Sources urls={b.sources} checked={b.checked} />}
      {b.e && <p>Этажность этого здания в открытых данных не указана.</p>}
      {heard && <p>Шум: это оценка по карте, а не замер.</p>}
      <Mistake name={b.n ?? b.a ?? KIND[b.k]} at={at} />
    </Card>
  );
}
