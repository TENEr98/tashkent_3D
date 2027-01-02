import { useEffect, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { FROM, noiseAt, QUIET, LOUD, RADIUS } from '../../../../../engine/traffic/noise.ts';
import { loadNoise, type NoiseCity } from '../api/noise.ts';
import '../../../shared/ui/panel.css';

/** Quiet, medium and loud: one red-blue scale and a light middle, told apart without colour too (the words are in the legend). */
const STEPS = [
  { colour: '#2c7bb6', words: 'тихо' },
  { colour: '#fdae61', words: 'средне' },
  { colour: '#d7191c', words: 'шумно' },
];
const bucket = (db: number) => (db < QUIET ? 0 : db < LOUD ? 1 : 2);

/** The streets around the visitor, each piece coloured by the noise at its middle. */
function paint(city: NoiseCity, at: { x: number; z: number }, hour: number) {
  const pieces: number[][][] = [[], [], []];
  for (const line of city.lines) {
    let cur = -1;
    let piece: number[] = [];
    const flush = () => {
      if (cur >= 0 && piece.length >= 4) pieces[cur].push(piece);
      piece = [];
      cur = -1;
    };
    for (let i = 0; i + 3 < line.p.length; i += 2) {
      const [ax, az, bx, bz] = [line.p[i], line.p[i + 1], line.p[i + 2], line.p[i + 3]];
      if (Math.hypot((ax + bx) / 2 - at.x, (az + bz) / 2 - at.z) > RADIUS) {
        flush();
        continue;
      }
      const b = bucket(noiseAt(city.sources, city.walls, (ax + bx) / 2, (az + bz) / 2, hour).db);
      if (b !== cur) {
        flush();
        cur = b;
        piece = [ax, az];
      }
      piece.push(bx, bz);
    }
    flush();
  }
  return pieces;
}

/** The noise where the visitor stands, and the streets around coloured by it, by day or by night. */
export default function NoiseMap({ scene, hour, onClose }: { scene: CityScene; hour: number; onClose(): void }) {
  const [at] = useState(() => scene.whereAmI() ?? { x: 0, z: 0 });
  const [city, setCity] = useState<NoiseCity | null>(null);
  const [failed, setFailed] = useState(false);
  const [painted, setPainted] = useState(false);
  const night = hour >= 23 || hour < 6;

  useEffect(() => {
    let stale = false;
    loadNoise(at.x, at.z).then(c => !stale && setCity(c), error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [at]);
  const here = city ? noiseAt(city.sources, city.walls, at.x, at.z, hour) : null;

  useEffect(() => {
    if (!city || !painted) return;
    const pieces = paint(city, at, hour);
    STEPS.forEach((s, i) => scene.showPaths(`noise${i}`, pieces[i], s.colour, 26));
    return () => STEPS.forEach((_, i) => scene.showPaths(`noise${i}`, null));
  }, [scene, city, painted, at, hour]);

  return (
    <section className="history tool noise" aria-label="Шум у дома">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Шум у дома</h2>
      <p><b>Это оценка по карте, а не замер.</b> Дороги, железная дорога и взлётные полосы дают шум, дома между ними его гасят. Ночью машин меньше, и улицы тише.</p>
      {failed && <p role="alert">Данные не загрузились. Откройте окно ещё раз позже.</p>}
      {!city && !failed && <p role="status">Считаем шум…</p>}
      {here && (
        <p role="status">Здесь: {here.level}{here.main ? `, ${FROM[here.main]}` : ''}. Сейчас {night ? 'ночь' : 'день'}.</p>
      )}
      {city && (
        <>
          <ul className="fifteen-legend">
            {STEPS.map((s, i) => <li key={i}><i style={{ background: s.colour }} aria-hidden="true" />{s.words}</li>)}
          </ul>
          <div className="row">
            <button onClick={() => setPainted(p => !p)} aria-pressed={painted}>{painted ? 'Убрать цвета' : 'Раскрасить улицы'}</button>
          </div>
        </>
      )}
    </section>
  );
}
