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
