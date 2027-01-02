import { useEffect, useState } from 'react';
import type { House } from '../../../../../engine/scene.ts';
import { windowView } from '../../../../../engine/ground/window.ts';

const SIDES = [['Север', 0], ['Восток', 90], ['Юг', 180], ['Запад', 270]] as const;

/** At a window of a house: the storey and the side are chosen here, the time of day on the card of the clock. */
export function WindowView({ house: { p, floors, taken }, building, onLook, onClose }: { house: House; /** The house is still being built. */ building?: boolean; onLook(view: NonNullable<ReturnType<typeof windowView>>): void; onClose(): void }) {
  const [floor, setFloor] = useState(Math.min(5, floors));
  // A neighbour wall to wall may shut a side on the lower floors only.
  const open = SIDES.filter(([, side]) => windowView(p, floor, side, taken));
  const [side, setSide] = useState<number>(open.find(([, s]) => s === 180)?.[1] ?? open[0]?.[1] ?? 180);

  useEffect(() => {
    // Where this side is shut on this floor, another is looked out of.
    const view = windowView(p, floor, side, taken) ?? (open[0] && windowView(p, floor, open[0][1], taken)) ?? windowView(p, floor, side);
    if (view) onLook(view);
  }, [p.join(), floor, side]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // The slider of the clock has arrows of its own.
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape') return onClose();
      const storey = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (storey) setFloor(f => Math.min(floors, Math.max(1, f + storey)));
      else if (turn) setSide(s => open[(open.findIndex(o => o[1] === s) + turn + open.length) % open.length][1]);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [floors, floor, open.length, onClose]);

  return (
    <section className="peep" aria-label="Вид из окна">
      <div className="row">
        <button aria-label="Этаж ниже" disabled={floor <= 1} onClick={() => setFloor(floor - 1)}>▼</button>
        <output aria-live="polite">Этаж {floor} из {floors}</output>
        <button aria-label="Этаж выше" disabled={floor >= floors} onClick={() => setFloor(floor + 1)}>▲</button>
      </div>
      <div className="row" role="group" aria-label="Сторона дома">
        {SIDES.map(([name, s]) => <button key={s} aria-pressed={s === side} disabled={!open.some(o => o[1] === s)} onClick={() => setSide(s)}>{name}</button>)}
      </div>
      <div className="row"><button autoFocus onClick={onClose}>Вернуться</button></div>
      {building && <p>Вид приблизительный: дом ещё строится, место блока и высота примерные.</p>}
    </section>
  );
}
