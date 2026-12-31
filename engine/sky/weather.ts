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
