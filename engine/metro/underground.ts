import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Line, Stop } from './line.ts';
import { papersOf } from './papers.ts';
import type { Station } from './station.ts';
import { along } from '../traffic/net.ts';
import { ON_RAILS } from '../ground/geometry.ts';
import { editions } from '../models/edition.ts';
import { like } from '../aside.ts';
import { Patience } from '../patience.ts';
import { every, type Hours, LineTimes, spanAt } from './service.ts';
import { AWAY, TOP } from './timetable.ts';
import { Trains } from './train.ts';
import { Trip } from './trip.ts';
import { headsAt, PIECE, Tunnel } from './tunnel.ts';

/** Eyes of the visitor over the floor, metres. */
const EYE = 1.65;
/** How far along a tunnel its walls are put, from a car and from a platform. */
const SIGHT = 120;

export interface Look { yaw: number; pitch: number }
/** What is seen of a city out of the metro: from this eye, `fov` degrees from top to bottom. Not `drawn`, it only gets ready for the place. */
export interface Glance { /** Milliseconds on the clock of the frames. */ now: number; eye: THREE.Matrix4; fov: number; drawn: boolean; /** The hall that is drawn here and not there. */ hall: { x: number; z: number } | null; /** Which way the train goes there, radians from the east to the south; null without one. */ heading: number | null; /** Seconds by which the trains around the visitor are ahead of the city: what they have skipped. */ ahead: number }
/** The city around the line, see CityScene.through(). Tells how far the night has come, 0 to 1, and where the sun is. */
export interface Outside { through(glance: Glance): { night: number; sun: THREE.Vector3 }; /** The clock of the city, seconds of its day. */ readonly seconds: number }
/** This long before the train comes out into the open the city begins to get ready, metres. */
const AHEAD = 600;
/** So far from a hall on the viaduct it is not drawn here any more, metres. */
const GONE = 170;
/** What the visitor wants to do with their feet: forward and to the right, -1 to 1. */
export interface Feet { ahead: number; aside: number; fast: boolean }

/** The metro around the visitor: the hall they are in, the trains, the tunnel on the way to the next hall. */
export class Underground {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(68, 1, 0.05, 500);
  trip: Trip | null = null;
  /** Where the visitor looks when they come into a hall. */
  facing: Look = { yaw: -Math.PI / 2, pitch: 0.03 };
  private renderer: THREE.WebGLRenderer;
  private patience: Patience;
  private build: (stop: Stop) => Station | Promise<Station>;
  private trouble: (what: 'trains' | 'hall', error: unknown) => void;
  private hall: Station | null = null;
  /** Halls that are ready or on their way, by the name of their station. */
  private coming = new Map<Stop, Promise<Station>>();
  private trains: Trains | null = null;
  private dressed: Line | null = null;
  private tunnel = new Tunnel(40);
  private around: THREE.WebGLRenderTarget | null = null;
  /** What makes surroundings out of pictures. One for all: a second would have its shaders made while everything waits. */
  private maker: THREE.PMREMGenerator;
  /** Pictures on their way to the video card: one a frame, so that nothing stumbles. */
  private pictures: THREE.Texture[] = [];
  /** Halls whose polished stone has not looked around yet. */
  private blind = new Set<Station>();
  private gone = false;
  /** A phone does not draw the hall a second time for its floor. */
  private strong = !matchMedia('(pointer: coarse)').matches;
  private fog = new THREE.Fog('#0a0a0b', 70, 190);
  private sway: [number, number] = [0, 0];
  private speed = 0;
  private outside: Outside | null;
  /** The day and the hour in the city when one came down; the clocks of the stations go on from there. */
  moment = { date: '2026-01-01', hour: 12 };
  /** How often trains go on a line in the busiest hours, seconds, and when it works. */
  service: (line: string) => { rush: number; hours: Hours } = () => ({ rush: 300, hours: () => [0, 24] });
  private lines = new Map<Line, LineTimes>();
  /** Seconds on the clock of the city. */
  private clock = 0;
  /** Is there anything of the city in sight? Then this picture has holes for it. */
  open = false;

  constructor(renderer: THREE.WebGLRenderer, build: (stop: Stop) => Station | Promise<Station>, trouble: (what: 'trains' | 'hall', error: unknown) => void, outside: Outside | null = null) {
    [this.renderer, this.build, this.trouble, this.outside] = [renderer, build, trouble, outside];
    this.patience = new Patience(renderer);
    this.maker = new THREE.PMREMGenerator(renderer);
    renderer.setClearColor(0, 0);
    this.camera.rotation.order = 'YXZ';
    this.scene.fog = this.fog;
    this.scene.add(this.tunnel.group);
  }

  /** Into the hall of a station, down its stairs or right onto the platform. */
  async enter(stop: Stop, walked = false) {
    const coming = this.ready(stop);
    // Everything stands still for this, so it is done while the files of the hall are on their way.
    this.around ??= this.surround();
    const hall = await coming;
    if (this.gone) return;
    this.show(hall);
    this.clock = this.outside?.seconds ?? this.moment.hour * 3600;
    this.trip = new Trip(stop, hall, walked, next => {
      // The doors have only just been walked through: the step goes before the work.
      setTimeout(() => this.ready(next).then(hall => this.trip?.bring(next, hall), error => this.trouble('hall', error)), 350);
    }, next => this.show(next as Station), this.plan, this.clock);
    this.facing = { yaw: walked && hall.top ? Math.atan2(this.trip.at.x, this.trip.at.z) : -Math.PI / 2, pitch: 0.03 };
    if (this.dressed !== stop.line) {
      // Another line has another scheme over its windows.
      this.trains?.dispose();
      if (this.trains) this.scene.remove(this.trains.group);
      this.dressed = stop.line;
      this.trains = new Trains(papersOf(stop.line));
      this.scene.add(this.trains.group);
      this.trains.ready.catch(error => this.trouble('trains', error));
    }
  }

  /** What shines shows a bright room. */
  private surround() {
    const room = new RoomEnvironment(), around = this.maker.fromScene(room, 0.04);
    room.dispose();
    this.scene.environment = around.texture;
    return around;
  }
  /** The timetable of a hall. */
  private plan = (stop: Stop, ways: number[], clock: number) => {
    const { rush, hours } = this.service(stop.line.name), times = this.lines.get(stop.line) ?? new LineTimes(stop.line);
    this.lines.set(stop.line, times);
    return times.times(stop, ways, every(rush, clock / 3600), spanAt(hours, this.moment.date, this.moment.hour));
  };
  private ready(stop: Stop) {
    for (const [other, hall] of this.coming) if (other !== stop) {
      this.coming.delete(other);
      hall.then(h => h !== this.hall && this.drop(h), () => {});
    }
    let hall = this.coming.get(stop);
    if (!hall) {
      hall = Promise.resolve(this.build(stop));
      this.coming.set(stop, hall);
      hall.then(h => this.warm(h), () => this.coming.delete(stop));
    }
    return hall;
  }
  /** Gets a hall ready for the video card before it comes in sight. */
  private warm(hall: Station) {
    if (this.gone || hall === this.hall) return;
    const seen = new Set<THREE.Texture>();
    hall.group.traverse(o => {
      if (o instanceof THREE.Mesh) for (const material of [o.material].flat()) for (const value of Object.values(material as THREE.Material)) if (value instanceof THREE.Texture) seen.add(value);
    });
    this.pictures.push(...seen);
    this.blind.add(hall);
  }
  private drop(hall: Station) {
    this.blind.delete(hall);
    hall.dispose();
  }

  private show(hall: Station) {
    if (this.hall === hall) return;
    if (this.hall) {
      this.scene.remove(this.hall.group);
      this.drop(this.hall);
    }
    for (const [stop, coming] of this.coming) void coming.then(h => h === hall && this.coming.delete(stop), () => {});
    this.hall = hall;
    this.scene.add(hall.group);
    this.backdrop(hall.above && !this.outside ? 'sky' : 'dark');
  }
  /** What is behind everything. The fog is never taken away, or every material would have to be made anew: it goes out of sight. */
  private backdrop(kind: 'dark' | 'sky' | 'city') {
    const css = kind === 'dark' ? '#0a0a0b' : '#b9d3e4';
    this.open = kind === 'city';
    this.scene.background = this.open ? null : new THREE.Color(css);
    this.fog.color.set(css);
    [this.fog.near, this.fog.far] = { dark: [70, 190], sky: [120, 420], city: [1e5, 2e5] }[kind];
    if (kind !== 'city') this.scene.environmentIntensity = kind === 'sky' ? 0.55 : 0.35;
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** One picture, `dt` seconds after the last. True when the visitor has walked out to the street. */
  frame(dt: number, now: number, { yaw, pitch }: Look, { ahead, aside, fast }: Feet) {
    const { trip, hall, trains, camera } = this;
    if (!trip || !hall) return false;
    const step = ahead || aside ? (dt * (fast ? 6 : 2.8)) / Math.hypot(ahead, aside) : 0;
    const out = trip.step(dt, (-Math.sin(yaw) * ahead + Math.cos(yaw) * aside) * step, (-Math.cos(yaw) * ahead - Math.sin(yaw) * aside) * step);
    const { at } = trip, way = trip.way, speed = way?.speed ?? 0, share = speed / TOP;
    const pull = dt ? ((speed - this.speed) / dt) * (way?.way ?? 1) : 0;
    this.speed = speed;
    // Handles lag behind when the train pulls or brakes, and swing to its rolling.
    this.sway[0] = (Math.sin(now / 430) * 0.05 + Math.sin(now / 171) * 0.02) * share;
    this.sway[1] += (-pull / 9.8 * 1.3 - this.sway[1]) * Math.min(1, dt * 2.5);
    camera.position.set(at.x, at.y + EYE + (Math.sin(now / 67) * 0.0022 + Math.sin(now / 211) * 0.004) * share, at.z);
    camera.rotation.set(pitch, yaw, Math.sin(now / 517) * 0.0045 * share);

    this.clock += dt;
    hall.update(now, at.x, { y: at.y, hour: trip.clock / 3600, waits: trip.waits });
    trains?.begin(at.x);
    for (const track of [0, 1]) {
      const { x, y, z, way: to, open, side } = trip.train(track);
      headsAt(track, x === null ? 0 : to);
      if (x !== null) trains?.put(track, { x, y, z, way: to }, open, side, track === trip.track ? this.sway : undefined);
    }
    trains?.end();
    this.walls();
    this.look(now);
    const picture = this.pictures.shift();
    if (picture) this.renderer.initTexture(picture);
    // Polished things look around once, as soon as all they will see has its shaders: what is not ready would be waited for.
    for (const hall of this.blind) if (this.patience.prepared(hall.group, camera, null, like(this.scene))) {
      this.blind.delete(hall);
      hall.reflect?.(this.renderer, this.scene, this.strong);
    }
    // Another line has other trains: then it is made once more.
    if (trains?.look(this.maker, this.scene, this.patience)) this.maker.dispose();
    // The same stone lies there in one piece and in copies.
    if (now - this.editedAt > 2000) {
      this.editedAt = now;
      editions(this.scene);
    }
    this.patience.render(this.scene, camera);
    return out;
  }
  private editedAt = -Infinity;
  /** Is all of the hall in the picture? On a first visit much of it is still being made ready. Trains and people come when they come. */
  get whole() {
    return !!this.hall && !this.blind.has(this.hall);
  }

  /** How far the visitor is from the next place in the open, metres; 0 where the train runs above the streets. */
  private cover() {
    const { trip, hall } = this, way = trip!.way;
    if (!way) return hall!.above ? 0 : Infinity;
    const here = way.way * (trip!.at.x - hall!.tracks[trip!.track!].at.x) + (trip!.stop === way.to ? way.length : 0);
    return Math.min(...way.open.map(([from, to]) => Math.max(from - here, here - to, 0)), Infinity);
  }
  /** The city in the windows and around a platform on the viaduct. */
  private look(now: number) {
    const { outside, trip, hall, camera } = this;
    if (!outside) return;
    const away = this.cover(), seen = away < SIGHT, here = !hall!.above || Math.abs(camera.position.x) < GONE;
    if (seen !== this.open) this.backdrop(seen ? 'city' : 'dark');
    // The hall is straight and the line is not: far from it the city shows its own.
    hall!.group.visible = here;
    if (away > AHEAD) return;
    camera.updateMatrixWorld();
    const on = hall!.tracks[trip!.track ?? (camera.position.z > 0 === hall!.tracks[0].at.z > 0 ? 0 : 1)], { stop } = trip!;
    const { place, turn } = placeIn(stop, camera.position, on.at);
    eye.makeRotationY(-turn).multiply(spin.makeRotationFromEuler(camera.rotation)).setPosition(place);
    const { night, sun } = outside.through({ now, eye, fov: camera.fov, drawn: seen, hall: here ? stop : null, heading: trip!.track === null ? null : turn + (on.way > 0 ? 0 : Math.PI), ahead: trip!.clock - this.clock });
    if (!seen) return;
    this.scene.environmentIntensity = 0.55 - 0.42 * night;
    hall!.sky(night, toSun.copy(sun).applyAxisAngle(camera.up, turn));
  }

  /** The tunnel between the two halls, where the train with the visitor is. */
  private walls() {
    const { tunnel, trip } = this, way = trip!.way;
    tunnel.begin();
    if (way) {
      const track = trip!.hall.tracks[trip!.track!].at, start = trip!.stop === way.to ? way.length : 0;
      const pieces = Math.max(1, Math.round((way.length - AWAY * 2) / PIECE)), long = (way.length - AWAY * 2) / pieces;
      const here = way.way * (trip!.at.x - track.x) + start;
      const closed = (s: number) => !way.open.some(([from, to]) => s > from && s < to);
      for (let i = Math.max(0, Math.floor((here - SIGHT - AWAY) / long)); i < Math.min(pieces, Math.ceil((here + SIGHT - AWAY) / long)); i++) {
        const s = AWAY + (i + 0.5) * long;
        if (closed(s)) tunnel.put(track.x + way.way * (s - start), track.y, track.z, Math.abs(s - here), long / PIECE);
      }
    }
    tunnel.end();
  }

  dispose() {
    this.gone = true;
    for (const hall of this.coming.values()) hall.then(h => h !== this.hall && h.dispose(), () => {});
    this.hall?.dispose();
    this.trains?.dispose();
    this.tunnel.dispose();
    this.maker.dispose();
    this.around?.dispose();
  }
}
const [eye, spin, toSun] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3()];

/** The line in the open at `s` metres from its start, smoothed over the length of a car; beyond the open stretches it goes straight on. */
function lineAt({ line }: Stop, s: number) {
  const off = ({ from, to }: { from: number; to: number }) => Math.max(from - s, s - to, 0);
  const { from, to, path } = line.open.reduce((a, b) => (off(b) < off(a) ? b : a)), inside = Math.max(from, Math.min(to, s));
  const [back, here, ahead] = [-12, 0, 12].map(d => along(path, ((inside - from) / (to - from)) * path.length + d));
  const turn = Math.atan2(ahead.z - back.z, ahead.x - back.x), past = s - inside;
  return { x: here.x / 2 + (back.x + ahead.x) / 4 + Math.cos(turn) * past, z: here.z / 2 + (back.z + ahead.z) / 4 + Math.sin(turn) * past, y: here.y, turn };
}
/** From the middle of the viaduct to the middle of a track on it: as the trains of the city run. */
const BESIDE = 2.2;
/** The middle of a track in the city, `x` metres along a hall from its middle. Beside the platform it is as straight and as far out as in the hall, further off it bends with the line. */
function trackAt(stop: Stop, x: number, z: number) {
  const hall = lineAt(stop, stop.s), way = lineAt(stop, stop.s + x), k = THREE.MathUtils.smoothstep(Math.abs(x), 55, 150), side = Math.sign(z) * BESIDE;
  const mix = (a: number, b: number) => a + (b - a) * k;
  return {
    x: mix(hall.x + Math.cos(hall.turn) * x - Math.sin(hall.turn) * z, way.x - Math.sin(way.turn) * side),
    z: mix(hall.z + Math.sin(hall.turn) * x + Math.cos(hall.turn) * z, way.z + Math.cos(way.turn) * side),
    y: mix(hall.y, way.y),
  };
}
/** Where a place of a hall, or of the way to it, is in the city, and how far its axes are turned there. `rails`: the middle of the nearest track, on the heads of the rails. */
export function placeIn(stop: Stop, { x, y, z }: { x: number; y: number; z: number }, rails: { y: number; z: number }) {
  const [back, here, ahead] = [-2, 0, 2].map(d => trackAt(stop, x + d, rails.z)), turn = Math.atan2(ahead.z - back.z, ahead.x - back.x), aside = z - rails.z;
  return { place: new THREE.Vector3(here.x - Math.sin(turn) * aside, here.y + ON_RAILS + y - rails.y, here.z + Math.cos(turn) * aside), turn };
}
