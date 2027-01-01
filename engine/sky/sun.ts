import { city } from '../city.ts';

const RAD = Math.PI / 180;

/** Unit vector towards the sun: x east, y up, z south. `hour` is what the clocks of the city show. */
export function sunVector(date: string, hour: number): [number, number, number] {
  const day = (Date.parse(`${date}T00:00:00Z`) - Date.UTC(Number(date.slice(0, 4)), 0, 1)) / 86_400_000 + 1;
  const b = (2 * Math.PI * (day - 81)) / 365;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const lat = city.at.lat * RAD;
  const solar = hour + (city.at.lon - city.at.zone * 15) / 15 + equationOfTime / 60;
  const h = ((solar - 12) * Math.PI) / 12;
  const declination = 0.40928 * Math.sin(b);
  return [
    -Math.cos(declination) * Math.sin(h),
    Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(h),
    Math.sin(lat) * Math.cos(declination) * Math.cos(h) - Math.cos(lat) * Math.sin(declination),
  ];
}

/** Julian centuries since J2000 of a clock time of the city. */
export const centuries = (date: string, hour: number) => ((Date.parse(`${date}T00:00:00Z`) - Date.UTC(2000, 0, 1, 12)) / 86_400_000 + (hour - city.at.zone) / 24) / 36525;

/** Local sidereal time in radians. */
const sidereal = (t: number) => (280.46061837 + 360.98564736629 * 36525 * t + city.at.lon) * RAD;

/** Rows that turn an equatorial vector of the date (x to the equinox, z to the pole) into x east, y up, z south. */
export function horizonRows(date: string, hour: number): [number, number, number][] {
  const lst = sidereal(centuries(date, hour));
  const [c, s, lat] = [Math.cos(lst), Math.sin(lst), city.at.lat * RAD];
  return [[-s, c, 0], [Math.cos(lat) * c, Math.cos(lat) * s, Math.sin(lat)], [Math.sin(lat) * c, Math.sin(lat) * s, -Math.cos(lat)]];
}

// Main terms of Meeus, "Astronomical Algorithms", chapter 47: multiples of D, M, M', F, then millionths of a degree and metres.
const ALONG = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321],
];
const ACROSS = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
];

/** Unit vector towards the moon as seen from the city, and the lit share of its disc. Good to a fraction of a degree. */
export function moonVector(date: string, hour: number): { to: [number, number, number]; lit: number } {
  const t = centuries(date, hour);
  const mean = 218.3164477 + 481267.88123421 * t;
  const args = [297.8501921 + 445267.1114034 * t, 357.5291092 + 35999.0502909 * t, 134.9633964 + 477198.8675055 * t, 93.272095 + 483202.0175233 * t];
  const angle = (row: number[]) => args.reduce((sum, a, i) => sum + a * row[i], 0) * RAD;
  let [along, across, far] = [0, 0, 385000.56];
  for (const row of ALONG) {
    along += row[4] * 1e-6 * Math.sin(angle(row));
    far += row[5] * 1e-3 * Math.cos(angle(row));
  }
  for (const row of ACROSS) across += row[4] * 1e-6 * Math.sin(angle(row));
  const [l, b, e] = [(mean + along) * RAD, across * RAD, (23.4393 - 0.013 * t) * RAD];
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(e) * Math.cos(b) * Math.sin(l) - Math.sin(e) * Math.sin(b);
  const z = Math.sin(e) * Math.cos(b) * Math.sin(l) + Math.cos(e) * Math.sin(b);
  // Parallax: the moon is only 60 Earth radii away, so from the ground it stands up to 1 degree off.
  const radii = far / 6378.14;
  const [lst, lat] = [sidereal(t), city.at.lat * RAD];
  const seen = [x * radii - Math.cos(lat) * Math.cos(lst), y * radii - Math.cos(lat) * Math.sin(lst), z * radii - Math.sin(lat)];
  const length = Math.hypot(...seen);
  const to = horizonRows(date, hour).map(row => (row[0] * seen[0] + row[1] * seen[1] + row[2] * seen[2]) / length) as [number, number, number];
  const sunAnomaly = args[1] * RAD;
  const sun = (280.46646 + 36000.76983 * t + 1.9146 * Math.sin(sunAnomaly) + 0.02 * Math.sin(2 * sunAnomaly)) * RAD;
  return { to, lit: (1 - Math.cos(b) * Math.cos(l - sun)) / 2 };
}

/** Date and hour in the city right now. */
export function cityNow() {
  const shifted = new Date(Date.now() + city.at.zone * 3_600_000);
  return { date: shifted.toISOString().slice(0, 10), hour: shifted.getUTCHours() + shifted.getUTCMinutes() / 60 };
}
