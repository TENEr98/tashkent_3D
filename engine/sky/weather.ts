import { city } from '../city.ts';
import { cityNow } from './sun.ts';

export interface Weather {
  temperature: number;
  /** 0-100 % */
  cloud: number;
  /** mm and cm in the last hour */
  rain: number;
  snow: number;
  /** metres on the ground */
  snowDepth: number;
  /** km/h, and degrees it blows from */
  wind: number;
  windFrom: number;
  /** Air: null before August 2022 and more than four days ahead. */
  pm25: number | null;
  aqi: number | null;
  /** How wet the ground is, 0-1: it dries by degrees after rain. */
  wet?: number;
}
type Hourly = Record<string, (number | null)[]>;

const DAY = 86_400_000;
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

async function hourly(host: string, path: string, variables: string, date: string, signal: AbortSignal): Promise<Hourly> {
  const query = `latitude=${city.at.lat}&longitude=${city.at.lon}&timezone=auto&start_date=${date}&end_date=${date}&hourly=${variables}`;
  const res = await fetch(`https://${host}.open-meteo.com/v1/${path}?${query}`, { signal });
  if (!res.ok) throw new Error(`${host}: HTTP ${res.status}`);
  return (await res.json()).hourly;
}

/** Weather of the city for all 24 hours of a day: measured, or forecast up to two weeks ahead. */
export async function loadDay(date: string, signal: AbortSignal): Promise<(Weather | null)[]> {
  const today = cityNow().date;
  const recent = date > addDays(today, -60);
  const [sky, air] = await Promise.all([
    hourly(recent ? 'api' : 'archive-api', recent ? 'forecast' : 'archive', 'temperature_2m,cloud_cover,rain,snowfall,snow_depth,wind_speed_10m,wind_direction_10m', date, signal),
    // Weather without air quality is still worth showing.
    date >= '2022-08-01' && date <= addDays(today, 4)
      ? hourly('air-quality-api', 'air-quality', 'pm2_5,us_aqi', date, signal).catch(() => null)
      : null,
  ]);
  return sky.temperature_2m.map((temperature, i) =>
    temperature === null ? null : {
      temperature,
      cloud: sky.cloud_cover[i] ?? 0,
      rain: sky.rain[i] ?? 0,
      snow: sky.snowfall[i] ?? 0,
      snowDepth: sky.snow_depth[i] ?? 0,
      wind: sky.wind_speed_10m[i] ?? 0,
      windFrom: sky.wind_direction_10m[i] ?? 0,
      pm25: air?.pm2_5[i] ?? null,
      aqi: air?.us_aqi[i] ?? null,
    },
  );
}

/** Categories of the US air quality index. */
export function airQuality(aqi: number): [label: string, colour: string] {
  if (aqi <= 50) return ['чистый', '#2f8f4e'];
  if (aqi <= 100) return ['умеренный', '#b98a00'];
  if (aqi <= 150) return ['вреден для чувствительных', '#d0660a'];
  if (aqi <= 200) return ['вредный', '#c2302b'];
  if (aqi <= 300) return ['очень вредный', '#7d3c98'];
  return ['опасный', '#6b1b2b'];
}

/** What is shown when the weather did not come: mild, dry, hardly any wind. */
export const CALM: Weather = { temperature: 18, cloud: 20, rain: 0, snow: 0, snowDepth: 0, wind: 6, windFrom: 90, pm25: null, aqi: null, wet: 0 };

/** Weather one may look at instead of the real one. */
export const CHOICES = {
  clear: ['ясно', { ...CALM, temperature: 24, cloud: 0, wind: 8 }],
  rain: ['дождь', { ...CALM, temperature: 12, cloud: 100, rain: 2, wind: 14, wet: 1 }],
  storm: ['гроза', { ...CALM, temperature: 17, cloud: 100, rain: 9, wind: 45, windFrom: 270, wet: 1 }],
  snow: ['снег', { ...CALM, temperature: -2, cloud: 100, snow: 1.5, snowDepth: 0.08, wind: 7 }],
  dust: ['пыль', { ...CALM, temperature: 33, cloud: 30, wind: 30, windFrom: 225, pm25: 220, aqi: 280 }],
} satisfies Record<string, [name: string, weather: Weather]>;
export type Choice = keyof typeof CHOICES;

/** The weather of a day, or a calm one for all of it when the request fails: `calm` says which of the two it is. */
export async function dayOrCalm(date: string, signal: AbortSignal): Promise<{ hours: (Weather | null)[]; calm: boolean }> {
  try {
    return { hours: await loadDay(date, signal), calm: false };
  } catch (error) {
    if (signal.aborted) throw error;
    console.error(error);
    return { hours: Array<Weather>(24).fill(CALM), calm: true };
  }
}

/** How wet the ground is after the rain of the day so far: it dries faster when it is hot. shortcut: yesterday's rain is forgotten. */
function wetness(hours: (Weather | null)[], hour: number) {
  let wet = 0;
  for (let i = 0; i <= Math.min(hours.length - 1, Math.floor(hour)); i++) {
    const { rain = 0, temperature = 18 } = hours[i] ?? {};
    // Of the last hour only the part that has gone by.
    const gone = i === Math.floor(hour) ? hour % 1 : 1;
    wet = rain > 0.05 ? 1 : Math.max(0, wet - (0.15 + Math.max(0, temperature) * 0.015) * gone);
  }
  return wet;
}

/** Between two hours everything goes over by degrees, the wind by the shorter way round. */
export function weatherAt(hours: (Weather | null)[], hour: number): Weather | null {
  const i = Math.min(23, Math.floor(hour));
  const a = hours[i];
  if (!a) return null;
  const b = hours[i + 1] ?? a;
  const t = hour - i;
  const mix = (x: number, y: number) => x + (y - x) * t;
  const turn = ((b.windFrom - a.windFrom + 540) % 360) - 180;
  const dust = (x: number | null, y: number | null) => (x === null || y === null ? x : mix(x, y));
  return {
    temperature: mix(a.temperature, b.temperature), cloud: mix(a.cloud, b.cloud), rain: mix(a.rain, b.rain), snow: mix(a.snow, b.snow), snowDepth: mix(a.snowDepth, b.snowDepth),
    wind: mix(a.wind, b.wind), windFrom: (a.windFrom + turn * t + 360) % 360, pm25: dust(a.pm25, b.pm25), aqi: dust(a.aqi, b.aqi), wet: wetness(hours, hour),
  };
}
