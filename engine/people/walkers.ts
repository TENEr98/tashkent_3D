import { chance, type Errand, errand, flow, formation, FROST, guestsAt, homeward, isOpen, LOOKS, PACE, phrase, type Place, RIDE, type Role, stay, TEA_LOOKS, type When } from './errands.ts';
import { hoursOf, mayStay } from '../hours.ts';
import { KERB } from '../ground/geometry.ts';
import { along, makePath } from '../traffic/net.ts';
import { beside, CALLED, type Cars, DOOR, DROPS, HOPES, Lift, passes, RIDERS } from './lifts.ts';
import type { Motion } from './motions.ts';
import type { Name } from './people.ts';
import { type Atlas, FAR, know, Neighbourhood, type Seat, type Spot, type Where } from './places.ts';
import type { Dressed } from '../ground/furnish.ts';
import { doorFor, DOORS } from '../traffic/coach.ts';
import { RED, type Signals } from '../traffic/lights.ts';
import { type Body, type Halt, type Kerb, nearestOn, Neighbours, Service } from '../traffic/traffic.ts';
import type { Transport } from '../types.ts';
import { type Crossing, type Ground, LANE, PAVED, type Quarter, SIDES, THING, type Way } from './ways.ts';

export interface Walker extends Body {
  id: number;
  who: Role;
  child: boolean;
  /** Models they may look like. */
  look: readonly Name[];
  errand: Errand;
  end: Where;
  spot: Spot;
  way: Way;
  /** Metres along the way of the point they walk towards, and how far to the right of the line they are. */
  s: number;
  aside: number;
  /** The side they like, and their pace. */
  side: number;
  pace: number;
  /** Number of the next crossing. */
  next: number;
  doing: 'walk' | 'wait' | 'board' | 'stay' | 'rise' | 'talk' | 'hail';
  /** Would rather ride than walk so far, and the car they are after. */
  rides: boolean;
  lift: Lift | null;
  /** Which one they are getting on. */
  bus?: Body;
  /** What people.ts is to show while they do not walk. */
  motion: Motion;
  /** Clock at which a wait began, or a stay or a talk is over. */
  until: number;
  /** Where to be while not walking, and the steps to it, x, z, y by turns. */
  post: { x: number; z: number; y?: number; turn: number };
  steps: number[];
  seat: Seat | null;
  /** With whom they walk, and which of the company they are. */
  lead: Walker | null;
  nth: number;
  /** With green and cars still turning before him: where drivers see him step out. */
  foot?: Body | null;
  /** Seconds at a kerb. */
  waited: number;
  /** Has had a word on the way, or does not care for one. */
  met: boolean;
  /** Numbers of the trip and of this one of the company: whatever is left to chance comes from them. */
  trip: number;
  seed: number;
  y: number;
}
/** Where the viewer looks, and when. */
export interface Eye { x: number; z: number; clock: number; month: number; rest: boolean; /** Mild when nobody says. */ air?: { temperature: number } }
export interface Street { signals: Signals | null; cars: Iterable<Body>; buses: Body[]; /** Cars that stop for somebody at the kerb. */ lifts?: Cars }
interface Trip { at: number; where: Where; seed: number; /** How many come together to an occasion. */ party?: number; /** Set for those who sit in a bus already. */ errand?: Errand; end?: Where }

/** The point they walk towards keeps so far ahead. */
const LEAD = 0.8;
/** How much it matters that there is room in this metre and in the next ones: nobody weaves in and out between parked cars. */
const AHEAD = [2, 4, 4, 3, 2, 1.5, 1.2, 1, 0.8, 0.6];
/** Errands are given out for so many seconds at once. */
const SLOT = 30;
const BUS_SPEED = 8.5;
/** The operator publishes no open timetable for buses: an assumed one. */
const BUS_INTERVAL = 720;

/** What somebody will do next, in the words of the developer's window. */
export function nextStep(w: Pick<Walker, 'doing' | 'until' | 's' | 'waited' | 'way' | 'spot' | 'end'>, clock: number) {
  if (w.doing === 'wait' || w.doing === 'board') return 'остановка: ждёт автобус';
  if (w.doing === 'stay' || w.doing === 'rise') return `пойдёт дальше или уйдёт через ${Math.max(0, Math.round(w.until - clock))} с`;
  if (w.doing === 'talk') return 'договорит и пойдёт дальше';
  if (w.doing === 'hail') return 'сядет в машину';
  const here = w.s - LEAD;
  const crossing = w.way.crossings.find(c => c.to > here);
  if (crossing) {
    if (crossing.from <= here) return 'переходит дорогу';
    return w.waited ? 'переход: ждёт у края' : `переход${crossing.main ? ' по зебре' : ' через проезд'} через ${Math.round(crossing.from - here)} м`;
  }
  const left = Math.max(0, Math.round(w.way.path.length - here));
  return `${w.spot.door ? 'дверь' : w.end.place === 'stop' ? 'остановка' : 'конец пути'} через ${left} м`;
}

/** Bus routes as services, and the places where the buses stand. */
export function busLines(t: Transport) {
  return t.buses.map((b, i) => {
    const path = makePath(b.p, [0, 0], 0, false, false, b.y);
    const stops: number[] = [];
    for (let j = 0; j < b.stops.length; j += 2) {
      const near = nearestOn(path, b.stops[j], b.stops[j + 1], 60);
      if (Number.isFinite(near.distance)) stops.push(near.s);
    }
    // A stop is mapped both as a pole and as a spot on the road: one halt is enough.
    const halts = stops.sort((a, c) => a - c).filter((s, j, all) => !j || s - all[j - 1] > 90);
    return { service: new Service(path, halts, BUS_SPEED, 18, BUS_INTERVAL, i * 97), halts: halts.map(s => kerbside(along(path, s))) };
  });
}
/** Buses keep to the right of their line. */
export const kerbside = (at: { x: number; z: number; dx: number; dz: number }) => ({ x: at.x - at.dz * 3.2, z: at.z + at.dx * 3.2, heading: Math.atan2(at.dz, at.dx) });

/** Turns a body by so many radians at most; returns how far it still had to turn. */
function turnTo(body: Body, heading: number, most: number) {
  const turn = heading - body.heading;
  const left = Math.atan2(Math.sin(turn), Math.cos(turn));
  body.heading += Math.max(-most, Math.min(most, left));
  return Math.abs(left);
}
/** Height of what one stands on; under a shelter or on a mat it is what it was. */
function floor(ground: Ground, x: number, z: number, now: number) {
  const what = ground.at(x, z);
  return what === PAVED ? KERB : what >= THING ? now : 0;
}
/** Some guests live next door, others come by bus: the nearest stop may be too far to walk from. */
const guestsFrom = (seed: number): Place[] => (chance(seed, 3) < 0.45 ? ['home', ...RIDE] : [...RIDE, 'home']);
const when = (clock: number, { rest, month }: Eye): When => ({ hour: (((clock / 3600) % 24) + 24) % 24, rest, month });

/** People on foot: each has an errand of errands.ts and goes about it by the ways of ways.ts. */
export class Walkers {
  agents: Walker[] = [];
  readonly atlas: Atlas;
  area: Neighbourhood | null = null;
  /** The visitor's table: its company stays while the visitor does, and no other comes. */
  guest: { x: number; z: number } | null = null;
  private count: number;
  private free: number[];
  /** The plan of the next neighbourhood in the making, or the list of all places of the city. */
  private work: { area?: Neighbourhood; steps: Generator<void> } | null = null;
  /** Frames until the plan is drawn again, because something new is known. */
  private stale = 0;
  /** The blocks in sight are still coming, so the plan before the next one was full of holes. */
  private fresh = true;
  /** Last half-minute whose errands are given out, by place. */
  private told = new Map<number, number>();
  /** Those who will set out, the next one last; and those who are on the way when the viewer comes. */
  private due: Trip[] = [];
  private late: Trip[] = [];
  private clock = NaN;
  private day = '';
  private asked = [NaN, NaN, NaN, NaN];
  /** What the viewer has been looking at: nobody may appear there out of the blue. */
  private seen = { x: 0, z: 0, radius: 0 };
  private eye: Eye | null = null;
  /** Buses at their stops: since when, and when somebody last got off. */
  private standing = new Map<string, { since: number; last: number }>();
  /** Those who will get off the next bus, by stop. */
  private aboard = new Map<number, Trip[]>();
  /** Those whom a car is about to let out, and for how many seconds its door has been open. */
  private drops: { halt: Halt; w: Walker; open: number }[] = [];

  constructor(count: number, sights: Atlas['sights'] = []) {
    this.count = count;
    this.free = Array.from({ length: count }, (_, i) => i);
    this.atlas = { quarters: new Map(), halts: [], pits: [], sites: [], things: new Map(), models: [], names: [], sights, occasions: [] };
  }

  /** Something new is known of the city. */
  learn(news: Partial<Atlas>) {
    Object.assign(this.atlas, news, { known: undefined });
    this.fresh = true;
    this.stale ||= 20;
  }
  /** Blocks were loaded, or left behind when there is no quarter. */
  set(id: string, quarter?: Quarter) {
    if (!quarter) return void this.atlas.quarters.delete(id);
    this.atlas.quarters.set(id, quarter);
    const away = this.from(quarter.ox + 500, quarter.oz + 500) - 500;
    if (away < 300) this.fresh = true;
    if (away < 900) this.stale ||= 20;
  }

  /** How far the viewer is, the longer way of the two; nothing while nobody has looked yet. */
  private from = (x: number, z: number) => (this.eye ? Math.max(Math.abs(x - this.eye.x), Math.abs(z - this.eye.z)) : 0);
  /** What stands on the ground of a square, as furnish.ts places it; nothing when the square is left behind. */
  dress(key: string, things?: Dressed) {
    if (!things) return void this.atlas.things.delete(key);
    this.atlas.things.set(key, things);
    this.stale ||= 20;
  }

  /** A model that stands in the way; what exactly it takes is found out when somebody comes near. */
  block([x, z]: readonly number[], shape: () => number[], more: Partial<Pick<Atlas['models'][number], 'topchans' | 'hosts' | 'floor'>> = {}) {
    this.atlas.models.push({ x, z, shape, topchans: [], ...more });
    if (this.from(x, z) < 900) this.stale ||= 20;
  }

  /** Goes on with the plan of the neighbourhood for so many milliseconds. */
  private survey(eye: Eye, reach: number, ms: number) {
    if (this.stale > 1) this.stale--; // blocks come one after another
    const { area } = this;
    if (!this.work) {
      const strayed = area && Math.hypot(eye.x - area.ways.x, eye.z - area.ways.z) + reach + 110 > area.ways.half;
      if (!this.atlas.known) this.work = { steps: know(this.atlas) };
      else if (this.stale === 1 || strayed) {
        this.stale = 0;
        const next = new Neighbourhood(this.atlas, Math.round(eye.x / 20) * 20, Math.round(eye.z / 20) * 20, reach + 230);
        this.work = { area: next, steps: next.survey() };
      } else return;
    }
    const until = performance.now() + ms;
    do if (this.work.steps.next().done) {
      const next = this.work.area;
      this.work = null;
      if (!next) return;
      this.area = next;
      this.asked = [NaN, NaN, NaN, NaN];
      if (this.fresh && !this.stale) {
        // Houses have only just appeared, so may their people: once more from the beginning.
        this.told.clear();
        this.due.length = this.late.length = this.seen.radius = 0;
        this.fresh = false;
      }
      // Errands already given out are about places of the old plan.
      const same = new Map(this.area.places.map(p => [p.id, p]));
      for (const list of [this.due, this.late]) for (let i = list.length - 1; i >= 0; i--) {
        const where = same.get(list[i].where.id);
        if (where) list[i].where = where;
        else list.splice(i, 1);
      }
      this.aboard.clear();
      return;
    } while (performance.now() < until);
  }

  /** So many times as many as there would be: for the developer. Everybody sets out anew. */
  crowd(many: number) {
    this.many = many;
    this.day = '';
  }
  private many = 1;

  // ---------- who sets out ----------

  /** Gives out the errands of all places around up to this half-minute. */
  private tell(area: Neighbourhood, eye: Eye, reach: number, slot: number) {
    const near = area.places.filter(p => Math.hypot(p.x - eye.x, p.z - eye.z) < reach);
    const flows = new Map<string, ReturnType<typeof flow>>();
    const at = (place: Place, s: number) => {
      const key = `${place}${s}`;
      let some = flows.get(key);
      if (!some) flows.set(key, (some = flow(place, when(s * SLOT, eye))));
      return some;
    };
    // How many would be about at once, two minutes each. Only so many can be shown: the same share of every place.
    const about = near.reduce((sum, p) => sum + at(p.place, slot).people * p.size, 0) / 30;
    const share = Math.min(1, (this.count * 0.85) / about) * this.many;
    const known = new Set(near.map(p => p.id));
    for (const id of this.told.keys()) if (!known.has(id)) this.told.delete(id);
    for (const p of near) {
      const past = p.place === 'teahouse' || p.event ? 190 : stay(p.place, 0) !== null ? 26 : 14;
      const first = this.told.get(p.id) ?? slot - past;
      this.told.set(p.id, Math.max(first, slot));
      for (let s = first + 1; s <= slot; s++) {
        const seed = Math.imul(p.id, 31) + s;
        const trip = { where: p, seed: Math.imul(seed, 101) };
        const list = first < slot - 1 ? this.late : this.due;
        const more = p.event ? guestsAt(p.event, when((s + 1) * SLOT, eye).hour) - guestsAt(p.event, when(s * SLOT, eye).hour) : 0;
        // Who went in at a door comes out of it again; the others are still there and go by themselves.
        const leave = more < 0 && !!p.event?.inside;
        const groups = p.event ? Math.max(0, leave ? -more : more) : (at(p.place, s).groups * p.size * share * SLOT) / 3600;
        // Guests are counted by heads: they come one by one, a few at a time or all behind one another.
        for (let k = 0, party = 1; k < Math.floor(p.event ? groups : groups + chance(seed, 7)); k += party) {
          if (p.event) party = Math.min(groups - k, { alone: 1, party: 1 + Math.floor(chance(seed, 40 + k) * 4), procession: 8 }[p.event.walk]);
          const errand = leave ? { who: p.event!.who[Math.floor(chance(seed, 60 + k) * p.event!.who.length)], from: 'event' as const, to: 'home' as const, out: true, far: guestsFrom(seed + k), party, words: p.event!.words } : undefined;
          list.push({ ...trip, at: (s + chance(seed, 20 + k)) * SLOT, seed: trip.seed + k, ...(p.event && { party, errand }) });
        }
      }
    }
    this.due.sort((a, b) => b.at - a.at);
    // Those who sit for an hour come first, or there would be no places left for them, and of them whoever came first.
    // Of the others whoever left last: they are surely still on the way.
    const sits = ({ where }: Trip) => Number(where.place === 'teahouse' || !!where.event);
    this.late.sort((a, b) => sits(a) - sits(b) || (sits(a) ? b.at - a.at : a.at - b.at));
  }

  private hidden = (x: number, z: number) => Math.hypot(x - this.seen.x, z - this.seen.z) > this.seen.radius;

  /** Is there room for a company at the end of a way: behind a door always, elsewhere while nobody has taken the spot. */
  private fits(area: Neighbourhood, { place, tables }: Where, { door, node, seats = [] }: Spot, party: number) {
    if (door) return true;
    if (this.guest && seats.some(s => Math.hypot(s.x - this.guest!.x, s.z - this.guest!.z) < 1.3)) return false;
    const [x, z] = [area.ways.xs[node], area.ways.zs[node]];
    const there = this.agents.filter(a => !a.spot.door && Math.hypot(a.way.path.p.at(-2)! - x, a.way.path.p.at(-1)! - z) < 0.3).length;
    return !there || place === 'event' || (place === 'stop' ? there < 14 : place === 'bazaar' ? there < 3 : !tables && there + party <= seats.length);
  }

  /** Somebody who sets out. */
  private someone(slot: number, seed: number, errand: Errand, where: Pick<Walker, 'end' | 'spot' | 'way'>): Walker {
    const { who, party, from, to } = errand, alone = party < 2;
    return {
      // The number of the place and a number of their own: nobody inherits a face.
      id: slot + this.count * ((seed >>> 3) % 499), who, child: false, look: to === 'teahouse' || from === 'teahouse' ? TEA_LOOKS : LOOKS[who], errand, ...where,
      x: 0, z: 0, y: 0, heading: 0, speed: 0, slim: true, s: LEAD, aside: 0, side: alone ? 0.1 + chance(seed, 13) * 0.5 : 0, pace: PACE[who], next: 0, doing: 'walk', motion: 'stand', until: 0, post: { x: 0, z: 0, turn: 0 }, steps: [], seat: null,
      rides: alone && who !== 'schoolchild' && !where.end.event && chance(seed, 31) < RIDERS, lift: null, lead: null, nth: 0, waited: 0, met: !alone || chance(seed, 14) > 0.3, trip: seed, seed,
    };
  }

  /** Sends a company on its way: from a door, off a bus, or, when they left long ago, from where they have got to. */
  private send(area: Neighbourhood, trip: Trip, eye: Eye, reach: number, late: number, bus?: Body) {
    const { where, seed } = trip;
    if (late && this.agents.some(a => a.trip === seed)) return; // on the way already
    const now = when(eye.clock, eye);
    const { event } = where;
    const e = trip.errand ?? (event ? { who: event.who[Math.floor(chance(seed, 6) * event.who.length)], from: 'home' as const, to: 'event' as const, out: false, far: guestsFrom(seed), party: trip.party ?? 1, words: event.words } : errand(where.place, when(trip.at, eye), seed));
    if (!e || this.free.length < e.party) return;
    const other = trip.end ?? area.pick(e.far, where.x, where.z, where.spots[0].node, seed, now);
    if (!other) return;
    const [from, end] = e.out ? [where, other] : [other, where];
    const pace = PACE[e.who] * (0.92 + chance(seed, 8) * 0.16);
    const rest = event ? (event.to - event.from) * 3600 : end.place === 'stop' ? 240 : (stay(end.place, seed) ?? 0);
    if (late > (Math.hypot(from.x - end.x, from.z - end.z) * 1.6) / pace + rest) return;
    if (from.place === 'stop' && !late && !bus) {
      // They get off a bus, so they wait for one.
      const list = this.aboard.get(from.id) ?? [];
      if (list.length < 6) this.aboard.set(from.id, [...list, { ...trip, errand: e, end: other }]);
      return;
    }
    const some = <T>(list: T[], salt: number) => list[Math.floor(chance(seed, salt) * list.length)];
    // Friends sit down on a topchan while one is free, though never on the last one; in winter most go in.
    const tables = end.tables && (eye.air?.temperature ?? FROST) >= FROST && chance(seed, 19) < (now.month > 2 && now.month < 12 ? 1 : 0.4) ? end.tables.slice(0, Math.max(1, end.tables.length - 1)) : [];
    const room = [...tables, ...end.spots.filter(t => !end.tables?.includes(t))].filter(t => this.fits(area, end, t, e.party));
    const [a, b] = [some(from.spots, 9), tables.includes(room[0]) ? room[0] : some(room, 10)];
    // Whoever leaves a counter, a bench or a park has come there before: see onward().
    if (!b || (!a.door && from.place !== 'stop' && !late && !this.hidden(from.x, from.z))) return;
    const way = area.route(a, b);
    if (!way || way.path.length > FAR * 2) return;
    const { path } = way;
    let s = late * pace;
    if (s > path.length && (b.door || late > path.length / pace + rest)) return;
    const away = ({ x, z }: { x: number; z: number }) => Math.hypot(x - eye.x, z - eye.z);
    // They come from beyond the picture.
    if (!late && away(along(path, 0)) > reach) while (s < path.length && away(along(path, s)) > reach - 4) s += 3;
    if (s) {
      // Nobody is met in the middle of a road: a car may stand there.
      for (const c of way.crossings) if (s > c.from - 1.3 && s < c.to + e.party * 0.5) s = c.to + e.party * 0.5;
      const at = along(path, s);
      if ((!late && s >= path.length) || !this.hidden(at.x, at.z) || away(at) > reach) return;
    }
    // Whom the rule calls far away is in fact what there is nearby: a bench instead of a park.
    const near = [from.place, end.place].map(p => (RIDE.includes(p) || p === 'home' ? null : p));
    const mine: Errand = { ...e, from: near[0] ?? e.from, to: near[1] ?? e.to };
    let lead: Walker | null = null;
    for (let i = 0; i < e.party; i++) {
      const child = e.who === 'parent' && i > 0;
      const slot = this.free.pop()!;
      const start = along(path, Math.max(0, s - i * 0.5));
      // Those met on the way are beside whatever stands there, not in it.
      const metre = Math.floor(s);
      const aside = s ? ([...SIDES].sort((p, q) => Math.abs(p) - Math.abs(q)).find(side => [0, 1, 2, 3].every(m => (way.free[metre + m] ?? 1 << 5) & (1 << (Math.round(side * 5) + 5)))) ?? 0) : 0;
      const w: Walker = {
        ...this.someone(slot, seed, mine, { end, spot: b, way }),
        x: start.x - start.dz * aside, z: start.z + start.dx * aside, y: start.y, heading: Math.atan2(start.dz, start.dx), speed: pace, child, s: Math.min(path.length, Math.max(0, s - i * 0.5) + LEAD), aside, pace, lead, nth: i, seed: seed + i,
        ...(child && { look: LOOKS.schoolchild }),
      };
      while (way.crossings[w.next] && way.crossings[w.next].from < s) w.next++;
      if (bus) {
        const [c, d] = [Math.cos(bus.heading), Math.sin(bus.heading)];
        // Out at the middle door and the one behind it.
        const door = DOORS[1 + (seed % 2)];
        [w.x, w.z, w.speed] = [bus.x - d * 1.1 + c * door, bus.z + c * 1.1 + d * door, 0.5];
      }
      this.agents.push(w);
      lead ??= w;
      if (s < path.length) continue;
      this.arrive(area, w, eye, e.party);
      [w.x, w.z, w.y, w.heading, w.speed, w.steps] = [w.post.x, w.post.z, w.post.y ?? floor(area.ways.ground, w.post.x, w.post.z, 0), w.post.turn, 0, []];
      if (w.doing === 'stay') w.until -= late - path.length / pace;
    }
  }

  /** The end of a way that does not lead through a door: a seat if there is one, or a place to stand. */
  private arrive(area: Neighbourhood, w: Walker, eye: Eye, company: number) {
    const { spot, end } = w;
    const at = along(w.way.path, w.way.path.length);
    const [c, s] = [Math.cos(spot.turn), Math.sin(spot.turn)];
    const post = (ahead: number, aside: number, turn: number) => ({ x: at.x + c * ahead - s * aside, z: at.z + s * ahead + c * aside, turn: spot.turn + turn });
    const others = this.agents.filter(a => a !== w && a.doing !== 'walk' && a.end.id === end.id);
    const waits = end.place === 'stop';
    // The last guest is gone before the place shuts.
    const hour = (eye.clock / 3600) % 24;
    Object.assign(w, { doing: waits ? 'wait' : 'stay', until: waits ? eye.clock : end.event ? end.event.to * 3600 : eye.clock + Math.min(stay(end.place, w.trip) ?? 60, mayStay(hoursOf(end.place, { weekday: eye.rest ? 6 : 0, rest: eye.rest, month: eye.month }, end.hours).spans, hour)), waited: 0 });
    // Half of those who wait for a bus prefer to stand.
    const seat = waits && chance(w.seed, 21) < 0.5 ? undefined : spot.seats?.find(({ x, z }) => !others.some(o => Math.hypot(o.post.x - x, o.post.z - z) < 0.3));
    const idle = chance(w.seed, 22);
    if (seat) return void Object.assign(w, { seat, post: seat, steps: [...seat.steps], motion: seat.motion === 'sit' && company > 1 && idle < 0.5 ? 'chat' : seat.motion });
    if (waits) {
      // Side by side in front of the shelter and on both sides of it.
      const taken = new Set(others.filter(o => !o.seat).map(o => o.nth));
      let place = 0;
      while (taken.has(place)) place++;
      return void Object.assign(w, { nth: place, lead: null, motion: idle < 0.3 ? 'phone' : 'stand', post: post(-0.1 + chance(w.seed, 15) * 0.5, (place % 2 ? 1 : -1) * Math.ceil(place / 2) * 0.8, (chance(w.seed, 16) - 0.5) * 1.4) });
    }
    // A company stands in a ring; whoever comes alone finds a place beside those who are there.
    const ring = company > 1 && end.place !== 'bazaar';
    const [ahead, aside, turn] = end.event ? formation(end.event.stand, others.length, end.event.guests) : ring ? formation('circle', w.nth, company) : [0, [0, 0.75, -0.75, 1.5, -1.5].find(a => !others.some(o => Math.hypot(o.post.x - post(0, a, 0).x, o.post.z - post(0, a, 0).z) < 0.5)) ?? 0, 0];
    let place = post(ahead, aside, turn);
    if (area.ways.ground.at(place.x, place.z) >= LANE) place = post(0, 0, 0);
    Object.assign(w, { post: place, motion: ring && !end.event ? (idle < 0.6 ? 'talk' : 'stand') : idle < 0.2 ? 'phone' : 'stand' });
  }

  /** After a rest or a visit home, with those they came with; or on to where they were going, when the plan has moved with the viewer. */
  private onward(area: Neighbourhood, w: Walker, eye: Eye, on?: Errand) {
    const e = on ? { ...on, far: [on.to] } : homeward(w.errand, when(eye.clock, eye));
    const { ways } = area;
    const start = along(w.way.path, w.way.path.length);
    // The plan may have been drawn again since they came: they start from what is near now.
    const node = ways.around(start.x, start.z, 9).find(n => ways.ground.straight(start.x, start.z, ways.xs[n], ways.zs[n]) === 0);
    const end = node === undefined ? null : area.pick(e.far, start.x, start.z, node, w.seed + 1);
    const spot = end?.spots[Math.floor(chance(w.seed, 17) * end.spots.length)];
    const way = spot && area.route({ node: node!, tail: [start.x, start.z, 0], door: false, turn: 0 }, spot);
    if (!way) return void Object.assign(w, { doing: 'stay', until: eye.clock + 60, ...(on && { post: { x: w.x, z: w.z, turn: w.heading } }) });
    const company = this.agents.filter(a => a === w || (a.lead === w && (a.doing === 'stay' || on)));
    company.forEach((a, i) => {
      // Down the same steps they came up.
      const steps: number[] = [];
      for (let k = (a.seat?.steps.length ?? 0) - 3; k >= 0; k -= 3) steps.push(...a.seat!.steps.slice(k, k + 3));
      Object.assign(a, { errand: { ...e, to: RIDE.includes(end!.place) ? e.to : end!.place, party: company.length }, end, spot, way, s: LEAD, aside: 0, next: 0, doing: steps.length ? 'rise' : 'walk', steps, seat: null, motion: 'stand', post: { x: start.x, z: start.z, turn: a.heading }, nth: i, waited: 0 });
    });
  }

  // ---------- on the way ----------

  /** May one step off the kerb? By the lights where there are any, and never in front of a car. */
  private clear(w: Walker, { from, to, main }: Crossing, clock: number, { signals, cars }: Street) {
    const [a, b] = [along(w.way.path, from), along(w.way.path, to)];
    // Whoever is too slow for the widest avenues goes as soon as the cars have red, and they wait for him.
    const need = Math.min((to - from + 1) / w.pace, RED - 2);
    const me = { x: a.x - a.dx * 0.6, z: a.z - a.dz * 0.6, heading: Math.atan2(b.z - a.z, b.x - a.x), speed: 0 };
    // Green has to last until they are on the other side.
    const lit = main && signals ? signals.walk(me, clock, need) : null;
    w.foot = null;
    if (lit === false) return false;
    // By a light one looks only at the lanes that come first: whoever is further on sees him come, and lets him pass.
    const end = lit ? along(w.way.path, Math.min(to, from + 8)) : b, [mx, mz, half] = [(a.x + end.x) / 2, (a.z + end.z) / 2, (lit ? Math.min(to - from, 8) : to - from) / 2 + 1.5];
    for (const c of cars) {
      const [dx, dz] = [mx - c.x, mz - c.z];
      if (Math.abs(dx) > 90 || Math.abs(dz) > 90 || Math.abs(c.y ?? 0) > 2) continue;
      const [fx, fz] = [Math.cos(c.heading), Math.sin(c.heading)];
      const ahead = dx * fx + dz * fz;
      // Those who drive up to a red light will stand at it. Where cars never end one steps out at last before somebody who can still stop.
      const reach = lit ? 2.7 + Math.max(0, c.speed - 0.5) ** 2 / 6 : Math.max(3.5, c.speed < 0.5 ? 0 : w.waited > 15 ? 6 + c.speed : c.speed * (need + 1));
      if (ahead < -3.5 - (c.long ?? 0) || Math.abs(dz * fx - dx * fz) > half || ahead > reach) continue;
      // Those who turn across the zebra would come one after the other for as long as he has green: he sets a foot on the road, and the next who can still stop does.
      if (lit) w.foot = { ...me, x: a.x + a.dx * 1.4, z: a.z + a.dz * 1.4, slim: true, asks: true };
      return false;
    }
    return true;
  }
  /** A car is right where one is about to step. One that waits for them does not count, or both would wait for ever. */
  private barred(w: Walker, cars: Iterable<Body>) {
    const [ux, uz] = [Math.cos(w.heading) * 0.9, Math.sin(w.heading) * 0.9];
    for (const c of cars) {
      const [dx, dz] = [w.x - c.x, w.z - c.z];
      if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || Math.abs((c.y ?? 0) - w.y) > 2) continue;
      const [fx, fz] = [Math.cos(c.heading), Math.sin(c.heading)];
      const [ahead, aside] = [dx * fx + dz * fz, dz * fx - dx * fz];
      if (c.speed < 0.1 && ahead > 0 && Math.abs(aside) < 1.9) continue; // see Neighbours.gap
      if (Math.abs(ahead + ux * fx + uz * fz) < 2.6 + (c.long ?? 0) && Math.abs(aside + uz * fx - ux * fz) < 1.2) return true;
    }
    return false;
  }

  /** One step along the way; true at its end. */
  private walk(ground: Ground, w: Walker, dt: number, eye: Eye, street: Street, crowd: Neighbours) {
    const { path, free, crossings } = w.way;
    const here = w.s - LEAD;
    const lead = w.lead?.way === w.way && w.lead.doing === 'walk' && w.lead.s < path.length ? w.lead : null;
    const metre = Math.max(0, Math.floor(here));
    let [wanted, like] = [w.pace, w.side];
    const crossing = crossings[w.next];
    if (lead) {
      // Two abreast, or behind one another where it is narrow.
      const wide = lead.way.free[Math.max(0, Math.floor(lead.s - LEAD))];
      const file = !(wide & 0x1e0) || !(wide & 0x3c) || w.end.event?.walk === 'procession';
      const back = file ? w.nth * 0.8 : (w.nth >> 1) * 0.9 + (w.nth % 2) * 0.15;
      if (!file && w.nth % 2) like = lead.aside > 0.1 ? lead.aside - 0.62 : lead.aside + 0.62;
      else like = lead.aside;
      wanted = Math.max(0, Math.min(w.pace * 1.5, w.pace + (lead.s - back - w.s) * 1.5));
      w.next = Math.max(w.next, lead.next);
      w.waited = lead.waited;
    } else if (crossing && here > crossing.from - 1.3) {
      // A step away from the kerb, as cars cut their corners; and a glance to both sides before a wide road.
      if ((w.waited > 0.7 || !crossing.main) && this.clear(w, crossing, eye.clock, street)) w.next++;
      else {
        wanted = 0;
        w.waited += dt;
      }
    } else w.waited = 0;
    if (w.next && crossings[w.next - 1].main && here < crossings[w.next - 1].to && here > crossings[w.next - 1].from - 0.5 && this.barred(w, street.cars)) {
      wanted = 0;
      w.speed = Math.min(w.speed, 0.4);
      w.waited += dt;
    }

    const [fx, fz] = [Math.cos(w.heading), Math.sin(w.heading)];
    const others: { ahead: number; at: number }[] = [];
    for (const o of crowd.around(w.x, w.z) as Iterable<Walker>) {
      if (o === w || Math.abs(o.y - w.y) > 1.5) continue;
      const [dx, dz] = [o.x - w.x, o.z - w.z];
      const [ahead, aside] = [dx * fx + dz * fz, dz * fx - dx * fz];
      if (ahead < -0.4 || ahead > 3.2 || Math.abs(aside) > 1.8) continue;
      const same = fx * Math.cos(o.heading) + fz * Math.sin(o.heading) > 0.3;
      if (ahead > 0.1 && ahead < 0.75 && Math.abs(aside) < 0.4) {
        if (o.waited && o.doing === 'walk' && crossing && here > crossing.from - 4) [wanted, w.waited] = [0, w.waited || dt]; // the queue at a kerb
        else if (same || o.speed < 0.1) wanted = Math.min(wanted, Math.max(0.35, o.speed));
      }
      // Who goes the same way as fast is nobody's hindrance.
      if (!(same && o.speed > w.pace - 0.1 && ahead > 0.7)) others.push({ ahead, at: aside + w.aside });
    }
    // The side with room and the fewest people on it.
    let [best, least] = [0, Infinity];
    SIDES.forEach((side, k) => {
      let cost = Math.abs(side - like) + Math.abs(side - w.aside) * 0.3;
      AHEAD.forEach((matters, m) => !((free[metre + m] ?? 1 << 5) & (1 << k)) && (cost += matters));
      let crowded = 0;
      for (const o of others) crowded += (Math.max(0, 0.6 - Math.abs(side - o.at)) * 6) / (0.6 + Math.max(0, o.ahead));
      cost += Math.min(3, crowded); // better to be jostled than to walk into a wall
      if (cost < least) [best, least] = [side, cost];
    });
    const shift = dt * Math.min(1, w.speed + 0.15);
    const aside = w.aside + Math.max(-shift, Math.min(shift, best - w.aside));
    // Not before one has passed what stands beside.
    const open = (side: number) => (free[metre] ?? 1 << 5) & (1 << (Math.round(side * 5) + 5));
    if (open(aside) || !open(w.aside)) w.aside = aside;

    w.speed += Math.max(-4 * dt, Math.min(2.5 * dt, wanted - w.speed));
    let [x, z, left] = [0, 0, 0];
    for (let i = 0; i < 5; i++) {
      const at = along(path, w.s);
      const aside = w.aside * Math.min(1, w.s / 2, (path.length - w.s) / 2); // straight out of a door and into one
      [x, z] = [at.x - at.dz * aside - w.x, at.z + at.dx * aside - w.z];
      left = Math.hypot(x, z);
      if (left >= LEAD || w.s >= path.length) break;
      w.s = Math.min(path.length, w.s + Math.max(0.03, LEAD - left));
    }
    if (w.speed > 0.02) {
      const turn = turnTo(w, Math.atan2(z, x), 7 * dt);
      const step = Math.min(left, w.speed * dt * (turn > 1 ? 0.35 : 1));
      w.x += Math.cos(w.heading) * step;
      w.z += Math.sin(w.heading) * step;
    }
    const { y, climb } = along(path, Math.max(0, w.s - left));
    this.rise(w, y || climb ? y : floor(ground, w.x, w.z, w.y), dt);
    return w.s >= path.length && left < 0.25;
  }
  private rise(w: Walker, y: number, dt: number) {
    w.y += Math.max(-1.6 * dt, Math.min(1.6 * dt, y - w.y));
  }

  /** Two who know each other meet and stop for a word, face to face. */
  private greet(w: Walker, clock: number, crowd: Neighbours) {
    if (w.met || w.waited || w.s < 6) return;
    const calm = (a: Walker) => a.way.path.length - a.s > 8 && Math.abs(a.y) < 0.3 && !a.way.crossings.some(c => a.s > c.from - 5 && a.s < c.to + 3);
    for (const o of crowd.around(w.x, w.z) as Iterable<Walker>) {
      if (o === w || o.met || o.waited || o.doing !== 'walk' || Math.hypot(o.x - w.x, o.z - w.z) > 1.6 || Math.cos(o.heading - w.heading) > -0.5 || !calm(w) || !calm(o)) continue;
      const until = clock + 12 + chance(w.seed, 18) * 25;
      for (const [a, b] of [[w, o], [o, w]]) Object.assign(a, { met: true, doing: 'talk', motion: 'talk', until, post: { x: a.x, z: a.z, turn: Math.atan2(b.z - a.z, b.x - a.x) } });
      return;
    }
  }

  /** A few steps to where they will be; true when they are there. */
  private settle(ground: Ground, w: Walker, dt: number) {
    const [x, z] = w.steps.length ? w.steps : [w.post.x, w.post.z];
    const left = Math.hypot(x - w.x, z - w.z);
    this.rise(w, w.steps[2] ?? w.post.y ?? floor(ground, x, z, w.y), dt);
    if (left < 0.12) {
      if (w.steps.length) w.steps.splice(0, 3);
      else {
        w.speed = 0;
        turnTo(w, w.post.turn, 3 * dt);
        return true;
      }
      return false;
    }
    w.speed = Math.min(w.pace, left * 2 + 0.3);
    turnTo(w, Math.atan2(z - w.z, x - w.x), 8 * dt);
    const step = Math.min(1, (w.speed * dt) / left);
    [w.x, w.z] = [w.x + (x - w.x) * step, w.z + (z - w.z) * step];
    return false;
  }

  // ---------- by car ----------

  /** Those who would rather ride look out every few steps for a place where a car can stop for them. */
  private hails({ ground }: { ground: Ground }, w: Walker, dt: number, clock: number, cars?: Cars) {
    const look = (at: number) => Math.floor(at / 4 + chance(w.seed, 32));
    if (!cars || !w.rides || w.doing !== 'walk' || w.s < 8 || w.way.path.length - w.s < 80 || look(clock) === look(clock - dt) || w.way.crossings.some(c => w.s > c.from - 5 && w.s < c.to + 3)) return;
    const kerb = cars.kerb(w.x, w.z);
    if (!kerb || ground.straight(w.x, w.z, kerb.x, kerb.z)) return;
    const lift = new Lift(kerb, chance(w.seed, 33) < CALLED);
    Object.assign(w, { doing: 'hail', lift, post: lift.post, steps: [], until: clock + HOPES });
  }
  /** At the kerb, at the window, and in; or on foot after all when nobody stops. */
  private hail(w: Walker, dt: number, clock: number, cars?: Cars) {
    const lift = w.lift!;
    if (!cars || (clock > w.until && !lift.halt)) return void Object.assign(w, { doing: 'walk', motion: 'stand', lift: null, rides: false });
    const { halt } = lift, now = lift.step(w, dt, cars);
    if (now) return void Object.assign(w, now);
    halt!.car.fare = { id: w.id, look: w.look };
    this.gone(w);
  }
  /** Now and then a car lets somebody out where people walk, and they go on from there. */
  private letOut(area: Neighbourhood, eye: Eye, reach: number, dt: number, cars: Cars) {
    const { clock } = eye, second = Math.floor(clock);
    this.drops = this.drops.filter(d => {
      const { halt, w } = d;
      if (d.open) {
        // The door is shut, and off it goes.
        halt.over ||= (d.open += dt) > 1.8;
        return !halt.over;
      }
      if (halt.over) this.free.push(w.id % this.count);
      if (halt.over || halt.stood < 1.2) return !halt.over;
      const { x, z, turn } = beside(halt.car, ...DOOR, true);
      Object.assign(w, { x, z, heading: turn, way: { path: makePath([x, z, halt.x, halt.z].map(v => v * 10), [0, 0], 0), free: [], crossings: [] } });
      halt.car.fare = null;
      d.open = dt;
      this.agents.push(w);
      this.onward(area, w, eye, w.errand);
      return true;
    });
    if (second === Math.floor(clock - dt) || this.drops.length > 1 || !this.free.length) return;
    const near = this.agents.filter(w => w.doing === 'walk'), { ways } = area;
    if (chance(second, 41) > near.length * DROPS) return;
    let kerb: Kerb | null = null;
    for (let k = 0; k < 30 && !kerb; k++) {
      const [far, round] = [Math.sqrt(chance(second, 50 + k)) * reach * 0.8, chance(second, 80 + k) * 2 * Math.PI];
      const at = cars.kerb(eye.x + Math.cos(round) * far, eye.z + Math.sin(round) * far);
      // There has to be a way on from it.
      if (at && ways.around(at.x, at.z, 9).some(n => !ways.ground.straight(at.x, at.z, ways.xs[n], ways.zs[n]))) kerb = at;
    }
    if (!kerb) return;
    // Somebody who would come here at this hour anyway.
    const coming = [1, 2, 3, 4, 5, 6].map(k => errand(area.places[Math.floor(chance(second, 42 + k) * area.places.length)].place, when(clock, eye), second * 7 + k)).find(e => e && !e.out && e.party < 2 && e.who !== 'schoolchild');
    if (!coming) return;
    // Seen in the car already when it comes.
    const halt = cars.call(kerb, a => Math.hypot(a.x - eye.x, a.z - eye.z) > 45);
    if (!halt) return;
    const w = this.someone(this.free.pop()!, Math.imul(second, 7919) >>> 0, coming, { end: near[0].end, spot: near[0].spot, way: near[0].way });
    w.rides = false;
    halt.car.fare = { id: w.id, look: w.look };
    this.drops.push({ halt, w, open: 0 });
  }

  private gone(w: Walker) {
    if (w.lift?.halt) w.lift.halt.over = true;
    this.free.push(w.id % this.count);
    this.agents.splice(this.agents.indexOf(w), 1);
    for (const a of this.agents) if (a.lead === w) a.lead = null;
  }

  /** Buses at their stops take in those who wait and let out those who have come. */
  private serve(area: Neighbourhood, eye: Eye, reach: number, buses: Body[]) {
    const { clock } = eye;
    const standing: Walkers['standing'] = new Map();
    for (const bus of buses) {
      if (Math.hypot(bus.x - eye.x, bus.z - eye.z) > reach) continue;
      const key = `${bus.x.toFixed(2)},${bus.z.toFixed(2)}`;
      const halt = this.standing.get(key) ?? { since: clock, last: clock };
      standing.set(key, halt);
      // A bus that was elsewhere a moment ago still rolls; one that has stood for long is about to leave.
      if (clock === halt.since || clock - halt.since > 9) continue;
      const [c, s] = [Math.cos(bus.heading), Math.sin(bus.heading)];
      for (const stop of area.kinds.get('stop') ?? []) {
        if (Math.hypot(stop.x - bus.x, stop.z - bus.z) > 20) continue;
        for (const w of this.agents) if (w.end.id === stop.id && w.doing === 'wait') {
          const at = doorFor((w.x - bus.x) * c + (w.z - bus.z) * s);
          const door = { x: bus.x + c * at - s * 0.9, z: bus.z + s * at + c * 0.9, turn: bus.heading - Math.PI / 2 };
          if (Math.hypot(door.x - w.x, door.z - w.z) < 9) Object.assign(w, { doing: 'board', post: door, seat: null, motion: 'stand', bus });
        }
        const trip = clock - halt.last > 1.4 && this.aboard.get(stop.id)?.shift();
        if (trip && bus.gives?.() !== false) {
          halt.last = clock;
          this.send(area, trip, eye, reach, 0, bus);
        }
      }
    }
    this.standing = standing;
  }

  /** `radius` is how far around people are shown, `ms` how long the plan may be worked on in one frame. */
  update(dt: number, eye: Eye, radius: number, street: Street, ms = 1) {
    const { clock } = eye;
    dt = Math.min(dt, 0.1);
    // Beyond the picture they are let go of, and come in from there.
    const reach = radius * 1.25;
    const day = `${eye.month}${eye.rest}`;
    if (!(Math.abs(clock - this.clock) < 90) || day !== this.day) {
      // Another hour was asked for: other people.
      for (const w of [...this.agents]) this.gone(w);
      for (const { halt } of this.drops) halt.over = true;
      this.told.clear();
      this.aboard.clear();
      this.due.length = this.late.length = this.seen.radius = 0;
      this.asked[3] = NaN;
      this.day = day;
    }
    this.clock = clock;
    this.eye = eye;
    this.survey(eye, reach, this.fresh ? ms * 4 : ms);
    const { area } = this;
    if (!area) return;

    const slot = Math.floor(clock / SLOT);
    if (slot !== this.asked[3] || Math.hypot(eye.x - this.asked[0], eye.z - this.asked[1]) > 15 || Math.abs(radius - this.asked[2]) > 15) {
      this.tell(area, eye, reach, slot);
      this.asked = [eye.x, eye.z, radius, slot];
    }
    for (let i = 0; i < 6 && this.late.length; i++) {
      const trip = this.late.pop()!;
      this.send(area, trip, eye, reach, Math.max(1, clock - trip.at));
    }
    if (!this.late.length) Object.assign(this.seen, { x: eye.x, z: eye.z, radius });
    for (let i = 0; i < 2 && this.due.length && this.due.at(-1)!.at <= clock; i++) this.send(area, this.due.pop()!, eye, reach, 0);
    this.serve(area, eye, reach, street.buses);
    const { lifts, buses } = street;
    // A bus waits behind nobody: no car stops where one is about to pass.
    const cars: Cars | undefined = lifts && { kerb: (x, z) => lifts.kerb(x, z), call: (kerb, may) => (buses.some(b => passes(b, kerb)) ? null : lifts.call(kerb, may)) };
    if (cars) this.letOut(area, eye, reach, dt, cars);

    const crowd = new Neighbours(3);
    for (const w of this.agents) crowd.add(w);
    const shut = !isOpen('stop', when(clock, eye));
    for (const w of [...this.agents]) {
      if (Math.hypot(w.x - eye.x, w.z - eye.z) > reach + 5) this.gone(w);
      else if (w.doing === 'walk') {
        if (!this.walk(area.ways.ground, w, dt, eye, street, crowd)) {
          this.greet(w, clock, crowd);
          this.hails(area.ways, w, dt, clock, cars);
        }
        else if (w.spot.door) this.gone(w);
        else if (w.end.beyond) this.onward(area, w, eye, w.errand);
        else this.arrive(area, w, eye, w.errand.party);
      } else {
        const there = this.settle(area.ways.ground, w, dt);
        // Half of a table drinks while the other half talks, and they change about every minute.
        if (w.seat && this.guest && Math.hypot(w.seat.x - this.guest.x, w.seat.z - this.guest.z) < 1.3) w.until = Math.max(w.until, clock + 120);
        if (there && w.seat?.motion === 'tea') w.motion = (Math.floor(clock / 80 + (w.seed % 7) / 7) + w.nth) % 2 ? 'tea' : 'teachat';
        if (w.doing === 'board') {
          if (there) {
            w.bus?.took?.({ id: w.id, look: w.look });
            this.gone(w);
          }
        } else if (w.doing === 'hail') this.hail(w, dt, clock, cars);
        else if (w.doing === 'rise') {
          if (!w.steps.length) w.doing = 'walk';
        } else if (w.doing === 'talk') {
          if (clock > w.until) Object.assign(w, { doing: 'walk', motion: 'stand' });
        } else if (w.doing === 'wait') {
          // Nobody waits for ever, least of all when the buses have stopped running.
          if (shut || clock - w.until > 1500) this.onward(area, w, eye);
        } else if (clock > w.until && w.lead?.end.id !== w.end.id) this.onward(area, w, eye);
      }
    }
  }

  /** Those whom cars have to let pass. */
  onRoad(): Body[] {
    return this.agents.flatMap(w => (w.doing === 'board' || (w.doing === 'walk' && w.way.crossings.some(c => w.s - LEAD > c.from - 0.5 && w.s - LEAD < c.to + 0.3)) ? w : w.foot && w.doing === 'walk' && !w.speed ? w.foot : []));
  }

  /** What the card tells of somebody. */
  about(w: Walker) {
    const { path } = w.way;
    const walks = w.doing === 'walk' || w.doing === 'talk';
    const points = [w.x, w.z];
    if (walks) path.at.forEach((s, i) => s > w.s && points.push(path.p[i * 2], path.p[i * 2 + 1]));
    return { text: phrase(w.errand, w.end.place, w.doing === 'board' ? 'wait' : w.doing === 'rise' ? 'walk' : w.doing === 'hail' && w.lift!.called ? 'call' : w.doing, w.child), left: walks ? path.length - w.s + LEAD + (w.end.beyond ?? 0) : 0, name: w.end.name, points };
  }
}
