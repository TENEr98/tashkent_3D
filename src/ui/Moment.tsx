import { useEffect, useState } from 'react';
import { sunVector, tashkentNow } from '../../engine/sky/sun.ts';
import { addDays, airQuality, loadDay, type Weather } from '../weather.ts';

const clock = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

/** A moment some other part of the page wants to see; null gives the clock back. */
export interface Asked { date?: string; hour?: number }

/** Calendar, clock, weather and air of the chosen moment. */
export function Moment({ asked, onChange, onHaze, onConstellations }: { asked: Asked | null; onChange(date: string, hour: number, weather: Weather | null): void; onHaze(on: boolean): void; onConstellations(on: boolean): void }) {
  const [live, setLive] = useState(true);
  const [{ date, hour }, setMoment] = useState(tashkentNow);
  const [day, setDay] = useState<{ date: string; hours: (Weather | null)[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [haze, setHaze] = useState(true);
  const [open, setOpen] = useState(false);
  const [figures, setFigures] = useState(false);

  const [borrowed, setBorrowed] = useState(false);
  useEffect(() => {
    if (asked && (asked.date || asked.hour !== undefined)) {
      setLive(false);
      setBorrowed(true);
      setMoment(m => ({ ...m, ...asked }));
    } else if (!asked && borrowed) {
      setBorrowed(false);
      setLive(true);
    }
  }, [asked]);

  useEffect(() => {
    if (!live) return;
    setMoment(tashkentNow());
    const timer = setInterval(() => setMoment(tashkentNow()), 60_000);
    return () => clearInterval(timer);
  }, [live]);

  useEffect(() => {
    const abort = new AbortController();
    setFailed(false);
    loadDay(date, abort.signal).then(
      hours => setDay({ date, hours }),
      error => {
        if (abort.signal.aborted) return;
        console.error(error);
        setFailed(true);
      },
    );
    return () => abort.abort();
  }, [date]);

  const weather = day?.date === date ? (day.hours[Math.min(23, Math.floor(hour))] ?? null) : null;
  // The page passes a new function on every render; only the moment itself matters here.
  useEffect(() => onChange(date, hour, weather), [date, hour, weather]);

  const pick = (next: { date?: string; hour?: number }) => {
    setLive(false);
    setMoment({ date, hour, ...next });
  };
  const today = tashkentNow().date;
  const sky = !weather ? '' : weather.snow > 0.02 ? 'снег' : weather.rain > 0.05 ? 'дождь' : weather.cloud > 80 ? 'пасмурно' : weather.cloud > 35 ? 'облачно' : 'ясно';
  const air = weather?.aqi != null ? airQuality(weather.aqi) : null;

  if (!open) {
    return (
      <button className="moment brief" aria-label="Открыть время и погоду" onClick={() => setOpen(true)}>
        {clock(hour)}{weather && ` · ${Math.round(weather.temperature)}° ${sky}`}
      </button>
    );
  }
  return (
    <section className="moment" aria-label="Время и погода">
      <div className="row">
        <input type="date" aria-label="Дата" value={date} min="1950-01-01" max={addDays(today, 14)} onChange={e => e.target.validity.valid && e.target.value && pick({ date: e.target.value })} />
        <button aria-pressed={live} onClick={() => setLive(true)}>Сейчас</button>
        <button aria-label="Свернуть" title="Свернуть" onClick={() => setOpen(false)}>–</button>
      </div>
      <label className="row">
        <output>{clock(hour)}</output>
        <input type="range" aria-label="Время суток" min={0} max={23.75} step={0.25} value={hour} aria-valuetext={clock(hour)} onChange={e => pick({ hour: e.target.valueAsNumber })} />
      </label>
      <p>{weather ? <><b>{Math.round(weather.temperature)}°</b> {sky}, ветер {Math.round(weather.wind / 3.6)} м/с</> : failed ? 'Погода не загрузилась' : 'Узнаём погоду…'}</p>
      {/* Only when there are stars to join: the same limits as in stars.ts. */}
      {sunVector(date, hour)[1] < -0.05 && (weather?.cloud ?? 0) <= 80 && (
        <div className="row">
          <button aria-pressed={figures} onClick={() => { setFigures(!figures); onConstellations(!figures); }}>Созвездия</button>
        </div>
      )}
      {weather && (
        <div className="air">
          {air ? <p><i style={{ background: air[1] }} /> Воздух {air[0]}<br /><small>PM2.5 {Math.round(weather.pm25 ?? 0)} мкг/м³, индекс {Math.round(weather.aqi!)}</small></p> : <p><small>О воздухе за этот день данных нет</small></p>}
          {air && (
            <label>
              <input type="checkbox" checked={haze} onChange={e => { setHaze(e.target.checked); onHaze(e.target.checked); }} /> дымка
            </label>
          )}
        </div>
      )}
    </section>
  );
}
