import type { Points } from '../types.ts';

/** A line things move along, in city metres. */
export interface Path {
  p: Float64Array;
  /** Distance from the start at every point. */
  at: Float64Array;
  length: number;
  /** Height above the ground at every point, on bridges and their ramps. */
  y?: number[];
  width: number;
  oneway: boolean;
  /** People keep beside the road instead of on it. */
  pavement: boolean;
}

export function makePath(points: Points, [ox, oz]: readonly [number, number], width: number, oneway = false, pavement = false, y?: number[]): Path {
  const p = new Float64Array(points.length);
  const at = new Float64Array(points.length / 2);
  for (let i = 0; i < at.length; i++) {
    p[i * 2] = ox + points[i * 2] / 10;
    p[i * 2 + 1] = oz + points[i * 2 + 1] / 10;
    if (i) at[i] = at[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  }
  return { p, at, length: at.at(-1)!, width, oneway, pavement, ...(y && { y: y.map(h => h / 10) }) };
}

/** Point and unit direction at `s` metres along the path. */
export function along({ p, at, length, y }: Path, s: number) {
  const d = Math.max(0, Math.min(length, s));
  let low = 0;
  let high = at.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (at[middle] <= d) low = middle;
    else high = middle;
  }
  const span = at[high] - at[low] || 1;
  const t = (d - at[low]) / span;
  const [ax, az, bx, bz] = [p[low * 2], p[low * 2 + 1], p[high * 2], p[high * 2 + 1]];
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / span, dz: (bz - az) / span, y: y ? y[low] + (y[high] - y[low]) * t : 0, climb: y ? (y[high] - y[low]) / span : 0 };
}

/** Unit direction of travel on the piece of path that ends at point i, or starts there. */
function heading({ p, at }: Path, i: number, dir: 1 | -1, starts = false) {
  const j = Math.max(0, Math.min(at.length - 1, starts ? i + dir : i - dir));
  const [dx, dz] = starts ? [p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]] : [p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1]];
  const length = Math.hypot(dx, dz) || 1;
  return [dx / length, dz / length];
}

const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

/** Paths joined wherever they share a point, as roads do in OpenStreetMap. */
export class Network {
  paths = new Set<Path>();
  private nodes = new Map<string, { path: Path; i: number }[]>();

  add(path: Path) {
    if (path.length < 1) return;
    this.paths.add(path);
    for (let i = 0; i < path.at.length; i++) {
      const k = key(path.p[i * 2], path.p[i * 2 + 1]);
      const node = this.nodes.get(k);
      if (node) node.push({ path, i });
      else this.nodes.set(k, [{ path, i }]);
    }
  }

  remove(path: Path) {
    if (!this.paths.delete(path)) return;
    for (let i = 0; i < path.at.length; i++) {
      const k = key(path.p[i * 2], path.p[i * 2 + 1]);
      const rest = this.nodes.get(k)?.filter(n => n.path !== path);
      if (rest?.length) this.nodes.set(k, rest);
      else this.nodes.delete(k);
    }
  }

  /** Where one can go on after reaching the end of `path` in direction `dir`; turning back only at a dead end. */
  next(path: Path, dir: 1 | -1, random: () => number): { path: Path; dir: 1 | -1; s: number } | null {
    const end = dir > 0 ? path.at.length - 1 : 0;
    const options: { path: Path; dir: 1 | -1; s: number }[] = [];
    for (const n of this.nodes.get(key(path.p[end * 2], path.p[end * 2 + 1])) ?? []) {
      if (n.path === path && n.i === end) continue;
      if (n.i < n.path.at.length - 1) options.push({ path: n.path, dir: 1, s: n.path.at[n.i] });
      if (n.i > 0 && !n.path.oneway) options.push({ path: n.path, dir: -1, s: n.path.at[n.i] });
    }
    if (options.length) {
      // Nobody turns back on the spot where there is another way on.
      const from = heading(path, end, dir);
      const onward = options.filter(o => {
        const to = heading(o.path, o.path.at.indexOf(o.s), o.dir, true);
        return from[0] * to[0] + from[1] * to[1] > -0.75;
      });
      const list = onward.length ? onward : options;
      return list[Math.floor(random() * list.length)];
    }
    return path.oneway ? null : { path, dir: -dir as 1 | -1, s: path.at[end] };
  }
}
