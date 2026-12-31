import { useEffect, useMemo, useRef, useState } from 'react';
import { AREAS, PEOPLE, type Person } from '../content/people.ts';
import { Mistake } from './Mistake.tsx';

type Pins = (spots: Person[] | null, onPick?: (index: number) => void) => void;

/** Famous people of the city: the list with its pins on the map, or the card of one of them. */
export default function People({ onPins, onFly, onClose }: { onPins: Pins; onFly(person: Person): void; onClose(): void }) {
  const [area, setArea] = useState<Person['area'] | null>(null);
  const [open, setOpen] = useState<Person | null>(null);
  const [last, setLast] = useState<Person | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useMemo(() => PEOPLE.filter(p => !area || p.area === area), [area]);
  function show(person: Person) {
    setOpen(person);
    setLast(person);
    onFly(person);
  }
  useEffect(() => {
    onPins(list, i => show(list[i]));
    return () => onPins(null);
  }, [list]);
  // The button that was pressed is gone, so focus goes to the card.
  useEffect(() => heading.current?.focus(), [open]);

  if (open) {
    return (
      <aside className="card site" aria-label="Известный ташкентец">
        <button className="close" onClick={() => setOpen(null)} aria-label="Вернуться к списку">×</button>
        <h2 ref={heading} tabIndex={-1}>{open.name}</h2>
        <dl>
          <dt>Годы жизни</dt><dd>{open.years.join('–')}</dd>
          <dt>Кто</dt><dd>{open.who}</dd>
          <dt>Место</dt><dd>{open.place}</dd>
        </dl>
        <p>{open.about}</p>
        <p>Источники: {open.sources.map((url, i) => <span key={url}>{i > 0 && ', '}<a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace('www.', '')}</a></span>)}</p>
        <Mistake name={open.name} at={open} />
      </aside>
    );
  }
  return (
    <section className="history sites" aria-label="Известные ташкентцы">
      <button className="close" onClick={onClose} aria-label="Закрыть список людей">×</button>
      <h2>Известные ташкентцы</h2>
      <div className="row" role="group" aria-label="Область">
        <button aria-pressed={!area} onClick={() => setArea(null)}>Все</button>
        {AREAS.map(a => <button key={a} aria-pressed={a === area} onClick={() => setArea(a)}>{a}</button>)}
      </div>
      <ul>
        {list.map(p => (
          <li key={p.name}>
            <button autoFocus={p === last} onClick={() => show(p)}><b>{p.name}</b>, {p.who}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
