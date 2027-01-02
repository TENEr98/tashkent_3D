import { useEffect, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';

const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const pick = (value: string) => (value === '' ? null : Number(value));

/** The developer's window into the city, opened by ?state in the address: what it is doing and why, and values put in place of the real ones. */
export default function State({ scene, onHour }: { scene: CityScene; onHour(hour: number): void }) {
  const [s, setState] = useState(() => scene.state());
  useEffect(() => {
    const timer = setInterval(() => setState(scene.state()), 500);
    return () => {
      clearInterval(timer);
      scene.force({ rain: null, cars: null, people: 1 });
    };
  }, [scene]);
  const w = s.walker;
  return (
    <details className="state" open>
      <summary>Состояние города</summary>
      <dl>
        <dt>Сейчас</dt><dd>{s.date}, {clock(s.hour)}</dd>
        <dt>Погода</dt><dd>{s.weather ? `${Math.round(s.weather.temperature)}°, облака ${Math.round(s.weather.cloud)}%, дождь ${s.weather.rain} мм, снег ${s.weather.snow} см` : 'неизвестна'}</dd>
        <dt>Машины</dt><dd>{s.cars}: едут {s.moving}, стоят {s.cars - s.moving}</dd>
        <dt>Люди</dt><dd>{s.people}: идут {s.walking}, стоят {s.people - s.walking}</dd>
        <dt>Окна</dt><dd>горят {Math.round(s.lit * 100)}%, магазины открыты {Math.round(s.shops * 100)}%</dd>
        <dt>Кадр</dt><dd>{s.ms.toFixed(1)} мс, команд {s.calls}, треугольников {s.triangles.toLocaleString('ru')}</dd>
        {w && (
          <>
            <dt>Человек</dt><dd>№{w.id}, {w.role}</dd>
            <dt>Зачем</dt><dd>{w.text} ({w.from} → {w.to}{w.place && `, ${w.place}`})</dd>
            <dt>Дальше</dt><dd>{w.next}</dd>
          </>
        )}
      </dl>
      <button onClick={() => scene.followNearest()}>Ближайший человек</button>
      <label>Час <input type="number" min={0} max={23.75} step={0.25} placeholder="как есть" onChange={e => e.target.value !== '' && onHour(Math.min(23.75, Math.max(0, Number(e.target.value))))} /></label>
      <label>Дождь, мм
        <select onChange={e => scene.force({ rain: pick(e.target.value) })}>
          <option value="">как есть</option><option value="0">0</option><option value="1">1</option><option value="5">5</option>
        </select>
      </label>
      <label>Машины
        <select onChange={e => scene.force({ cars: pick(e.target.value) })}>
          <option value="">по часам</option><option value="0">нет</option><option value="0.3">треть</option><option value="1">все</option>
        </select>
      </label>
      <label>Люди
        <select defaultValue="1" onChange={e => scene.force({ people: Number(e.target.value) })}>
          <option value="0">нет</option><option value="0.3">треть</option><option value="1">по часам</option><option value="3">втрое</option>
        </select>
      </label>
    </details>
  );
}
