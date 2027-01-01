// The ten entrances, each on 6 x 3 m of wall, for a picture of them side by side. Not part of the site.
import { BoxGeometry, BufferAttribute, Color } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { doorway, type House, kindOf, type Slab } from '../../engine/ground/doorways.ts';

const HOUSES: Omit<House, 'hash'>[] = [{ floors: 2 }, { floors: 4 }, { floors: 4 }, { floors: 5 }, { floors: 5 }, { floors: 9 }, { floors: 9 }, { floors: 5 }, { floors: 9, year: 2010 }, { floors: 9, year: 2016 }];

/** The wall faces +z, so whoever looks at it has `at` growing to the left. */
function box({ at, y, w, h, depth, from = 0, css }: Slab) {
  const g = new BoxGeometry(w, h, depth).translate(-at, y + h / 2, from + depth / 2).toNonIndexed();
  const c = new Color(css);
  const colours = new Float32Array(g.getAttribute('position').count * 3);
  for (let i = 0; i < colours.length; i += 3) colours.set([c.r, c.g, c.b], i);
  g.deleteAttribute('uv');
  return g.setAttribute('color', new BufferAttribute(colours, 3));
}

export const sheet = Object.fromEntries(HOUSES.map((house, i) => [String(i + 1), () => {
  let hash = 0;
  while (kindOf({ ...house, hash }) !== i + 1) hash++;
  const wall: Slab = { at: 0, y: 0, w: 6, h: 3, depth: 0.1, from: -0.1, css: '#d8cbb0' };
  return mergeGeometries([wall, ...doorway({ ...house, hash }, i + 1)].map(box))!;
}]));
