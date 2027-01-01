/** One looks out of a window of a house: where the eyes are and where they look. Pure numbers: the site and the studio share it. */
export const FLOOR = 3.1;
/** Of somebody standing, metres. */
export const EYE = 1.6;
export const eyeHeight = (floor: number) => (floor - 1) * FLOOR + EYE;
/** How many storeys fit under so many metres of wall. */
export const storeys = (walls: number) => Math.max(1, Math.round((walls - 0.6) / FLOOR));

/** Inside an outline of x and z by turns. */
const inside = (p: number[], x: number, z: number) => {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
};

/** The walls of an outline, metres, each with the compass bearing it looks to: 0 is north, which is towards −z. */
export const walls = (p: number[]) =>
  Array.from({ length: p.length / 2 }, (_, i) => {
    const a = { x: p[i * 2], z: p[i * 2 + 1] }, j = (i * 2 + 2) % p.length, b = { x: p[j], z: p[j + 1] };
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    let [nx, nz] = long ? [(b.z - a.z) / long, (a.x - b.x) / long] : [0, -1];
    // Outlines run either way round: a step that lands inside was the wrong one.
    if (inside(p, (a.x + b.x) / 2 + nx * 0.1, (a.z + b.z) / 2 + nz * 0.1)) [nx, nz] = [-nx, -nz];
    return { a, b, long, nx, nz, out: ((Math.atan2(nx, -nz) * 180) / Math.PI + 360) % 360 };
  });

/**
 * The eyes of somebody at the window of the wall that looks to `side` (0, 90, 180 or 270), half a metre outside it, so the own house
 * is never in the way. Of several such walls the outermost long one. Buildings are often drawn over one another or wall to wall:
 * a place that `taken` says is inside a neighbour is no window, for from there its walls are not seen. Null when no wall looks that way.
 */
export function windowView(p: number[], floor: number, side: number, taken: (x: number, z: number, y: number) => boolean = () => false) {
  const turned = walls(p).filter(w => w.long >= 1.5 && ((w.out - side + 405) % 360) < 90);
  const reach = (w: (typeof turned)[number]) => ((w.a.x + w.b.x) * Math.sin((side * Math.PI) / 180) - (w.a.z + w.b.z) * Math.cos((side * Math.PI) / 180)) / 2 + w.long / 4;
  const y = eyeHeight(floor);
  for (const wall of turned.sort((a, b) => reach(b) - reach(a))) {
    // The middle of the wall first, then further along it.
    for (const share of [0.5, 0.25, 0.75, 0.1, 0.9]) {
      const eye = { x: wall.a.x + (wall.b.x - wall.a.x) * share + wall.nx * 0.5, y, z: wall.a.z + (wall.b.z - wall.a.z) * share + wall.nz * 0.5 };
      // Nothing right before the eyes either: nearer than this is not drawn, and one would look into the neighbour.
      if ([0, 1, 2, 3].some(out => taken(eye.x + wall.nx * out, eye.z + wall.nz * out, y))) continue;
      // Down into the street a little, but not into the grass from the ground floor.
      return { eye, to: { x: eye.x + wall.nx * 50, y: y - Math.min(6, y / 2), z: eye.z + wall.nz * 50 } };
    }
  }
  return null;
}
