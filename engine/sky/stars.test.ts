import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { type Catalogue, equatorial, planets, skyMatrix, starlight, Stars } from './stars.ts';
import { moonVector } from './sun.ts';
import { open } from '../city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

const catalogue: Catalogue = JSON.parse(readFileSync(new URL('../../frontend/public/sky/stars.json', import.meta.url), 'utf8'));
const towards = (azimuth: number, height: number) => {
  const [a, h] = [(azimuth * Math.PI) / 180, (height * Math.PI) / 180];
  return new THREE.Vector3(Math.cos(h) * Math.sin(a), Math.sin(h), -Math.cos(h) * Math.cos(a));
};
const apart = (a: THREE.Vector3, b: THREE.Vector3) => (a.angleTo(b) * 180) / Math.PI;

// Azimuth from north through east and height, degrees, without refraction, seen from 69.28 E 41.31 N.
// Moon (with lit share) and planets: JPL Horizons, https://ssd.jpl.nasa.gov/api/horizons.api, observer table, quantities 4 and 10.
// Stars: J2000 places from their English Wikipedia articles, precessed by the spherical formulas of Meeus, chapter 21,
// with the local sidereal time of Horizons (quantity 7). Horizons itself does not give stars.
const STARS = { Sirius: [101.28715, -16.71612], Vega: [279.23473, 38.78369], Capella: [79.17233, 45.99799], Arcturus: [213.91542, 19.18222], Betelgeuse: [88.79294, 7.40706] };
const NIGHTS = [
  {
    date: '2026-12-31', hour: 21, moon: [53.31, -49.99], lit: 0.4068,
    stars: { Sirius: [128.58, 14.51], Vega: [323.26, 2.19], Capella: [67.54, 67.73], Arcturus: [16.24, -28.02], Betelgeuse: [122.62, 41.11] },
    planets: [[275.06, -44.95], [355.02, -63.9], [66.2, -9.58], [73.51, 1.86], [233.32, 35.51]],
  },
  {
    date: '2027-01-15', hour: 21, moon: [247.42, 41.41], lit: 0.4753,
    stars: { Sirius: [140.99, 22.4], Vega: [333.18, -3.67], Capella: [61.96, 77.86], Arcturus: [30.96, -23.56], Betelgeuse: [139.83, 49.48] },
    planets: [[270.66, -34.05], [351.51, -67.11], [75.62, 0.7], [83.38, 13.89], [246.16, 26.61]],
  },
  {
    date: '2027-03-18', hour: 20, moon: [136.98, 62.45], lit: 0.8177,
    stars: { Sirius: [189.7, 31.39], Vega: [8.48, -9.28], Capella: [292.45, 67.55], Arcturus: [66.63, 2.51], Betelgeuse: [214.74, 51.28] },
    planets: [[295.43, -43.1], [303.07, -51.11], [117.07, 51.5], [124.29, 53.83], [276.5, -1.47]],
  },
];

test('the moon, five bright stars of the catalogue and the planets stand within a degree of the reference', () => {
  const { stars } = catalogue;
  const all = Array.from({ length: stars.length / 4 }, (_, i) => new THREE.Vector3(...equatorial(stars[i * 4] / 100, stars[i * 4 + 1] / 100)));
  for (const night of NIGHTS) {
    const sky = skyMatrix(night.date, night.hour);
    const moon = moonVector(night.date, night.hour);
    assert.ok(apart(new THREE.Vector3(...moon.to), towards(night.moon[0], night.moon[1])) < 1, `moon ${night.date}`);
    assert.ok(Math.abs(moon.lit - night.lit) < 0.02, `phase ${night.date}: ${moon.lit}`);
    for (const [name, [ra, dec]] of Object.entries(STARS)) {
      const at = new THREE.Vector3(...equatorial(ra, dec));
      const found = all.find(s => apart(s, at) < 0.1);
      assert.ok(found, `${name} is in the catalogue`);
      const [azimuth, height] = night.stars[name as keyof typeof STARS];
      const off = apart(found.clone().applyMatrix4(sky), towards(azimuth, height));
      assert.ok(off < 1, `${name} ${night.date}: ${off}`);
    }
    planets(night.date, night.hour).forEach((planet, i) => {
      const off = apart(planet.to.applyMatrix4(sky), towards(night.planets[i][0], night.planets[i][1]));
      assert.ok(off < 1, `${planet.name} ${night.date}: ${off}`);
    });
  }
});

test('no stars by day or under heavy cloud, and they come gradually', () => {
  assert.equal(starlight(0.3, 0), 0);
  assert.equal(starlight(-0.5, 81), 0);
  assert.ok(starlight(-0.1, 0) > 0 && starlight(-0.1, 0) < 1);
  assert.equal(starlight(-0.5, 80), 1);
});

test('every figure joins stars that are in the file', () => {
  for (const { name, lines } of catalogue.figures) assert.ok(lines.length % 2 === 0 && lines.every(i => i >= 0 && i < catalogue.stars.length / 4), name);
});

test('the planets move on another night, so the sky says that its numbers change', () => {
  // A city run from outside lets go of all numbers that are never going to change, see CityScene.lighten.
  const sky = new Stars({ value: 0 }, () => {}) as unknown as { build(c: Catalogue): void; points: THREE.Points };
  sky.build({ stars: catalogue.stars, figures: [] });
  for (const numbers of Object.values(sky.points.geometry.attributes)) assert.equal((numbers as THREE.BufferAttribute).usage, THREE.DynamicDrawUsage);
});
