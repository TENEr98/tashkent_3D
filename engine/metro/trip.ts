import type { Vector3 } from 'three';
import { carAt, CARS, DOORS, FLOOR, inTrain } from './car.ts';
import { after, openBetween, type Stop } from './line.ts';
import type { Times } from './service.ts';
import { CYCLE, doorsAt, GATHER, lasts, phase, runAt, stays, STOP, TRACKS, trainAt } from './timetable.ts';

// Somebody in the metro: on a platform, in a car, on the way from one station to the next. Where everything is and what happens, second by
// second; nothing is drawn here. How it looks: underground.ts.

/** What has to be known of a hall, see Station in station.ts. */
export interface Hall {
  /** Middles of the trains that stand there, on the rails, and which way they go: 1 along x, -1 against it. */
  tracks: { at: Vector3; way: number }[];
  /** Height of the floor under somebody whose feet are at `y`; null where one cannot stand. */
  ground(x: number, z: number, y: number): number | null;
  /** Has somebody gone out to the street here? */
  leaves(x: number, y: number, z: number): boolean;
  start: { x: number; z: number; y?: number };
  /** Where one comes in from the street. */
  top: { x: number; z: number; y?: number } | null;
}
/** What is said aloud in a car. */
export type Said = { what: 'closing' | 'arrives' | 'last'; stop: Stop } | null;

export interface View {
  stop: Stop;
  /** Seconds till a train stands at each track, 0 when one does, null when none comes any more; and where it goes, null when this is the end of the line for it. */
  waits: (number | null)[];
  ends: (Stop | null)[];
  /** In a car: the station ahead, and how much of the way to it is behind, 0 to 1. Null on the platform. */
  ride: { next: Stop | null; way: number; done: number; running: boolean; open: boolean } | null;
  /** Tracks with a train one can get into just now. */
  boards: number[];
  said: Said;
}
interface Run { from: Stop; to: Stop; way: number; length: number; time: number }

/** Seconds before the train stands when the way is skipped: the lights and the platform coming up are worth seeing. */
const COMING = 11;

/** Where no timetable is known. */
const usual = (): Times => ({ cycle: CYCLE, late: TRACKS.map(t => t.late), from: [-Infinity, -Infinity], until: [Infinity, Infinity] });

export class Trip {
  stop: Stop;
  hall: Hall;
  /** Feet of the visitor in the axes of the hall, metres. */
  readonly at = { x: 0, y: 0, z: 0 };
  /** Seconds on the clock by which trains go: that of the city and whatever was skipped. */
  clock: number;
  private times: Times;
  private plan: (stop: Stop, ways: number[], clock: number) => Times;
  /** The track of the train the visitor is in; null on the platform. */
  track: number | null = null;
  run: Run | null = null;
  said: Said = null;
  private saidAt = 0;
  private next: { stop: Stop; hall: Hall } | null = null;
  private asked: Stop | null = null;
  private ask: (stop: Stop) => void;
  private moved: (hall: Hall) => void;

  /** `walked`: came down the stairs from the street. `ask`: this hall will be needed soon and is to come by bring(). `moved`: one is in the axes of that hall now. */
  constructor(stop: Stop, hall: Hall, walked: boolean, ask: (stop: Stop) => void, moved: (hall: Hall) => void, plan: Trip['plan'] = usual, clock = 0) {
    [this.stop, this.hall, this.ask, this.moved, this.plan, this.clock] = [stop, hall, ask, moved, plan, clock];
    this.times = plan(stop, hall.tracks.map(t => t.way), clock);
    const { x, z, y = 0 } = (walked && hall.top) || hall.start;
    Object.assign(this.at, { x, z, y: hall.ground(x, z, y) ?? y });
  }
  bring(stop: Stop, hall: Hall) {
    // Somebody may have changed their mind and got into another train.
    if (stop === this.asked) this.next = { stop, hall };
  }

  private phase = (track: number) => this.clock + this.times.late[track];
  /** Where the train of a track is by the timetable, and the wait for it; neither before the first one nor after the last. */
  private due(track: number): { x: number | null; wait: number | null } {
    const { cycle, from, until } = this.times, t = this.phase(track), { x, wait } = trainAt(t, cycle), came = this.clock - phase(t, cycle) + GATHER;
    const comes = this.clock + wait;
    return { x: came >= from[track] && came <= until[track] ? x : null, wait: wait ? (comes > until[track] ? null : Math.max(comes, from[track]) - this.clock) : came > until[track] ? null : 0 };
  }
  private stands = (track: number) => (this.due(track).x === null ? null : stays(this.phase(track), this.times.cycle));
  private doors = (track: number) => (this.due(track).x === null ? 0 : doorsAt(this.phase(track), this.times.cycle));
  /** The station after this one for the trains of a track. */
  private ahead = (track: number) => after(this.stop, this.hall.tracks[track].way);

  /** Where the train of a track is, how far its doors are open, and on which side of it the platform lies, 1 where z grows. `x` is null when none is about. */
  train(track: number) {
    const { at, way } = this.hall.tracks[track], { run } = this;
    let { x } = this.due(track);
    if (run && track === this.track) {
      const { s } = runAt(run.length, run.time);
      x = this.stop === run.to ? s - run.length : s;
    }
    return { x: x === null ? null : at.x + way * x, y: at.y, z: at.z, way, open: run && track === this.track ? 0 : this.doors(track), side: this.sides()[track] };
  }
  private known: { hall: Hall; sides: number[] } | null = null;
  private sides() {
    if (this.known?.hall !== this.hall) {
      const { hall } = this;
      this.known = { hall, sides: hall.tracks.map(({ at }) => [1, -1].find(side => [-9, 6, 0].some(x => hall.ground(at.x + x, at.z + side * 2.6, 0.1) !== null)) ?? (at.z > 0 ? -1 : 1)) };
    }
    return this.known!.sides;
  }

  /** Is this place in the train of a track, when its doors are so far open? */
  private within(x: number, z: number, track: number, open?: number) {
    const t = this.train(track);
    return t.x !== null && !!inTrain(x, z - t.z, { x: t.x, way: t.way }, open ?? t.open, t.side);
  }
  private floor(x: number, z: number): number | null {
    const track = [0, 1].find(n => this.within(x, z, n));
    if (track !== undefined) return this.hall.tracks[track].at.y + FLOOR;
    return this.run ? null : this.hall.ground(x, z, this.at.y);
  }

  /** `dt` seconds later, with a step somebody wants to take. True when they have gone out to the street. */
  step(dt: number, x = 0, z = 0) {
    this.pass(dt);
    const { at } = this;
    // One axis at a time, so a wall met at an angle is followed.
    const free = (px: number, pz: number) => this.floor(px, pz) !== null;
    if (x && free(at.x + x, at.z)) at.x += x;
    // A bench or a column right ahead is walked round, on the side that is nearer.
    else if (x && Math.abs(x) > Math.abs(z) * 2 && this.track === null) {
      const step = Math.abs(x), side = [0.3, 0.6, 0.9, 1.2].flatMap(d => [d, -d]).find(d => free(at.x + x + Math.sign(x) * 0.3, at.z + d) && free(at.x, at.z + Math.sign(d) * step));
      if (side) at.z += Math.sign(side) * step;
    }
    if (z && free(at.x, at.z + z)) at.z += z;
    at.y += ((this.floor(at.x, at.z) ?? at.y) - at.y) * Math.min(1, dt * 12);
    if (this.run) return false;
    this.track = [0, 1].find(n => this.within(at.x, at.z, n, 0)) ?? null;
    if (this.track === null) for (const n of [0, 1]) {
      const left = this.stands(n);
      // Whoever stands in a doorway when it is about to shut is taken in.
      if (left === null || left > 3 || !this.within(at.x, at.z, n, 1)) continue;
      const t = this.train(n);
      at.z = t.z + t.side * 0.9;
      this.track = n;
    }
    if (this.track === null && this.said?.what === 'last') this.said = null;
    return this.track === null && this.hall.leaves(at.x, at.y, at.z);
  }

  private say(what: NonNullable<Said>['what'], stop: Stop) {
    [this.said, this.saidAt] = [{ what, stop }, 0];
  }

  /** Time goes by, and the floor of a train takes along whoever stands on it. */
  private pass(dt: number) {
    this.saidAt += dt;
    if (this.said && this.said.what !== 'last' && this.saidAt > 7) this.said = null;
    const { track, run } = this;
    if (run) return this.ride(dt);
    this.clock += dt;
    if (track === null) return;
    const to = this.ahead(track), left = this.stands(track);
    if (!to) {
      // Nobody is taken into the depot: the last train waits till they have got out.
      if (left !== null && left < STOP - 6) this.clock -= dt;
      if (this.said?.what !== 'last') this.say('last', this.stop);
      return;
    }
    if (this.asked !== to) {
      [this.asked, this.next] = [to, null];
      this.ask(to);
    }
    if (left !== null) {
      if (left < 6.5 && left + dt >= 6.5) this.say('closing', to);
      return;
    }
    const { way } = this.hall.tracks[track];
    this.run = { from: this.stop, to, way, length: Math.abs(to.s - this.stop.s), time: 0 };
    this.ride(Math.max(0, phase(this.phase(track), this.times.cycle) - GATHER - STOP), false);
  }

  private ride(dt: number, all = true) {
    const run = this.run!, length = lasts(run.length), x = this.train(this.track!).x!;
    // Half way there is nothing but the tunnel around: there one hall takes the place of the other. If that has not come yet, the train waits.
    const half = length / 2, held = this.stop === run.from && !this.next && run.time + dt > half;
    const left = length - run.time;
    if (all) this.clock += dt;
    if (!held) run.time += dt;
    this.at.x += this.train(this.track!).x! - x;
    if (this.stop === run.from && run.time > half && this.next) this.enter(this.next.hall);
    if (this.stop !== run.to) return;
    // The train one is in comes when it comes, also when it had to wait on the way.
    this.times.late[this.track!] = GATHER + run.time - length - this.clock;
    this.times.until[this.track!] = Math.max(this.times.until[this.track!], this.clock + length - run.time);
    if (left >= COMING && length - run.time < COMING) after(run.to, run.way) ? this.say('arrives', run.to) : this.say('last', run.to);
    if (run.time >= length) this.run = null;
  }
  /** From here on everything is told in the axes of the hall ahead. */
  private enter(hall: Hall) {
    const run = this.run!, before = this.train(this.track!);
    [this.hall, this.stop, this.next, this.asked] = [hall, run.to, null, null];
    this.times = this.plan(run.to, hall.tracks.map(t => t.way), this.clock);
    const now = this.train(this.track!);
    this.at.x += now.x! - before.x!;
    this.at.y += now.y - before.y;
    this.at.z += now.z - before.z;
    this.moved(hall);
  }

  // ---------- what one can ask for ----------

  /** To the next thing that happens: a train comes in, the doors shut, the next station is there. */
  skip() {
    const { run, track } = this;
    if (run) {
      const length = lasts(run.length);
      if (this.stop === run.from) {
        if (!this.next) return;
        this.ride(Math.max(0, length / 2 + 0.01 - run.time));
      }
      if (this.run && run.time < length - COMING) this.ride(length - COMING - run.time);
      return;
    }
    if (track !== null) {
      const left = this.stands(track);
      if (left !== null && left > 6.5 && this.ahead(track)) this.clock += left - 6.5;
      return;
    }
    const wait = Math.min(...[0, 1].filter(n => this.ahead(n)).map(n => this.due(n).wait ?? Infinity));
    if (wait > 8 && wait < Infinity) this.clock += wait - 8;
  }
  /** Into the train that stands on this track, or out of the one where one is, by the nearest door. */
  through(track = this.track) {
    if (track === null || this.run) return false;
    const t = this.train(track), { at, hall } = this;
    if (t.x === null || t.open < 0.8) return false;
    const doors = Array.from({ length: CARS }, (_, i) => carAt(t.x!, t.way, i)).flatMap(car => DOORS.map(d => car.x + d * car.turn));
    // On the platform somebody or a column may stand right before a door.
    const places = doors.flatMap(x => [2.6, 2.2, 3.2, 3.8].map(off => ({ x, z: t.z + t.side * off }))).filter(p => hall.ground(p.x, p.z, 0.1) !== null);
    const near = <T extends { x: number }>(list: T[]) => list.reduce<T | null>((a, b) => (a && Math.abs(a.x - at.x) <= Math.abs(b.x - at.x) ? a : b), null);
    const beside = near(places);
    if (!beside) return false;
    if (this.track === null) Object.assign(at, { x: beside.x, z: t.z + t.side * 0.7 });
    else Object.assign(at, { x: beside.x, z: beside.z });
    this.track = this.track === null ? track : null;
    this.said = null;
    at.y = this.floor(at.x, at.z) ?? at.y;
    return true;
  }

  /** Seconds until a train stands at either platform, 0 while one does. */
  get waits() { return [0, 1].map(n => { const { wait } = this.due(n); return wait === null ? null : Math.ceil(wait); }); }
  view(): View {
    const { run, track, stop } = this;
    return {
      stop,
      waits: this.waits,
      ends: [0, 1].map(n => (this.ahead(n) ? (this.hall.tracks[n].way > 0 ? stop.line.stops.at(-1)! : stop.line.stops[0]) : null)),
      ride: track === null ? null : { next: run ? run.to : this.ahead(track), way: this.hall.tracks[track].way, done: run ? runAt(run.length, run.time).s / run.length : 0, running: !!run, open: !run && this.doors(track) > 0.8 },
      boards: run || track !== null ? [] : [0, 1].filter(n => this.doors(n) > 0.8 && this.ahead(n)),
      said: this.said,
    };
  }

  /** The way between two stations: how far one has come, metres, how fast it goes, and the stretches of it in the open. Null while the train stands. */
  get way() {
    const { run } = this;
    return run && { ...run, ...runAt(run.length, run.time), open: openBetween(run.from, run.to) };
  }
}
