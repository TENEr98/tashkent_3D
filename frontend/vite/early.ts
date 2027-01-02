import { CELL } from '../../engine/types.ts';
import { SIDE } from '../../engine/ground/regions.ts';

// The page itself asks for what the city will need first: its scripts and the part of the map one is going to look at. Without this the map is asked
// for only after the scripts have come and have been read, which on a phone is a second later.

/** How far around the place looked at, metres: as far as the scene waits for before it lets one look around, see FIRST there. */
const AROUND = 2000;

/** A plain script for the head of the page. `files` are the scripts of the city, `regions` the names of the pieces of the map. */
export const early = (base: string, files: string[], regions: string[]) => `(function () {
  if (/[?&](embed|models)/.test(location.search)) return;
  var ask = function (rel, href, as) {
    var link = document.createElement('link');
    link.rel = rel; link.href = ${JSON.stringify(base)} + href; link.crossOrigin = 'anonymous';
    if (as) link.as = as;
    document.head.appendChild(link);
  };
  ${JSON.stringify(files)}.forEach(function (file) { ask('modulepreload', file); });
  // The address ends with the place: x, z and where one stands. One that names a site or a teahouse is understood later.
  var at = location.hash ? location.hash.slice(1).split(',').map(Number) : [0, 0], long = ${SIDE * CELL};
  if (at.length < 2 || at[0] !== at[0] || at[1] !== at[1]) return;
  ask('preload', 'city/index.json', 'fetch');
  ${JSON.stringify(regions)}.forEach(function (name) {
    var corner = name.split('_'), x = corner[0] * long, z = corner[1] * long;
    var dx = Math.max(x - at[0], 0, at[0] - x - long), dz = Math.max(z - at[1], 0, at[1] - z - long);
    if (Math.sqrt(dx * dx + dz * dz) < ${AROUND}) ask('preload', 'city/far/' + name + '.json', 'fetch');
  });
})();`;
