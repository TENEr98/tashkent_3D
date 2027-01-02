import { useEffect, useRef, useState } from 'react';
import type { CityScene, Spot } from '../../../../../engine/scene.ts';
import { duration } from '../../../shared/lib/measures.ts';
import { sunLoss } from '../model/sunLoss.ts';
import '../../../shared/ui/panel.css';

type Size = 'floors' | 'length' | 'width' | 'turn';
const SLIDERS: [key: Size, name: string, min: number, max: number, unit: string][] = [
  ['floors', 'Этажей', 3, 50, ''],
  ['length', 'Длина', 15, 90, ' м'],
  ['width', 'Ширина', 10, 30, ' м'],
  ['turn', 'Поворот', 0, 180, '°'],
];

/** How a house that is not there yet would take the sun from a neighbour's window. */
export function NewHouse({ scene, point, date, onClose }: { scene: CityScene; point: Spot | null; date: string; onClose(): void }) {
  const [step, setStep] = useState<'place' | 'window' | null>('place');
  const [place, setPlace] = useState<Spot | null>(null);
  const [pane, setPane] = useState<Spot | null>(null);
  const [size, setSize] = useState<Record<Size, number>>({ floors: 16, length: 45, width: 15, turn: 0 });
  const [missed, setMissed] = useState(false);
  const [sun, setSun] = useState<{ before: number; after: number } | null>(null);
  // A click made before this panel was opened is not an answer to it.
  const seen = useRef(point);

  useEffect(() => () => {
    scene.ask(false);
    scene.setPlan(null);
    scene.mark('window', null);
  }, [scene]);
  useEffect(() => scene.ask(step !== null), [scene, step]);

  useEffect(() => {
    if (!point || point === seen.current) return;
    seen.current = point;
    if (!step) return;
    const wall = point.y > 0;
    setMissed(wall !== (step === 'window'));
    if (wall !== (step === 'window')) return;
    if (wall) {
      setPane(point);
      setSun(null);
      scene.mark('window', point);
    } else setPlace(point);
    setStep(null);
  }, [point]);

  useEffect(() => {
    if (!place) return;
    const { turn, ...rest } = size;
    const plan = { x: place.x, z: place.z, ...rest, angle: (turn * Math.PI) / 180 };
    scene.setPlan(plan);
    if (!pane) return;
    let timer: ReturnType<typeof setTimeout>;
    const count = () => {
      const next = scene.sunAt(pane, date, plan);
      setSun(next);
      // The houses around are still loading.
      if (!next) timer = setTimeout(count, 1000);
    };
    timer = setTimeout(count, 150);
    return () => clearTimeout(timer);
  }, [scene, place, size, pane, date]);

  const choose = (next: 'place' | 'window') => {
    setMissed(false);
    setStep(next);
  };
  return (
    <section className="history tool" aria-label="Новый дом и солнце">
      <button className="close" onClick={onClose} aria-label="Закрыть новый дом">×</button>
      <h2>Новый дом и солнце</h2>
      <div role="status">
        {step && (
          <p className="ask">
            {step === 'place'
              ? missed ? 'Здесь уже стоит дом. Щёлкните, пожалуйста, по земле.' : 'Щёлкните по свободному месту, где построят дом.'
              : missed ? 'Это земля. Щёлкните, пожалуйста, по стене соседнего дома.' : 'Щёлкните по стене соседнего дома там, где окно.'}
          </p>
        )}
      </div>
      {place && (
        <>
          {SLIDERS.map(([key, name, min, max, unit]) => (
            <label key={key}>
              {name}
              <input type="range" aria-label={name} aria-valuetext={`${size[key]}${unit}`} min={min} max={max} value={size[key]} onChange={e => setSize({ ...size, [key]: e.target.valueAsNumber })} />
              <output>{size[key]}{unit}</output>
            </label>
          ))}
          <div className="row">
            <button onClick={() => choose('window')}>{pane ? 'Выбрать другое окно' : 'Выбрать окно соседа'}</button>
            <button onClick={() => choose('place')}>Переставить дом</button>
          </div>
        </>
      )}
      <div role="status">
        {pane && (sun
          ? <p>Сейчас: <b>{duration(sun.before)}</b> прямого солнца, станет: <b>{duration(sun.after)}</b>. {sunLoss(sun.before, sun.after)}</p>
          : <p>Считаем солнце…</p>)}
      </div>
      <p><small>День расчёта: {new Date(`${date}T00:00:00`).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}. Дату и время суток меняйте в панели погоды: от даты зависит расчёт, от времени тени на модели.</small></p>
      <p><small>Считаем для ясного дня, без деревьев, с шагом 10 минут. Высота большинства домов оценочная. Это не заключение эксперта и не замена официальному расчёту инсоляции.</small></p>
    </section>
  );
}
