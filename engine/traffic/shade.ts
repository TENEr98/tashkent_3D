// Where the ground is in the shade at a given moment: of houses and of trees, drawn into a grid of bits.
import { modelOf, plant } from '../ground/planting.ts';
import { type Cell, cellOrigin, type Points } from '../types.ts';
import type { Route, Walkways } from './route.ts';

/** Metres between the points of the grid, and points along the side of a tile. */
const STEP = 2;
const TILE = 256;
/** A low sun draws shadows without end: nobody walks so far in one. */
const LONGEST = 200;

type Ring = [x: number, z: number][];

export class Shade {
  private tiles = new Map<string, Uint8Array>();
  /** The sun is down: all is in the shade. */
  readonly night: boolean;

  /** `sun` points towards the sun: x east, y up, z south. */
  constructor(cells: [key: string, cell: Partial<Cell>][], [sx, sy, sz]: [number, number, number]) {
    this.night = sy <= 0;
    if (this.night) return;
    // Where on the ground the shadow of a point one metre up falls.
    const cast = (height: number): [number, number] => {
      const scale = Math.min(height / sy, LONGEST / (Math.hypot(sx, sz) || 1));
      return [-sx * scale, -sz * scale];
    };
    for (const [key, part] of cells) {
      const cell = { buildings: [], trees: [], roads: [], waterways: [], areas: [], ...part } as Partial<Cell> as Cell;
      const { buildings, trees } = cell;
      const [ox, oz] = cellOrigin(key);
      for (const { p, h } of buildings) {
        const [dx, dz] = cast(h / 10);
        const foot: Ring = Array.from({ length: p.length / 2 }, (_, i) => [ox + p[i * 2] / 10, oz + p[i * 2 + 1] / 10]);
        const roof: Ring = foot.map(([x, z]) => [x + dx, z + dz]);
        this.fill(foot);
        this.fill(roof);
        foot.forEach((a, i) => {
          const j = (i + 1) % foot.length;
          this.fill([a, foot[j], roof[j], roof[i]]);
        });
      }
      const { spots, looks } = plant(key, cell, trees, []);
      for (let i = 0; i < spots.length; i += 4) {
        const { height, radius, clear } = modelOf(looks[i + 1]);
        const [dx, dz] = cast(((height + clear) / 2) * spots[i + 3]);
        const [x, z, r] = [ox + spots[i] + dx, oz + spots[i + 1] + dz, radius * spots[i + 2]];
        this.fill(Array.from({ length: 8 }, (_, k) => [x + r * Math.cos((k * Math.PI) / 4), z + r * Math.sin((k * Math.PI) / 4)]));
      }
    }
  }

  private tile(i: number, j: number) {
    const key = `${Math.floor(i / TILE)}_${Math.floor(j / TILE)}`;
    return this.tiles.get(key) ?? this.tiles.set(key, new Uint8Array(TILE * TILE)).get(key)!;
  }

  private fill(ring: Ring) {
    let [top, bottom] = [Infinity, -Infinity];
    for (const [, z] of ring) [top, bottom] = [Math.min(top, z), Math.max(bottom, z)];
    for (let j = Math.ceil(top / STEP - 0.5); (j + 0.5) * STEP <= bottom; j++) {
      const z = (j + 0.5) * STEP;
      const cuts: number[] = [];
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[k];
        if (az > z !== bz > z) cuts.push(ax + ((z - az) / (bz - az)) * (bx - ax));
      }
      cuts.sort((a, b) => a - b);
      for (let c = 1; c < cuts.length; c += 2) {
        for (let i = Math.ceil(cuts[c - 1] / STEP - 0.5); (i + 0.5) * STEP <= cuts[c]; i++) {
          this.tile(i, j)[(((j % TILE) + TILE) % TILE) * TILE + (((i % TILE) + TILE) % TILE)] = 1;
        }
      }
    }
  }

  dark(x: number, z: number) {
    if (this.night) return true;
    const [i, j] = [Math.floor(x / STEP), Math.floor(z / STEP)];
    return this.tiles.get(`${Math.floor(i / TILE)}_${Math.floor(j / TILE)}`)?.[(((j % TILE) + TILE) % TILE) * TILE + (((i % TILE) + TILE) % TILE)] === 1;
  }

  /** The share of a way that is in the shade; `points` are x and z in turn, metres. */
  share(points: Points) {
    let [all, dark] = [0, 0];
    for (let i = 2; i < points.length; i += 2) {
      const [ax, az, bx, bz] = [points[i - 2], points[i - 1], points[i], points[i + 1]];
      const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP));
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps;
        all += Math.hypot(bx - ax, bz - az) / steps;
        if (this.dark(ax + (bx - ax) * t, az + (bz - az) * t)) dark += Math.hypot(bx - ax, bz - az) / steps;
      }
    }
    return all ? dark / all : 0;
  }

  /** The share of the sun on a piece of path as walk.json keeps it, asked once for each. */
  sunOn() {
    const known = new Map<number, number>();
    return (p: Points, edge: number) => {
      let sunny = known.get(edge);
      if (sunny === undefined) known.set(edge, (sunny = 1 - this.share(p.map(v => v / 10))));
      return sunny;
    };
  }
}

/** So much longer than the ordinary way the way in the shade may be. */
const DETOUR = 1.3;

/** The ordinary way on foot and the way that keeps to the shade, each with its share of shade. */
export function shadedWay(ways: Walkways, shade: Shade, from: { x: number; z: number }, to: { x: number; z: number }) {
  const short = ways.find(from, to, 'feet');
  if (!short) return null;
  const measured = (route: Route) => ({ ...route, shade: shade.share(route.points) });
  const plain = measured(short);
  const sunny = shade.sunOn();
  // The dearer the sun, the longer the way: the dearest that is not too long is taken.
  for (const weight of shade.night ? [] : [8, 4, 2, 1, 0.5]) {
    const route = ways.find(from, to, 'feet', (p, edge) => 1 + weight * sunny(p, edge))!;
    if (route.length > short.length * DETOUR) continue;
    const cool = measured(route);
    if (cool.shade > plain.shade) return { short: plain, cool };
  }
  return { short: plain, cool: plain };
}
