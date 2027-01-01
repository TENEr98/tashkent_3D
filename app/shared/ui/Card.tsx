import { type ReactNode, useEffect, useRef } from 'react';
import { type Handlers, actionsOf, type Kind } from '../lib/actions.ts';

interface Props {
  /** What the card is, for the screen reader. */
  label: string;
  title: ReactNode;
  kind: Kind;
  on?: Handlers;
  /** A line above the name. */
  above?: ReactNode;
  /** Pictures and news that come before the facts. */
  before?: ReactNode;
  /** Term and value; what is empty is left out. */
  facts?: (false | null | undefined | 0 | '' | [term: string, value: ReactNode])[];
  /** Texts, pictures and the sources. */
  children?: ReactNode;
  className?: string;
  closeLabel?: string;
  onClose(): void;
}

/** The one card of every thing in the city: name, facts, actions, the rest, and a cross. Esc closes it too. */
export function Card({ label, title, kind, on = {}, above, before, facts = [], children, className = '', closeLabel = 'Закрыть', onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef(document.activeElement);
  const latest = useRef(onClose);
  latest.current = onClose;

  // The name is told as soon as the card opens, and of another thing anew.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [String(title)]);

  const closing = useRef(false);
  function close() {
    closing.current = true;
    latest.current();
  }
  // Back where one came from, once the card is gone, unless something else has taken the focus by itself.
  useEffect(() => () => {
    if (!closing.current) return;
    setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const back = opener.current;
      (back instanceof HTMLElement && back !== document.body && back.isConnected ? back : document.querySelector<HTMLElement>('.city canvas'))?.focus({ preventScroll: true });
    });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLInputElement) && close();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const actions = actionsOf(kind, on);
  const known = facts.filter(fact => !!fact);
  const buttons = actions.length > 0 && <div className="row actions">{actions.map(({ action, name, run }) => <button key={action} onClick={run}>{name}</button>)}</div>;
  return (
    <aside className={`card ${className}`} aria-label={label}>
      <button className="close" onClick={close} aria-label={closeLabel}>×</button>
      {above}
      <h2 ref={heading} tabIndex={-1}>{title}</h2>
      {/* With a long story the buttons stand under the name, or they would be below the fold. */}
      {before !== undefined && buttons}
      {before}
      {known.length > 0 && <dl>{known.map(([term, value]) => [<dt key={`${term}:`}>{term}</dt>, <dd key={term}>{value}</dd>])}</dl>}
      {before === undefined && buttons}
      {children}
    </aside>
  );
}
