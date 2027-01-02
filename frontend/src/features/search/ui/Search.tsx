import { useMemo, useRef, useState } from 'react';
import type { District } from '../../../../../engine/ground/where.ts';
import type { Addresses, OldStreet, SearchEntry } from '../../../../../engine/types.ts';
import { communityPlaces } from '../../../../tashkent/community.ts';
import { KINDS, type Spot, SPOTS } from '../../../entities/place/index.ts';
import { cityIndex } from '../model/cityIndex.ts';
import { answers, find, kindOf, labelled, prepare, withRest } from '../../../shared/lib/find.ts';
import { loadOld } from '../../../entities/street/index.ts';

type Place = [name: string, x: number, z: number, distance: number];

/** `places` are offered before anything is typed. */
export function Search({ places: known, onSelect, onStreet }: { places: Place[]; onSelect(name: string, x: number, z: number, distance?: number): void; onStreet(street: OldStreet): void }) {
  const [lists, setLists] = useState<{ names: SearchEntry[]; addresses: Addresses; metro: Parameters<typeof cityIndex>[3]; districts: District[] } | null>(null);
  const [renamed, setRenamed] = useState<OldStreet[]>([]);
  const asked = useRef(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const city = useMemo(() => {
    return cityIndex(lists?.names ?? [], lists?.addresses ?? {}, renamed, lists?.metro ?? []);
  }, [lists, renamed]);
  /** All museums at once, when this is what was typed. */
  const spots = useMemo(() => {
    const kind = kindOf(KINDS, query);
    return kind ? SPOTS.filter(s => s.kind === kind.id) : [];
  }, [query]);
  const { rows, likeRows, old } = useMemo(() => {
    const districts = lists?.districts ?? [];
    if (spots.length) return { rows: labelled(withRest(spots, find(prepare(lists?.names ?? []), query, 60)), districts), likeRows: [], old: [] };
    const { found, like, old } = answers(city, query);
    // A few rows are kept for old names, or today's "Пушкинский" would push them all out.
    const rows = labelled(found, districts).slice(0, 9 - Math.min(old.length, 4));
    const likeRows = labelled(like, districts).slice(0, Math.max(0, 9 - rows.length - old.length));
    return { rows, likeRows, old: old.slice(0, 9 - rows.length) };
  }, [city, lists, query, spots]);

  // The lists are three megabytes: fetch it when somebody actually searches.
  async function load() {
    setOpen(true);
    if (lists || asked.current) return;
    asked.current = true;
    try {
      // Old names are an extra: without them the search still works.
      loadOld().then(setRenamed, console.error);
      const [names, addresses, transport, districts] = await Promise.all(['search', 'addresses', 'transport', 'districts'].map(async file => {
        const res = await fetch(`${import.meta.env.BASE_URL}city/${file}.json`);
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res.json();
      }));
      setLists({ names: [...communityPlaces, ...names], addresses, metro: transport.metro, districts });
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      asked.current = false;
    }
  }
  function go([name, x, z]: SearchEntry) {
    setQuery(name);
    setOpen(false);
    onSelect(name, x, z);
  }

  function visit({ name, x, z }: Spot) {
    setQuery(name);
    setOpen(false);
    onSelect(name, x, z, 220);
  }

  function goOld(street: OldStreet) {
    setQuery(street.n);
    setOpen(false);
    onStreet(street);
  }

  return (
    <form
      className="search" role="search"
      onSubmit={e => {
        e.preventDefault();
        if (spots[0]) visit(spots[0]);
        else if (rows[0]) go(rows[0].entry);
        else if (old[0]) goOld(old[0].street);
        else if (likeRows[0]) go(likeRows[0].entry);
      }}
      onKeyDown={e => e.key === 'Escape' && setOpen(false)}
      onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <input
        type="search" value={query} placeholder="Адрес, улица, метро, место" aria-label="Поиск по городу" autoComplete="off"
        onFocus={load}
        onClick={() => setOpen(true)}
        onChange={e => {
          setQuery(e.target.value);
          void load();
        }}
      />
      {open && !query.trim() && (
        <ul aria-label="Известные места">
          {known.map(([name, x, z, distance]) => (
            <li key={name}><button type="button" onClick={() => { setOpen(false); onSelect(name, x, z, distance); }}>{name}</button></li>
          ))}
        </ul>
      )}
      {open && query.trim() && (
        <ul>
          {spots.map(s => (
            <li key={s.name}><button type="button" onClick={() => visit(s)}>{s.name}{s.closed && <small> сейчас закрыт</small>}</button></li>
          ))}
          {rows.map(({ entry, label }) => (
            <li key={entry.join()}><button type="button" onClick={() => go(entry)}>{label}</button></li>
          ))}
          {old.map(({ street, was }) => (
            <li key={`old ${street.n} ${street.x} ${street.z}`}><button type="button" onClick={() => goOld(street)}>{street.n}, раньше {was}</button></li>
          ))}
          {likeRows.length > 0 && <li className="empty">Похожие названия:</li>}
          {likeRows.map(({ entry, label }) => (
            <li key={`like ${entry.join()}`}><button type="button" onClick={() => go(entry)}>{label}</button></li>
          ))}
          {!spots.length && !rows.length && !old.length && !likeRows.length && <li className="empty">{failed ? 'Поиск не загрузился, попробуйте ещё раз' : lists ? 'Ничего не нашлось' : 'Загружаем названия…'}</li>}
        </ul>
      )}
    </form>
  );
}
