/** One entry of districts.json: `p` are the outer rings in metres of the city. */
export interface District {
  id: string;
  name: string;
  uz: string;
  p: [x: number, z: number][][];
}

export function districtOf(districts: District[], x: number, z: number): District | null {
  return districts.find(({ p }) => {
    let hit = false;
    for (const ring of p) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
    }
    return hit;
  }) ?? null;
}

export interface Here { district: string; uz: string; quarter?: string }

const STAY = 2;
const PAUSE = 10;
/** A place left less than this ago is not announced again: otherwise walking along a border would flash both names in turn. */
const FORGET = 60;

/** Remembers where the visitor has been and says when a new place is due on the screen. `now` in seconds. */
export class Whereabouts {
  private districts: District[];
  private quarters: [string, string, number, number][];
  /** Announced places and when the visitor was last there. */
  private seen = new Map<string, number>();
  private key = '';
  private since = 0;
  private asked = 0;
  private said = -PAUSE;

  constructor(districts: District[], quarters: [string, string, number, number][]) {
    this.districts = districts;
    this.quarters = quarters;
  }

  /** The place, once, when the visitor has been in it for two seconds in a row; else null. */
  at(x: number, z: number, now: number): Here | null {
    // A break in the calls (a tour, a high flight) breaks the stay too.
    const gap = now - this.asked > 3;
    this.asked = now;
    const district = districtOf(this.districts, x, z);
    if (!district) {
      this.key = '';
      return null;
    }
    let quarter: string | undefined;
    let best = 500;
    for (const [name, , qx, qz] of this.quarters) {
      const d = Math.hypot(qx - x, qz - z);
      if (d < best) [best, quarter] = [d, name];
    }
    const key = quarter ? `${district.id}|${quarter}` : district.id;
    const known = now - (this.seen.get(key) ?? -Infinity) < FORGET;
    if (known) for (const k of [key, district.id]) this.seen.set(k, now);
    if (gap || key !== this.key) [this.key, this.since] = [key, now];
    if (known || now - this.since < STAY || now - this.said < PAUSE) return null;
    this.said = now;
    for (const k of [key, district.id]) this.seen.set(k, now);
    return { district: district.name, uz: district.uz, quarter };
  }
}
