export type Pt = [x: number, z: number];

const LON0 = 69.2797;
const LAT0 = 41.3114;
const MX = 111_320 * Math.cos((LAT0 * Math.PI) / 180);
const MZ = 111_195;

/** Metres from Amir Temur Square; x east, z south. */
export const project = (lon: number, lat: number): Pt => [(lon - LON0) * MX, (LAT0 - lat) * MZ];

/** Longitude and latitude back from metres. */
export const unproject = (x: number, z: number): [number, number] => [LON0 + x / MX, LAT0 - z / MZ];

export function signedArea(ring: Pt[]) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return sum / 2;
}

export function centroid(ring: Pt[]): Pt {
  let x = 0;
  let z = 0;
  for (const p of ring) {
    x += p[0];
    z += p[1];
  }
  return [x / ring.length, z / ring.length];
}

export function inside([x, z]: Pt, ring: Pt[]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
}

const same = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;

/** Joins the open ways of a multipolygon into closed rings (last point not repeated). */
export function joinRings(ways: Pt[][]): Pt[][] {
  const rest = ways.filter(w => w.length > 1).map(w => [...w]);
  const rings: Pt[][] = [];
  while (rest.length) {
    const ring = rest.pop()!;
    while (!same(ring[0], ring.at(-1)!)) {
      const end = ring.at(-1)!;
      const i = rest.findIndex(w => same(w[0], end) || same(w.at(-1)!, end));
      if (i < 0) break;
      const [next] = rest.splice(i, 1);
      if (!same(next[0], end)) next.reverse();
      ring.push(...next.slice(1));
    }
    // An unclosed ring means a member is missing from the data: drop it.
    if (ring.length > 3 && same(ring[0], ring.at(-1)!)) rings.push(ring.slice(0, -1));
  }
  return rings;
}

/** Orders the ways of a route end to end and returns the longest unbroken stretch. */
export function joinRoute(ways: Pt[][]): Pt[] {
  const stretches: Pt[][] = [];
  let line: Pt[] = [];
  ways.forEach((way, i) => {
    if (way.length < 2) return;
    const end = line.at(-1);
    let next = way;
    if (end && same(way.at(-1)!, end)) next = [...way].reverse();
    else if (!end || !same(way[0], end)) {
      // The first way of a stretch has no direction yet: let the following one decide.
      if (line.length && stretches.at(-1) === line && line.length === ways[i - 1]?.length && (same(line[0], way[0]) || same(line[0], way.at(-1)!))) {
        line.reverse();
        next = same(line.at(-1)!, way[0]) ? way : [...way].reverse();
      } else {
        stretches.push((line = [...way]));
        return;
      }
    }
    line.push(...next.slice(1));
  });
  const length = (l: Pt[]) => l.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
  return stretches.sort((a, b) => length(b) - length(a))[0] ?? [];
}

/** "12", "12.5 m", "40'" -> metres; undefined when it is not a usable number. */
export function metres(value?: string) {
  const match = value?.trim().match(/^(\d+(?:[.,]\d+)?)\s*(m|м|ft|')?$/i);
  if (!match) return undefined;
  const n = Number(match[1].replace(',', '.'));
  return match[2] === 'ft' || match[2] === "'" ? n * 0.3048 : n;
}

/** Drops points that change the line by less than `tolerance` metres; slow bends survive, unlike when neighbours are compared. */
export function simplify(line: Pt[], tolerance: number): Pt[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)!];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dz);
  let far = 0;
  let split = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [px, pz] = [line[i][0] - a[0], line[i][1] - a[1]];
    const off = length ? Math.abs(px * dz - pz * dx) / length : Math.hypot(px, pz);
    if (off > far) [far, split] = [off, i];
  }
  return far <= tolerance ? [a, b] : [...simplify(line.slice(0, split + 1), tolerance).slice(0, -1), ...simplify(line.slice(split), tolerance)];
}

/** One bit of "something is here" per 2.5 m of city, so trees stay off houses and roads. */
export class Occupancy {
  static STEP = 2.5;
  private x0: number;
  private z0: number;
  private cols: number;
  private rows: number;
  private data: Uint8Array;
  constructor([x0, z0]: Pt, [x1, z1]: Pt) {
    this.x0 = x0;
    this.z0 = z0;
    this.cols = Math.ceil((x1 - x0) / Occupancy.STEP);
    this.rows = Math.ceil((z1 - z0) / Occupancy.STEP);
    this.data = new Uint8Array(this.cols * this.rows);
  }
  private index(x: number, z: number) {
    const col = Math.floor((x - this.x0) / Occupancy.STEP);
    const row = Math.floor((z - this.z0) / Occupancy.STEP);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }
  /** Outside the city counts as taken. */
  taken(x: number, z: number) {
    const i = this.index(x, z);
    return i < 0 || this.data[i] === 1;
  }
  mark(x: number, z: number) {
    const i = this.index(x, z);
    if (i >= 0) this.data[i] = 1;
  }
  line(points: Pt[], halfWidth: number) {
    const step = Occupancy.STEP / 2;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const length = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= length; t += step) {
        const x = ax + ((bx - ax) * t) / (length || 1);
        const z = az + ((bz - az) * t) / (length || 1);
        for (let dx = -halfWidth; dx <= halfWidth; dx += step) for (let dz = -halfWidth; dz <= halfWidth; dz += step) this.mark(x + dx, z + dz);
      }
    }
  }
  fill(ring: Pt[]) {
    this.line([...ring, ring[0]], 0.5);
    let top = Infinity;
    let bottom = -Infinity;
    for (const p of ring) {
      top = Math.min(top, p[1]);
      bottom = Math.max(bottom, p[1]);
    }
    for (let z = top + 0.1; z < bottom; z += Occupancy.STEP / 2) {
      const cuts: number[] = [];
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i];
        const [bx, bz] = ring[j];
        if (az > z !== bz > z) cuts.push(ax + ((z - az) / (bz - az)) * (bx - ax));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i += 2) for (let x = cuts[i - 1]; x < cuts[i]; x += Occupancy.STEP) this.mark(x, z);
    }
  }
}
