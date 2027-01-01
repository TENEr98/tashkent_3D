import { useEffect, useMemo, useRef, useState } from 'react';
import { KINDS, type Spot, SPOTS } from '../content/spots.ts';
import { Mistake } from './Mistake.tsx';
import { Sources } from './Sources.tsx';

type Pins = (spots: Spot[] | null, onPick?: (index: number) => void) => void;

/** Museums and other places to go to: the list with its pins on the map, or the card of one of them. Hidden, it leaves the pins. */
export default function Spots({ hidden, onPins, onFly, onClose }: { hidden: boolean; onPins: Pins; onFly(spot: Spot): void; onClose(): void }) {
  const [kind, setKind] = useState(KINDS[0]);
  const [open, setOpen] = useState<Spot | null>(null);
  const [last, setLast] = useState<Spot | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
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
  // The button that was pressed is gone, so focus goes to the card.
  useEffect(() => heading.current?.focus(), [open]);

  if (hidden) return null;
  if (open) {
    return (
      <aside className="card site" aria-label={open.name}>
        <button className="close" onClick={() => setOpen(null)} aria-label="Вернуться к списку">×</button>
        <h2 ref={heading} tabIndex={-1}>{open.name}</h2>
        {open.closed && <p className="news">{open.closed}</p>}
        <p>{open.about}</p>
        <Sources urls={open.sources} checked={open.checked} />
        <Mistake name={open.name} at={open} />
      </aside>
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
