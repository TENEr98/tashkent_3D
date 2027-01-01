import { useMemo, useRef, useState } from 'react';
import type { Addresses, OldStreet, SearchEntry } from '../../engine/types.ts';
import { communityPlaces } from '../../tashkent/community.ts';
import { KINDS, type Spot, SPOTS } from '../content/spots.ts';
import { find, findAddress, findOld, kindOf, prepare, prepareOld, prepareStreets, withRest } from './find.ts';
import { loadOld } from './OldNames.tsx';

type Place = [name: string, x: number, z: number, distance: number];

/** `places` are offered before anything is typed. */
export function Search({ places: known, onSelect, onStreet }: { places: Place[]; onSelect(name: string, x: number, z: number, distance?: number): void; onStreet(street: OldStreet): void }) {
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [addresses, setAddresses] = useState<Addresses>({});
  const [renamed, setRenamed] = useState<OldStreet[]>([]);
  const asked = useRef(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const places = useMemo(() => prepare(entries ?? []), [entries]);
  const streets = useMemo(() => prepareStreets(addresses), [addresses]);
  const oldPrepared = useMemo(() => prepareOld(renamed), [renamed]);
  /** All museums at once, when this is what was typed. */
  const spots = useMemo(() => {
    const kind = kindOf(KINDS, query);
    return kind ? SPOTS.filter(s => s.kind === kind.id) : [];
  }, [query]);
  const old = useMemo(() => (spots.length ? [] : findOld(oldPrepared, query)), [oldPrepared, query, spots]);
  // A few rows are kept for old names, or today's "Пушкинский" would push them all out.
  const found = useMemo(() => (spots.length ? withRest(spots, find(places, query, 60)) : [...findAddress(addresses, streets, query), ...find(places, query)].slice(0, 9 - Math.min(old.length, 4))), [places, addresses, streets, query, old, spots]);

  // The lists are three megabytes: fetch it when somebody actually searches.
  async function load() {
    setOpen(true);
    if (entries || asked.current) return;
    asked.current = true;
    try {
      // Old names are an extra: without them the search still works.
      loadOld().then(setRenamed, console.error);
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
        else if (found[0]) go(found[0]);
        else if (old[0]) goOld(old[0].street);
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
          {found.map(entry => (
            <li key={entry.join()}><button type="button" onClick={() => go(entry)}>{entry[0]}</button></li>
          ))}
          {old.slice(0, 9 - found.length).map(({ street, was }) => (
            <li key={`old ${street.n} ${street.x} ${street.z}`}><button type="button" onClick={() => goOld(street)}>{street.n}, раньше {was}</button></li>
          ))}
          {!spots.length && !found.length && !old.length && <li className="empty">{failed ? 'Поиск не загрузился, попробуйте ещё раз' : entries ? 'Ничего не нашлось' : 'Загружаем названия…'}</li>}
        </ul>
      )}
    </form>
  );
}
