import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { city } from '../../../../engine/city.ts';
import { type Line, linesOf, type Stop } from '../../../../engine/metro/line.ts';
import { buildStation, loadStation } from '../../../../engine/metro/station.ts';
import type { View } from '../../../../engine/metro/trip.ts';
import { type Outside, Underground } from '../../../../engine/metro/underground.ts';
import { once } from '../../../../engine/once.ts';
import { type Command, commandFor } from '../../../../engine/traffic/player.ts';
import type { Transport } from '../../../../engine/types.ts';
import { placeOf } from '../../../../tashkent/station-names.ts';
import { designOf } from '../../../../tashkent/stations.ts';
import './station.css';

const PAD: [Command, string, string][] = [['up', '▲', 'Вперёд'], ['left', '◀', 'Влево'], ['down', '▼', 'Назад'], ['right', '▶', 'Вправо']];

const loadLines = once((): Promise<Line[]> => fetch(`${import.meta.env.BASE_URL}city/transport.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`transport.json: HTTP ${res.status}`))))
  .then(({ metro }: Transport) => linesOf(metro, city.metro?.changes)));

/** What changes on the screen, without the seconds that go by in a car. */
const told = ({ stop, waits, ride, boards, said }: View) => [stop.name, stop.line.name, ride ? '' : waits.join(), ride && [ride.next?.name, ride.running, ride.open, Math.round(ride.done * 50)].join(), boards.join(), said && said.what + said.stop.name].join('|');

/** The metro over the whole screen: a walk through a station, and rides to the others. Names come from transport.json. */
export function Station({ name, line, colour, date, hour = 12, outside = null, walked = false, onClose }: { /** The city to look out on where the train runs above the streets. */ outside?: Outside | null; /** The day on the clock of the city: people are dressed for it. And the hour, which the clocks show. */ date: string; hour?: number; name: string; line: string; colour: string; /** Came down the stairs from the street. */ walked?: boolean; /** `out`: up the stairs to the street at this station, which may be another one now. */ onClose(at: { name: string; line: string; x: number; z: number } | null, out: boolean): void }) {
  const screen = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLButtonElement>(null);
  const held = useRef(new Set<Command>());
  const close = useRef(onClose);
  close.current = onClose;
  const under = useRef<Underground | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** The station one is on the way to, while it is being built. */
  const [coming, setComing] = useState<string | null>(name);
  const leave = (out: boolean) => {
    const stop = under.current?.trip?.stop;
    close.current(stop ? { name: stop.name, line: stop.line.name, x: stop.x, z: stop.z } : null, out);
  };
  const act = useRef(() => {});

  useEffect(() => {
    const box = stage.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (error) {
      console.error(error);
      setProblem('Браузер не смог включить 3D.');
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    box.append(renderer.domElement);
    const month = Number(date.slice(5, 7)) || undefined;
    const metro = new Underground(renderer, async stop => {
      const design = designOf(stop.name), css = stop.line.colour;
      const own = design.model ? await loadStation(design, css, month, placeOf(stop)).catch((error: unknown) => {
        console.error(error);
        setProblem('Модель станции не загрузилась, показан условный зал.');
        return null;
      }) : null;
      return own ?? buildStation(design, css, month, !!outside);
    }, (what, error) => {
      console.error(error);
      setProblem(what === 'trains' ? 'Поезда не загрузились, но по станции можно пройти.' : 'Следующая станция не загрузилась: поезд ждёт в тоннеле.');
    }, outside);
    under.current = metro;
    metro.moment = { date, hour };
    metro.service = line => ({ rush: city.metro?.intervals?.[line] ?? 300, hours: day => city.metro?.hours?.(line, day) ?? [0, 24] });
    let { yaw, pitch } = metro.facing;
    /** When the hall was built: its name leaves the screen once everything in it can be seen, or after a while whatever happens. */
    let came: number | null = null;
    const arrive = (stop: Stop, down: boolean) => metro.enter(stop, down).then(() => {
      ({ yaw, pitch } = metro.facing);
      came = performance.now();
    });
    loadLines().then(all => {
      const stop = all.find(l => l.name === line)?.stops.find(s => s.name === name);
      if (!stop) throw new Error(`${line}: ${name}?`);
      return arrive(stop, walked);
    }).catch((error: unknown) => {
      console.error(error);
      setProblem('Станция не загрузилась. Попробуйте ещё раз позже.');
    });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = box;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      metro.resize(w, h);
    };
    const watch = new ResizeObserver(resize);
    watch.observe(box);
    resize();

    let last = performance.now();
    let shown = '';
    renderer.setAnimationLoop(now => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const on = (c: Command) => Number(held.current.has(c));
      if (metro.frame(dt, now, { yaw, pitch }, { ahead: on('up') - on('down'), aside: on('right') - on('left'), fast: held.current.has('fast') })) return leave(true);
      if (!metro.trip) return;
      if (came !== null && (metro.whole || now - came > 8000)) {
        came = null;
        setComing(null);
      }
      // The city lies under this screen and is seen through the holes in its picture.
      screen.current?.classList.toggle('open', metro.open);
      const next = metro.trip.view(), words = told(next);
      if (words !== shown) {
        shown = words;
        setView(next);
      }
    });
    // Through the nearest open door, or over to another line when nothing else can be done with the same key.
    act.current = () => {
      const { trip } = metro;
      if (trip) trip.through(trip.track ?? trip.view().boards[0]);
    };
    change.current = stop => {
      setComing(stop.name);
      // The name is on the screen before the hall is being built.
      requestAnimationFrame(() => setTimeout(() => void arrive(stop, false).catch((error: unknown) => {
        console.error(error);
        setProblem('Станция не загрузилась. Попробуйте ещё раз позже.');
        setComing(null);
      })));
    };

    let finger: { id: number; x: number; y: number } | null = null;
    const canvas = renderer.domElement;
    const look = (dx: number, dy: number, turn: number) => {
      yaw += dx * turn;
      pitch = Math.max(-1.3, Math.min(1.3, pitch + dy * turn));
    };
    // As on the street: with a mouse the view follows it freely, Esc gives the pointer back.
    const catchMouse = () => void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    if (document.pointerLockElement) catchMouse(); // it was caught on the street
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return catchMouse();
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (document.pointerLockElement === canvas) return look(e.movementX, e.movementY, -0.0024);
      if (finger?.id !== e.pointerId) return;
      look(e.clientX - finger.x, e.clientY - finger.y, 0.0042);
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const up = () => { finger = null; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', up);

    // Caught on the way down, or the city under the station would walk and leave too.
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keydown' && e.code === 'Escape') {
        e.stopImmediatePropagation();
        leave(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyE' || e.code === 'KeyN') {
        e.stopImmediatePropagation();
        if (e.type === 'keydown' && !e.repeat) e.code === 'KeyE' ? act.current() : metro.trip?.skip();
        return;
      }
      const command = commandFor(e.code);
      if (!command) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.type === 'keydown') held.current.add(command);
      else held.current.delete(command);
    };
    const still = () => held.current.clear();
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', still);
    const before = document.activeElement;
    door.current?.focus();

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', still);
      watch.disconnect();
      still();
      under.current = null;
      metro.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      if (before instanceof HTMLElement) before.focus();
    };
  }, [name, line, walked]);
  const change = useRef<(stop: Stop) => void>(() => {});

  const ride = view?.ride, here = view?.stop, design = designOf(here?.name ?? name);
  const wait = view && !ride ? Math.min(...view.waits.filter((w, i): w is number => w !== null && !!view.ends[i])) : 0;
  return (
    <section ref={screen} className="station" role="dialog" aria-modal="true" aria-label={`Метро, станция ${here?.name ?? name}`}>
      <div ref={stage} style={{ position: 'absolute', inset: 0 }} />
      {coming && <p className="coming" role="status">{coming}</p>}
      <header style={{ borderColor: here?.line.colour ?? colour }}>
        {ride?.running ? (
          <>
            <p>Следующая станция</p>
            <h2>{ride.next!.name}</h2>
          </>
        ) : <h2>{here?.name ?? name}</h2>}
        <p>{here?.line.name ?? line} линия</p>
        {!design.build && !ride?.running && <p className="wip">Станция в разработке</p>}
        {view && !ride && view.waits.map((seconds, i) => view.ends[i] && (
          <p key={i}>До «{view.ends[i].name}»: <output aria-live="off">{seconds === null ? 'поездов сегодня больше нет' : !seconds ? 'поезд стоит' : seconds < 60 ? `${seconds} с` : `${Math.floor(seconds / 60)} мин ${seconds % 60} с`}</output></p>
        ))}
      </header>
      {view && ride && <Route view={view} />}
      <button ref={door} className="close" onClick={() => leave(false)} aria-label="Выйти со станции">×</button>
      <div className="acts">
        {view?.said && <p className="said" role="status">{(city.metro?.says?.(view.said.what, view.said.stop.name) ?? []).map(({ lang, text }) => <span key={lang} lang={lang}>{text}</span>)}</p>}
        {view && !coming && (
          <div>
            {view.boards.map(track => <button key={track} onClick={() => under.current?.trip?.through(track)}>Войти в поезд до «{view.ends[track]!.name}»{track === view.boards[0] && <kbd>E</kbd>}</button>)}
            {ride?.open && <button onClick={() => act.current()}>Выйти из вагона<kbd>E</kbd></button>}
            {ride?.running && <button onClick={() => under.current?.trip?.skip()}>Пропустить перегон<kbd>N</kbd></button>}
            {!ride && !view.boards.length && wait > 8 && wait < Infinity && <button onClick={() => under.current?.trip?.skip()}>Дождаться поезда<kbd>N</kbd></button>}
            {!ride && here!.change.map(other => <button key={other.name} style={{ borderLeft: `5px solid ${other.line.colour}` }} onClick={() => change.current(other)}>Перейти на «{other.name}»</button>)}
          </div>
        )}
      </div>
      <p className="hint">WASD или стрелки: идти, Shift: быстрее, щелчок и мышь: осмотреться, E: войти и выйти, Esc: наверх</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {/* On a phone the lower corner belongs to the thumbs: there the story of the station waits behind its own name. */}
      <details className="note" open={roomy}>
        <summary>О станции</summary>
        {design.build
          ? <>{design.about} <a href={design.source} target="_blank" rel="noreferrer">Источник</a></>
          : <>{design.sure ? 'Пока здесь упрощённый зал: цвета и форма похожи, подробную станцию строим по фотографиям.' : 'Пока здесь условный вид, подробную станцию ещё построим.'}{design.source && <> <a href={design.source} target="_blank" rel="noreferrer">Источник</a></>}</>}
        {' '}Интервалы поездов примерные.
      </details>
      <div className="pad">
        {PAD.map(([command, sign, label]) => (
          <button
            key={command} className={command} aria-label={label}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); held.current.add(command); }}
            onLostPointerCapture={() => held.current.delete(command)}
            onContextMenu={e => e.preventDefault()}
          >{sign}</button>
        ))}
      </div>
    </section>
  );
}

const roomy = !matchMedia('(pointer: coarse), (max-width: 700px)').matches;

/** Where the train is among the stations around: three behind and three ahead, on a narrow screen two. */
function Route({ view: { stop, ride } }: { view: View }) {
  const { stops, colour } = stop.line, { way, next, running, done } = ride!;
  const to = running && next ? stops.indexOf(next) : stops.indexOf(stop), from = running ? to - way : to;
  const shown = innerWidth <= 700 ? 5 : 7, first = Math.max(0, Math.min(stops.length - shown, Math.min(from, to) - (shown >> 1))), list = stops.slice(first, first + shown);
  // In the order one rides.
  const order = way > 0 ? list : [...list].reverse(), at = (i: number) => (way > 0 ? i - first : first + list.length - 1 - i);
  const place = at(from) + (at(to) - at(from)) * done;
  return (
    <ol className="route" aria-label="Схема линии" style={{ ['--line' as string]: colour, ['--half' as string]: `${50 / list.length}%` }}>
      {order.map(s => (
        <li key={s.name} aria-current={stops.indexOf(s) === to ? 'step' : undefined} className={(stops.indexOf(s) - to) * way < 0 ? 'past' : ''}>
          <i aria-hidden="true" className={s.change.length ? 'change' : ''} />{s.name}
        </li>
      ))}
      <b aria-hidden="true" style={{ left: `${((place + 0.5) / order.length) * 100}%` }} />
    </ol>
  );
}
