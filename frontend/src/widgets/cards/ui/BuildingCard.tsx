import { useEffect, useState } from 'react';
import { hoursOf, label } from '../../../../../engine/hours.ts';
import { dayOff, placeOf } from '../../../../../engine/people/errands.ts';
import { type Building, Kind } from '../../../../../engine/types.ts';
import { FROM, type Heard } from '../../../../../engine/traffic/noise.ts';
import type { Handlers } from '../../../shared/lib/actions.ts';
import { Card } from '../../../shared/ui/Card.tsx';
import { Mistake } from '../../../shared/ui/Mistake.tsx';
import { Sources } from '../../../shared/ui/Sources.tsx';

const KIND = { [Kind.house]: 'Дом', [Kind.block]: 'Многоэтажное здание', [Kind.public]: 'Общественное здание', [Kind.tower]: 'Высотное здание' };

/** "открыто до 22:00, часы предположены" for a house whose name says what it is; famous places tell of themselves. */
function useHours(b: Building, at: { x: number; z: number }, { date, hour }: { date: string; hour: number }) {
  const [told, setTold] = useState<[x: number, z: number, text: string][]>([]);
  const place = b.about ? null : b.u ? 'university' : b.n ? placeOf(b.n) : null;
  const wanted = !!place && place !== 'home' && place !== 'hotel';
  useEffect(() => {
    if (wanted) fetch(`${import.meta.env.BASE_URL}city/hours.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`hours.json: HTTP ${res.status}`)))).then(setTold, console.error);
  }, [wanted]);
  if (!wanted || !date) return null;
  const near = told.map(([x, z, text]) => ({ text, away: Math.hypot(x - at.x, z - at.z) })).filter(r => r.away < 40).sort((a, c) => a.away - c.away)[0];
  const day = { weekday: (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7, rest: dayOff(date), month: Number(date.slice(5, 7)) };
  return label(hoursOf(place, day, near?.text), hour);
}

/** A house, or a famous place: that one has a story and its sources. */
export function BuildingCard({ building: b, at, on, when, onClose, heard }: { building: Building; at: { x: number; z: number }; on: Handlers; /** The moment on the clock of the city. */ when: { date: string; hour: number }; onClose(): void; /** The noise at the house, when it has been worked out. */ heard?: Heard | null }) {
  const hours = useHours(b, at, when);
  return (
    <Card
      label="Выбранное здание" title={b.n ?? b.a ?? KIND[b.k]} kind={b.about ? 'monument' : 'house'} on={on} onClose={onClose}
      facts={[
        b.n && b.a && ['Адрес', b.a],
        (b.n || b.a) && ['Тип', KIND[b.k]],
        b.l && ['Этажей', b.l],
        ['Высота', `${b.e ? 'примерно ' : ''}${Math.round(b.h / 10)} м`],
        hours && ['Часы', hours],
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
