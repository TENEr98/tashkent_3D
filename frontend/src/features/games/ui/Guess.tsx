import { useEffect, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import type { Building } from '../../../../../engine/types.ts';
import { riddles } from '../model/riddle.ts';
import { newSeed, type Place, ROUNDS, type Round, roundsOutside, score } from '../model/guess.ts';
import { loadWalkways } from '../../../entities/street/index.ts';
import '../../../shared/ui/panel.css';

const base = import.meta.env.BASE_URL;
const json = (file: string) => fetch(`${base}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));
/** How far one may walk from the spot: the game is about where one stands, not about a walk. */
const WALK = 150;
/** The map shows the whole game city: from -9 to 9 km each way. */
const SPAN = 9000;
/** One press of an arrow key on the map, metres. */
const STEP = 200;
type Phase = 'walk' | 'map' | 'shown' | 'done';
type Point = { x: number; z: number };
type Ring = [number, number][];
interface Sources { districts: { p: Ring[] }[]; metro: { colour: string; p: number[] }[] }

const metres = (v: number) => Math.round(v).toLocaleString('ru');
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** Flat x, z pairs in decimetres, as SVG points in metres. */
const flat = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => `${p[i * 2] / 10},${p[i * 2 + 1] / 10}`).join(' ');
const ring = (r: Ring) => `M${r.map(([x, z]) => `${x} ${z}`).join(' L')}Z`;

/** The game «Угадай место»: walk to a spot, then show where it is on the map. */
export default function Guess({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  const [seed] = useState(() => Number(new URLSearchParams(location.search).get('guess')) || newSeed());
  const [spots, setSpots] = useState<Round[] | null>(null);
  const [map, setMap] = useState<Sources | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>('walk');
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState<Point | null>(null);
  const [cursor, setCursor] = useState<Point>({ x: 0, z: 0 });
  const [scores, setScores] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const start = useRef<Point | null>(null);

  useEffect(() => {
    let stale = false;
    Promise.all([json('search'), json('parks'), json('transport'), json('districts'), loadWalkways()]).then(([names, parks, transport, districts, ways]) => {
      const places: Place[] = riddles(names, parks, transport).map(r => {
        const [x, z] = r.view.split(',').map(Number);
        return { name: r.name, x, z };
      });
      const loadCell = (key: string): Promise<Building[]> =>
        fetch(`${base}city/${key}.json`).then(res => (res.ok ? res.json() : { buildings: [] })).then(cell => cell.buildings);
      return roundsOutside(seed, ways, places, loadCell).then(picked => {
        if (stale) return;
        setSpots(picked);
        setMap({ districts, metro: transport.metro });
      });
    }).catch(error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, [seed]);

  const spot = spots?.[index];
  // Standing on the spot: the camera goes there, and the visitor steps down onto the pavement.
  useEffect(() => {
    if (!spot || phase !== 'walk') return;
    scene.restore(`${spot.x},${spot.z},${spot.x + 1},2,${spot.z + 1}`);
    scene.enter('walk');
    start.current = { x: spot.x, z: spot.z };
    const poll = setInterval(() => {
      const at = scene.whereAmI();
      if (!at || !start.current || distance(at, start.current) <= WALK) return;
      setNote(`Дальше ${WALK} метров не уйти: вернули на место.`);
      scene.restore(`${spot.x},${spot.z},${spot.x + 1},2,${spot.z + 1}`);
      scene.enter('walk');
    }, 400);
    return () => clearInterval(poll);
  }, [scene, spot, phase]);
  // Leaving the game, the visitor comes up from the street.
  useEffect(() => () => scene.leave(), [scene]);

  function placeAt(clientX: number, clientY: number) {
    const box = svg.current!.getBoundingClientRect();
    const at = { x: ((clientX - box.left) / box.width) * 2 * SPAN - SPAN, z: ((clientY - box.top) / box.height) * 2 * SPAN - SPAN };
    setCursor(at);
    setGuess(at);
  }
  function onKey(key: string) {
    const moves: Record<string, Point> = { ArrowUp: { x: 0, z: -STEP }, ArrowDown: { x: 0, z: STEP }, ArrowLeft: { x: -STEP, z: 0 }, ArrowRight: { x: STEP, z: 0 } };
    if (moves[key]) setCursor(c => ({ x: Math.max(-SPAN, Math.min(SPAN, c.x + moves[key].x)), z: Math.max(-SPAN, Math.min(SPAN, c.z + moves[key].z)) }));
    else if (key === 'Enter' || key === ' ') setGuess(cursor);
  }
  function reveal() {
    if (!spot || !guess) return;
    setScores(s => [...s, score(distance(guess, spot))]);
    setPhase('shown');
  }
  function next() {
    setGuess(null);
    setNote('');
    if (index + 1 >= ROUNDS) return setPhase('done');
    setIndex(index + 1);
    setPhase('walk');
  }
  const total = scores.reduce((a, b) => a + b, 0);
  const link = `${location.origin}${location.pathname}?guess=${seed}`;
  async function share() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard: the link is written out on the screen.
    }
  }

  return (
    <section className="history tool guess" aria-label="Игра «Угадай место»">
      <button className="close" onClick={onClose} aria-label="Закрыть игру">×</button>
      <h2>Игра «Угадай место»</h2>
      {failed && <p role="alert">Данные не загрузились. Откройте игру ещё раз позже.</p>}
      {!spots && !failed && <p role="status">Выбираем места…</p>}
      {spots && phase !== 'done' && <p role="status">Раунд {index + 1} из {ROUNDS}</p>}
      {spots && phase === 'walk' && (
        <>
          <p>Вы стоите на улице. Осмотритесь и пройдите немного, но не дальше {WALK} метров. Поймите, где вы, и нажмите «Я здесь».</p>
          {note && <p role="status">{note}</p>}
          <button onClick={() => setPhase('map')}>Я здесь</button>
        </>
      )}
      {spots && map && (phase === 'map' || phase === 'shown') && (
        <>
          <p>{phase === 'map' ? 'Нажмите на карту или выберите точку стрелками и Enter.' : `Вы ошиблись на ${metres(distance(guess!, spot!))} м. Очки: ${scores.at(-1)} из 5000.`}</p>
          <svg
            ref={svg} className="guess-map" viewBox={`${-SPAN} ${-SPAN} ${2 * SPAN} ${2 * SPAN}`} role="application" tabIndex={0}
            aria-label="Карта города: стрелки двигают курсор, Enter ставит метку"
            onClick={e => phase === 'map' && placeAt(e.clientX, e.clientY)}
            onKeyDown={e => { if (phase === 'map') { e.preventDefault(); onKey(e.key); } }}
          >
            {map.districts.map((d, i) => <path key={i} d={d.p.map(ring).join(' ')} fill="#e6eff0" stroke="#9fb7bb" strokeWidth="40" />)}
            {map.metro.map((line, i) => <polyline key={i} points={flat(line.p)} fill="none" stroke={line.colour} strokeWidth="60" />)}
            {phase === 'map' && <circle cx={cursor.x} cy={cursor.z} r="70" fill="none" stroke="#11272d" strokeWidth="25" />}
            {guess && <circle cx={guess.x} cy={guess.z} r="150" fill="#0b6b78" />}
            {phase === 'shown' && spot && (
              <>
                <line x1={guess!.x} y1={guess!.z} x2={spot.x} y2={spot.z} stroke="#d6336c" strokeWidth="40" strokeDasharray="120 80" />
                <circle cx={spot.x} cy={spot.z} r="170" fill="#d6336c" />
              </>
            )}
          </svg>
          {phase === 'map' && <button onClick={reveal} disabled={!guess}>Показать место</button>}
          {phase === 'shown' && spot && <p>Это место рядом с «{spot.name}».</p>}
          {phase === 'shown' && <button onClick={next}>{index + 1 >= ROUNDS ? 'Итог' : 'Дальше'}</button>}
        </>
      )}
      {phase === 'done' && (
        <>
          <p role="status">Итог: {total} очков из {ROUNDS * 5000}.</p>
          <p>Та же игра для друга: <a href={link}>{link}</a></p>
          <button onClick={share}>{copied ? 'Ссылка скопирована' : 'Поделиться игрой'}</button>
        </>
      )}
    </section>
  );
}
