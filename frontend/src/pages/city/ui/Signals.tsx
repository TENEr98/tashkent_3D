import type { Signalling } from '../../../../../engine/scene.ts';

interface Props extends Signalling { onFlip(side: -1 | 1): void; onHazard(): void }

/** The indicators of the car, left and right, and all four at once. They light up together with its lamps. */
export function Signals({ signal, hazard, lit, onFlip, onHazard }: Props) {
  const arrow = (side: -1 | 1, name: string, key: string, path: string) => (
    <button className={lit && (hazard || signal === side) ? 'lit' : undefined} aria-pressed={signal === side} aria-label={name} title={`${name}, клавиша ${key}`} onClick={() => onFlip(side)}>
      <svg viewBox="0 0 24 24" aria-hidden><path d={path} /></svg>
    </button>
  );
  return (
    <div className="signals" role="group" aria-label="Поворотники">
      {arrow(-1, 'Левый поворотник', 'Q', 'M11 4 3 12l8 8v-5h10V9H11z')}
      <button className={lit && hazard ? 'all lit' : 'all'} aria-pressed={hazard} aria-label="Аварийка" title="Аварийка, клавиша X" onClick={onHazard}>
        <svg viewBox="0 0 24 24" aria-hidden><path fillRule="evenodd" d="M12 3 22.5 21h-21zm0 4.8L6.6 18h10.8z" /></svg>
      </button>
      {arrow(1, 'Правый поворотник', 'E', 'm13 4 8 8-8 8v-5H3V9h10z')}
    </div>
  );
}
