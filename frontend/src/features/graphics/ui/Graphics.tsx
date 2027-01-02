import { useEffect, useState } from 'react';
import type { CityScene, Quality } from '../../../../../engine/scene.ts';
import { CHOICES, KEY, LEVELS, parseGraphics } from '../model/graphics.ts';

/** How rich the city is drawn, chosen by the visitor, and how often it manages to. */
export default function Graphics({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  const [chosen, setChosen] = useState(() => parseGraphics(localStorage.getItem(KEY)));
  const [rate, setRate] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setRate(Math.round(1000 / scene.state().ms)), 500);
    return () => clearInterval(timer);
  }, [scene]);
  function choose(next: Quality) {
    setChosen(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    scene.quality(next);
  }
  return (
    <aside className="card graphics" aria-label="Настройки графики">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Графика</h2>
      <div className="row" role="group" aria-label="Уровень">
        {LEVELS.map(([name, level]) => <button key={name} aria-pressed={JSON.stringify(level) === JSON.stringify(chosen)} onClick={() => choose(level)}>{name}</button>)}
      </div>
      {Object.entries(CHOICES).map(([key, [name, options]]) => (
        <label key={key}>{name}
          <select value={String(chosen[key as keyof Quality])} onChange={e => choose({ ...chosen, [key]: options.find(([value]) => String(value) === e.target.value)![0] })}>
            {options.map(([value, word]) => <option key={String(value)} value={String(value)}>{word}</option>)}
          </select>
        </label>
      ))}
      <p>Кадров в секунду: {rate || '…'}</p>
    </aside>
  );
}
