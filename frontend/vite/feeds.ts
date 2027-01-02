// RSS feeds of what has changed at building sites: one per district, one per site that has changed. Made when the site
// is built (frontend/vite.config.ts) from what the weekly update has noted in sites.json.
import { DISTRICT_IDS } from '../tashkent/districts.ts';
import type { SiteCard } from '../../engine/types.ts';
import { REGISTER, TERMS } from '../src/entities/site/model/register.ts';
import { SITE } from './pages.ts';

// Control characters are not allowed in XML at all, not even escaped.
const text = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const at = (date: string) => new Date(`${date}T07:00:00+05:00`).toUTCString();

function feed(path: string, title: string, sites: SiteCard[], checked: string) {
  const items = sites.flatMap(s => (s.changes ?? []).flatMap(c => c.what.map(what => ({ s, what, date: c.date })))).sort((a, b) => b.date.localeCompare(a.date));
  return {
    path,
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${text(title)}</title>
<link>${SITE}/</link>
<atom:link href="${SITE}/${path}" rel="self" type="application/rss+xml"/>
<description>${text(`Изменения по данным реестра Минстроя ${REGISTER}. ${TERMS}`)}</description>
<language>ru</language>
<lastBuildDate>${at(checked)}</lastBuildDate>
${items.map(({ s, what, date }) => `<item>
<title>${text(`${what}: ${(s.customer || s.name).slice(0, 100)}`)}</title>
<link>${SITE}/#site=${s.id}</link>
<guid isPermaLink="false">${text(`site-${s.id}-${date}-${what}`)}</guid>
<pubDate>${at(date)}</pubDate>
<description>${text(`${what}. ${s.name}. Источник: ${REGISTER}`)}</description>
</item>
`).join('')}</channel></rss>
`,
  };
}

export const feeds = (sites: SiteCard[], checked: string) => [
  ...Object.entries(DISTRICT_IDS).map(([name, id]) => feed(`feeds/district-${id}.xml`, `Стройки: ${name} район Ташкента`, sites.filter(s => s.district === name), checked)),
  ...sites.filter(s => s.changes?.length).map(s => feed(`feeds/site-${s.id}.xml`, `Стройка: ${(s.customer || s.name).slice(0, 100)}`, [s], checked)),
];
