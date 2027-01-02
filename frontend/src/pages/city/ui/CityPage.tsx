import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { Command, Mode } from '../../../../../engine/traffic/player.ts';
import { CityScene, type House, type MetroStop, type Signalling, type Spot, type TaxiView, type WalkerView } from '../../../../../engine/scene.ts';
import { Sound } from '../../../../../engine/sound.ts';
import type { Building, OldStreet, SiteCard } from '../../../../../engine/types.ts';
import type { Table } from '../../../../../engine/tea/seat.ts';
import { PLACES } from '../../../entities/place/index.ts';
import type { Stop } from '../../../entities/tour/index.ts';
import { Access } from '../../../features/access/index.ts';
import { BuildingCard, ParkCard, StationCard, WalkerCard } from '../../../widgets/cards/index.ts';
import type { Park } from '../../../../../engine/ground/parks-layout.ts';
import { Icon } from '../../../shared/ui/Icon.tsx';
import { Stick } from '../../../shared/ui/Stick.tsx';
import { Signals } from './Signals.tsx';
import { Guide } from '../../../features/guide/index.ts';
import { History } from '../../../features/history/index.ts';
import type { Asked } from '../../../shared/lib/asked.ts';
import { Moment } from '../../../features/moment/index.ts';
import { NewHouse } from '../../../features/new-house/index.ts';
import { OldStreetCard } from '../../../entities/street/index.ts';
import { cityNow } from '../../../../../engine/sky/sun.ts';
import { Search } from '../../../features/search/index.ts';
import { Garage } from '../../../features/garage/index.ts';
import { keepRide, KEY as CAR, parseRide, type Ride } from '../../../entities/car/index.ts';
import { back, KEY, left, lighter, opened, parseGraphics } from '../../../features/graphics/index.ts';
import { Trouble, type TroubleKind, troubleOf } from '../../../features/trouble/index.ts';
import { WindowView } from '../../../features/window-view/index.ts';
import { type Near, SitesPanel, SiteStory } from '../../../features/sites/index.ts';
import { TaxiHud } from '../../../widgets/taxi/index.ts';
import { siteOfHash } from '../../../entities/site/index.ts';
import { invitationOf, inviteLink, Seat, Tea } from '../../../features/tea/index.ts';
import { Where } from '../../../widgets/where/index.ts';
import { loadNoise } from '../../../features/noise/index.ts';
import { type Heard, noiseAt } from '../../../../../engine/traffic/noise.ts';

/** The one panel open on the right. */
type Tool = 'sites' | 'history' | 'tour' | 'lesson' | 'house' | 'access' | 'people' | 'spots' | 'graphics' | 'districts' | 'offline' | 'riddle' | 'embed' | 'fixes' | 'guess' | 'poster' | 'fifteen' | 'school' | 'bike' | 'noise';

/** Was the page closed by the phone the last time, see features/graphics/model/fallen.ts. Asked once, before anything heavy begins. */
const fell = opened(sessionStorage);
addEventListener('pagehide', () => left(sessionStorage));
document.addEventListener('visibilitychange', () => (document.hidden ? left : back)(sessionStorage));

const Interior = lazy(() => import('../../../widgets/interior/ui/Interior.tsx').then(m => ({ default: m.Interior })));
const Station = lazy(() => import('../../../widgets/station/ui/Station.tsx').then(m => ({ default: m.Station })));
const People = lazy(() => import('../../../features/people/ui/People.tsx'));
const Spots = lazy(() => import('../../../features/spots/ui/Spots.tsx'));
const State = lazy(() => import('../../../features/state/ui/State.tsx'));
const Districts = lazy(() => import('../../../features/districts/ui/Districts.tsx'));
const Offline = lazy(() => import('../../../features/offline/ui/Offline.tsx'));
const Nearby = lazy(() => import('../../../features/nearby/ui/Nearby.tsx'));
const Photo = lazy(() => import('../../../features/picture/ui/Photo.tsx'));
const Graphics = lazy(() => import('../../../features/graphics/ui/Graphics.tsx'));
const Riddle = lazy(() => import('../../../features/games/ui/Riddle.tsx'));
const Fixes = lazy(() => import('../../../features/fixes/ui/Fixes.tsx'));
const Guess = lazy(() => import('../../../features/games/ui/Guess.tsx'));
const Poster = lazy(() => import('../../../features/picture/ui/Poster.tsx'));
const Fifteen = lazy(() => import('../../../features/fifteen/ui/Fifteen.tsx'));
const NoiseMap = lazy(() => import('../../../features/noise/ui/NoiseMap.tsx').then(m => ({ default: m.default })));
const Trip = lazy(() => import('../../../features/trip/ui/Trip.tsx').then(m => ({ default: m.Trip })));
const MiniMap = lazy(() => import('../../../widgets/map/ui/MiniMap.tsx'));
const EmbedCode = lazy(() => import('../../../features/embed-code/ui/EmbedCode.tsx').then(m => ({ default: m.EmbedCode })));
/** The developer's window, never offered to a visitor. */
const developer = typeof location !== 'undefined' && new URLSearchParams(location.search).has('state');
const TOOLS = [['tour', 'Экскурсии'], ['spots', 'Куда сходить'], ['lesson', 'Уроки'], ['history', 'Как рос город'], ['house', 'Новый дом и солнце'], ['access', 'Пешие маршруты'], ['people', 'Известные ташкентцы'], ['districts', 'Сравнить районы'], ['graphics', 'Графика'], ['offline', 'Без интернета'], ['riddle', 'Загадка дня'], ['fixes', 'Что исправили благодаря вам'], ['guess', 'Игра «Угадай место»'], ['poster', 'Плакат района'], ['fifteen', 'Город пятнадцати минут'], ['school', 'Дорога в школу'], ['bike', 'На велосипеде'], ['noise', 'Шум у дома']] as const;

export function CityPage() {
  const container = useRef<HTMLDivElement>(null);
  const scene = useRef<CityScene | null>(null);
  const [picked, setPicked] = useState<Building | null>(null);
  const [park, setPark] = useState<Park | null>(null);
  const [street, setStreet] = useState<OldStreet | null>(null);
  const [walker, setWalker] = useState<WalkerView | null>(null);
  const [inside, setInside] = useState<Building | null>(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<{ kind: TroubleKind; error: unknown } | null>(null);
  const [mode, setMode] = useState<Mode>('fly');
  const [speed, setSpeed] = useState(0);
  const [metro, setMetro] = useState(false);
  const [shut, setShut] = useState<{ name: string; opens: number } | null>(null);
  const [stop, setStop] = useState<MetroStop | null>(null);
  /** The station whose card is open, and where the card of a thing asked a way to. */
  const [platform, setPlatform] = useState<MetroStop | null>(null);
  const [goal, setGoal] = useState<Spot | null>(null);
  const [station, setStation] = useState<MetroStop & { walked?: boolean } | null>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [more, setMore] = useState(false);
  const [near, setNear] = useState<Near | null>(null);
  const [point, setPoint] = useState<Spot | null>(null);
  const [taxi, setTaxi] = useState<TaxiView | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [date, setDate] = useState('');
  /** The car of the visitor. */
  const ride = useRef<Ride>(null!);
  ride.current ??= parseRide(localStorage.getItem(CAR));
  const [site, setSite] = useState<SiteCard | null>(null);
  /** The house whose window one looks out of. */
  const [peep, setPeep] = useState<(House & { building?: boolean }) | null>(null);
  const [garage, setGarage] = useState(false);
  const [copied, setCopied] = useState(false);
  /** The topchan beside the visitor, and the one they sit on. */
  const [table, setTable] = useState<Table | null>(null);
  const [seat, setSeat] = useState<Table | null>(null);
  const [invited, setInvited] = useState(false);
  const [hour, setHour] = useState(0);
  const [built, setBuilt] = useState(0);
  const [served, setServed] = useState(false);
  const sound = useRef<Sound | null>(null);
  const [heard, setHeard] = useState(() => localStorage.getItem('sound') === '1');
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('volume') ?? 0.7));
  const [tip, setTip] = useState(() => !localStorage.getItem('tip'));
  const [signals, setSignals] = useState<Signalling>({ signal: 0, hazard: false, lit: false });

  useEffect(() => {
    try {
      scene.current = new CityScene(container.current!, {
        // Whatever is clicked on the map takes the place of the street card.
        onPick: b => { setPicked(b); setPlatform(null); if (b) setStreet(null); },
        onSite: s => { setSite(s); if (s) setStreet(null); },
        onPark: p => { setPark(p); if (p) setStreet(null); },
        onWalker: w => { setWalker(w); if (w) setStreet(null); },
        onLoading: setLoading,
        onProgress: setBuilt,
        onMode: setMode,
        onSpeed: setSpeed,
        onSignal: signals => { setSignals(signals); if (signals.signal || signals.hazard) sound.current?.tick(signals.lit); },
        onCrash: blow => sound.current?.bang(blow),
        onHorn: () => sound.current?.honk(),
        onDoors: () => sound.current?.hiss(),
        onBump: (deep, rattles) => sound.current?.bump(deep, rattles),
        onWings: birds => sound.current?.wings(birds),
        onPoint: setPoint,
        onTaxi: setTaxi,
        onMetro: setStop,
        onStation: s => { setPlatform(s); setStreet(null); },
        onShut: setShut,
        onDescend: stop => { scene.current?.pause(true); setStation({ ...stop, walked: true }); },
        onTable: setTable,
        onSeat: setSeat,
        onClink: () => sound.current?.clink(),
        onNoTea: () => { setProblem('Здесь не нашлось свободного топчана. Попробуйте другую чайхану.'); setInvited(false); },
        // The first failure is the one to tell of: the rest follow from it. Without the network, on a site that keeps places, the line
        // at the top says it all: what was not saved is not there.
        onError: error => {
          const kind = troubleOf(error);
          if (kind === 'network' && !navigator.onLine && navigator.serviceWorker?.controller) return;
          // Phones take the video card away from a page nobody looks at: it comes back as it was, when it is looked at.
          if (kind === 'graphics' && document.hidden) { document.addEventListener('visibilitychange', () => { keep(); location.reload(); }, { once: true }); return; }
          // The first time the city comes back by itself, lighter.
          if (kind === 'graphics' && lighter(sessionStorage, localStorage)) { keep(); location.reload(); return; }
          setTrouble(first => first ?? { kind, error });
        },
      });
      if (fell && lighter(sessionStorage, localStorage)) setProblem('В прошлый раз не хватило памяти, поэтому город открылся в облегчённом виде. Вернуть подробности можно в настройках графики.');
      scene.current.quality(parseGraphics(localStorage.getItem(KEY)));
      const linked = siteOfHash(location.hash);
      const tea = invitationOf(location.hash);
      if (tea) {
        // The same table at the same minute as the friend who sent the link.
        setInvited(true);
        setAsked({ date: tea.date, hour: tea.hour });
        scene.current.goForTea(tea.x, tea.z);
      } else if (linked !== null) openSite(linked);
      else if (location.hash) scene.current.restore(location.hash.slice(1));
    } catch (error) {
      console.error(error);
      setLoading(false);
      setTrouble({ kind: 'webgl', error });
    }
    // The hour that was being looked at when «Повторить» was pressed.
    const moment = sessionStorage.getItem('again');
    sessionStorage.removeItem('again');
    if (moment) setAsked(JSON.parse(moment));
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  /** The view goes into the address, as for a shared link; a chosen hour goes with it, a running clock stays running. */
  function keep() {
    const view = scene.current?.view();
    if (view) window.history.replaceState(null, '', `#${view}`);
    const now = cityNow();
    if (date && (date !== now.date || Math.abs(hour - now.hour) > 0.05)) sessionStorage.setItem('again', JSON.stringify({ date, hour }));
  }

  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const tell = () => setOnline(navigator.onLine);
    addEventListener('online', tell);
    addEventListener('offline', tell);
    return () => {
      removeEventListener('online', tell);
      removeEventListener('offline', tell);
    };
  }, []);
  const [paused, setPaused] = useState(false);
  useEffect(() => scene.current?.halt(paused), [paused]);
  // The space bar stops the city while one flies over it; on a button or in a field it does what it does there.
  useEffect(() => {
    if (mode !== 'fly') return;
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || (e.target as Element).closest('button, input, select, textarea, a, summary')) return;
      e.preventDefault();
      setPaused(p => !p);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [mode]);
  const [shooting, setShooting] = useState(false);
  /** The noise at the house on the card, worked out from the cells around it. */
  const [houseNoise, setHouseNoise] = useState<Heard | null>(null);
  useEffect(() => {
    setHouseNoise(null);
    const at = scene.current?.wherePicked();
    if (!picked || !at) return;
    let stale = false;
    loadNoise(at.x, at.z).then(city => { if (!stale) setHouseNoise(noiseAt(city.sources, city.walls, at.x, at.z, cityNow().hour)); }, error => console.error(error));
    return () => { stale = true; };
  }, [picked]);
  /** The house whose surroundings are being counted. */
  const [around, setAround] = useState<{ x: number; z: number } | null>(null);
  function photoMode() {
    setMore(false);
    open(null);
    scene.current?.select(null);
    toggleMetro(false);
    setShooting(true);
  }
  const closeWindow = useCallback(() => {
    scene.current?.unpeep();
    setPeep(null);
  }, []);

  function play() {
    sound.current ??= new Sound();
    sound.current.volume = inside || station ? 0 : volume;
    sound.current.start().catch(error => {
      console.error(error);
      setProblem('Звуки не загрузились. Проверьте интернет и включите их ещё раз.');
      toggleSound(false);
    });
  }
  function toggleSound(on: boolean) {
    setHeard(on);
    localStorage.setItem('sound', on ? '1' : '0');
    if (on) play();
    else sound.current?.stop();
  }
  // Left on last time: browsers let it play only after a press, so it waits for the first one.
  useEffect(() => {
    if (!heard || sound.current) return;
    const first = () => play();
    addEventListener('pointerup', first, { once: true });
    addEventListener('keydown', first, { once: true });
    return () => { removeEventListener('pointerup', first); removeEventListener('keydown', first); };
  });
  useEffect(() => {
    if (!heard) return;
    const timer = setInterval(() => scene.current && sound.current?.set(scene.current.hearing()), 500);
    return () => clearInterval(timer);
  }, [heard]);
  // Indoors and in the metro the city is not heard.
  useEffect(() => {
    if (sound.current) sound.current.volume = inside || station ? 0 : volume;
  }, [volume, inside, station]);

  function showSite(s: SiteCard) {
    scene.current?.flyTo(s.x, s.z, 90 + s.blocks[0] * 7);
    setSite(s);
  }
  /** A link from a feed: the panel of sites with this one open. */
  async function openSite(id: number) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}city/sites.json`);
      if (!res.ok) throw new Error(`sites: HTTP ${res.status}`);
      const found = ((await res.json()) as SiteCard[]).find(s => s.id === id);
      if (!found || !scene.current) return;
      setTool('sites');
      scene.current.showSites(true);
      showSite(found);
    } catch (error) {
      console.error(error);
      setProblem('Стройка по ссылке не загрузилась, обновите страницу.');
    }
  }
  const covered = mode === 'fly' && !peep && !!(around || tool || picked || park || site || street || platform);
  useEffect(() => scene.current?.lift(covered && innerWidth <= 700), [covered]);

  /** A link that brings a friend to this very table and minute. */
  async function invite() {
    if (!seat) return 'failed' as const;
    const url = inviteLink(`${location.origin}${location.pathname}`, { ...seat, date, hour });
    window.history.replaceState(null, '', url);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Живой Ташкент', text: `Жду тебя на чай${seat.name ? `: ${seat.name}` : ' в Ташкенте'}`, url });
        return 'shared' as const;
      }
      await navigator.clipboard.writeText(url);
      return 'copied' as const;
    } catch (error) {
      // Closing the window of the phone is an answer too.
      return error instanceof DOMException && error.name === 'AbortError' ? ('shared' as const) : ('failed' as const);
    }
  }
  function forTea() {
    open(null);
    setGarage(false);
    toggleMetro(false);
    scene.current?.goForTea();
  }
  async function share() {
    const url = `${location.origin}${location.pathname}#${scene.current?.view()}`;
    window.history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard access: the link is in the address bar anyway.
    }
  }
  function toggleMetro(on: boolean) {
    setMetro(on);
    if (on) setGarage(false);
    scene.current?.showMetro(on);
  }
  function open(next: Tool | null) {
    setTool(next);
    setAround(null);
    setPlatform(null);
    setGoal(null);
    setStreet(null);
    setPoint(null);
    setSite(null);
    scene.current?.select(null);
    scene.current?.showSites(next === 'sites');
    if (next !== 'sites') lookAround(null);
  }
  const toggle = (which: Tool) => open(tool === which ? null : which);
  /** Building sites within a kilometre of a place, or all of them. */
  function lookAround(place: Near | null) {
    setNear(place);
    scene.current?.mark('near', place, '#1c7ed6', 1000);
    if (place) {
      setTool('sites');
      setSite(null);
      scene.current?.showSites(true);
    }
  }
  function showStreet(found: OldStreet) {
    open(null);
    setPark(null);
    setStreet(found);
    scene.current?.flyTo(found.x, found.z, 450);
  }
  // What the cards of all things can do.
  const flyTo = (p: { x: number; z: number }, distance = 170) => () => scene.current?.flyTo(p.x, p.z, distance);
  const routeTo = ({ x, z }: { x: number; z: number }) => () => {
    open('access');
    setPark(null);
    scene.current?.follow(null);
    setGoal({ x, y: 0, z });
  };
  const nearTo = ({ x, z }: { x: number; z: number }) => () => {
    open(null);
    setPark(null);
    scene.current?.follow(null);
    setAround({ x, z });
  };
  /** The window of a house or of a site, when its outline is known. */
  const windowOf = (card?: SiteCard) => {
    const house = scene.current?.houseOf(card);
    if (!house) return undefined;
    return () => {
      open(null);
      setPeep({ ...house, building: !!card && card.status !== 'finished' });
    };
  };

  function enter(next: 'walk' | 'drive', car?: Ride) {
    open(null);
    setGarage(false);
    toggleMetro(false);
    scene.current?.enter(next, car);
  }
  function drive(car: Ride) {
    ride.current = car;
    localStorage.setItem(CAR, keepRide(car));
    enter('drive', car);
  }
  function startTaxi() {
    open(null);
    setGarage(false);
    toggleMetro(false);
    scene.current?.startTaxi(ride.current);
  }
  /** Out of the metro, maybe at another station than where one went in. `out`: up its stairs, and not by the button. */
  function comeUp(at: { name: string; line: string; x: number; z: number } | null, out: boolean) {
    const moved = at && station && (at.name !== station.name || at.line !== station.line);
    setStation(null);
    scene.current?.pause(false);
    // From the map one comes back to the map, which shows the station where one is now.
    if (out || station?.walked) scene.current?.comeUp(moved || !station?.walked ? at ?? undefined : undefined);
    else if (moved) scene.current?.flyTo(at.x, at.z, 450);
  }
  // What the station is made of comes while one is still on the way to the stairs.
  useEffect(() => { if (stop) void import('../../../widgets/station/ui/Station.tsx'); }, [stop]);

  function goDown() {
    scene.current?.pause(true);
    setStation(stop);
  }
  // On a walk the mouse turns the head and cannot press the button.
  useEffect(() => {
    if (!stop || station || inside || mode !== 'walk') return;
    const press = (e: KeyboardEvent) => { if (e.code === 'KeyE') goDown(); };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [stop, station, inside, mode]);

  /** A button that works as long as a finger is on it. */
  const pedal = (command: Command) => ({
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      scene.current?.hold(command, true);
    },
    // It may mean something else by now than when it was pressed.
    onLostPointerCapture: () => { for (const c of command === 'up' ? ['up'] as const : ['brake', 'down'] as const) scene.current?.hold(c, false); },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  function showStop(stop: Stop | null) {
    setAsked(stop && (stop.date || stop.hour !== undefined) ? { date: stop.date, hour: stop.hour } : null);
    toggleMetro(!!stop?.metro);
    scene.current?.showYear(stop?.year && stop.year < 2016 ? stop.year : null);
    if (stop) scene.current?.flyTo(stop.x, stop.z, stop.distance);
  }

  return (
    <>
      <div ref={container} className={peep ? 'city peeping' : shooting ? 'city shooting' : station ? 'city riding' : 'city'} />
      {!seat && <header className="top">
        <h1>Живой Ташкент</h1>
        {mode === 'fly' && tool !== 'riddle' && tool !== 'guess' && (
          <>
            <Search places={PLACES} onStreet={showStreet} onSelect={(name, x, z, distance) => { scene.current?.flyTo(x, z, distance ?? 450); if (!distance) lookAround({ name, x, z }); }} />
          </>
        )}
      </header>}
      <Where scene={scene} quiet={!served || !!seat || tool === 'tour' || tool === 'lesson' || tool === 'riddle' || tool === 'guess' || metro || !!taxi || !!station || !!inside} />

      {seat ? (
        <Seat place={seat.name} invited={invited} onSip={() => scene.current?.sip()} onInvite={invite} onRise={() => { setInvited(false); scene.current?.rise(); }} />
      ) : mode === 'fly' ? (
        <div className="modes">
          <div className="tools">
            <button aria-label="Пройтись пешком" onClick={() => enter('walk')}><Icon name="walk" /><small>Пешком</small></button>
            <button aria-label="Присесть на чай" title="Присесть на чай" onClick={forTea}><Icon name="tea" /><small>Чай</small></button>
            <button aria-label="Сесть за руль" aria-expanded={garage} onClick={() => { setMore(false); setGarage(!garage); }}><Icon name="car" /><small>За руль</small></button>
            <button aria-label="Метро" aria-pressed={metro} onClick={() => toggleMetro(!metro)}><Icon name="metro" /><small>Метро</small></button>
            <button aria-label="Стройки" aria-pressed={tool === 'sites'} onClick={() => toggle('sites')}><Icon name="site" /><small>Стройки</small></button>
            <button aria-label="Ещё" aria-expanded={more} onClick={() => { setGarage(false); setMore(!more); }}><Icon name="menu" /><small>Ещё</small></button>
          </div>
          {garage && <Garage ride={ride.current} onDrive={drive} />}
          {more && (
            <div className="more">
              {TOOLS.map(([name, label]) => <button key={name} aria-pressed={tool === name} onClick={() => { setMore(false); toggle(name); }}>{label}</button>)}
              <button onClick={() => { setMore(false); startTaxi(); }}>Игра «Такси»</button>
              <button aria-pressed={heard} onClick={() => toggleSound(!heard)}>Звуки города</button>
              {heard && <input type="range" min="0" max="1" step="0.05" value={volume} aria-label="Громкость звуков города" onChange={e => { setVolume(e.target.valueAsNumber); localStorage.setItem('volume', e.target.value); }} />}
              <button onClick={photoMode}>Фоторежим</button>
              <button onClick={share}>{copied ? 'Ссылка скопирована' : 'Поделиться видом'}</button>
              <button aria-pressed={tool === 'embed'} onClick={() => { setMore(false); toggle('embed'); }}>Вставить на свой сайт</button>
            </div>
          )}
          <div className="zoom" role="group" aria-label="Камера">
            <button aria-label="Приблизить" title="Приблизить" onClick={() => scene.current?.zoom(0.6)}>+</button>
            <button aria-label="Отдалить" title="Отдалить" onClick={() => scene.current?.zoom(1.6)}>−</button>
            <button aria-label="Повернуть на север" title="Повернуть на север" onClick={() => scene.current?.faceNorth()}>С</button>
          </div>
        </div>
      ) : (
        <>
          <div className="modes out">
            <button onClick={() => scene.current?.leave()}>Вернуться наверх</button>
            {mode === 'drive' && <output className="speed">{speed} км/ч</output>}
          </div>
          <p className="hint">{mode === 'walk' ? 'WASD или стрелки: идти, Shift: бежать. Щёлкните, чтобы осматриваться мышью. M: карта, Esc: выход' : 'WASD или стрелки: ехать, пробел: тормоз, Q и E: поворотники, X: аварийка, M: карта, Esc: выход'}</p>
          <Stick
            key={mode} name={mode === 'walk' ? 'Куда идти' : 'Руль'} onLead={(...way) => scene.current?.lead(...way)}
            hint={mode === 'walk' ? 'Кружок ведёт туда, куда его толкнуть. Другим пальцем осматривайтесь.' : 'Кружок рулит, справа педали.'}
          />
          {mode === 'drive' && <Signals {...signals} onFlip={side => scene.current?.signal(side)} onHazard={() => scene.current?.hazard()} />}
          {mode === 'drive' && (
            <div className="pedals">
              {/* As long as the car runs this pedal stops it; pressed again when it stands, it goes backwards. */}
              <button {...pedal(speed > 0 ? 'brake' : 'down')}>{speed > 0 ? 'Тормоз' : 'Назад'}</button>
              <button {...pedal('up')}>Газ</button>
            </div>
          )}
        </>
      )}

      {table && !seat && <button className="ask-tea" onClick={() => scene.current?.sit()}>Присесть на чай</button>}
      {tip && served && mode === 'fly' && (
        <div className="tip">
          <p>{matchMedia('(pointer: coarse)').matches
            ? 'Ведите по городу пальцем. Двумя пальцами поворачивайте и приближайте. Коснитесь дома, и он расскажет о себе.'
            : 'Тяните город мышью, вращайте правой кнопкой, приближайте колесом. Двойной клик подлетает к месту, клик по дому рассказывает о нём.'}</p>
          <p>Это пробная версия: часть города и метро ещё строится.</p>
          <button onClick={() => { localStorage.setItem('tip', '1'); setTip(false); }}>Понятно</button>
        </div>
      )}
      {/* In the game of places it would give the answer away. */}
      {mode !== 'fly' && tool !== 'guess' && !seat && !station && !inside && scene.current && <Suspense><MiniMap scene={scene.current} walking={mode === 'walk'} /></Suspense>}
      {taxi && <TaxiHud state={taxi} onAgain={startTaxi} />}
      {tool === 'history' && <History onYear={year => scene.current?.showYear(year)} onStreet={showStreet} onClose={() => open(null)} />}
      {(tool === 'tour' || tool === 'lesson') && <Guide key={tool} kind={tool} onStop={showStop} onView={view => scene.current?.restore(view)} onClose={() => open(null)} />}
      {tool === 'house' && scene.current && <NewHouse scene={scene.current} point={point} date={date} onClose={() => open(null)} />}
      {tool === 'access' && scene.current && <Access key={goal ? `${goal.x},${goal.z}` : ''} scene={scene.current} point={point} goal={goal} date={date} hour={hour} onClose={() => open(null)} />}
      {tool === 'people' && <Suspense><People onPins={(spots, onPick) => scene.current?.showPeople(spots, onPick)} onFly={p => scene.current?.flyTo(p.x, p.z, 220)} onClose={() => open(null)} /></Suspense>}
      {tool === 'spots' && <Suspense><Spots hidden={!!picked} onPins={(spots, onPick) => scene.current?.showPeople(spots, onPick)} onFly={s => scene.current?.visit(s.x, s.z)} onRoute={s => routeTo(s)()} onNear={s => nearTo(s)()} onClose={() => open(null)} /></Suspense>}
      {tool === 'offline' && scene.current && <Suspense><Offline scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'embed' && scene.current && <Suspense><EmbedCode view={scene.current.view()} onClose={() => open(null)} /></Suspense>}
      {tool === 'noise' && scene.current && <Suspense><NoiseMap scene={scene.current} hour={hour} onClose={() => open(null)} /></Suspense>}
      {(tool === 'school' || tool === 'bike') && scene.current && <Suspense><Trip key={tool} mode={tool} scene={scene.current} point={point} onClose={() => open(null)} /></Suspense>}
      {tool === 'fifteen' && scene.current && <Suspense><Fifteen scene={scene.current} point={point} onClose={() => open(null)} /></Suspense>}
      {tool === 'poster' && scene.current && <Suspense><Poster scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'guess' && scene.current && <Suspense><Guess scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'fixes' && scene.current && <Suspense><Fixes scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'riddle' && scene.current && <Suspense><Riddle scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'districts' && <Suspense><Districts onClose={() => open(null)} /></Suspense>}
      {tool === 'graphics' && scene.current && <Suspense><Graphics scene={scene.current} onClose={() => open(null)} /></Suspense>}
      {tool === 'sites' && !site && <SitesPanel near={near} onAll={() => lookAround(null)} onClose={() => open(null)} onFly={showSite} />}
      {site && (!tool || tool === 'sites') && <SiteStory site={site} on={{ fly: flyTo(site, 90 + site.blocks[0] * 7), route: routeTo(site), near: nearTo(site), window: windowOf(site) }} onClose={() => setSite(null)} />}
      {street && !tool && mode === 'fly' && <OldStreetCard street={street} onClose={() => setStreet(null)} />}
      {walker && !tool && mode === 'fly' && <WalkerCard walker={walker} on={{ fly: flyTo({ x: walker.points[0], z: walker.points[1] }, 60) }} onClose={() => scene.current?.follow(null)} />}
      {park && !tool && <ParkCard park={park} at={scene.current!.wherePicked()} on={{ fly: flyTo(scene.current!.wherePicked(), 450), route: routeTo(scene.current!.wherePicked()), near: nearTo(scene.current!.wherePicked()) }} onClose={() => setPark(null)} />}
      {platform && !tool && !station && <StationCard stop={platform} on={{ fly: flyTo(platform, 300), enter: () => { scene.current?.pause(true); setStation(platform); setPlatform(null); }, route: routeTo(platform), near: nearTo(platform) }} onClose={() => setPlatform(null)} />}
      {picked && !site && (!tool || tool === 'sites' || tool === 'spots') && (
        <BuildingCard
          building={picked} at={scene.current!.wherePicked()} when={{ date, hour }} heard={houseNoise} onClose={() => scene.current?.select(null)}
          on={{
            fly: () => scene.current?.flyToPicked(),
            enter: () => { scene.current?.pause(true); setInside(picked); },
            route: routeTo(scene.current!.wherePicked()),
            near: nearTo(scene.current!.wherePicked()),
            window: windowOf(),
            stand: () => { toggleMetro(false); open(null); scene.current?.walkToPicked(); },
            sites: () => { const at = scene.current!.wherePicked(); scene.current?.select(null); lookAround({ name: picked.a ?? picked.n ?? 'Выбранный дом', ...at }); },
          }}
        />
      )}
      {shooting && scene.current && <Suspense><Photo scene={scene.current} date={date} hour={hour} onMoment={setAsked} onClose={() => setShooting(false)} /></Suspense>}
      {around && !picked && scene.current && <Suspense><Nearby scene={scene.current} from={around} onClose={() => setAround(null)} /></Suspense>}
      {peep && <WindowView house={peep} building={peep.building} onLook={view => scene.current?.peep(view)} onClose={closeWindow} />}
      {inside && <Suspense><Interior building={inside} onClose={() => { setInside(null); scene.current?.pause(false); }} /></Suspense>}
      {shut && !station && <p className="to-station" role="status">Станция «{shut.name}» закрыта. Откроют в {shut.opens}:00</p>}
      {stop && !station && !inside && <button className="to-station" style={{ borderColor: stop.colour }} onClick={goDown}>Войти на станцию «{stop.name}»{mode === 'walk' && <kbd>E</kbd>}</button>}
      {station && <Suspense><Station date={date} hour={hour} name={station.name} line={station.line} colour={station.colour} walked={station.walked} outside={scene.current} onClose={comeUp} /></Suspense>}
      <Moment asked={asked} paused={paused} busy={mode !== 'fly' && matchMedia('(pointer: coarse)').matches} onPause={setPaused} onChange={(day, hour, weather) => { setDate(day); setHour(hour); scene.current?.setMoment(day, hour, weather); }} onHaze={on => scene.current?.setHaze(on)} onConstellations={on => scene.current?.showConstellations(on)} />
      {!served && !problem && !trouble && <Tea share={built} onServed={() => setServed(true)} />}
      <div className={served ? 'status' : 'status unseen'} role="status">{loading && !problem && !trouble && 'Строим город…'}</div>
      {problem && (
        <div className="problem" role="alert">
          {problem} <button onClick={() => setProblem(null)}>Закрыть</button>
        </div>
      )}
      {developer && scene.current && <Suspense><State scene={scene.current} onHour={hour => setAsked(a => ({ ...a, hour }))} /></Suspense>}
      {!online && <div className="no-net" role="status">Без интернета: погода и стройки не обновляются</div>}
      {trouble && <Trouble {...trouble} keep={keep} onClose={() => setTrouble(null)} />}
      <p className="credit">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>{' '}
        <a href="https://geoservice.dlr.de/web/maps/eoc:wsfevolution" target="_blank" rel="noreferrer">DLR WSF</a>{' '}
        <a href={`${import.meta.env.BASE_URL}places/`}>Места</a>{' '}
        <a href={`${import.meta.env.BASE_URL}credits.html`} target="_blank">Авторы моделей</a>{' '}
        <a href={`${import.meta.env.BASE_URL}?models`}>Модели</a>
      </p>
    </>
  );
}
