import { useEffect, useMemo, useState } from 'react';
import { KINDS, type Spot, SPOTS } from '../../../entities/place/index.ts';
import { Card } from '../../../shared/ui/Card.tsx';
import { Mistake } from '../../../shared/ui/Mistake.tsx';
import { Sources } from '../../../shared/ui/Sources.tsx';

type Pins = (spots: Spot[] | null, onPick?: (index: number) => void) => void;

/** Museums and other places to go to: the list with its pins on the map, or the card of one of them. Hidden, it leaves the pins. */
export default function Spots({ hidden, onPins, onFly, onRoute, onNear, onClose }: { hidden: boolean; onPins: Pins; onFly(spot: Spot): void; onRoute(spot: Spot): void; onNear(spot: Spot): void; onClose(): void }) {
  const [kind, setKind] = useState(KINDS[0]);
  const [open, setOpen] = useState<Spot | null>(null);
  const [last, setLast] = useState<Spot | null>(null);
  const list = useMemo(() => SPOTS.filter(s => s.kind === kind.id).sort((a, b) => a.name.localeCompare(b.name, 'ru')), [kind]);
  function show(spot: Spot) {
    setOpen(spot);
    setLast(spot);
    onFly(spot);
  }
  useEffect(() => {
    onPins(list, i => show(list[i]));
    return () => onPins(null);
  }, [list]);

  if (hidden) return null;
  if (open) {
    return (
      <Card label={open.name} className="site" title={open.name} kind="place" on={{ fly: () => onFly(open), route: () => onRoute(open), near: () => onNear(open) }} closeLabel="Вернуться к списку" onClose={() => setOpen(null)}>
        {open.closed && <p className="news">{open.closed}</p>}
        <p>{open.about}</p>
        <Sources urls={open.sources} checked={open.checked} />
        <Mistake name={open.name} at={open} />
      </Card>
    );
  }
  return (
    <section className="history sites" aria-label="Куда сходить">
      <button className="close" onClick={onClose} aria-label="Закрыть список мест">×</button>
      <h2>Куда сходить</h2>
      <div className="row" role="group" aria-label="Какие места">
        {KINDS.map(k => <button key={k.id} aria-pressed={k === kind} onClick={() => setKind(k)}>{k.title}</button>)}
      </div>
      <ul>
        {list.map(s => (
          <li key={s.name}>
            <button autoFocus={s === last} onClick={() => show(s)}><b>{s.name}</b>{s.closed && <em>сейчас закрыт</em>}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
