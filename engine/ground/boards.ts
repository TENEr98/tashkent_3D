// The board at a bus stop: which buses come, where to and in how many minutes. It asks the very Service that drives them, so what it
// says is what happens in the model. It is not a timetable of the city, and says so.
import * as THREE from 'three';
import { along, type Path } from '../traffic/net.ts';
import { kerbside } from '../people/walkers.ts';
import type { Service } from '../traffic/traffic.ts';
import type { Transport } from '../types.ts';
import { stationary } from './stationary.ts';

export interface Call { ref: string; to: string; service: Service; /** Metres along the line where the bus stands. */ s: number }
export interface Stop { x: number; z: number; /** Degrees towards the road, from +x to +z, as in transport.json. */ turn: number; calls: Call[] }

/** Metres from the pole to where the bus of a line stands, at most. */
const NEAR = 30;

/** Every mapped stop at which some line halts: a stop serves the lines that pass it on their right. */
export function stopsOf({ busStops, buses }: Pick<Transport, 'busStops' | 'buses'>, services: readonly Service[]): Stop[] {
  const halts = services.flatMap((service, i) => service.stops.map(s => {
    const at = along(service.path as Path, s);
    return { ...kerbside(at), dx: at.dx, dz: at.dz, call: { ref: buses[i].ref, to: buses[i].to ?? '', service, s } };
  }));
  const grid = new Map<string, typeof halts>();
  for (const h of halts) {
    const key = `${Math.floor(h.x / NEAR)}_${Math.floor(h.z / NEAR)}`;
    (grid.get(key) ?? grid.set(key, []).get(key)!).push(h);
  }
  const stops: Stop[] = [];
  for (let i = 0; i < busStops.length; i += 3) {
    const [x, z, turn] = busStops.slice(i, i + 3);
    const calls = new Map<string, { call: Call; away: number }>();
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      for (const h of grid.get(`${Math.floor(x / NEAR) + u}_${Math.floor(z / NEAR) + v}`) ?? []) {
        const away = Math.hypot(h.x - x, h.z - z);
        // Buses keep to the right: a pole to the left of their way belongs to the other direction.
        if (away > NEAR || (x - h.x) * -h.dz + (z - h.z) * h.dx < -4) continue;
        const known = calls.get(`${h.call.ref} ${h.call.to}`);
        if (!known || away < known.away) calls.set(`${h.call.ref} ${h.call.to}`, { call: h.call, away });
      }
    }
    if (calls.size) stops.push({ x, z, turn, calls: [...calls.values()].map(c => c.call) });
  }
  return stops;
}

/** Buses run from six in the morning till eleven at night, as actors.ts drives them. */
export const running = (hour: number) => hour >= 6 && hour < 23;

/** The lines of the board: the soonest first, whole minutes, 0 for the bus that stands there. */
export const rows = ({ calls }: Stop, clock: number, most = 4) =>
  calls.map(({ ref, to, service, s }) => ({ ref, to, minutes: Math.round(service.wait(s, clock) / 60) })).sort((a, b) => a.minutes - b.minutes).slice(0, most);

// ---------- in the scene ----------

/** From further than this nobody could read it. */
const SEEN = 60;

interface Shown { mesh: THREE.Group; canvas: HTMLCanvasElement; map: THREE.CanvasTexture; text: string }

export class StopBoards {
  readonly group = stationary(new THREE.Group());
  private stops: Stop[] = [];
  private shown = new Map<Stop, Shown>();
  private at = new THREE.Vector3(Infinity, 0, 0);
  private near: Stop[] = [];
  private post = new THREE.MeshLambertMaterial({ color: '#3f4446' });

  learn(stops: Stop[]) {
    this.stops = stops;
    this.at.set(Infinity, 0, 0);
  }

  /** True when a board has come, gone or changed its words. */
  update(camera: THREE.Vector3, clock: number, hour: number) {
    if (this.at.distanceTo(camera) > 5) {
      this.at.copy(camera);
      this.near = camera.y > 30 ? [] : this.stops.filter(s => Math.hypot(s.x - camera.x, s.z - camera.z) < SEEN);
    }
    let changed = false;
    for (const [stop, shown] of this.shown) if (!this.near.includes(stop)) {
      this.group.remove(shown.mesh);
      shown.map.dispose();
      (shown.mesh.userData.material as THREE.Material).dispose();
      this.shown.delete(stop);
      changed = true;
    }
    for (const stop of this.near) {
      const shown = this.shown.get(stop) ?? this.stand(stop);
      const lines = running(hour) ? rows(stop, clock).map(r => `${r.ref}\t${r.to}\t${r.minutes || 'сейчас'}${r.minutes ? ' мин' : ''}`) : ['автобусов нет'];
      const text = lines.join('\n');
      // Drawn anew only when the minutes have changed.
      if (text === shown.text) continue;
      shown.text = text;
      paint(shown.canvas, lines);
      shown.map.needsUpdate = true;
      changed = true;
    }
    return changed;
  }

  private stand(stop: Stop) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 384, height: 256 });
    const map = Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
    const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    const mesh = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), this.post);
    post.position.y = 0.8;
    mesh.add(post);
    // Two faces, read from the pavement and from the road.
    for (const side of [0, Math.PI]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.7).translate(0, 1.95, 0.05), material);
      face.rotation.y = side;
      mesh.add(face);
    }
    mesh.userData.material = material;
    // A step along the kerb from the pole of the stop, its faces to the road and away from it.
    const a = (stop.turn * Math.PI) / 180;
    const [fx, fz] = [Math.cos(a), Math.sin(a)];
    mesh.position.set(stop.x - fz * 2.6, 0, stop.z + fx * 2.6);
    mesh.rotation.y = Math.atan2(fx, fz);
    this.group.add(mesh);
    const shown = { mesh, canvas, map, text: '' };
    this.shown.set(stop, shown);
    return shown;
  }
}

/** White on blue: number, where to, minutes; at the foot that this is the model speaking. */
function paint(canvas: HTMLCanvasElement, lines: string[]) {
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#17345c';
  c.fillRect(0, 0, 384, 256);
  c.fillStyle = '#fff';
  c.textBaseline = 'middle';
  lines.forEach((line, i) => {
    const [ref, to, when] = line.split('\t');
    const y = 30 + i * 52;
    if (when === undefined) {
      c.font = '600 34px system-ui, sans-serif';
      c.textAlign = 'center';
      return c.fillText(ref, 192, 110);
    }
    c.textAlign = 'left';
    c.font = '700 38px system-ui, sans-serif';
    c.fillText(ref, 12, y, 70);
    c.font = '400 26px system-ui, sans-serif';
    c.fillText(to, 88, y, 180);
    c.textAlign = 'right';
    c.font = '600 28px system-ui, sans-serif';
    c.fillText(when, 372, y, 100);
  });
  c.textAlign = 'center';
  c.font = '400 22px system-ui, sans-serif';
  c.fillStyle = '#9fc0e8';
  c.fillText('модель, не расписание', 192, 236);
}
