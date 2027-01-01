/** street-names.json: `names` are [Russian, Uzbek], either may be empty; a line is [its name, rank, x, z, then steps dx, dz], metres. */
export interface NamedStreets { names: [ru: string, uz: string][]; lines: number[][] }
/** Rank 0 is only for those on foot, 1 a lane between houses, 2 a street, 3 an avenue. */
export interface Street { ru: string; uz: string; rank: number; p: number[] }

/** How far from its middle line one is still on a street, metres, by rank. */
const REACH = [6, 7, 12, 17];
const SQUARE = 250;
/** Somebody who drives this much askew, radians, crosses a street and is not on it. */
const ALONG = 0.6;
/** Seconds one has to be on a street before it counts, and how long it is remembered where the map has no name. */
const [SURE, KEEP] = [0.6, 4];

/** Knows on which street somebody is, and when they have turned into another. */
export class StreetNames {
  readonly streets: Street[];
  private squares = new Map<string, [street: Street, at: number][]>();
  private next: Street | null = null;
  private since = 0;
  private last = 0;
  /** The street the visitor is on. */
  on: Street | null = null;

  constructor({ names, lines }: NamedStreets) {
    this.streets = lines.map(([name, rank, ...p]) => {
      for (let i = 2; i < p.length; i++) p[i] += p[i - 2];
      return { ru: names[name][0], uz: names[name][1], rank, p };
    });
    for (const street of this.streets) for (let i = 2; i < street.p.length; i += 2) {
      const [x0, z0, x1, z1] = street.p.slice(i - 2, i + 2), reach = REACH[street.rank];
      const range = (a: number, b: number) => [Math.floor((Math.min(a, b) - reach) / SQUARE), Math.floor((Math.max(a, b) + reach) / SQUARE)];
      const [[ax, bx], [az, bz]] = [range(x0, x1), range(z0, z1)];
      for (let x = ax; x <= bx; x++) for (let z = az; z <= bz; z++) {
        const key = `${x}_${z}`;
        this.squares.get(key)?.push([street, i]) ?? this.squares.set(key, [[street, i]]);
      }
    }
  }

  /** The street at a point. `heading`: of a car, whose street runs the way it drives; on foot one may look anywhere. */
  at(x: number, z: number, heading?: number): Street | null {
    let [best, least]: [Street | null, number] = [null, 1];
    for (const [street, i] of this.squares.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`) ?? []) {
      if (heading !== undefined && !street.rank) continue;
      const [x0, z0] = [street.p[i - 2], street.p[i - 1]], [dx, dz] = [street.p[i] - x0, street.p[i + 1] - z0], square = dx * dx + dz * dz;
      if (!square || (heading !== undefined && Math.abs(Math.sin(heading - Math.atan2(dz, dx))) > Math.sin(ALONG))) continue;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / square));
      const away = Math.hypot(x0 + dx * t - x, z0 + dz * t - z) / REACH[street.rank];
      if (away < least) [best, least] = [street, away];
    }
    return best;
  }

  /** Call it a few times a second. True once, when the visitor has come to a street of another name. `now` in seconds. */
  follow(x: number, z: number, now: number, heading?: number): boolean {
    const found = this.at(x, z, heading);
    const same = (a: Street | null, b: Street | null) => a?.ru === b?.ru && a?.uz === b?.uz;
    if (now - this.last > 3) this.on = null;
    this.last = now;
    if (!same(found, this.next)) [this.next, this.since] = [found, now];
    if (same(found, this.on)) return false;
    if (now - this.since < (found ? SURE : KEEP)) return false;
    this.on = found;
    return !!found;
  }
}
