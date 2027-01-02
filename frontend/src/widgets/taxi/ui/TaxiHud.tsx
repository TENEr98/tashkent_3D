import { useEffect, useState } from 'react';
import type { TaxiView } from '../../../../../engine/scene.ts';
import { metres } from '../../../shared/lib/measures.ts';
import { parseBest, side } from '../model/taxi.ts';
import '../../../shared/ui/panel.css';

const KEY = 'taxi-best';
function readBest() {
  try {
    return parseBest(localStorage.getItem(KEY));
  } catch {
    return 0; // storage is switched off
  }
}
const sum = (money: number) => `${money.toLocaleString('ru')} сум`;

/** What a taxi driver needs to know, and the result when the time is up. */
export function TaxiHud({ state: s, onAgain }: { state: TaxiView; onAgain(): void }) {
  const over = s.stage === 'over';
  // The record before this game: it is read again only when the next one starts.
  const [best, setBest] = useState(readBest);
  useEffect(() => {
    if (!over) return setBest(readBest());
    if (s.money <= best) return;
    try {
      localStorage.setItem(KEY, String(s.money));
    } catch {
      // The record is lost with the page, the game goes on.
    }
  }, [over]);

  const left = Math.ceil(s.left);
  return (
    <section className="taxi" aria-label="Такси">
      {!over && (
        <>
          <p className="sums">
            <b className={left <= 10 ? 'low' : ''}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b>
            <span>{sum(s.money)}</span>
            <span>Поездок: {s.trips}</span>
          </p>
          <div className="way">
            <svg className="arrow" viewBox="0 0 24 24" role="img" aria-label={side(s.turn)} style={{ transform: `rotate(${s.turn}deg)` }}><path d="M12 2 20 21 12 16.5 4 21Z" /></svg>
            <p>{s.stage === 'pickup' ? 'Забрать пассажира' : 'Довезти пассажира'}, <b>{metres(s.distance)}</b></p>
          </div>
        </>
      )}
      <p className="word" aria-live="polite">{over ? `Время вышло. Заработано ${sum(s.money)}, поездок: ${s.trips}.` : s.word}</p>
      {over && (
        <>
          <p>{s.money > best ? 'Это новый рекорд!' : `Лучший результат: ${sum(best)}`}</p>
          <button onClick={onAgain}>Ещё раз</button>
        </>
      )}
    </section>
  );
}
