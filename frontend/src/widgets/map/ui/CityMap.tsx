import { useEffect, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import type { District } from '../../../../../engine/ground/where.ts';
import type { Street } from '../../../../../engine/ground/names.ts';
import { along, type Look, project, Room, unproject } from '../model/map.ts';
import { type Chart, drawOver } from './MiniMap.tsx';

const LARGEST = 1.2;
/** From so many points for a metre on, the names of lanes, streets and avenues are written. */
const WRITTEN = [Infinity, 0.5, 0.14, 0];
const FONT = ['', '11px system-ui', '500 12px system-ui', '600 13px system-ui'];

/** The names of districts, stations and streets, the important ones first; none lies on another. */
function write(c: CanvasRenderingContext2D, look: Look, scene: CityScene, streets: Street[], districts: District[]) {
  const room = new Room(), put = (text: string, x: number, y: number, colour: string, turn = 0) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    [c.strokeStyle, c.lineWidth, c.fillStyle] = ['#0f2930', 3.5, colour];
    c.strokeText(text, 0, 0);
    c.fillText(text, 0, 0);
    c.restore();
  };
  if (look.scale < 0.13) {
    c.font = '700 14px system-ui';
    for (const { name, p } of districts) {
      const xs = p.flat().map(q => q[0]), zs = p.flat().map(q => q[1]);
      const [x, y] = project(look, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2);
      if (room.take(x, y, c.measureText(name).width + 12, 18)) put(name, x, y, '#ffffff');
    }
  }
  if (look.scale > 0.055) {
    c.font = '600 12px system-ui';
    c.textAlign = 'left';
    for (const { name, x, z } of scene.metroStops) {
      const [sx, sy] = project(look, x, z), width = c.measureText(name).width;
      if (sx < 0 || sy < 0 || sx > look.width || sy > look.height) continue;
      if (room.take(sx + 6 + width / 2, sy, width + 20, 16)) put(name, sx + 11, sy, '#cfe6ff');
    }
    c.textAlign = 'center';
  }
  const placed = new Map<string, [number, number][]>();
  for (const street of streets) {
    if (look.scale < WRITTEN[street.rank]) continue;
    const name = street.ru || street.uz, others = placed.get(name) ?? [];
    c.font = FONT[street.rank];
    for (const { x, y, turn } of along(street, look, c.measureText(name).width)) {
      // The other carriageway of an avenue has the same name.
      if (others.some(([a, b]) => Math.hypot(a - x, b - y) < 260) || !room.take(x, y, c.measureText(name).width + 8, 14, turn)) continue;
      put(name, x, y, street.rank === 3 ? '#fff3d6' : '#dbe7e9', turn);
      others.push([x, y]);
    }
    placed.set(name, others);
  }
}

/** The map of the whole city, north up, with the visitor on it. The city stands still while one looks at it. */
export function CityMap({ scene, chart, onClose }: { scene: CityScene; chart: Chart; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), me = useRef<HTMLDivElement>(null);
  const moves = useRef<{ zoom(by: number, x?: number, y?: number): void; home(): void; whole(): void }>(null);
  const [districts, setDistricts] = useState<District[]>([]);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}city/districts.json`).then(async res => {
      if (!res.ok) throw new Error(`districts: HTTP ${res.status}`);
      setDistricts(await res.json());
    }).catch(error => console.error('No names of districts', error));
  }, []);

  const view = useRef<{ x: number; z: number; scale: number }>(null);
  useEffect(() => {
    dialog.current!.showModal();
    scene.pause(true);
    return () => scene.pause(false);
  }, []);
  useEffect(() => {
    const el = canvas.current!, c = el.getContext('2d')!, body = scene.visitor() ?? { x: 0, z: 0, heading: 0 };
    const at = (view.current ??= { x: body.x, z: body.z, scale: 0.12 });
    // The avenues first: they are to be named before the lanes around them.
    const streets = [...(chart.names?.streets ?? [])].sort((a, b) => b.rank - a.rank || b.p.length - a.p.length);
    const edges = districts.flatMap(d => d.p.flat());
    const [x0, x1, z0, z1] = edges.length ? [Math.min(...edges.map(e => e[0])), Math.max(...edges.map(e => e[0])), Math.min(...edges.map(e => e[1])), Math.max(...edges.map(e => e[1]))] : [-14000, 12000, -13000, 17000];
    const all = () => Math.min(el.clientWidth / (x1 - x0), el.clientHeight / (z1 - z0)) * 0.95;
    const look = (): Look => ({ ...at, turn: 0, ax: el.clientWidth / 2, ay: el.clientHeight / 2, width: el.clientWidth, height: el.clientHeight });
    let frame = 0, drawn = '';
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = look(), state = [at.x, at.z, at.scale, now.width, now.height, chart.tiles.version].join();
      if (state === drawn || !now.width) return;
      drawn = state;
      const sharp = Math.min(2, devicePixelRatio);
      [el.width, el.height] = [Math.round(now.width * sharp), Math.round(now.height * sharp)];
      c.setTransform(sharp, 0, 0, sharp, 0, 0);
      c.fillStyle = '#14323b';
      c.fillRect(0, 0, now.width, now.height);
      chart.tiles.draw(c, now, sharp);
      drawOver(c, now, scene, chart.trail, at.scale > 0.055 ? 8 : 4);
      write(c, now, scene, streets, districts);
      const [x, y] = project(now, body.x, body.z);
      me.current!.style.transform = `translate(${x}px, ${y}px) rotate(${body.heading + Math.PI / 2}rad)`;
    };
    frame = requestAnimationFrame(tick);

    const move = (dx: number, dy: number) => {
      at.x = Math.max(x0, Math.min(x1, at.x - dx / at.scale));
      at.z = Math.max(z0, Math.min(z1, at.z - dy / at.scale));
    };
    /** What lies under this point of the picture stays there. */
    const zoom = (by: number, x = el.clientWidth / 2, y = el.clientHeight / 2) => {
      const [px, pz] = unproject(look(), x, y);
      at.scale = Math.max(Math.min(all(), LARGEST), Math.min(LARGEST, at.scale * by));
      const [nx, nz] = unproject(look(), x, y);
      move((nx - px) * at.scale, (nz - pz) * at.scale);
    };
    moves.current = {
      zoom,
      home: () => Object.assign(at, { x: body.x, z: body.z, scale: Math.max(at.scale, 0.3) }),
      whole: () => Object.assign(at, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, scale: all() }),
    };
    const fingers = new Map<number, [number, number]>();
    const place = (e: PointerEvent | WheelEvent): [number, number] => { const box = el.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); fingers.set(e.pointerId, place(e)); };
    const drag = (e: PointerEvent) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const is = place(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
      fingers.set(e.pointerId, is);
      if (!other) return move(is[0] - was[0], is[1] - was[1]);
      const gap = (a: number[], b: number[]) => Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
      move((is[0] - was[0]) / 2, (is[1] - was[1]) / 2);
      zoom(gap(is, other) / gap(was, other), (is[0] + other[0]) / 2, (is[1] + other[1]) / 2);
    };
    const up = (e: PointerEvent) => fingers.delete(e.pointerId);
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), ...place(e)); };
    // The city listens on the same window: what is pressed here is not for it.
    const keys: Record<string, () => void> = { KeyM: onClose, ArrowLeft: () => move(90, 0), ArrowRight: () => move(-90, 0), ArrowUp: () => move(0, 90), ArrowDown: () => move(0, -90), Equal: () => zoom(1.5), NumpadAdd: () => zoom(1.5), Minus: () => zoom(1 / 1.5), NumpadSubtract: () => zoom(1 / 1.5) };
    const press = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.metaKey || e.ctrlKey || e.altKey || !keys[e.code] || (e.code === 'KeyM' && e.repeat)) return;
      e.preventDefault();
      keys[e.code]();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', drag);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    addEventListener('keydown', press, true);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('keydown', press, true);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', drag);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [districts]);

  return (
    <dialog ref={dialog} className="citymap" aria-label="Карта Ташкента" onClose={onClose}>
      <canvas ref={canvas} role="img" aria-label="Карта города: проспекты, улицы, парки, вода и метро. Оранжевая стрелка: где вы сейчас" onDoubleClick={e => moves.current?.zoom(2, e.nativeEvent.offsetX, e.nativeEvent.offsetY)} />
      <div ref={me} className="me" aria-hidden="true"><svg viewBox="-14 -14 28 28" width="28" height="28"><path d="M0-11 8 9 0 4.500-8 9Z" /></svg></div>
      <button className="shut" autoFocus onClick={() => dialog.current!.close()}>Закрыть карту</button>
      <div className="moves">
        <button aria-label="Крупнее" title="Крупнее" onClick={() => moves.current?.zoom(1.6)}>+</button>
        <button aria-label="Мельче" title="Мельче" onClick={() => moves.current?.zoom(1 / 1.6)}>−</button>
        <button onClick={() => moves.current?.home()}>Где я</button>
        <button onClick={() => moves.current?.whole()}>Весь город</button>
      </div>
      <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </dialog>
  );
}
