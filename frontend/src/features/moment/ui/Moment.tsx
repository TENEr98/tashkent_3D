import { useEffect, useMemo, useState } from 'react';
import type { Asked } from '../../../shared/lib/asked.ts';
import { cityNow, sunVector } from '../../../../../engine/sky/sun.ts';
import { addDays, airQuality, CHOICES, type Choice, dayOrCalm, type Weather, weatherAt } from '../../../../../engine/sky/weather.ts';

const clock = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

/** Calendar, clock, weather and air of the chosen moment. */
export function Moment({ asked, paused, busy, onPause, onChange, onHaze, onConstellations }: { asked: Asked | null; /** The city stands still. */ paused: boolean; /** The thumbs have something to do where this window lies: it closes. */ busy: boolean; onPause(on: boolean): void; onChange(date: string, hour: number, weather: Weather | null): void; onHaze(on: boolean): void; onConstellations(on: boolean): void }) {
  const [live, setLive] = useState(true);
  const [{ date, hour }, setMoment] = useState(cityNow);
  const [day, setDay] = useState<{ date: string; hours: (Weather | null)[]; calm: boolean } | null>(null);
  /** Weather chosen by hand; null: as it is. */
  const [choice, setChoice] = useState<Choice | null>(null);
  const [haze, setHaze] = useState(true);
  const [open, setOpen] = useState(false);
  const [figures, setFigures] = useState(false);
  useEffect(() => { if (busy) setOpen(false); }, [busy]);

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
    // A stopped city does not go on to the next minute.
    if (!live || paused) return;
    setMoment(cityNow());
    const timer = setInterval(() => setMoment(cityNow()), 60_000);
    return () => clearInterval(timer);
  }, [live, paused]);

  useEffect(() => {
    const abort = new AbortController();
    dayOrCalm(date, abort.signal).then(found => setDay({ date, ...found }), () => {});
    return () => abort.abort();
  }, [date]);

  const real = useMemo(() => (day?.date === date ? weatherAt(day.hours, hour) : null), [day, date, hour]);
  const weather: Weather | null = choice ? CHOICES[choice][1] : real;
  const calm = !choice && day?.date === date && day.calm;
  // The page passes a new function on every render; only the moment itself matters here.
  useEffect(() => onChange(date, hour, weather), [date, hour, real, choice]);

  const pick = (next: { date?: string; hour?: number }) => {
    setLive(false);
    setMoment({ date, hour, ...next });
  };
  const today = cityNow().date;
  const sky = !weather ? '' : weather.snow > 0.02 ? 'снег' : weather.rain > 0.05 ? 'дождь' : weather.cloud > 80 ? 'пасмурно' : weather.cloud > 35 ? 'облачно' : 'ясно';
  const air = weather?.aqi != null ? airQuality(weather.aqi) : null;

  if (!open) {
    return (
      <button className="moment brief" aria-label="Открыть время и погоду" onClick={() => setOpen(true)}>
        {clock(hour)}{paused && ' · пауза'}{weather && ` · ${Math.round(weather.temperature)}° ${sky}${choice ? ', вручную' : calm ? ', нет связи' : ''}`}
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
      <div className="row">
        <output>{clock(hour)}</output>
        <input type="range" aria-label="Время суток" min={0} max={23.75} step={0.25} value={hour} aria-valuetext={clock(hour)} onChange={e => pick({ hour: e.target.valueAsNumber })} />
        <button aria-pressed={paused} aria-label="Пауза" title="Пауза (пробел)" onClick={() => onPause(!paused)}>{paused ? '▶' : '❚❚'}</button>
      </div>
      <p>{weather ? <><b>{Math.round(weather.temperature)}°</b> {sky}, ветер {Math.round(weather.wind / 3.6)} м/с</> : 'Узнаём погоду…'}</p>
      {calm && <p role="status"><small>Погода не загрузилась: показана спокойная.</small></p>}
      <label className="row">
        Погода:
        <select value={choice ?? ''} onChange={e => setChoice((e.target.value || null) as Choice | null)}>
          <option value="">как сейчас</option>
          {Object.entries(CHOICES).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      {choice && <p role="status"><small>Выбрана вручную, это не настоящая погода.</small></p>}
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
