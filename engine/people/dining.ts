// Who eats out, when, and where they sit. Rules first: no picture, the same hour gives the same guests. The class below shows them.
// The hours of a place come from the city; how full it is by the hour is assumed.
import * as THREE from 'three';
import { Many } from '../models/many.ts';
import { type Chair, thing, type Thing } from '../models/tables.ts';
import { chance, type Occasion } from './errands.ts';
import type { Motion } from './motions.ts';
import { type People, WAITERS } from './people.ts';
import type { Table } from './places.ts';

/** A table as it is laid, metres of the city. */
export interface Laid {
  x: number;
  /** Of the floor it stands on. */
  y: number;
  z: number;
  /** Which way its length runs, radians. */
  heading: number;
  seats: 2 | 4 | 6;
  top: 'round' | 'square' | 'cloth';
  /** Of the cloth or the top, and of the chairs, CSS. */
  colour: string;
  chair: Chair;
  paint: string;
  parasol?: string;
  /** Stands under a roof. */
  roofed?: boolean;
  /** How a waiter comes to it from the door, x and z by turns. */
  way?: number[];
}
/** Somebody who stands there while the place is open, or while a feast is on. */
export interface Post { x: number; y: number; z: number; heading: number; motion: Motion; feast?: true }
/** What a place has for its guests. */
export interface Hosting {
  tables: Laid[];
  /** Topchans, as those of the teahouses. */
  topchans: Table[];
  posts: Post[];
  /** Places for their cars: x, z, degrees by turns. */
  bays: number[];
  /** Lamps whose light falls on the ground: x, z by turns. */
  lamps: number[];
}
/** Open and close, o'clock; past midnight goes on from 24. */
export type Hours = [open: number, close: number];
export interface Air { temperature: number; rain: number; /** It shines on the tables. */ sun: boolean }

const USUAL: Hours = [10, 23];
/** Hour and share of the tables that are taken: lunch, a slack afternoon, a full evening; after midnight a few stay. */
const RHYTHM = [[8, 0.1], [9.5, 0.2], [11.5, 0.2], [13, 0.45], [14.5, 0.35], [16.5, 0.2], [18, 0.45], [19, 0.6], [20.5, 0.85], [23, 0.55], [24.5, 0.3], [27, 0.12]];
/** Those who close before the evening live by lunch. */
const LUNCH = [[9, 0.15], [11, 0.5], [12.3, 0.95], [14, 0.8], [15.5, 0.4], [18, 0.15]];
/** The last guests have gone so long after closing, hours. */
const LAST = 0.4;
/** The share of the tables that are taken, 0..1. */
export function busy(hour: number, [open, close] = USUAL, rest = false) {
  const h = hour + LAST < open && close > 24 ? hour + 24 : hour;
  if (h < open || h >= close + LAST) return 0;
  const curve = close < 20 ? LUNCH : RHYTHM;
  const next = curve.findIndex(([at]) => at > h);
  const [[a, from], [b, to]] = [curve.at(Math.max(0, next) - 1)!, curve.at(next)!];
  const share = next > 0 ? from + ((to - from) * (h - a)) / (b - a) : to;
  return Math.min(0.95, share * (rest ? 1.15 : 1)) * Math.min(1, (close + LAST - h) / LAST);
}

/** Colder than this nobody sits outside; it takes some degrees more until all do. */
const [FROST, MILD, HEAT] = [7, 13, 30];
/** Which tables are taken, by number: as many as the hour asks for, but nobody sits out in frost or in the rain, and in the heat all look for shade. */
export function taken(tables: Laid[], share: number, air: Air, seed: number): number[] {
  const warm = THREE.MathUtils.clamp((air.temperature - FROST) / (MILD - FROST), 0, 1);
  const shade = (t: Laid) => t.roofed || !!t.parasol;
  const fit = tables.map((_, i) => i).filter(i => shade(tables[i]) || !(air.rain || (air.sun && air.temperature > HEAT)));
  return fit.sort((a, b) => chance(a, seed) - chance(b, seed)).slice(0, Math.ceil(fit.length * share * warm));
}

/** Where its chairs stand and which way whoever sits there looks. */
export function chairsOf({ x, z, heading, seats }: Laid) {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const places = seats === 2 ? [[0.56, 0], [-0.56, 0]] : seats === 4 ? [[0.64, 0], [-0.64, 0], [0, 0.64], [0, -0.64]] : [[0.4, 0.64], [-0.4, 0.64], [0.4, -0.64], [-0.4, -0.64], [1.05, 0], [-1.05, 0]];
  return places.map(([a, b]) => ({ x: x + c * a - s * b, z: z + s * a + c * b, heading: heading + Math.atan2(-b, seats === 6 && b ? 0 : -a) }));
}
/** Whoever sits at a table. They change every hour and a half, not all tables at once. */
function party(table: Laid, n: number, hour: number, seed: number) {
  const sitting = Math.floor(hour / 1.5 + chance(n, seed));
  const who = Math.floor(chance(sitting * 97 + n, seed) * 9e8) + 1e8;
  const company = table.seats === 2 ? 2 - +(chance(who) < 0.15) : 2 + Math.floor(chance(who) * (table.seats - 1));
  return { who, company };
}

/** In what a waiter spends the time, seconds: at the table and out of sight. */
const [SERVES, AWAY, STEP] = [11, 7, 1.15];
/** Where a waiter is who has been at it for so many seconds; nothing while out of sight. */
export function waiter(way: number[], seconds: number) {
  const gaps = way.slice(2).filter((_, i) => i % 2 === 0).map((x, i) => Math.hypot(x - way[i * 2], way[i * 2 + 3] - way[i * 2 + 1]));
  const length = gaps.reduce((a, b) => a + b, 0);
  const there = length / STEP;
  const t = seconds % (there * 2 + SERVES + AWAY);
  if (t > there * 2 + SERVES) return null;
  const back = t > there + SERVES;
  let d = Math.min(length, back ? (there * 2 + SERVES - t) * STEP : t * STEP);
  let i = 0;
  while (i < gaps.length - 1 && d > gaps[i]) d -= gaps[i++];
  const [ax, az, bx, bz] = way.slice(i * 2, i * 2 + 4);
  const k = gaps[i] ? d / gaps[i] : 0;
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, heading: Math.atan2(bz - az, bx - ax) + (back ? Math.PI : 0) };
}
export const ROUND = (way: number[]) => way.slice(2).reduce((sum, _, i) => (i % 2 ? sum : sum + Math.hypot(way[i + 2] - way[i], way[i + 3] - way[i + 1])), 0) / STEP * 2 + SERVES + AWAY;

/** A place, and what goes on there. */
export interface Venue extends Hosting { name: string; x: number; z: number; hours?: Hours }
interface Now { x: number; z: number; /** Where the viewer is. */ eye: { x: number; z: number }; hour: number; clock: number; rest: boolean; /** Number of the day. */ day: number; month: number; air: Air }

const seed = (v: Venue, day: number) => Math.round(v.x * 7 + v.z) + day * 31;
/** How far from the viewer and from the middle of the view, metres, guests are drawn. */
const SEEN = 150;
const matrix = new THREE.Matrix4(), colour = new THREE.Color();

/** All the tables around the viewer and those who sit at them. */
export class Dining {
  group = new THREE.Group();
  /** Cars of the guests: x, z in decimetres and degrees, as in Cell.parked. Grows by one with every change. */
  cars: number[] = [];
  version = 0;
  private occasions: Occasion[] = [];
  private venues: Venue[] = [];
  private things: Many[] = [];
  /** Dishes stand only where somebody eats: a place for each table, two for a long one. */
  private dishes: { many: Many; laid: { venue: Venue; table: number; at: THREE.Matrix4 }[] } | null = null;
  /** Numbers of the tables that are taken. */
  private full = new Map<Venue, number[]>();
  private due = '';
  private minute = '';
  private cold = false;
  /** No more than so many guests at once. */
  private most: number;
  constructor(light = false) {
    this.most = light ? 40 : 170;
  }

  /** Only these are near enough to be seen. */
  show(venues: Venue[]) {
    if (venues.length === this.venues.length && venues.every((v, i) => v === this.venues[i])) return false;
    this.venues = venues;
    this.lay();
    return true;
  }
  private lay() {
    const { venues } = this;
    this.due = this.minute = '';
    for (const many of this.things) {
      many.removeFromParent();
      many.dispose();
    }
    const laid: { venue: Venue; table: number; at: THREE.Matrix4 }[] = [];
    const lists = new Map<Thing, { at: THREE.Matrix4; css?: string }[]>();
    const add = (name: Thing, x: number, y: number, z: number, heading: number, css?: string) => lists.set(name, [...(lists.get(name) ?? []), { at: new THREE.Matrix4().makeRotationY(-heading).setPosition(x, y, z), css }]);
    for (const venue of venues) for (const [table, t] of venue.tables.entries()) {
      const [c, s] = [Math.cos(t.heading), Math.sin(t.heading)];
      for (const a of t.seats === 6 ? [-0.4, 0.4] : [0]) {
        add(t.top, t.x + c * a, t.y, t.z + s * a, t.heading, t.colour);
        laid.push({ venue, table, at: new THREE.Matrix4().makeRotationY(-t.heading).setPosition(t.x + c * a, t.y, t.z + s * a) });
      }
      for (const { x, z, heading } of chairsOf(t)) add(t.chair, x, t.y, z, heading, t.paint);
      // They are put away for the winter.
      if (t.parasol && !this.cold) add('parasol', t.x + c * 0.5 - s * 0.5, t.y, t.z + s * 0.5 + c * 0.5, t.heading, t.parasol);
    }
    const make = (name: Thing, list: { at: THREE.Matrix4; css?: string }[]) => {
      const many = new Many(thing(name), list.length);
      list.forEach(({ at, css }, i) => {
        many.setMatrixAt(i, at);
        if (css) many.setColorAt(i, colour.set(css));
      });
      many.castShadow = many.receiveShadow = true;
      this.group.add(many);
      return many;
    };
    this.things = [...lists].map(([name, list]) => make(name, list));
    this.dishes = laid.length ? { many: make('setting', laid), laid } : null;
    if (this.dishes) this.things.push(this.dishes.many);
  }

  /** Feasts of the day, some of them in these places. */
  invite(occasions: Occasion[]) {
    this.occasions = occasions;
    this.due = '';
  }

  /** A feast that is on in this place now; guests come half an hour before. */
  private feast({ x, z }: Venue, hour: number) {
    return this.occasions.find(o => Math.hypot(o.x - x, o.z - z) < 40 && hour > o.from - 0.6 && hour < o.to + 0.3);
  }

  update({ hour, rest, day, month, air }: Now) {
    const cold = month === 12 || month < 3;
    if (cold !== this.cold) {
      this.cold = cold;
      this.lay();
    }
    const minute = `${day} ${Math.floor(hour * 60)} ${Math.round(air.temperature)} ${air.rain > 0} ${air.sun}`;
    if (minute !== this.minute) {
      this.minute = minute;
      this.full = new Map(this.venues.map(v => [v, taken(v.tables, busy(hour, v.hours, rest), air, seed(v, day))]));
      if (this.dishes) {
        const { many, laid } = this.dishes;
        laid.forEach(({ venue, table, at }, i) => many.setMatrixAt(i, this.full.get(venue)!.includes(table) ? at : matrix.makeScale(0, 0, 0)));
        many.instanceMatrix.needsUpdate = true;
      }
    }
    for (const many of this.things) many.settle();
    // Cars come and go by the quarter of an hour.
    const due = `${day} ${Math.floor(hour * 4)}`;
    if (due === this.due) return;
    this.due = due;
    this.version++;
    this.cars = this.venues.flatMap(v => {
      const share = v.tables.length || v.hours ? busy(hour, v.hours, rest) : this.feast(v, hour) ? 0.94 : 0.06;
      return v.bays.filter((_, i) => chance(i - (i % 3), Math.round(v.x)) < share).map((n, i) => Math.round(i % 3 === 2 ? n : n * 10));
    });
  }

  /** Is somebody in, or a feast on? */
  awake = (v: Venue, hour: number, rest: boolean) => busy(hour, v.hours, rest) > 0 || !!this.feast(v, hour);

  /** `people` is between begin and end. */
  serve(view: Now, people: People) {
    const { hour, clock, rest, day } = view;
    let left = this.most;
    for (const v of this.venues) {
      const feast = this.feast(v, hour), own = seed(v, day), full = this.full.get(v) ?? [];
      const near = (x: number, z: number) => Math.min(Math.hypot(x - view.x, z - view.z), Math.hypot(x - view.eye.x, z - view.eye.z)) < SEEN;
      if (!near(v.x, v.z) && !v.tables.some(t => near(t.x, t.z))) continue;
      for (const n of full) {
        const table = v.tables[n];
        if (!near(table.x, table.z)) continue;
        const { who, company } = party(table, n, hour, own);
        if ((left -= company) < 0) break;
        chairsOf(table).slice(0, company).forEach((c, k) => people.put(who + k, c.x, table.y, c.z, c.heading, Math.floor(clock / 47 + chance(who + k) * 5) % 3 ? 'chat' : 'sit'));
      }
      // One waiter for some four tables, each with a round of their own.
      const served = full.filter(n => v.tables[n].way);
      for (let k = 0; k < Math.min(4, Math.ceil(served.length / 4)); k++) {
        const his = served.filter((_, i) => i % Math.ceil(served.length / 4) === k);
        if (!his.length) continue;
        const rounds = his.map(n => ROUND(v.tables[n].way!));
        let t = (clock + chance(k, own) * 300) % rounds.reduce((a, b) => a + b, 0), i = 0;
        while (i < his.length - 1 && t > rounds[i]) t -= rounds[i++];
        const table = v.tables[his[i]], at = waiter(table.way!, t);
        if (at && near(at.x, at.z)) people.put(9e7 + Math.abs(own % 1e5) * 8 + k, at.x, table.y, at.z, at.heading, 'stand', WAITERS);
      }
      v.posts.forEach((p, k) => {
        if (near(p.x, p.z) && (p.feast ? feast : busy(hour, v.hours, rest) > 0.4)) people.put(8e7 + Math.abs(own % 1e5) * 16 + k, p.x, p.y, p.z, p.heading, p.motion);
      });
    }
  }

  /** What nobody walks through: points round every table, x and z by turns. */
  static solid = (tables: Laid[]) => tables.filter(t => t.y < 1).flatMap(t => [[0, 0], ...chairsOf(t).map(c => [c.x - t.x, c.z - t.z])].flatMap(([a, b]) => [[0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]].flatMap(([u, v]) => [t.x + a + u, t.z + b + v])));
}
