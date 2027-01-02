import { useEffect, useRef, useState } from 'react';
import { DISTRICT_IDS } from '../../../../tashkent/districts.ts';
import type { SiteCard } from '../../../../../engine/types.ts';
import { COLUMNS, csv, ofDistrict, REGISTER, row, shortDate, TERMS, totals } from '../../../entities/site/index.ts';

const DISTRICTS = Object.keys(DISTRICT_IDS).sort((a, b) => a.localeCompare(b, 'ru'));

/** The sites of one district as a table to read, save or print. */
export function Report({ sites, checked, onClose }: { sites: SiteCard[]; checked: string; onClose(): void }) {
  const [district, setDistrict] = useState(DISTRICTS[0]);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const rest = [...box.current!.parentElement!.children].filter((e): e is HTMLElement => e !== box.current && e instanceof HTMLElement && !e.inert);
    for (const e of rest) e.inert = true;
    box.current!.querySelector('select')!.focus();
    return () => {
      for (const e of rest) e.inert = false;
      before?.focus();
    };
  }, []);
  const list = ofDistrict(sites, district);
  function save() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv(sites, district, checked)], { type: 'text/csv;charset=utf-8' }));
    link.download = `stroyki-${DISTRICT_IDS[district]}-${checked}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <section className="report" role="dialog" aria-modal="true" aria-label="Сводка строек района" ref={box} onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
      <div className="bar">
        <label>Район <select value={district} onChange={e => setDistrict(e.target.value)}>{DISTRICTS.map(d => <option key={d}>{d}</option>)}</select></label>
        <button onClick={save}>Сохранить CSV</button>
        <button onClick={() => window.print()}>Печать</button>
        <button onClick={onClose}>Закрыть</button>
        <a href={`${import.meta.env.BASE_URL}feeds/district-${DISTRICT_IDS[district]}.xml`} target="_blank">RSS: изменения в районе</a>
      </div>
      <h2>Стройки: {district} район Ташкента</h2>
      <p>Реестр проверен {shortDate(checked)}. Источник: <a href={REGISTER} target="_blank">{REGISTER}</a>. {TERMS}</p>
      <p>{totals(list).join('. ')}.</p>
      <p>Показаны стройки организаций от трёх этажей, частные дома не показываем.</p>
      <div className="table" tabIndex={0} role="region" aria-label="Таблица строек">
        <table>
          <thead><tr>{COLUMNS.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{list.map(s => <tr key={s.id}>{row(s).map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
