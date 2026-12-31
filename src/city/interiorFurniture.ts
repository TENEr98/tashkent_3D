import { inside, type Layout, type Room, turn } from './interior.ts';

export type ItemKind =
  | 'bed' | 'cot' | 'wardrobe' | 'sofa' | 'tv' | 'dining' | 'counter' | 'fridge' | 'tub' | 'toilet' | 'basin' | 'shoes' | 'desk' | 'shelves'
  | 'pupils' | 'board' | 'kurpacha' | 'topchan' | 'rug' | 'prayer' | 'bench' | 'steps' | 'column' | 'plant' | 'boxes';

export interface Item {
  kind: ItemKind;
  /** Middle of the back, metres in the coordinates of the building. */
  x: number;
  z: number;
  /** Rotation about the vertical axis for three.js: the item stands with its back to -z. */
  turn: number;
  /** Along the wall and away from it. */
  l: number;
  d: number;
}
type Size = [l: number, d: number];

/** Nothing to bump into. */
const FLAT: ItemKind[] = ['rug', 'prayer', 'board'];
/** Would cover a window. */
const TALL: ItemKind[] = ['wardrobe', 'fridge', 'shelves', 'board'];
const BODY = 0.2;

interface Rect { u0: number; v0: number; u1: number; v1: number }
const cross = (a: Rect, b: Rect) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1;

/** Furnishes one room: every piece goes to the first free place along the walls that leaves the doors free. */
function furnishRoom(room: Room, layout: Layout, openings: { u: number; v: number; width: number; kind: string }[], seed: number) {
  const items: Item[] = [];
  const taken: Rect[] = [];
  const ring = turn(room.p, -layout.angle);
  // The box may reach over the outline: use what is really there.
  const us = ring.filter((_, i) => i % 2 === 0);
  const vs = ring.filter((_, i) => i % 2);
  const gap = 0.08;
  const box: Rect = { u0: Math.min(...us) + gap, v0: Math.min(...vs) + gap, u1: Math.max(...us) - gap, v1: Math.max(...vs) - gap };
  const [w, h] = [box.u1 - box.u0, box.v1 - box.v0];
  const near = openings.filter(o => o.u > box.u0 - 0.7 && o.u < box.u1 + 0.7 && o.v > box.v0 - 0.7 && o.v < box.v1 + 0.7);
  const doors = near.filter(o => o.kind !== 'window').map(o => ({ u0: o.u - Math.max(0.55, o.width / 2), u1: o.u + Math.max(0.55, o.width / 2), v0: o.v - Math.max(0.55, o.width / 2), v1: o.v + Math.max(0.55, o.width / 2) }));
  const panes = near.filter(o => o.kind === 'window').map(o => ({ u0: o.u - 0.8, u1: o.u + 0.8, v0: o.v - 0.8, v1: o.v + 0.8 }));

  const add = (kind: ItemKind, u: number, v: number, nu: number, nv: number, [l, d]: Size) => {
    const [x, z] = turn([u, v], layout.angle);
    items.push({ kind, x, z, turn: Math.atan2(nu, nv) - layout.angle, l, d });
  };
  const fits = (r: Rect, kind: ItemKind) =>
    r.u0 >= box.u0 - 1e-6 && r.v0 >= box.v0 - 1e-6 && r.u1 <= box.u1 + 1e-6 && r.v1 <= box.v1 + 1e-6 &&
    [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]].every(([u, v]) => inside(ring, u, v)) &&
    !doors.some(d => cross(d, r)) && !taken.some(t => cross(t, r)) && !(TALL.includes(kind) && panes.some(p => cross(p, r)));
  /** Tries the walls from the longest; `room` is free floor kept in front. */
  const put = (kind: ItemKind, [l, d]: Size, front = 0.55) => {
    const sides = [[0, 1], [0, -1], [1, 0], [-1, 0]].map((n, i) => ({ n, length: n[0] ? h : w, i }));
    sides.sort((a, b) => Math.round(b.length - a.length) || ((a.i + seed) % 4) - ((b.i + seed) % 4));
    for (const { n: [nu, nv], length } of sides) {
      for (let s = 0; s <= length - l + 1e-6; s += 0.2) {
        const from = seed % 2 ? s : length - l - s;
        const rect = (deep: number): Rect => nu
          ? { v0: box.v0 + from, v1: box.v0 + from + l, u0: nu > 0 ? box.u0 : box.u1 - deep, u1: nu > 0 ? box.u0 + deep : box.u1 }
          : { u0: box.u0 + from, u1: box.u0 + from + l, v0: nv > 0 ? box.v0 : box.v1 - deep, v1: nv > 0 ? box.v0 + deep : box.v1 };
        const r = rect(d);
        if (!fits(r, kind) || !fits(rect(d + front), kind)) continue;
        if (!FLAT.includes(kind)) taken.push(r);
        add(kind, nu ? (nu > 0 ? r.u0 : r.u1) : (r.u0 + r.u1) / 2, nu ? (r.v0 + r.v1) / 2 : nv > 0 ? r.v0 : r.v1, nu, nv, [l, d]);
        return true;
      }
    }
    return false;
  };
  /** Free-standing pieces in a grid, `step` apart, along the longer side. */
  const grid = (kind: ItemKind, [l, d]: Size, [stepL, stepD]: Size, margin: number, most = 400) => {
    const long = w > h;
    const [across, along] = long ? [h, w] : [w, h];
    const [n, m] = [Math.floor((across - 2 * margin - l) / stepL) + 1, Math.floor((along - 2 * margin - d) / stepD) + 1];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m && items.length < most; j++) {
        const a = across / 2 + (i - (n - 1) / 2) * stepL;
        const s = along / 2 + (j - (m - 1) / 2) * stepD;
        const r = long ? { u0: box.u0 + s - d / 2, u1: box.u0 + s + d / 2, v0: box.v0 + a - l / 2, v1: box.v0 + a + l / 2 } : { u0: box.u0 + a - l / 2, u1: box.u0 + a + l / 2, v0: box.v0 + s - d / 2, v1: box.v0 + s + d / 2 };
        if (!fits(r, kind)) continue;
        if (!FLAT.includes(kind)) taken.push(r);
        add(kind, long ? r.u0 : (r.u0 + r.u1) / 2, long ? (r.v0 + r.v1) / 2 : r.v0, long ? 1 : 0, long ? 0 : 1, [l, d]);
      }
    }
  };
  const rug = (share: number) => {
    const size = Math.min(w, h) * share;
    if (size > 1.2) grid('rug', w > h ? [size, Math.min(w * share, size * 1.6)] : [size, Math.min(h * share, size * 1.6)], [99, 99], 0.1);
  };

  switch (room.kind) {
    case 'stair': {
      // The flights fill the room up to a metre from the landing.
      const door = near.find(o => o.kind === 'gap');
      if (!door) break;
      const [nu, nv] = w > h ? [door.u < (box.u0 + box.u1) / 2 ? -1 : 1, 0] : [0, door.v < (box.v0 + box.v1) / 2 ? -1 : 1];
      const deep = Math.max(w, h) - 0.9;
      if (deep > 1.5) add('steps', nu ? (nu > 0 ? box.u1 : box.u0) - nu * (0.9 + deep) : (box.u0 + box.u1) / 2, nv ? (nv > 0 ? box.v1 : box.v0) - nv * (0.9 + deep) : (box.v0 + box.v1) / 2, nu, nv, [Math.min(w, h), deep]);
      break;
    }
    case 'hall':
      put('shoes', [0.9, 0.32], 0.7);
      if (room.area > 9) put('wardrobe', [1.4, 0.5], 0.8);
      if (room.area > 14) rug(0.5);
      break;
    case 'living':
      // Half of the homes sit on the floor, round a low table.
      if (seed % 5 < 2 && put('kurpacha', [2.6, 2.1], 0.4)) put('tv', [1.3, 0.4]);
      else {
        rug(0.6);
        put('sofa', [Math.min(2.2, Math.max(w, h) - 0.4), 0.9], 0.7);
        put('tv', [1.4, 0.4]);
        if (room.area > 17) put('dining', [1.5, 1.7], 0.3);
      }
      if (room.area > 12) put('shelves', [1.6, 0.4]);
      put('plant', [0.4, 0.4], 0.1);
      break;
    case 'studio':
      put('counter', [1.8, 0.6], 0.7);
      put('cot', [0.95, 2.05], 0.3);
      put('dining', [1.1, 1.5], 0.1);
      put('wardrobe', [1.1, 0.55]);
      break;
    case 'bedroom':
      if (room.area > 11 && seed % 3) {
        put('bed', [1.7, 2.1], 0.5);
        put('wardrobe', [1.8, 0.6]);
      } else {
        put('cot', [0.95, 2.05], 0.5);
        if (room.area > 13) put('cot', [0.95, 2.05], 0.5);
        put('wardrobe', [1.2, 0.6]);
        put('desk', [1.2, 1.2], 0.1);
      }
      rug(0.45);
      break;
    case 'kitchen':
      if (!put('counter', [2.6, 0.6], 0.7)) put('counter', [1.8, 0.6], 0.6);
      put('fridge', [0.62, 0.62], 0.6);
      if (!put('dining', [1.4, 1.7], 0.2)) put('dining', [1, 1.5], 0.1);
      break;
    case 'bath':
      if (!put('tub', [1.6, 0.7], 0.4)) put('tub', [1.3, 0.7], 0.3);
      put('toilet', [0.45, 0.68], 0.35);
      put('basin', [0.55, 0.42], 0.35);
      break;
    case 'wc':
      for (let i = 0; i < 3; i++) put('toilet', [0.85, 0.75], 0.6);
      for (let i = 0; i < 2; i++) put('basin', [0.6, 0.42], 0.6);
      break;
    case 'loggia':
      put('boxes', [0.8, 0.4], 0.3);
      break;
    case 'store':
      put('shelves', [1.4, 0.4], 0.5);
      put('boxes', [0.8, 0.5], 0.4);
      break;
    case 'office':
      for (let i = 0; i < Math.min(6, Math.floor(room.area / 7)); i++) put('desk', [1.4, 1.3], 0.2);
      put('shelves', [1.4, 0.4]);
      put('plant', [0.4, 0.4], 0.1);
      break;
    case 'class':
      put('board', [2.6, 0.1], 0.2);
      grid('pupils', [1.2, 0.95], [1.8, 1.4], 1);
      put('shelves', [1.4, 0.4]);
      break;
    case 'lobby':
      put('desk', [1.6, 1.3], 0.6);
      for (let i = 0; i < 3; i++) put('bench', [1.6, 0.5], 0.6);
      put('plant', [0.5, 0.5], 0.2);
      break;
    case 'corridor':
      for (let i = 0; i < Math.min(8, room.area / 18); i++) put('bench', [1.4, 0.38], 1);
      break;
    case 'open':
      if (layout.mosque) grid('prayer', [0.75, 1.25], [0.8, 1.35], 0.5, 1500);
      else if (room.area > 60) {
        grid('column', [0.4, 0.4], [6, 6], 2.5);
        for (let i = 0; i < 6; i++) put('bench', [1.6, 0.5], 0.8);
      } else if (room.area > 8) {
        put('topchan', [2, 1.8], 0.6);
        put('shelves', [1.4, 0.4]);
      }
      break;
  }
  // A room between others must stay passable: what stands in the way goes out again, the latest first.
  const ways = near.filter(o => o.kind === 'door' || o.kind === 'gap').map(o => [Math.max(box.u0 + 0.3, Math.min(box.u1 - 0.3, o.u)), Math.max(box.v0 + 0.3, Math.min(box.v1 - 0.3, o.v))]);
  const passable = () => {
    const seen = new Set<number>();
    const queue = [ways[0]];
    for (const [u, v] of queue) {
      const key = Math.round((u - box.u0) / 0.15) * 10000 + Math.round((v - box.v0) / 0.15);
      if (seen.has(key) || u < box.u0 + BODY || v < box.v0 + BODY || u > box.u1 - BODY || v > box.v1 - BODY || taken.some(t => u > t.u0 - BODY && u < t.u1 + BODY && v > t.v0 - BODY && v < t.v1 + BODY)) continue;
      seen.add(key);
      queue.push([u + 0.15, v], [u - 0.15, v], [u, v + 0.15], [u, v - 0.15]);
    }
    return ways.every(([u, v]) => [...seen].some(k => Math.hypot(box.u0 + Math.floor(k / 10000) * 0.15 - u, box.v0 + (k % 10000) * 0.15 - v) < 0.3));
  };
  if (ways.length > 1) {
    while (taken.length && !passable()) {
      taken.pop();
      items.splice(items.findLastIndex(i => !FLAT.includes(i.kind)), 1);
    }
  }
  return items;
}

/** `floor` only changes the arrangement: neighbours above do not live among the same furniture. */
export function furnish(layout: Layout, floor = 0) {
  const openings = layout.walls.flatMap(({ a, b, openings }) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return openings.map(o => {
      const [u, v] = turn([a[0] + ((b[0] - a[0]) * o.at) / length, a[1] + ((b[1] - a[1]) * o.at) / length], -layout.angle);
      return { u, v, width: o.width, kind: o.kind };
    });
  });
  const seed = Math.round(Math.abs(layout.rooms[0].p[0] * 7 + layout.rooms[0].p[1] * 3)) + floor * 5;
  return layout.rooms.flatMap((room, i) => furnishRoom(room, layout, openings, seed + i * 7));
}

/** Something to bump into: a stretch with a thickness on both sides, metres. */
export type Solid = [ax: number, az: number, bx: number, bz: number, half: number];

/** Walls without their doorways, and furniture. Front doors stay shut. */
export function solids(layout: Layout, items: Item[]): Solid[] {
  const out: Solid[] = [];
  for (const { a, b, outer, openings } of layout.walls) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    let from = 0;
    const until = (s: number) => {
      if (s - from > 0.01) out.push([a[0] + dx * from, a[1] + dz * from, a[0] + dx * s, a[1] + dz * s, outer ? 0.02 : 0.06]);
    };
    for (const o of openings.filter(o => o.kind === 'door' || o.kind === 'gap').sort((p, q) => p.at - q.at)) {
      until(o.at - o.width / 2);
      from = o.at + o.width / 2;
    }
    until(length);
  }
  for (const { kind, x, z, turn: angle, l, d } of items) {
    if (FLAT.includes(kind)) continue;
    const [front, side] = [[Math.sin(angle), Math.cos(angle)], [Math.cos(angle), -Math.sin(angle)]];
    const [cx, cz] = [x + (front[0] * d) / 2, z + (front[1] * d) / 2];
    const [[ex, ez], reach, half] = l > d ? [side, (l - d) / 2, d / 2] : [front, (d - l) / 2, l / 2];
    out.push([cx - ex * reach, cz - ez * reach, cx + ex * reach, cz + ez * reach, half]);
  }
  return out;
}

/** The indoor counterpart of `blocked` in walk.ts, for a slimmer person: a doorway is only 90 cm wide. */
export function bumps(solids: Solid[], x: number, z: number) {
  return solids.some(([ax, az, bx, bz, half]) => {
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < half + BODY;
  });
}

/** A free place to stand in a room: just inside the door, looking in, or without a door in the middle, looking along the longest view. */
export function standIn(room: Room, solids: Solid[], door?: { x: number; z: number }) {
  const [mx, mz] = [0, 1].map(k => room.p.filter((_, i) => i % 2 === k)).map(all => (Math.min(...all) + Math.max(...all)) / 2);
  const back = door ? Math.hypot(door.x - mx, door.z - mz) : 0;
  const [cx, cz] = door && back > 0.6 ? [door.x + ((mx - door.x) * 0.6) / back, door.z + ((mz - door.z) * 0.6) / back] : [mx, mz];
  let [x, z] = [cx, cz];
  search: for (let r = 0; r < 12; r += 0.2) {
    for (let a = 0; a < Math.PI * 2; a += r ? 0.3 / r : 7) {
      [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
      if (inside(room.p, x, z) && !bumps(solids, x, z)) break search;
    }
  }
  if (door && back > 0.6) return { x, z, heading: Math.atan2(mz - z, mx - x) };
  let [heading, far] = [0, 0];
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    let d = 0;
    while (d < 9 && !bumps(solids, x + Math.cos(a) * d, z + Math.sin(a) * d)) d += 0.3;
    if (d > far) [heading, far] = [a, d];
  }
  return { x, z, heading };
}
