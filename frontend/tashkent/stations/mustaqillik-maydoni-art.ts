import { foliage, type Pen, relief } from '../../../engine/metro/relief.ts';

// The ceiling of Mustaqillik Maydoni, one bay of it: x from -3 to 3 about a pair of columns, z from the middle of the hall to the wall.
// Bundles of ribs run round every dome and every bowl, and between them lies carved ganch. The drawing of the carving is our own.
export const SPAN = { x: 6, z: 8.5 };
type Place = [x: number, z: number];

/** Round the bowl on a column, round the dome in the middle between two columns, round the cups over the track. */
const BOWL: Place[] = [[-1.24, 2.95], [-0.98, 1.95], [0, 1.64], [0.98, 1.95], [1.24, 2.95], [1.06, 3.86], [0.5, 4.1], [-0.5, 4.1], [-1.06, 3.86]];
const DOME: Place[] = [[0.17, 0], [1.16, 2.42], [4.84, 2.42], [5.83, 0], [4.84, -2.42], [1.16, -2.42]];
const cup = (x: number): Place[] => [[x, 4.3], [x + 0.58, 4.63], [x + 0.58, 5.31], [x, 5.64], [x - 0.58, 5.31], [x - 0.58, 4.63]];

function plan(c: Pen, wide: number, high: number) {
  const s = wide / SPAN.x, at = ([x, z]: Place): Place => [(x + SPAN.x / 2) * s, z * s], grey = (v: number) => `rgb(${[v, v, v].map(k => Math.round(k * 255)).join()})`;
  const path = (places: Place[], open = false) => { c.beginPath(); places.map(at).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (!open) c.closePath(); };
  /** Everything again one bay further on, so that the drawing goes on without a seam. */
  const thrice = (draw: () => void) => { for (const k of [-1, 0, 1]) { c.save(); c.translate(k * wide, 0); draw(); c.restore(); } };
  c.fillStyle = grey(0.42);
  c.fillRect(0, 0, wide, high);
  c.lineJoin = 'miter';
  c.miterLimit = 6;
  /** Ribs along a line, `many` to each side of it; `inside`: what they may cover. */
  const ribs = (places: Place[], many: number, pitch = 0.062, open = false) => {
    for (let k = many; k > 0; k--) {
      for (const [w, v] of [[k * 2 * pitch, 0.06], [k * 2 * pitch - pitch * 0.62, 0.86]] as const) { path(places, open); c.lineWidth = w * s; c.strokeStyle = grey(v); c.stroke(); }
    }
  };
  let seed = 0;
  /** Carving within an outline: a deep ground, leaves that wind over it, a rim. */
  const carved = (places: Place[]) => {
    path(places);
    c.fillStyle = grey(0.06);
    c.fill();
    c.save();
    c.clip();
    const xs = places.map(p => p[0]), zs = places.map(p => p[1]), [low, high] = [at([Math.min(...xs), Math.min(...zs)]), at([Math.max(...xs), Math.max(...zs)])];
    // Every third time the same, where the next bay begins.
    foliage(c, [...low, ...high], 0.21 * s, 1 + (seed++ % 9));
    c.restore();
    path(places);
    c.lineWidth = 0.045 * s;
    c.strokeStyle = grey(0.62);
    c.stroke();
  };
  thrice(() => {
    // Over the track, from the cups to the wall: long hexagons with carving, ribs about them, narrow carved strips between.
    for (const x of [-2, 0, 2]) { const long: Place[] = [[x, 5.95], [x + 0.3, 6.25], [x + 0.3, 7.75], [x, 8.05], [x - 0.3, 7.75], [x - 0.3, 6.25]]; ribs(long, 4, 0.06); path(long); c.fillStyle = grey(0.42); c.fill(); carved(long.map(([a, b]): Place => [x + (a - x) * 0.72, 7 + (b - 7) * 0.84])); }
    for (const x of [-1, 1, 3]) carved([[x, 6.02], [x + 0.26, 6.5], [x + 0.17, 8.1], [x - 0.17, 8.1], [x - 0.26, 6.5]]);
    for (const x of [-1, 1, 3]) { ribs(cup(x), 4, 0.06); path(cup(x)); c.fillStyle = grey(0.42); c.fill(); }
    // Between two bowls of a row: ribs along the hall, each pair of them joined in a point at both ends, one within another.
    const field = (k: number): Place[] => { const a = 0.545 - k * 0.109; return [[1.98 - a, 2.97], [1.98, 2.97 - a], [4.02, 2.97 - a], [4.02 + a, 2.97], [4.02, 2.97 + a], [1.98, 2.97 + a]]; };
    path(field(0)); c.fillStyle = grey(0.06); c.fill();
    for (let k = 0; k < 5; k++) { path(field(k + 0.4)); c.lineWidth = 0.072 * s; c.strokeStyle = grey(0.86); c.stroke(); }
    carved([[1.62, 3.66], [4.38, 3.66], [4.7, 3.9], [4.38, 4.1], [1.62, 4.1], [1.3, 3.9]]);
    // The ribs round a dome go as far as the axis of the columns; there they meet those of the next dome.
    c.save(); path([[-0.01, -0.4], [6.01, -0.4], [6.01, 3], [-0.01, 3]]); c.clip();
    ribs(DOME, 5);
    path(DOME); c.fillStyle = grey(0.5); c.fill();
    c.restore();
    carved([[-0.46, 1.33], [0, 1.18], [0.46, 1.33], [0.12, 0.62], [0, 0.86], [-0.12, 0.62]]);
  });
  thrice(() => {
    ribs(BOWL, 4);
    path(BOWL); c.fillStyle = grey(0.5); c.fill();
    // The knot where they meet: a long rhomb that lies over them, a small one within.
    for (const [q, w, v] of [[0.52, 0.11, 0.2], [0.52, 0.07, 0.95], [0.22, 0.05, 0.86]]) { path([[-q * 0.24, 0], [0, q], [q * 0.24, 0], [0, -q]]); c.lineWidth = w * s; c.strokeStyle = grey(v); c.stroke(); }
  });
}
export const ceiling = () => relief(plan, [1024, 1451], { depth: 0.075, span: SPAN.x, soft: 1 });
