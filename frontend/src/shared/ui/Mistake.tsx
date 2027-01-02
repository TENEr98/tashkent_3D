import { mistakeLinks } from '../lib/mistake.ts';

/** Both links only open a form: the visitor reads it and sends it themselves. */
export function Mistake({ name, at }: { name: string; at: { x: number; z: number } }) {
  const links = mistakeLinks(name, at.x, at.z, `${location.origin}${location.pathname}`);
  return (
    <details key={`${at.x},${at.z}`}>
      <summary>Здесь ошибка</summary>
      <p><a href={links.github} target="_blank" rel="noreferrer">Написать нам на GitHub</a>. Откроется форма с названием, координатами и ссылкой на это место. Проверьте текст и отправьте сами, нужен аккаунт GitHub.</p>
      <p><a href={links.osm} target="_blank" rel="noreferrer">Исправить на карте OpenStreetMap</a>. Дома, названия и адреса берутся оттуда.</p>
    </details>
  );
}
