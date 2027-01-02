import type { Street } from '../../../../../engine/ground/names.ts';

/** As in map-worker.ts, which this cannot load: it would start the worker here. */
const SIDE: typeof import('./map-worker.ts').SIDE = 512;
/** Pieces kept, a megabyte each. */
const KEPT = 48;
const [LOWEST, HIGHEST] = [-6, 1];

/** What a map shows: the place in metres that lies at `ax`, `ay` points of the picture, points for a metre, and how far it is turned, radians. */
export interface Look { x: number; z: number; scale: number; turn: number; ax: number; ay: number; width: number; height: number }

/** Where a place of the city is in the picture, and back. */
export function project({ x, z, scale, turn, ax, ay }: Look, px: number, pz: number): [number, number] {
  const [dx, dz, c, s] = [(px - x) * scale, (pz - z) * scale, Math.cos(turn), Math.sin(turn)];
  return [ax + dx * c - dz * s, ay + dx * s + dz * c];
}
export function unproject({ x, z, scale, turn, ax, ay }: Look, sx: number, sy: number): [number, number] {
  const [dx, dy, c, s] = [(sx - ax) / scale, (sy - ay) / scale, Math.cos(turn), Math.sin(turn)];
  return [x + dx * c + dy * s, z - dx * s + dy * c];
}
/** The corner in the north-west and the one in the south-east of all that is seen. */
export function seen(look: Look): [x0: number, z0: number, x1: number, z1: number] {
  const corners = [[0, 0], [look.width, 0], [0, look.height], [look.width, look.height]].map(([x, y]) => unproject(look, x, y));
  const [xs, zs] = [corners.map(c => c[0]), corners.map(c => c[1])];
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** The ground of the map, painted piece by piece in a thread of its own and kept. */
export class Tiles {
  private worker = new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module' });
  private kept = new Map<string, ImageBitmap | null>();
  /** Grows with every piece that has come: a picture drawn before is out of date. */
  version = 0;
  constructor(onReady: () => void = () => {}) {
    this.worker.postMessage({ base: new URL(import.meta.env.BASE_URL, location.href).href });
    this.worker.onmessage = ({ data: { id, image, error } }) => {
      if (error) {
        console.error(`map ${id}: ${error}`);
        // Asked for again soon, also when nobody moves the map.
        setTimeout(() => {
          this.kept.delete(id);
          this.version++;
        }, 3000);
        return;
      }
      this.kept.set(id, image);
      this.version++;
      onReady();
    };
    this.worker.onerror = e => console.error('no map', e.message);
  }

  draw(c: CanvasRenderingContext2D, look: Look, sharp: number) {
    const level = Math.max(LOWEST, Math.min(HIGHEST, Math.round(Math.log2(look.scale * sharp)))), side = SIDE / 2 ** level;
    const [x0, z0, x1, z1] = seen(look).map(v => Math.floor(v / side));
    c.save();
    c.translate(look.ax, look.ay);
    c.rotate(look.turn);
    c.scale(look.scale, look.scale);
    c.translate(-look.x, -look.z);
    // A hair larger, or light would shine through the seams.
    const hair = 0.5 / look.scale;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const id = `${level}/${i}/${j}`, image = this.kept.get(id);
      if (image) {
        this.kept.delete(id);
        this.kept.set(id, image);
        c.drawImage(image, i * side, j * side, side + hair, side + hair);
        continue;
      }
      if (image === undefined) {
        this.kept.set(id, null);
        this.worker.postMessage({ id, at: [level, i, j] });
      }
      // Until it comes, the same place from higher up.
      for (let up = 1; level - up >= LOWEST; up++) {
        const n = 2 ** up, [a, b] = [Math.floor(i / n), Math.floor(j / n)], coarse = this.kept.get(`${level - up}/${a}/${b}`);
        if (!coarse) continue;
        c.drawImage(coarse, ((i - a * n) * SIDE) / n, ((j - b * n) * SIDE) / n, SIDE / n, SIDE / n, i * side, j * side, side + hair, side + hair);
        break;
      }
    }
    c.restore();
    for (const [id, image] of this.kept) {
      if (this.kept.size <= KEPT) break;
      if (!image) continue;
      image.close();
      this.kept.delete(id);
    }
  }
  close() {
    this.worker.terminate();
    for (const image of this.kept.values()) image?.close();
    this.kept.clear();
  }
}

/** Keeps words on a map from lying on one another. */
export class Room {
  private taken = new Set<number>();
  private cells(x: number, y: number, width: number, height: number, turn: number) {
    const [c, s, found] = [Math.cos(turn), Math.sin(turn), new Set<number>()];
    for (let a = -width / 2; a <= width / 2; a += 6) for (const b of [-height / 2, 0, height / 2]) found.add(Math.floor((x + a * c - b * s) / 8) * 4096 + Math.floor((y + a * s + b * c) / 8));
    return found;
  }
  /** Takes the place when it is free. */
  take(x: number, y: number, width: number, height: number, turn = 0) {
    const cells = this.cells(x, y, width, height, turn);
    for (const cell of cells) if (this.taken.has(cell)) return false;
    for (const cell of cells) this.taken.add(cell);
    return true;
  }
}

/** Metres from the beginning of a street to each of its points. */
const walked = new WeakMap<Street, number[]>();
function lengths(street: Street) {
  let found = walked.get(street);
  if (!found) {
    const { p } = street;
    found = [0];
    for (let i = 2; i < p.length; i += 2) found.push(found.at(-1)! + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    walked.set(street, found);
  }
  return found;
}
/** Points of the screen between two words of one street. */
const APART = 420;

/**
 * Places for the name of a street, `width` points long, with the slope of the street there. They belong to the street and not to the
 * picture, or the words would swim along the roads when the map is moved.
 */
export function along(street: Street, look: Look, width: number): { x: number; y: number; turn: number }[] {
  const { p } = street, far = lengths(street), total = far.at(-1)!, half = (width * 1.05) / look.scale / 2;
  if (total < half * 2) return [];
  const at = (s: number) => {
    let i = 1;
    while (i < far.length - 1 && far[i] < s) i++;
    const t = (s - far[i - 1]) / (far[i] - far[i - 1] || 1), k = i * 2;
    return project(look, p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t);
  };
  const every = APART / 2 ** Math.round(Math.log2(look.scale)), places = [];
  for (let k = -Math.floor((total / 2 - half) / every); total / 2 + k * every <= total - half; k++) {
    const s = total / 2 + k * every, [x, y] = at(s);
    if (x < 0 || y < 0 || x > look.width || y > look.height) continue;
    const [ax, ay] = at(s - half), [bx, by] = at(s + half);
    // Round a corner a word cannot go.
    if (Math.hypot(bx - ax, by - ay) < half * 2 * look.scale * 0.985) continue;
    let turn = Math.atan2(by - ay, bx - ax);
    if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
    places.push({ x, y, turn });
  }
  return places;
}
