const LAT = (41.31 * Math.PI) / 180;
const LON = 69.28;
const ZONE = 5; // Tashkent has no summer time

/** Unit vector towards the sun: x east, y up, z south. `hour` is Tashkent clock time. */
export function sunVector(date: string, hour: number): [number, number, number] {
  const day = (Date.parse(`${date}T00:00:00Z`) - Date.UTC(Number(date.slice(0, 4)), 0, 1)) / 86_400_000 + 1;
  const b = (2 * Math.PI * (day - 81)) / 365;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const solar = hour + (LON - ZONE * 15) / 15 + equationOfTime / 60;
  const h = ((solar - 12) * Math.PI) / 12;
  const declination = 0.40928 * Math.sin(b);
  return [
    -Math.cos(declination) * Math.sin(h),
    Math.sin(LAT) * Math.sin(declination) + Math.cos(LAT) * Math.cos(declination) * Math.cos(h),
    Math.sin(LAT) * Math.cos(declination) * Math.cos(h) - Math.cos(LAT) * Math.sin(declination),
  ];
}

const MONTH = 29.530588;
/** Unit vector towards the moon and the lit share of its disc. It stands where the sun would `age` later in the year: good to some 6 degrees. */
export function moonVector(date: string, hour: number): { to: [number, number, number]; lit: number } {
  const days = (Date.parse(`${date}T00:00:00Z`) - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 + (hour - ZONE) / 24;
  const age = (((days / MONTH) % 1) + 1) % 1;
  const later = new Date(Date.parse(`${date}T00:00:00Z`) + age * 365.25 * 86_400_000).toISOString().slice(0, 10);
  return { to: sunVector(later, hour - age * 24), lit: (1 - Math.cos(age * 2 * Math.PI)) / 2 };
}

/** Date and hour in Tashkent right now. */
export function tashkentNow() {
  const shifted = new Date(Date.now() + ZONE * 3_600_000);
  return { date: shifted.toISOString().slice(0, 10), hour: shifted.getUTCHours() + shifted.getUTCMinutes() / 60 };
}
