import { type ReactNode, useEffect, useState } from 'react';
import type { DistrictFacts } from '../../../../tools/map/district-facts.ts';
import '../../../shared/ui/panel.css';

interface Facts { date: string; sitesDate: string; districts: DistrictFacts[] }
const number = (v: number) => v.toLocaleString('ru', { maximumFractionDigits: 1 });
const day = (date: string) => date.split('-').reverse().join('.');
const dense = (count: number, area: number) => `${number(count / area)} (всего ${count})`;

/** Two districts side by side: numbers with their sources, and no verdict. */
export default function Districts({ onClose }: { onClose(): void }) {
  const [facts, setFacts] = useState<Facts | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState(['yunusobod', 'chilonzor']);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}city/district-facts.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`district-facts.json: HTTP ${res.status}`)))).then(setFacts, error => {
      console.error(error);
      setFailed(true);
    });
  }, []);

  function table({ date, sitesDate, districts }: Facts) {
    const two = chosen.map(id => districts.find(d => d.id === id)!);
    const map = <><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, {day(date)}</>;
    const register = <><a href="https://dshk.shaffofqurilish.uz" target="_blank" rel="noreferrer">Реестр Минстроя</a>, {day(sitesDate)}</>;
    const rows: [name: string, source: ReactNode, value: (d: DistrictFacts) => ReactNode][] = [
      ['Площадь, км²', map, d => number(d.area)],
      ['Зелень на карте, %', map, d => number(d.green)],
      ['Стройки идут, на км²', register, d => dense(d.sites, d.area)],
      ['Остановки, на км²', map, d => dense(d.stops, d.area)],
      ['Школы, на км²', map, d => dense(d.schools, d.area)],
      ['Средняя высота домов, м', map, d => <>{number(d.height)}<small>по {d.known} % домов</small></>],
      ['Этажность не указана', map, d => `${100 - d.known} % домов`],
    ];
    return (
      <table>
        <thead>
          <tr>
            <td />
            {two.map((d, i) => (
              <th key={i} scope="col">
                <select aria-label={i ? 'Второй район' : 'Первый район'} value={d.id} onChange={e => setChosen(chosen.map((id, k) => (k === i ? e.target.value : id)))}>
                  {districts.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, source, value]) => (
            <tr key={name}>
              <th scope="row">{name}<small>{source}</small></th>
              {two.map((d, i) => <td key={i}>{value(d)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <section className="history tool districts" aria-label="Сравнение районов">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Два района</h2>
      {failed && <p role="alert">Данные не загрузились, откройте окно ещё раз.</p>}
      {!facts && !failed && <p role="status">Загружаем…</p>}
      {facts && table(facts)}
      <p><small>Карта и реестр неполные: на карте могут быть не все школы, остановки и газоны. Дома без этажности в средней высоте не считаются.</small></p>
    </section>
  );
}
