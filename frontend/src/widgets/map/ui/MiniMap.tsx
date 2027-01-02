import { useEffect, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { type Street, StreetNames } from '../../../../../engine/ground/names.ts';
import { CityMap } from './CityMap.tsx';
import { type Look, project, Tiles } from '../model/map.ts';
import './map.css';

/** Points of the screen for a metre: the streets around, the quarter, the city. */
const SCALES = [0.6, 0.15, 0.035];

/** What both maps are drawn from. */
export interface Chart { tiles: Tiles; names: StreetNames | null; /** The way the visitor has come, x and z by turns. */ trail: number[] }

/** The way the visitor has come and the stations, on either map. */
export function drawOver(c: CanvasRenderingContext2D, look: Look, scene: CityScene, trail: number[], radius: number) {
  const at = (x: number, z: number) => project(look, x, z);
  const line = (p: ArrayLike<number>, colour: string, width: number) => {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(...at(p[i], p[i + 1]));
    [c.strokeStyle, c.lineWidth] = [colour, width];
    c.stroke();
  };
  [c.lineJoin, c.lineCap] = ['round', 'round'];
  for (const { p, colour } of scene.metroLines) line(p, colour, radius * 0.45);
  if (trail.length > 2) line(trail, '#ffa63d', 3);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const { x, z, colour } of scene.metroStops) {
    const [sx, sy] = at(x, z);
    if (sx < -radius || sy < -radius || sx > look.width + radius || sy > look.height + radius) continue;
    c.beginPath();
    c.arc(sx, sy, radius, 0, 7);
    [c.fillStyle, c.strokeStyle, c.lineWidth] = [colour, '#fff', radius / 5];
    c.fill();
    c.stroke();
    if (radius < 6) continue;
    c.fillStyle = '#fff';
    c.font = `700 ${radius * 1.15}px system-ui`;
    c.fillText('М', sx, sy + radius * 0.06);
  }
}

/** The map in the corner while one walks or drives, and the sign of the street one has turned into. */
export default function MiniMap({ scene, walking }: { scene: CityScene; walking: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const chart = useRef<Chart | null>(null);
  const [street, setStreet] = useState<Street | null>(null);
  const [sign, setSign] = useState<Street | null>(null);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const made: Chart = (chart.current = { tiles: new Tiles(), names: null, trail: [] });
    fetch(`${import.meta.env.BASE_URL}city/street-names.json`).then(async res => {
      if (!res.ok) throw new Error(`street-names: HTTP ${res.status}`);
      made.names = new StreetNames(await res.json());
    }).catch(error => console.error('No street names', error));
    return () => made.tiles.close();
  }, []);

  useEffect(() => {
    if (open) return;
    let frame = 0, last = 0, drawn = '', near = 1;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const me = scene.visitor(), c = canvas.current?.getContext('2d');
      if (now - last < 48 || !me || !c || !chart.current) return;
      const { tiles, names, trail } = chart.current, { clientWidth: width, clientHeight: height } = c.canvas, sharp = Math.min(2, devicePixelRatio);
      if (names) {
        // In reverse one still drives along the same street.
        if (names.follow(me.x, me.z, now / 1000, walking ? undefined : me.heading)) {
          setSign(names.on);
          clearTimeout(hide);
          hide = setTimeout(() => setSign(null), 4500);
        }
        setStreet(names.on);
      }
      const gone = trail.length ? Math.hypot(trail.at(-2)! - me.x, trail.at(-1)! - me.z) : Infinity;
      // Nobody drives so far between two looks: they have been put somewhere else.
      if (gone > 100) trail.length = 0;
      if (gone > 6) trail.push(me.x, me.z);
      if (trail.length > 12000) trail.splice(0, 2000);
      // The faster one goes, the further ahead one wants to see.
      near += (1 / (1 + Math.abs(me.speed) / 32) - near) * Math.min(1, (now - last) / 900);
      last = now;
      const look: Look = { x: me.x, z: me.z, scale: SCALES[step] * (width / 210) ** 0.5 * (step ? 1 : near), turn: -Math.PI / 2 - me.heading, ax: width / 2, ay: height * 0.64, width, height };
      const state = [me.x.toFixed(1), me.z.toFixed(1), me.heading.toFixed(2), look.scale.toFixed(3), tiles.version, width].join();
      if (state === drawn) return;
      drawn = state;
      const size = Math.round(width * sharp);
      if (c.canvas.width !== size) [c.canvas.width, c.canvas.height] = [size, Math.round(height * sharp)];
      c.setTransform(sharp, 0, 0, sharp, 0, 0);
      c.fillStyle = '#14323b';
      c.fillRect(0, 0, width, height);
      tiles.draw(c, look, sharp);
      drawOver(c, look, scene, trail, step === 2 ? 3 : 8);
      // North, on the edge of the map.
      const [dx, dy] = [Math.sin(-look.turn) * -1, -Math.cos(look.turn)], far = Math.min((dx < 0 ? look.ax : width - look.ax) / Math.max(1e-6, Math.abs(dx)), (dy < 0 ? look.ay : height - look.ay) / Math.max(1e-6, Math.abs(dy))) - 13;
      c.beginPath();
      c.arc(look.ax + dx * far, look.ay + dy * far, 9, 0, 7);
      c.fillStyle = '#0d2b33e0';
      c.fill();
      c.fillStyle = '#ffd9a0';
      c.font = '700 11px system-ui';
      c.fillText('С', look.ax + dx * far, look.ay + dy * far + 0.5);
      // The visitor.
      c.beginPath();
      for (const [x, y] of [[0, -11], [8, 9], [0, 4.5], [-8, 9]]) c.lineTo(look.ax + x, look.ay + y);
      c.closePath();
      [c.fillStyle, c.strokeStyle, c.lineWidth, c.lineJoin] = ['#ff7a1a', '#fff', 2.5, 'round'];
      c.stroke();
      c.fill();
    };
    frame = requestAnimationFrame(tick);
    const press = (e: KeyboardEvent) => { if (e.code === 'KeyM' && !e.repeat) setOpen(true); };
    addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(hide);
      removeEventListener('keydown', press);
    };
  }, [scene, walking, step, open]);

  const name = street && (street.ru || street.uz);
  return (
    <>
      <div className="minimap">
        <button className="sheet" aria-label={`Карта города${name ? `. Вы здесь: ${name}` : ''}`} title="Карта города (M)" onClick={() => setOpen(true)}>
          <canvas ref={canvas} />
          {name && <span>{name}</span>}
        </button>
        <div className="scales">
          <button aria-label="Карта крупнее" title="Крупнее" disabled={!step} onClick={() => setStep(step - 1)}>+</button>
          <button aria-label="Карта мельче" title="Мельче" disabled={step === SCALES.length - 1} onClick={() => setStep(step + 1)}>−</button>
        </div>
      </div>
      {/* The live region stays in the page, or a screen reader would miss what appears in it. */}
      <div className="plate" role="status">
        {sign && !open && <p key={sign.ru + sign.uz}>{sign.uz && <b lang="uz">{sign.uz}</b>}{sign.ru && (sign.uz ? <span>{sign.ru}</span> : <b>{sign.ru}</b>)}</p>}
      </div>
      {open && chart.current && <CityMap scene={scene} chart={chart.current} onClose={() => setOpen(false)} />}
    </>
  );
}
