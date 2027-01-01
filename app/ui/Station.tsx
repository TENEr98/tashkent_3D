import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { type Command, commandFor } from '../../engine/traffic/player.ts';
import { buildStation, TRACKS, trainAt } from '../../engine/metro/station.ts';
import { designOf } from '../../tashkent/stations.ts';
import './station.css';

const PAD: [Command, string, string][] = [['up', '▲', 'Вперёд'], ['left', '◀', 'Влево'], ['down', '▼', 'Назад'], ['right', '▶', 'Вправо']];
const EYE = 1.65;

/** A walk inside one metro station, over the whole screen. Names come from transport.json. */
export function Station({ name, line, colour, date, walked = false, onClose }: { /** The day on the clock of the city: people are dressed for it. */ date: string; name: string; line: string; colour: string; /** Came down the stairs from the street. */ walked?: boolean; onClose(): void }) {
  const stage = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLButtonElement>(null);
  const held = useRef(new Set<Command>());
  const close = useRef(onClose);
  close.current = onClose;
  const [waits, setWaits] = useState<number[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const design = designOf(name);

  useEffect(() => {
    const box = stage.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (error) {
      console.error(error);
      setProblem('Браузер не смог включить 3D.');
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    box.append(renderer.domElement);

    const scene = new THREE.Scene();
    const station = buildStation(designOf(name), colour, Number(date.slice(5, 7)) || undefined);
    scene.add(station.group);
    scene.background = new THREE.Color(station.above ? '#b9d3e4' : '#0a0a0b');
    scene.fog = station.above ? new THREE.Fog('#b9d3e4', 120, 420) : new THREE.Fog('#0a0a0b', 70, 190);
    const maker = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const around = maker.fromScene(room, 0.04);
    room.dispose();
    maker.dispose();
    scene.environment = around.texture;
    scene.environmentIntensity = station.above ? 0.55 : 0.35;
    station.trains.catch((error: unknown) => {
      console.error(error);
      setProblem('Поезда не загрузились, но по станции можно пройти.');
    });

    const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 500);
    camera.rotation.order = 'YXZ';
    const at = { y: 0, ...((walked && station.top) || station.start) };
    at.y = station.ground(at.x, at.z) ?? 0;
    // Along the platform.
    let [yaw, pitch] = [-Math.PI / 2, 0.03];

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = box;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const watch = new ResizeObserver(resize);
    watch.observe(box);
    resize();

    let last = performance.now();
    let clock = 0;
    let shown = '';
    renderer.setAnimationLoop(now => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      const on = (c: Command) => Number(held.current.has(c));
      const [ahead, aside] = [on('up') - on('down'), on('right') - on('left')];
      if (ahead || aside) {
        const step = (dt * (on('fast') ? 6 : 2.8)) / Math.hypot(ahead, aside);
        const x = at.x + (-Math.sin(yaw) * ahead + Math.cos(yaw) * aside) * step;
        const z = at.z + (-Math.cos(yaw) * ahead - Math.sin(yaw) * aside) * step;
        // One axis at a time, so a wall met at an angle is followed.
        if (station.ground(x, at.z) !== null) at.x = x;
        if (station.ground(at.x, z) !== null) at.z = z;
      }
      at.y += ((station.ground(at.x, at.z) ?? at.y) - at.y) * Math.min(1, dt * 12);
      if (station.leaves(at.x)) return close.current();
      camera.position.set(at.x, at.y + EYE, at.z);
      camera.rotation.set(pitch, yaw, 0);
      station.update(clock);
      const next = TRACKS.map(({ late }) => Math.ceil(trainAt(clock + late).wait));
      if (next.join() !== shown) {
        shown = next.join();
        setWaits(next);
      }
      renderer.render(scene, camera);
    });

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
        close.current();
        return;
      }
      const command = commandFor(e.code);
      if (!command || e.ctrlKey || e.metaKey || e.altKey) return;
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
      station.dispose();
      around.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      if (before instanceof HTMLElement) before.focus();
    };
  }, [name, colour, walked]);

  return (
    <section className="station" role="dialog" aria-modal="true" aria-label={`Станция ${name}`}>
      <div ref={stage} style={{ position: 'absolute', inset: 0 }} />
      <header style={{ borderColor: colour }}>
        <h2>{name}</h2>
        <p>{line} линия</p>
        <p>{waits.map((wait, i) => <span key={i}>{i > 0 && ' · '}Путь {i + 1}: <output aria-live="off">{wait ? `${wait} с` : 'поезд стоит'}</output></span>)}</p>
      </header>
      <button ref={door} className="close" onClick={onClose} aria-label="Выйти со станции">×</button>
      <p className="hint">WASD или стрелки: идти, Shift: быстрее, щелчок и мышь: осмотреться, Esc: выход. Лестница в конце платформы ведёт на улицу</p>
      <p className="note">
        {problem && <>{problem}<br /></>}
        {design.sure
          ? <>Станция смоделирована по фотографиям, размеры приблизительные. <a href={design.source} target="_blank" rel="noreferrer">Источник</a></>
          : 'Условный вид: эту станцию мы ещё не моделировали' + (design.source ? ', показан обычный павильон её линии.' : '.')}
      </p>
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
