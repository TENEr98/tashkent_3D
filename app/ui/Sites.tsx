import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DISTRICT_IDS } from '../../tashkent/districts.ts';
import type { SiteCard } from '../../engine/types.ts';
import { Report } from './Report.tsx';
import { STATUS_WORDS } from './report.ts';

const COLOUR = { building: '#ff8a1f', stopped: '#e0352b', frozen: '#4aa3ff', finished: '#35b558' };
const day = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' });

/** The story of one site, from the state register. */
export function SiteStory({ site: s, onClose, onWindow }: { site: SiteCard; onClose(): void; onWindow?(): void }) {
  const [shown, setShown] = useState(s.photos.length - 1);
  useEffect(() => setShown(s.photos.length - 1), [s]);
  const photo = s.photos[Math.min(shown, s.photos.length - 1)];
  const late = s.deadline && s.status === 'building' && Date.parse(s.deadline) < Date.now();
  return (
    <aside className="card site" aria-label="Стройка">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <p className="state" style={{ borderColor: COLOUR[s.status] }}>{STATUS_WORDS[s.status]}{late && ', срок по документам прошёл'}</p>
      <h2>{s.name.length > 130 ? `${s.name.slice(0, 130)}…` : s.name}</h2>
      {onWindow && <div className="row"><button onClick={onWindow}>Вид с будущего этажа</button></div>}
      {s.changes?.map(c => <p key={c.date} className="news"><b>{day(c.date)}.</b> {c.what.join('. ')}</p>)}
      {photo && (
        <figure>
          <img src={photo.url} alt={`Стройка ${day(photo.date)}`} referrerPolicy="no-referrer" />
          <figcaption>{day(photo.date)}</figcaption>
          {s.photos.length > 1 && (
            <div className="film" role="group" aria-label="Фото по датам">
              {s.photos.map((p, i) => <button key={p.url} aria-pressed={i === shown} onClick={() => setShown(i)}>{p.date.slice(5, 7)}.{p.date.slice(2, 4)}</button>)}
            </div>
          )}
        </figure>
      )}
      <dl>
        {s.start && <><dt>В реестре с</dt><dd>{day(s.start)}</dd></>}
        {s.deadline && <><dt>Срок</dt><dd>{day(s.deadline)}</dd></>}
        <dt>Блоков</dt><dd>{s.blocks.length}, до {s.blocks[0]} этажей</dd>
        {s.apartments > 0 && <><dt>Квартир</dt><dd>{s.apartments}</dd></>}
        {s.customer && <><dt>Заказчик</dt><dd>{s.customer}</dd></>}
        {s.contractor && <><dt>Подрядчик</dt><dd>{s.contractor}</dd></>}
        {s.designer && <><dt>Проект</dt><dd>{s.designer}</dd></>}
      </dl>
      {(s.district || s.changes?.length) && <p><a href={`${import.meta.env.BASE_URL}feeds/${s.changes?.length ? `site-${s.id}` : `district-${DISTRICT_IDS[s.district ?? '']}`}.xml`} target="_blank">{s.changes?.length ? 'RSS: изменения этой стройки' : 'RSS: изменения строек района'}</a></p>}
      {s.name.length > 130 && <details><summary>Полное название</summary>{s.name}</details>}
      <p>Данные и фото: <a href="https://dshk.shaffofqurilish.uz" target="_blank">реестр Минстроя «Shaffof qurilish»</a>.{s.task && <> <a href={`https://api-nazorat.mc.uz/object-info/${s.task}`} target="_blank" rel="noreferrer">Паспорт объекта</a></>} Форма и высота на модели приблизительные.</p>
    </aside>
  );
}

export interface Near { name: string; x: number; z: number }
const RADIUS = 1000;
/** News stay news for a month. */
const isNews = (s: SiteCard) => !!s.changes?.[0] && Date.now() - Date.parse(s.changes[0].date) < 31 * 86_400_000;

/** Sites of the register: all of them, tallest first, or those within a kilometre of a place, nearest first. */
export function SitesPanel({ near, onAll, onFly, onClose }: { near: Near | null; onAll(): void; onFly(site: SiteCard): void; onClose(): void }) {
  const [sites, setSites] = useState<SiteCard[] | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [tab, setTab] = useState<SiteCard['status'] | 'news'>('building');
  const [failed, setFailed] = useState(false);
  const [report, setReport] = useState(false);
  useEffect(() => {
    const load = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(r => (r.ok ? r.json() : Promise.reject(new Error(`${file}: HTTP ${r.status}`))));
    load('sites').then(setSites, error => {
      console.error(error);
      setFailed(true);
    });
    load('sites-meta').then(m => setChecked(m.checked), console.error);
  }, []);
  const away = (s: SiteCard) => (near ? Math.hypot(s.x - near.x, s.z - near.z) : 0);
  const all = (sites ?? []).filter(s => !near || away(s) <= RADIUS);
  const inTab = (s: SiteCard, t: typeof tab) => (t === 'news' ? isNews(s) : s.status === t);
  const list = all.filter(s => inTab(s, tab)).sort((a, b) => (near ? away(a) - away(b) : tab === 'news' ? b.changes![0].date.localeCompare(a.changes![0].date) : b.blocks[0] - a.blocks[0]));
  return (
    <section className="history sites" aria-label="Стройки">
      <button className="close" onClick={onClose} aria-label="Закрыть стройки">×</button>
      <h2>{near ? 'Стройки рядом' : 'Стройки'}</h2>
      {near && <p>{near.name}, радиус 1 км. <button className="link" onClick={onAll}>Показать все по городу</button></p>}
      <div className="row">
        {([['building', 'Идут'], ['stopped', 'Стоят'], ['frozen', 'Заморожены'], ['finished', 'Сданы'], ['news', 'Изменилось']] as const).map(([k, label]) => (
          <button key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>{label} {sites && all.filter(s => inTab(s, k)).length}</button>
        ))}
      </div>
      {failed && <p>Список не загрузился, обновите страницу.</p>}
      {sites && !list.length && <p>{tab === 'news' ? 'За последний месяц изменений нет.' : near ? 'В радиусе километра таких строек нет.' : 'Таких строек нет.'}</p>}
      <ul>
        {list.map(s => (
          <li key={s.id}>
            <button onClick={() => onFly(s)}>
              <b>{near ? `${Math.round(away(s) / 10) * 10} м, ` : ''}{s.blocks[0]} эт.</b> {(s.customer || s.name).slice(0, 70)}
              {isNews(s) && <em>{s.changes![0].what.join('. ')}</em>}
            </button>
          </li>
        ))}
      </ul>
      {sites && checked && <button className="link" onClick={() => setReport(true)}>Сводка по району: таблица, CSV, печать</button>}
      {report && createPortal(<Report sites={sites!} checked={checked!} onClose={() => setReport(false)} />, document.getElementById('root')!)}
      {checked && <p><small>Реестр проверен {day(checked)}. Показаны стройки организаций от трёх этажей, частные дома не показываем.</small></p>}
    </section>
  );
}
