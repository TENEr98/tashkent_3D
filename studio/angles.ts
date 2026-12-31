// Where to put the camera. A word, a side and a lens become numbers; what stands in the way is asked of `between`. Knows nothing of the browser.
import type { Found } from '../engine/actors.ts';
import { type Obstacle, over, slope, walled } from '../engine/ground/sight.ts';
import type { Spot } from '../engine/scene.ts';
import { Kind } from '../engine/types.ts';

/** What is to be shown: metres of the city, and directions in degrees by the compass, 0 is north and 90 is east. */
export interface Subject {
  name: string;
  /** Its outline on the ground, x and z by turns, and its height. */
  p: number[];
  h: number;
  /** Of a house: how high its walls are, and whether the roof over them has four slopes. */
  walls?: number;
  sloped?: boolean;
  /** Where its front looks. A park has none. */
  face?: number;
  /** Of a house: it has windows. */
  floors?: number;
  /** The street it stands on: the middle of it, x and z by turns, how many metres along it the subject is, and the width. */
  line?: { p: number[]; at: number; width: number };
  /** The place is a street itself. */
  street?: boolean;
  /** Of a park: somebody who stands in it does not see all of it, but this place, x and z. */
  heart?: [number, number];
  /** Where people walk around it, and where trunks, lamps and traffic lights stand, x and z by turns. */
  walks?: number[];
  posts?: number[];
  /** Cars that are always there: x, z and the direction, degrees from east to south. */
  parked?: number[];
}
export interface Wish { view?: string; side?: string; lens?: number; size: [width: number, height: number] }
export interface Camera { from: Spot; to: Spot; lens: number }
/** `said`: what had to be changed and why, for people. `hidden`: the share of what one sees of the subject that something else is in front of. */
export interface Shot extends Camera { said: string[]; hidden: number }
/** There is no such view of this place; the words are for people. */
export class Sorry extends Error {}
export type Between = (from: Spot, to: Spot) => Obstacle | null;

/** `fills`: share of the frame; `aside`: degrees from the front, or everything would look flat; `up`: degrees over something flat. The higher and slimmer it is the lower one stands, or a tower would be lost before the city behind it. */
const VIEWS = {
  общий: { fills: 0.6, lens: 35, aside: 30, up: 20 },
  сверху: { fills: 0.4, lens: 35, aside: 30, up: 50 },
  улица: { fills: 0.75, lens: 28, aside: 30, up: 0 },
  крупно: { fills: 0.8, lens: 85, aside: 20, up: 14 },
  снизу: { fills: 0.8, lens: 24, aside: 25, up: 0 },
  вдоль: { fills: 0.6, lens: 35, aside: 0, up: 0 },
  окно: { fills: 0.6, lens: 28, aside: 0, up: 0 },
};
type Word = keyof typeof VIEWS;
export const WORDS = 'общий, сверху, улица, крупно, снизу, вдоль, "из окна 5"';

/** As seen by somebody who stands in front of it. */
const SIDES: Record<string, number> = { спереди: 0, справа: -90, сзади: 180, слева: 90 };
const COMPASS: Record<string, number> = { север: 0, 'северо-восток': 45, восток: 90, 'юго-восток': 135, юг: 180, 'юго-запад': 225, запад: 270, 'северо-запад': 315 };
const ANYWHERE = 'север, юг, восток, запад или градусы по компасу';
export const SIDE_WORDS = `спереди, сзади, слева, справа, ${ANYWHERE}`;
const IN_THE_WAY: Record<Obstacle, string> = { house: 'мешал дом', tree: 'мешало дерево', site: 'мешала стройка', place: 'мешало соседнее здание', ground: 'мешала земля' };

const FLOOR = 3.1;
/** Of somebody standing, metres. */
const EYE = 1.6;
/** No more than this may be hidden, and less than that is aimed at: another way of counting gives a little more. */
export const HIDDEN = 0.3;
const AIM = 0.2;
/** Millimetres; wider ones bend the houses. */
const WIDEST = 24;

const rad = Math.PI / 180;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
/** The shortest way round, from -180 to 180. */
const turned = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const course = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, a.z - b.z) / rad;
/** Goes so many metres in a direction, and so many to the right of it. */
const step = <T extends { x: number; z: number }>(from: T, direction: number, metres: number, right = 0): T => {
  const [s, c] = [Math.sin(direction * rad), Math.cos(direction * rad)];
  return { ...from, x: from.x + s * metres + c * right, z: from.z - c * metres + s * right };
};
const part = (a: Spot, b: Spot, share: number): Spot => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, z: a.z + (b.z - a.z) * share });
const apart = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const pairs = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], z: p[i * 2 + 1] }));

/** The box round something that Stage.find has found. */
export const boxed = ({ name, at, heading, size }: Found): Subject => {
  const face = heading / rad + 90;
  return { name, face, h: at.y + size.y, p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([u, v]) => { const { x, z } = step(at, face, (u * size.x) / 2, (v * size.z) / 2); return [x, z]; }) };
};

/** Reads the words of a view: which it is, and the storey or the number of a draft on the sheet of eight. Null when it is none. */
export function reads(view: string): { word: Word; floor?: number; draft?: number } | null {
  const [, word, digits] = view.trim().toLowerCase().match(/^(\D*?)\s*(\d+)?$/) ?? [];
  const number = digits === undefined ? undefined : Number(digits);
  if (word === 'из окна') return number && number <= 60 ? { word: 'окно', floor: number } : null;
  if (word === 'окно' || (word ? !Object.hasOwn(VIEWS, word) : !number)) return null;
  // A street has two ends and not eight sides.
  if (number !== undefined && (word === 'вдоль' || number < 1 || number > 8)) return null;
  return { word: (word || 'общий') as Word, draft: number };
}
/** From the subject to the camera that a side means, by the compass. Null when it is no side, or when the subject has no front. */
export function sideOf(side: string, face?: number) {
  const word = side.trim().toLowerCase();
  if (Object.hasOwn(COMPASS, word)) return COMPASS[word];
  if (Object.hasOwn(SIDES, word)) return face === undefined ? null : face + SIDES[word];
  return word && Number.isFinite(Number(word)) ? Number(word) : null;
}

/** Half of the picture across and up, as tangents. */
type Frame = [wide: number, tall: number];
type Axes = [ahead: number[], right: number[], up: number[]];
function facing(from: Spot, to: Spot): Axes {
  const far = apart(from, to);
  const [x, y, z] = [(to.x - from.x) / far, (to.y - from.y) / far, (to.z - from.z) / far];
  const flat = Math.hypot(x, z) || 1e-6;
  return [[x, y, z], [-z / flat, 0, x / flat], [(-x * y) / flat, flat, (-z * y) / flat]];
}
/** Which part of the picture the points take: left, right, bottom, top. Null when one of them is beside the camera or behind it. */
function spread(from: Spot, axes: Axes, points: Spot[]) {
  const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of points) {
    const to = [p.x - from.x, p.y - from.y, p.z - from.z];
    const [depth, u, v] = axes.map(axis => axis[0] * to[0] + axis[1] * to[1] + axis[2] * to[2]);
    if (depth < 0.2) return null;
    [box[0], box[1], box[2], box[3]] = [Math.min(box[0], u / depth), Math.max(box[1], u / depth), Math.min(box[2], v / depth), Math.max(box[3], v / depth)];
  }
  return box;
}
/** Turns the camera so that the points are in the middle of the picture; from the ground their feet are in its lower third, or half of it would be grass. `takes`: the share of the frame they fill from edge to edge. */
function aim(from: Spot, points: Spot[], [wide, tall]: Frame, afoot = false) {
  const middle = (['x', 'y', 'z'] as const).map(k => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2);
  let to: Spot = { x: middle[0], y: middle[1], z: middle[2] };
  const far = apart(from, to);
  for (let i = 0; ; i++) {
    const axes = facing(from, to);
    const box = spread(from, axes, points);
    if (!box) return null;
    if (i === 3) return { to, axes, box, takes: Math.max((box[1] - box[0]) / 2 / wide, (box[3] - box[2]) / 2 / tall) };
    const [u, v] = [(box[0] + box[1]) / 2, afoot ? Math.max(box[2] + 0.42 * tall, box[3] - 0.85 * tall) : (box[2] + box[3]) / 2];
    to = ahead(from, axes, u, v, far);
  }
}
/** The place so many metres away that is at this point of the picture. */
function ahead(from: Spot, axes: Axes, u: number, v: number, metres: number): Spot {
  const [x, y, z] = [0, 1, 2].map(k => axes[0][k] + axes[1][k] * u + axes[2][k] * v);
  const share = metres / Math.hypot(x, y, z);
  return { x: from.x + x * share, y: from.y + y * share, z: from.z + z * share };
}

/** Where the lines of sight through a grid of points in the picture come to the subject, a little before its wall or roof. */
function sights(from: Spot, axes: Axes, box: number[], { p, h, walls = h, sloped }: Subject, [wide, tall]: Frame) {
  const [u0, u1, v0, v1] = [Math.max(box[0], -wide), Math.min(box[1], wide), Math.max(box[2], -tall), Math.min(box[3], tall)];
  const reach = 2 * (Math.max(...pairs(p).map(({ x, z }) => Math.hypot(x - from.x, z - from.z))) + from.y);
  const [across, up, roof] = [9, 7, p.map(v => v * 10)];
  return Array.from({ length: across * up }, (_, i) => {
    const far = ahead(from, axes, u0 + (((i % across) + 0.5) / across) * (u1 - u0), v0 + ((Math.floor(i / across) + 0.5) / up) * (v1 - v0), reach);
    const cuts = over([p], from, far);
    const back = 0.4 / reach;
    for (let n = 0; n < cuts.length; n += 2) {
      const y = from.y + (far.y - from.y) * cuts[n];
      if (y < 0) break;
      if (y <= walls) return part(from, far, Math.max(0, cuts[n] - back));
      // Over the edge of the roof one may still see the roof itself.
      const flat = (walls - from.y) / (far.y - from.y);
      if (!sloped && flat >= 0 && flat <= cuts[n + 1]) return part(from, far, Math.max(0, flat - back));
      for (let k = 1; sloped && k <= 12; k++) {
        const [before, spot] = [k - 1, k].map(m => part(from, far, cuts[n] + ((cuts[n + 1] - cuts[n]) * m) / 12));
        if (spot.y <= walls + slope(roof, spot.x * 10, spot.z * 10) / 10) return part(from, before, 1 - 0.4 / apart(from, before));
      }
    }
    return null;
  }).filter(spot => spot !== null);
}
/** Short lines of sight all over the picture: a post or a corner before the lens spoils it wherever it is. */
const close = (from: Spot, axes: Axes, [wide, tall]: Frame, metres: number) => Array.from({ length: 39 }, (_, i) => {
  const to = ahead(from, axes, (((i % 13) - 6) / 6.5) * wide, (Math.floor(i / 13) - 1) * 0.5 * tall, metres);
  return to.y > 0.2 ? to : part(from, to, (from.y - 0.2) / (from.y - to.y));
});

/** Cars and people as houses are, for lines of sight. */
const solid = (thing: Found) => { const { p, h } = boxed(thing); return { p: p.map(v => v * 10), h: h * 10, m: thing.at.y * 10, k: Kind.block }; };
/** The share of the picture that is behind somebody, or behind a car, right before the lens. */
export function covered({ from, to, lens }: Camera, [width, height]: Wish['size'], things: Found[]) {
  const near = things.filter(({ at, size }) => Math.hypot(at.x - from.x, at.z - from.z) < 8 + size.x / 2).map(solid);
  const rays = near.length ? close(from, facing(from, to), [((12 / lens) * width) / height, 12 / lens], 8) : [];
  return rays.filter(spot => walled(near, [0, 0], from, spot)).length / (rays.length || 1);
}

/** A place to try. `cost`: how far it is from what was asked, in degrees of a turn. */
interface Try { cost: number; turn?: number; rise?: number; near?: number; /** So near to the wall as this. */ wall?: true; shot(): (Camera & { sights: Spot[]; close: Spot[]; posts: number }) | null }
/** A hundredth of the subject behind something is as bad as a turn by so many degrees; so is a hundredth of the picture behind something close to the lens. */
const [BEHIND, BEFORE] = [2, 4];

/** Tries places, those nearest to what was asked first, until nothing better can come. `beside`: is there something that matters only close to the lens? */
function choose(tries: Try[], between: Between, beside: (from: Spot, to: Spot) => boolean): Shot | null {
  let best: { camera: Camera; hidden: number; total: number; of: Try } | null = null;
  let wished: Obstacle | null | undefined;
  for (const one of tries.sort((a, b) => a.cost - b.cost)) {
    if (best && one.cost >= best.total) break;
    const shot = one.shot();
    if (!shot?.sights.length) continue;
    const { sights, close, posts, ...camera } = shot;
    const { from } = camera;
    const stuck = between(from, from) ?? (one.wall ? null : between(step(from, 0, 1), step(from, 0, -1)) ?? between(step(from, 90, 1), step(from, 90, -1)));
    const met: Obstacle[] = [];
    let total = one.cost + posts * 100 * BEFORE;
    /** The share of these places that something is in front of, as far as it still matters. */
    const share = (spots: Spot[], weight: number, more = (_: Spot, __: Spot) => false) => {
      let count = 0;
      for (const to of spots) {
        const what = between(from, to);
        if (!what && !more(from, to)) continue;
        count++;
        if (what) met.push(what);
        total += (100 * weight) / spots.length;
        if (best && total >= best.total) break;
      }
      return count / (spots.length || 1);
    };
    const hidden = stuck ? 1 : share(sights, BEHIND);
    if (hidden > AIM) total += 1000;
    if (!best || total < best.total) share(stuck ? [] : close, BEFORE, beside);
    if (wished === undefined) wished = stuck ?? met.sort((a, b) => met.filter(m => m === b).length - met.filter(m => m === a).length)[0] ?? null;
    if (!stuck && (!best || total < best.total)) best = { camera, hidden, total, of: one };
  }
  if (!best) return null;
  const { camera, hidden, of: { turn = 0, rise = 0, near = 1 } } = best;
  const said = [
    Math.abs(turn) >= 9.5 ? `повернул на ${Math.round(Math.abs(turn))}° ${turn > 0 ? 'влево' : 'вправо'}` : '',
    rise ? `поднялся на ${rise}°` : '',
    near < 1 ? 'подошёл ближе' : '',
  ].filter(Boolean);
  if (said.length && wished) said.push(IN_THE_WAY[wished]);
  if (hidden > 0.1) said.push(`закрыто ${Math.round(hidden * 100)}%${hidden > HIDDEN ? ', чище места не нашлось' : ''}`);
  return { ...camera, hidden, said: said.length ? [said.join(', ')] : [] };
}

/** A line one can go along: `on` is the place after so many metres, going to its end (`way` 1) or back (-1), and so many metres to the right. */
function track(p: number[]) {
  const points = pairs(p);
  const legs = points.slice(1).map((b, i) => ({ a: points[i], b, long: Math.hypot(b.x - points[i].x, b.z - points[i].z) }));
  const long = legs.reduce((sum, leg) => sum + leg.long, 0);
  const on = (metres: number, way: number, right = 0) => {
    let [left, n] = [metres, 0];
    while (n < legs.length - 1 && left > legs[n].long) left -= legs[n++].long;
    const { a, b } = legs[n];
    const along = course(a, b);
    return step(step(a, along, left), way > 0 ? along : along + 180, 0, right);
  };
  return { long, on };
}

/** The camera for a wish, clear of whatever is in the way. */
export function angle(wish: Wish, whole: Subject, between: Between): Shot {
  const { word, floor = 1, draft } = reads(wish.view ?? (whole.street ? 'вдоль' : 'общий'))!;
  const view = VIEWS[word];
  const { heart } = whole;
  const subject = heart && !view.up ? { ...whole, h: 8, p: [[-12, -12], [12, -12], [12, 12], [-12, 12]].flatMap(([x, z]) => [heart[0] + x, heart[1] + z]) } : whole;
  const lens = wish.lens ?? view.lens;
  const frame = (mm: number): Frame => [((12 / mm) * wish.size[0]) / wish.size[1], 12 / mm];
  const ring = pairs(subject.p);
  const [xs, zs] = [ring.map(q => q.x), ring.map(q => q.z)];
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: subject.h / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  const wide = 2 * Math.max(...ring.map(q => Math.hypot(q.x - centre.x, q.z - centre.z)));
  const body = ring.flatMap(q => [{ ...q, y: 0 }, { ...q, y: subject.h }]);
  // A minaret has to be in the picture, but whether the mosque is hidden is told by its walls.
  const trunk = ring.flatMap(q => [{ ...q, y: 0 }, { ...q, y: (subject.walls ?? subject.h) + (subject.sloped ? 3 : 0) }]);

  const asked = wish.side === undefined ? undefined : sideOf(wish.side, subject.face);
  if (asked === null) throw new Sorry(`«${subject.name}»: у этого места нет лица, сторона здесь ${ANYWHERE}`);
  // Whoever names a side gets that side; otherwise from beside the corner. What has no front is seen from the south, as on a map.
  const base = (asked ?? subject.face ?? 180) + (draft ? (draft - 1) * 45 : 0);
  const aside = asked === undefined && !draft ? view.aside : 0;
  /** From -180 to 180: how far a direction is from the wished one, or from the nearer of two that are as good. */
  const off = (direction: number) => [aside, -aside].map(a => turned(direction - base - a)).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  // The eight drafts have to stay eight different ones, and a side that was named should stay that side.
  const most = draft ? 20 : 180;
  const dear = asked === undefined && !draft ? 1 : 2;
  const turns = Array.from({ length: 36 }, (_, i) => base + aside + i * 10).map(direction => ({ direction, turn: off(direction) })).filter(({ turn }) => Math.abs(turn) <= most);

  const posts = pairs(subject.posts ?? []);
  /** The share of the picture that posts near the lens take. They are too thin for lines of sight to find them. */
  const fenced = (from: Spot, axes: Axes, mm: number) => posts.reduce((sum, post) => {
    if (Math.abs(post.x - from.x) > 12 || Math.abs(post.z - from.z) > 12) return sum;
    const [wide, tall] = frame(mm);
    // Any part of it, from the foot up to the lamp, and the plate of a sign to each side.
    return sum + Math.max(0, ...[1, 3, 5, 7].map(y => {
      const [box, deep] = [spread(from, axes, [{ ...post, y }]), apart(from, { ...post, y })];
      return box && deep < 12 && Math.abs(box[0]) - 0.4 / deep < wide && Math.abs(box[2]) < tall ? 0.3 / deep / 2 / wide : 0;
    }));
  }, 0);
  /** The subject itself is looked through, so that one stands outside of it has to be seen to here. */
  const outside = (from: Spot) => from.y > subject.h || [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([x, z]) => !over([subject.p], { ...from, x: from.x + x, z: from.z + z }, { ...from, x: from.x + x + 0.01, z: from.z + z }).length);
  const shoot = (from: Spot, mm: number, points = body, afoot = false) => {
    const seen = from.y > 0.2 && outside(from) && aim(from, points, frame(mm), afoot);
    if (!seen) return null;
    const { to, axes } = seen;
    return { from, to, lens: mm, sights: sights(from, axes, spread(from, axes, trunk) ?? seen.box, subject, frame(mm)), close: close(from, axes, frame(mm), Math.min(10, apart(from, to) / 4)), posts: fenced(from, axes, mm) };
  };
  /** How far one has to stand for the points to take their share of the picture. */
  const distance = (at: (metres: number) => Spot, points = body) => {
    let [low, high] = [0.5, 20_000];
    for (let i = 0; i < 30; i++) {
      const half = Math.sqrt(low * high);
      if ((aim(at(half), points, frame(lens))?.takes ?? Infinity) > view.fills) low = half;
      else high = half;
    }
    return high;
  };

  const up = word === 'сверху' ? view.up : clamp(view.up * (1 - subject.h / wide), -6, view.up);
  const inTheAir = () => turns.flatMap(({ direction, turn }) => Array.from({ length: Math.floor((86 - up) / 10) + 1 }, (_, i) => i * 10).flatMap(rise => [1, 0.75, 0.55, 0.4].map((near, n): Try => ({
    cost: Math.abs(turn) * dear + rise * 1.5 + n * 45, turn, rise, near,
    shot() {
      const [s, c] = [Math.sin((up + rise) * rad), Math.cos((up + rise) * rad)];
      const at = (metres: number) => ({ ...step(centre, direction, c * metres), y: centre.y + s * metres });
      // Closer, but with a wider lens: the subject stays as big as it was.
      return shoot(at(distance(at) * near), wish.lens ?? Math.max(WIDEST, lens * near));
    },
  }))));

  /** Where somebody can stand; off the pavements only when there is no other way. */
  const onFoot = () => {
    const stands = pairs(subject.walks ?? []).map(q => ({ from: { ...q, y: EYE }, more: 0 }));
    for (const { direction } of turns) for (const n of [0.4, 0.6, 0.8, 1, 1.4, 2]) stands.push({ from: { ...step(centre, direction, wide / 2 + n * Math.max(subject.h, 6)), y: EYE }, more: 60 });
    return stands.flatMap(({ from, more }): Try[] => {
      const turn = off(course(centre, from));
      const seen = aim(from, body, frame(lens));
      if (!seen || Math.abs(turn) > most) return [];
      // Eyes see like a lens from 28 to 50.
      const mm = wish.lens ?? clamp((28 * view.fills) / seen.takes, 28, 50);
      const takes = (seen.takes * mm) / lens;
      return [{ cost: Math.abs(turn) * dear + Math.abs(Math.log2(takes / view.fills)) * 45 + Math.max(0, takes - 1) * 100 + more, turn, shot: () => shoot(from, mm, body, true) }];
    });
  };

  /** From the foot of the wall upwards: its height has to fit into the picture, its width need not. */
  const fromBelow = () => turns.flatMap(({ direction, turn }) => [1, 0.85, 1.25, 1.6, 0.6].map((near, n): Try => ({
    cost: Math.abs(turn) * dear + n * 25, turn,
    shot() {
      const [out, inside] = [{ ...step(centre, direction, wide * 2), y: 0 }, { ...centre, y: 0 }];
      const [wall] = over([subject.p], out, inside);
      if (wall === undefined) return null;
      const foot = part(out, inside, wall);
      const post = [foot, { ...foot, y: subject.h }];
      const at = (metres: number) => ({ ...step(foot, direction, metres), y: 0.5 });
      return shoot(at(Math.max(3, distance(at, post) * near)), lens, post);
    },
  })));

  /** Down the street, with the subject coming into the picture from one side. */
  const along = () => {
    if (!subject.line) throw new Sorry(`«${subject.name}»: рядом нет улицы, вдоль которой можно посмотреть`);
    const { p, at, width } = subject.line;
    const { long, on } = track(p);
    const beside = Math.hypot(on(at, 1).x - centre.x, on(at, 1).z - centre.z);
    // From as far back as the subject can still be seen beside the way, or before the gate if the way leads through it.
    const back = outside({ ...on(at, 1), y: 0 }) ? clamp(beside * 2.2, 15, 140) : wide / 2 + 25;
    return [1, -1].flatMap(way => [1, -1].flatMap(side => [1, 0.75, 1.3, 0.5, 1.7, 0.35].map((far, n): Try => {
      // Of a street itself any piece is good.
      const start = at - way * (subject.street ? (far - 1) * 60 : back * far);
      // On the pavement, or by the edge of a lane that has none; from over the roofs of the cars.
      const from = { ...on(start, way, side * (width / 2 + (width > 5 ? 1.2 : -0.6))), y: 2.6 };
      const [there, end] = [course(from, centre), course(from, on(start + way * 70, way))];
      return {
        // A front is seen better from across the street.
        cost: (asked === undefined ? 0 : Math.abs(turned(course(centre, from) - asked))) + n * 12 + (start < 0 || start > long ? 60 : 0) + (subject.street || turned(there - end) * side < 0 ? 0 : 25),
        shot() {
          if (!subject.street && !outside(from)) return null;
          const to = { ...step(from, subject.street ? end : end + clamp(turned(there - end) / 2, -16, 16), 50), y: from.y + (subject.street ? 1 : clamp(subject.h / 8, 1, 6)) };
          const axes = facing(from, to);
          const box = subject.street ? null : spread(from, axes, trunk);
          const street = [10, 20, 30, 45, 60, 75].flatMap(metres => [-0.4, 0.4].flatMap(aside => [1, 3].map(y => ({ ...on(start + way * metres, way, aside * width), y }))));
          // Where the street bends one does not see all of it, and need not.
          return { from, to, lens, sights: box ? sights(from, axes, box, subject, frame(lens)) : street.slice(0, 12), close: [...street, ...close(from, axes, frame(lens), 10)], posts: fenced(from, axes, lens) };
        },
      };
    })));
  };

  /** Out of the windows of this very storey. */
  const outOfWindow = (y: number) => ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long < 3) return [];
    const wall = course(a, b);
    // A step to the right of the wall is inside when the outline runs that way.
    const middle = { ...step(a, wall, long / 2), y };
    const out = wall + (over([subject.p], step(middle, wall, 0, 0.1), step(middle, wall, 0, 0.11)).length ? -90 : 90);
    return [0.5, 0.25, 0.75].flatMap(share => [0, 25, -25, 45, -45].map((turn): Try => ({
      cost: Math.abs(turned(out - base)) * dear + Math.abs(turn) / 2 + Math.abs(share - 0.5) * 8, wall: true,
      shot() {
        const from = step({ ...step(a, wall, long * share), y }, out, 0.7);
        // Down into the street, but not into the grass from the ground floor.
        const to = { ...step(from, out + turn, 50), y: y - Math.min(6, y / 2) };
        const axes = facing(from, to);
        const yard = [-24, -12, 0, 12, 24].flatMap(aside => [[25, 0.95], [60, 0.7], [60, 1.1]].map(([metres, height]) => ({ ...step(from, out + turn + aside, metres), y: Math.max(0.5, y * height) })));
        return { from, to, lens, sights: yard, close: close(from, axes, frame(lens), 8), posts: fenced(from, axes, lens) };
      },
    })));
  });
  /** What is seen of the place from this storey of a house nearby. */
  const fromStorey = (y: number) => turns.flatMap(({ direction, turn }) => [1, 0.75, 0.55].map((near, n): Try => ({
    cost: Math.abs(turn) * dear + n * 30, turn, near,
    shot() {
      const at = (metres: number) => ({ ...step(centre, direction, metres), y });
      return shoot(at(Math.max(wide / 2 + 5, distance(at)) * near), lens);
    },
  })));

  const y = (floor - 1) * FLOOR + EYE;
  const windows = word === 'окно' && !!subject.floors && y < (subject.walls ?? subject.h);
  const tries = word === 'улица' ? onFoot() : word === 'снизу' ? fromBelow() : word === 'вдоль' ? along() : windows ? outOfWindow(y) : word === 'окно' ? fromStorey(y) : inTheAir();
  const cars = Array.from({ length: (subject.parked ?? []).length / 3 }, (_, i) => subject.parked!.slice(i * 3, i * 3 + 3)).map(([x, z, turn]) => solid({ name: 'car', at: { x, y: 0, z }, heading: turn * rad, size: { x: 4.5, y: 1.5, z: 1.8 } }));
  const shot = choose(tries, between, (from, to) => walled(cars, [0, 0], from, to));
  if (!shot) throw new Sorry(`«${subject.name}»: для такого вида здесь негде поставить камеру. Есть ещё ${WORDS}`);
  if (word === 'окно' && !windows) shot.said.unshift(subject.floors ? `этажей в этом доме ${subject.floors}, показываю его с высоты этажа ${floor}` : `показываю с высоты этажа ${floor}`);
  return shot;
}
