/** "3 ч 10 мин" */
export function duration(minutes: number) {
  const total = Math.round(minutes);
  const [h, m] = [Math.floor(total / 60), total % 60];
  return [h && `${h} ч`, (m || !h) && `${m} мин`].filter(Boolean).join(' ');
}

/** "350 м", "1,2 км" */
export const metres = (m: number) => (m < 995 ? `${Math.round(m / 10) * 10} м` : `${(m / 1000).toLocaleString('ru', { maximumFractionDigits: 1 })} км`);

/** City metres back to degrees. */
export const toLatLon = (x: number, z: number) => ({
  lat: 41.3114 - z / 111195,
  lon: 69.2797 + x / (111320 * Math.cos((41.3114 * Math.PI) / 180)),
});

/** A filled issue form on GitHub and the editor of OpenStreetMap for one place. Nothing about the visitor goes in. */
export function mistakeLinks(name: string, x: number, z: number, site: string) {
  const { lat, lon } = toLatLon(x, z);
  const [e, n] = [Math.round(x), Math.round(z)];
  const form = new URLSearchParams({
    template: 'mistake.yml',
    title: `Ошибка: ${name}`,
    link: `${site}#${[e, n, e, 120, n + 170].join(',')}`,
    coords: `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
  });
  return {
    github: `https://github.com/TENEr98/tashkent_3D/issues/new?${form}`,
    osm: `https://www.openstreetmap.org/edit#map=19/${lat.toFixed(5)}/${lon.toFixed(5)}`,
  };
}

/** "#site=2568" opens one building site; any other hash is a view or nothing. */
export const siteOfHash = (hash: string) => {
  const id = /^#site=(\d+)$/.exec(hash)?.[1];
  return id ? Number(id) : null;
};

/** What a new house does to a window that had `before` minutes of sun and keeps `after`. */
export function sunLoss(before: number, after: number) {
  if (!before) return 'В этот день прямого солнца здесь нет и без нового дома.';
  if (after >= before) return 'В этот день новый дом не отнимет солнце у этого окна.';
  if (!after) return 'В этот день окно совсем лишится прямого солнца.';
  return `В этот день окно потеряет ${duration(before - after)} солнца, это ${Math.max(1, Math.round((1 - after / before) * 100))}%.`;
}

/** The arrow of the taxi in words; degrees, positive to the right. */
export const side = (turn: number) => (Math.abs(turn) < 25 ? 'прямо' : Math.abs(turn) > 150 ? 'сзади' : turn > 0 ? 'направо' : 'налево');

/** The stored record may be missing or not a number at all. */
export function parseBest(text: string | null) {
  const best = Number(text);
  return Number.isFinite(best) && best > 0 ? best : 0;
}
