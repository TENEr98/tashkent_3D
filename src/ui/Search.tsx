import { useMemo, useRef, useState } from 'react';
import type { Addresses, SearchEntry } from '../city/types.ts';
import { communityPlaces } from '../community.ts';
import { find, findAddress, prepare, prepareStreets } from './find.ts';

type Place = [name: string, x: number, z: number, distance: number];

/** `places` are offered before anything is typed. */
export function Search({ places: known, onSelect }: { places: Place[]; onSelect(name: string, x: number, z: number, distance?: number): void }) {
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [addresses, setAddresses] = useState<Addresses>({});
  const asked = useRef(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const places = useMemo(() => prepare(entries ?? []), [entries]);
  const streets = useMemo(() => prepareStreets(addresses), [addresses]);
  const found = useMemo(() => [...findAddress(addresses, streets, query), ...find(places, query)].slice(0, 9), [places, addresses, streets, query]);

  // The lists are three megabytes: fetch it when somebody actually searches.
  async function load() {
    setOpen(true);
    if (entries || asked.current) return;
    asked.current = true;
    try {
      const [names, houses] = await Promise.all(['search', 'addresses'].map(async file => {
        const res = await fetch(`${import.meta.env.BASE_URL}city/${file}.json`);
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res.json();
      }));
      setEntries([...communityPlaces, ...names]);
      setAddresses(houses);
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

  return (
    <form
      className="search" role="search"
      onSubmit={e => {
        e.preventDefault();
        if (found[0]) go(found[0]);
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
          {found.map(entry => (
            <li key={entry.join()}><button type="button" onClick={() => go(entry)}>{entry[0]}</button></li>
          ))}
          {!found.length && <li className="empty">{failed ? 'Поиск не загрузился, попробуйте ещё раз' : entries ? 'Ничего не нашлось' : 'Загружаем названия…'}</li>}
        </ul>
      )}
    </form>
  );
}
