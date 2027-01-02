import { CELL, cellOrigin } from '../types.ts';

/** Squares that could come within reach anywhere in the target's current cell, in file order. */
export class CellWindow {
  readonly cells: string[];
  private centres = new Map<string, { x: number; z: number }>();
  private candidates: string[] = [];
  private left = NaN;
  private top = NaN;
  private radius = NaN;

  constructor(cells: string[]) {
    this.cells = cells;
    for (const key of cells) this.centre(key);
  }

  /** The overview can include keys that have no detail file. */
  private centre(key: string) {
    let centre = this.centres.get(key);
    if (!centre) {
      const [x, z] = cellOrigin(key);
      centre = { x: x + CELL / 2, z: z + CELL / 2 };
      this.centres.set(key, centre);
    }
    return centre;
  }

  distance(key: string, target: { x: number; z: number }) {
    const centre = this.centre(key), dx = centre.x - target.x, dz = centre.z - target.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  /** The caller still tests the exact distance every frame, including moves within a cell. */
  around({ x, z }: { x: number; z: number }, radius: number) {
    const left = Math.floor(x / CELL) * CELL, top = Math.floor(z / CELL) * CELL;
    if (left !== this.left || top !== this.top || radius !== this.radius) {
      this.left = left;
      this.top = top;
      this.radius = radius;
      this.candidates = this.cells.filter(key => {
        const c = this.centre(key);
        return c.x >= left - radius && c.x <= left + CELL + radius && c.z >= top - radius && c.z <= top + CELL + radius;
      });
    }
    return this.candidates;
  }
}
