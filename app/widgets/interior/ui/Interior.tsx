import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { inside, type Layout, layout, levelsOf, type RoomKind, turn } from '../../../../engine/rooms/interior.ts';
import { bumps, furnish, solids, standIn } from '../../../../engine/rooms/interiorFurniture.ts';
import { disposeInterior, interiorScene } from '../../../../engine/rooms/interiorScene.ts';
import { Patience } from '../../../../engine/patience.ts';
import { type Command, commandFor } from '../../../../engine/traffic/player.ts';
import type { Building } from '../../../../engine/types.ts';
import './interior.css';

const NAMES: Record<RoomKind, string> = {
  landing: 'Площадка', stair: 'Лестница', corridor: 'Коридор', hall: 'Прихожая', living: 'Гостиная', bedroom: 'Спальня', studio: 'Комната с кухней', kitchen: 'Кухня', bath: 'Санузел',
  store: 'Кладовая', loggia: 'Лоджия', lobby: 'Вестибюль', office: 'Кабинет', class: 'Класс', wc: 'Туалет', open: 'Зал',
};
const PAD: [Command, string, string][] = [['up', '▲', 'Вперёд'], ['left', '◀', 'Влево'], ['down', '▼', 'Назад'], ['right', '▶', 'Вправо']];
const EYES = 1.62;
const STOREY = 3;

type Look = 'above' | 'walk';

/** The small scene of one floor. Everything stands around the middle of the building. */
class InteriorView {
  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private patience = new Patience(this.renderer);
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.05, 900);
  private controls: OrbitControls;
  private sun = new THREE.DirectionalLight('#fff1d6', 2.2);
  private sky = new THREE.HemisphereLight('#ffffff', '#e9e2d4', 2.3);
  /** Carried by the visitor, so that rooms without windows are not dark. */
  private lamp = new THREE.PointLight('#fff1dc', 3.5, 9, 1.4);
  private ground = new THREE.Mesh(new THREE.CircleGeometry(700, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8f9a80', roughness: 1 }));
  private group: THREE.Group | null = null;
  private walls: ReturnType<typeof solids> = [];
  private plan!: Layout;
  private middle: [x: number, z: number] = [0, 0];
  private look: Look = 'above';
  private place = { x: 0, z: 0, heading: 0 };
  private pitch = 0;
  private held = new Set<Command>();
  private dirty = true;
  private then = 0;
  private stop = new AbortController();
  private resize: ResizeObserver;
  private container: HTMLElement;
  private labels: HTMLElement;

  constructor(container: HTMLElement, labels: HTMLElement) {
    this.container = container;
    this.labels = labels;
    const { renderer, scene, camera } = this;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    container.append(renderer.domElement);
    camera.rotation.order = 'YXZ';
    scene.add(this.sky, this.sun, this.sun.target, this.lamp, this.ground);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.normalBias = 0.03;
    this.controls = new OrbitControls(camera, renderer.domElement);
    this.controls.maxPolarAngle = 1.25;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener('change', () => (this.dirty = true));

    const { signal } = this.stop;
    // Ahead of the city underneath, which listens to the same keys.
    addEventListener('keydown', e => {
      e.stopImmediatePropagation();
      const command = commandFor(e.code);
      if (!command || this.look !== 'walk' || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.held.add(command);
    }, { signal, capture: true });
    addEventListener('keyup', e => {
      const command = commandFor(e.code);
      if (command) this.held.delete(command);
    }, { signal, capture: true });
    addEventListener('blur', () => this.held.clear(), { signal });
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', e => this.look === 'walk' && canvas.setPointerCapture(e.pointerId), { signal });
    canvas.addEventListener('pointermove', e => {
      if (this.look !== 'walk' || !canvas.hasPointerCapture(e.pointerId)) return;
      // The picture follows the hand, as on a street panorama.
      this.place.heading -= e.movementX * 0.005;
      this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + e.movementY * 0.005));
      this.dirty = true;
    }, { signal });

    this.resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = container;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      this.dirty = true;
    });
    this.resize.observe(container);
    renderer.setAnimationLoop(now => this.frame(now));
  }

  /** `room` is where a walk starts; without it the visitor keeps standing where they stood. */
  show(plan: Layout, floor: number, look: Look, room: number | null) {
    const first = !this.plan;
    const arriving = look === 'walk' && this.look !== 'walk';
    const leaving = look === 'above' && this.look === 'walk';
    this.plan = plan;
    this.look = look;
    this.held.clear();
    if (this.group) {
      this.scene.remove(this.group);
      disposeInterior(this.group);
    }
    const items = furnish(plan, floor);
    this.walls = solids(plan, items);
    this.group = interiorScene(plan, items, look === 'above');

    const local = turn(plan.rooms.flatMap(r => r.p), -plan.angle);
    const [us, vs] = [0, 1].map(k => local.filter((_, i) => i % 2 === k)).map(all => [Math.min(...all), Math.max(...all)]);
    const [w, h] = [us[1] - us[0], vs[1] - vs[0]];
    this.middle = turn([(us[0] + us[1]) / 2, (vs[0] + vs[1]) / 2], plan.angle) as [number, number];
    this.group.position.set(-this.middle[0], 0, -this.middle[1]);
    this.scene.add(this.group);
    this.ground.position.y = -floor * STOREY - 0.25;

    const reach = Math.hypot(w, h) / 2 + 2;
    const c = this.sun.shadow.camera;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-reach, reach, reach, -reach, 1, reach * 4 + 20];
    c.updateProjectionMatrix();
    // Low enough to come in through the windows, steep enough not to drown a cut-open floor in shadow.
    const [x, z] = turn(look === 'above' ? [0.3, -0.36] : [0.75, -0.95], plan.angle);
    this.sun.position.set(x, look === 'above' ? 1.5 : 0.85, z).normalize().multiplyScalar(reach * 2 + 8);
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new THREE.Color(look === 'above' ? '#1b2f37' : '#b9d8e6');
    this.scene.fog = look === 'above' ? null : new THREE.Fog('#b9d8e6', 40, 500);
    this.camera.fov = look === 'above' ? 50 : 68;
    this.camera.updateProjectionMatrix();
    this.ground.visible = look === 'walk';
    this.lamp.visible = look === 'walk';
    this.controls.enabled = look === 'above';
    this.renderer.domElement.style.cursor = look === 'walk' ? 'grab' : '';

    if (look === 'above' && (first || leaving)) this.overlook(w, h);
    if (look === 'walk' && (arriving || room !== null || bumps(this.walls, this.place.x, this.place.z))) {
      const here = plan.rooms.findIndex(r => inside(r.p, this.place.x, this.place.z));
      const to = room ?? (arriving || here < 0 ? this.entry() : here);
      const passage = ['landing', 'corridor', 'stair', 'hall'].includes(plan.rooms[to].kind);
      this.place = standIn(plan.rooms[to], this.walls, passage ? undefined : plan.doors.find(d => d.rooms.includes(to)));
      this.pitch = plan.rooms[to].area < 6 ? -0.45 : -0.15;
    }
    this.dirty = true;
  }

  /** The passage behind the stairs or the front door: one starts with a view, not on the steps. */
  private entry() {
    const { starts, doors, rooms } = this.plan;
    const [start] = starts;
    if (rooms[start].kind !== 'stair') return start;
    return doors.find(d => d.rooms.includes(start))?.rooms.find(i => i !== start) ?? start;
  }

  /** The long side of the building along the long side of the window; a long slab starts with its middle part. */
  private overlook(w: number, h: number) {
    const { camera, controls } = this;
    const { clientWidth, clientHeight } = this.container;
    const aspect = clientWidth / clientHeight;
    const flip = w > h !== aspect > 1;
    const [wide, high] = (flip ? [h, w] : [w, h]).map(v => Math.min(v, 44) + 3);
    const tall = Math.max(high * 1.05, wide / aspect);
    const distance = tall / 2 / Math.tan((camera.fov / 2) * (Math.PI / 180));
    const [x, z] = turn(flip ? [-0.35, 0] : [0, 0.35], this.plan.angle);
    controls.target.set(0, 0, 0);
    controls.maxDistance = Math.max(w, h) * 2.5 + 20;
    controls.minDistance = 3;
    camera.position.set(x * distance, distance * 0.96, z * distance);
    controls.update();
  }

  hold(command: Command, on: boolean) {
    if (on) this.held.add(command);
    else this.held.delete(command);
  }

  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.then) / 1000);
    this.then = now;
    if (this.look === 'walk') this.walk(dt);
    if (!this.dirty) return;
    this.dirty = false;
    if (this.look === 'walk') {
      const { x, z, heading } = this.place;
      this.camera.position.set(x - this.middle[0], EYES, z - this.middle[1]);
      this.camera.rotation.set(this.pitch, -heading - Math.PI / 2, 0);
      this.lamp.position.copy(this.camera.position).setY(2.3);
    }
    this.patience.render(this.scene, this.camera);
    // What was not ready comes with the next picture, and its shadow too.
    if (this.patience.late) this.dirty = this.renderer.shadowMap.needsUpdate = true;
    if (this.look === 'above') this.write();
  }

  private walk(dt: number) {
    const axis = (plus: Command, minus: Command) => Number(this.held.has(plus)) - Number(this.held.has(minus));
    const ahead = axis('up', 'down');
    const aside = axis('right', 'left');
    if (!ahead && !aside) return;
    const { place } = this;
    const direction = place.heading + Math.atan2(aside, ahead);
    const step = (this.held.has('fast') ? 3.6 : 1.9) * dt;
    const x = place.x + Math.cos(direction) * step;
    const z = place.z + Math.sin(direction) * step;
    // One axis at a time, so walking into a wall at an angle slides along it.
    if (!bumps(this.walls, x, place.z)) place.x = x;
    if (!bumps(this.walls, place.x, z)) place.z = z;
    this.dirty = true;
  }

  /** Puts the names over their rooms, as far as they fit. */
  private write() {
    const { clientWidth, clientHeight } = this.container;
    const at = new THREE.Vector3();
    this.plan.rooms.forEach(({ box: [u0, v0, u1, v1] }, i) => {
      const label = this.labels.children[i] as HTMLElement | undefined;
      if (!label) return;
      const on = (u: number, v: number) => {
        const [x, z] = turn([u, v], this.plan.angle);
        at.set(x - this.middle[0], 0.4, z - this.middle[1]).project(this.camera);
        return [((at.x + 1) / 2) * clientWidth, ((1 - at.y) / 2) * clientHeight, at.z];
      };
      const [x, y, depth] = on((u0 + u1) / 2, (v0 + v1) / 2);
      const corners = [on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1)];
      const [wide, high] = [0, 1].map(k => Math.max(...corners.map(c => c[k])) - Math.min(...corners.map(c => c[k])));
      const fits = depth < 1 && wide > label.offsetWidth + 2 && high > label.offsetHeight && x > 0 && y > 0 && x < clientWidth && y < clientHeight;
      label.style.visibility = fits ? 'visible' : 'hidden';
      label.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }

  dispose() {
    this.stop.abort();
    this.resize.disconnect();
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();
    if (this.group) disposeInterior(this.group);
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

export function Interior({ building, onClose }: { building: Building; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const view = useRef<InteriorView | null>(null);
  const [floor, setFloor] = useState(0);
  const [look, setLook] = useState<Look>('above');
  const [room, setRoom] = useState<number | null>(null);
  const [problem, setProblem] = useState(false);
  const levels = levelsOf(building);
  const plan = layout(building, floor);

  useEffect(() => {
    // A modal dialog keeps the focus inside, closes on Escape and gives the focus back.
    dialog.current!.showModal();
    try {
      view.current = new InteriorView(stage.current!, labels.current!);
    } catch (error) {
      console.error(error);
      setProblem(true);
    }
    return () => {
      view.current?.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => view.current?.show(layout(building, floor), floor, look, room), [building, floor, look, room]);

  return (
    <dialog ref={dialog} className="interior" aria-label="Дом внутри" onCancel={e => { e.preventDefault(); onClose(); }}>
      <div ref={stage} className="stage" />
      <div ref={labels} className="rooms" hidden={look === 'walk'}>
        {plan.rooms.map((r, i) => (
          <button key={i} title="Войти сюда" onClick={() => { setRoom(i); setLook('walk'); }}>
            {r.kind === 'hall' && r.area > 14 ? 'Холл' : NAMES[r.kind]}<small>{r.area.toLocaleString('ru', { maximumFractionDigits: r.area < 10 ? 1 : 0 })} м²</small>
          </button>
        ))}
      </div>
      <header>
        <h2>{building.n ?? (/^\d/.test(building.a ?? '') ? `Дом ${building.a}` : building.a ?? 'Дом внутри')}</h2>
        <div role="group" aria-label="Как смотреть">
          <button aria-pressed={look === 'above'} onClick={() => { setRoom(null); setLook('above'); }}>Сверху</button>
          <button aria-pressed={look === 'walk'} onClick={() => setLook('walk')}>Пройтись</button>
        </div>
        {levels > 1 && (
          <select aria-label="Этаж" value={floor} onChange={e => { setRoom(null); setFloor(Number(e.target.value)); }}>
            {Array.from({ length: levels }, (_, i) => <option key={i} value={i}>{i + 1} этаж</option>)}
          </select>
        )}
      </header>
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <footer>
        <p>Типовая планировка: настоящих планов этого дома в открытых данных нет.</p>
        <p className="keys">{look === 'walk' ? 'WASD или стрелки: идти, Shift: быстрее, тяните мышью: осмотреться' : 'Тяните мышью: повернуть, правой кнопкой: сдвинуть, колесо: ближе. Щёлкните по комнате, чтобы войти'}</p>
      </footer>
      {look === 'walk' && (
        <div className="pad">
          {PAD.map(([command, sign, name]) => (
            <button
              key={command} className={command} aria-label={name}
              onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); view.current?.hold(command, true); }}
              onLostPointerCapture={() => view.current?.hold(command, false)}
              onContextMenu={e => e.preventDefault()}
            >{sign}</button>
          ))}
        </div>
      )}
      {problem && <p className="problem" role="alert">Браузер не смог включить 3D ещё раз. Закройте лишние вкладки и попробуйте снова.</p>}
    </dialog>
  );
}
