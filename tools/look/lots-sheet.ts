// Six kinds of wall and eight gates, 8 m each, and a street of four yards from both sides, for a picture. Not part of the site.
import { finish } from '../../engine/ground/kit.ts';
import { lotsGeometry, type Lot } from '../../engine/ground/lots.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

type Gate = Lot['gate'];
const gate = (look: number, more: Partial<Gate> = {}): Gate => ({ at: 3.6, width: 3, height: 2.6, look, roof: false, vine: false, bench: false, number: 12 + look, ...more });
/** 8 m of wall with the road towards +z. */
const lot = (look: number, g: Gate, h = 2.4, tint = 0.1): Lot => ({ ax: 4, az: 0, bx: -4, bz: 0, h, look, tint, gate: g });

const walls = ['clay', 'white', 'brick', 'slab', 'sheet', 'stone'];
const extras: Partial<Gate>[] = [{ roof: true }, { bench: true }, { vine: true }, {}, { roof: true, bench: true }, { vine: true }, { roof: true }, { bench: true }];

/** Two rows of two yards across a street along x. */
const street = (turned: boolean) => {
  const yard = (x: number, z: number, look: number, g: Gate, h: number, tint: number): Lot =>
    z < 0 ? { ax: x + 7, az: z, bx: x - 7, bz: z, h, look, tint, gate: g } : { ax: x - 7, az: z, bx: x + 7, bz: z, h, look, tint, gate: g };
  const g = finish(lotsGeometry([
    yard(-7, -4, 0, gate(2, { at: 8, vine: true, bench: true, number: 1 }), 2.4, 0.1),
    yard(7, -4, 2, gate(5, { at: 6, roof: true, number: 3 }), 2.2, 0.5),
    yard(-7, 4, 3, gate(7, { at: 7, roof: true, bench: true, number: 2 }), 2.1, 0.8),
    yard(7, 4, 1, gate(0, { at: 6, bench: true, number: 4 }), 2.6, 0.5),
  ]));
  return turned ? g.rotateY(Math.PI) : g;
};

export const sheet = {
  ...Object.fromEntries(walls.map((name, look) => [name, () => finish(lotsGeometry([lot(look, gate(0, { width: 0 }), 2.4)]))])),
  ...Object.fromEntries(extras.map((more, look) => [`gate ${look}`, () => finish(lotsGeometry([lot([1, 2, 3, 0, 5, 1, 4, 2][look], gate(look, more), 2.3, 0.5)]))])),
  'street A': () => street(false),
  'street B': () => street(true),
};
