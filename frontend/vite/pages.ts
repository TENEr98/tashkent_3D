// Plain pages about the landmarks: search engines cannot read a 3D scene.
import { projection } from '../../engine/ground/geo.ts';
import type { Landmark } from '../../engine/ground/landmark.ts';
import { LANDMARKS } from '../tashkent/landmarks/index.ts';
import { AT } from '../tashkent/place.ts';

const { unproject } = projection(AT);
export const SITE = 'https://view-tashkent3d.uz';
const NAME = 'Живой Ташкент';
/** Where the usual distance and height of the camera do not suit: too tall, too wide, or hidden behind its neighbours. Metres; or the whole view, where trees or houses hide the front from straight before it. */
const FRAMES: Record<string, [away: number, up: number] | string> = {
  'Ташкентская телебашня': [975, 146], 'Nest One': [694, 104], 'Humo Arena': [300, 95], 'Гостиница «Узбекистан»': [240, 60],
  'Музей железнодорожной техники': [66, 36], 'Музей Олимпийской славы': [74, 44], 'Ташкентский планетарий': [64, 32], 'Центр современного искусства': [70, 34], 'Государственный геологический музей': [50, 20], 'Музей здравоохранения': [66, 34],
  'Городище Минг Урик': [58, 24], 'Ташкентский политехнический музей': [74, 20], 'Музей истории Ташкента': [92, 42], 'Мавзолеи Шейхантаура': [60, 62], 'Успенский кафедральный собор': [95, 80],
  'Hilton Tashkent City': [250, 84], 'Hyatt Regency Tashkent': [140, 40], 'Lotte City Hotel Tashkent Palace': [92, 24], 'AZIMUT Grand Hotel Tashkent': [165, 52], 'Wyndham Tashkent': [92, 26], 'Swissotel Tashkent': [84, 20], 'Radisson Blu Tashkent': [66, 20],
  'Courtyard by Marriott Tashkent': [80, 24], 'Hampton by Hilton Tashkent': [84, 34], 'Ramada by Wyndham Tashkent': [104, 32], 'DoubleTree by Hilton Tashkent': [150, 44], 'Anor and Saffron Tashkent': [92, 26],
  'Ресторан Bahor': [62, 20], 'Тойхона Yakkasaroy': '-1588,3565,-1560,6,3534', 'Тойхона Versal': [70, 14], 'Тойхона Behruz': '4024,66,3992,6,15', 'Ресторан Obi Hayot': '3318,4873,3314,9,4815', 'Ресторан Nurafshon': [56, 14], 'Ресторан Sultan Suleyman': '5701,-1376,5658,13,-1384',
  'Кафе «Голубые купола»': '-1052,508,-1029,13,531', 'Музей плова': '2721,-2241,2724,6,-2286', 'Центр плова Besh Qozon': [96, 34], 'Ресторан Caravan': [42, 20], 'Кафе «Уголок»': '-132,-168,-73,6,-180', 'Ресторан «Зарафшан»': [110, 34], 'Ресторан «Сыроварня»': '486,-64,530,5,-49', 'Ресторан «Грузинский дворик»': '-1742,3010,-1779,6,3015',
  'Ресторан Afsona': '-2883,-446,-2864,6,-428', 'Ресторан Tandiriy': '-2886,-531,-2856,6,-538', 'Ресторан «Огни Ташкента»': '-599,167,-602,6,189', 'Ресторан Sette': '-130,-548,-70,42,-520', 'Ресторан Jumanji': '-2056,1752,-2057,5,1774', 'The Irish Pub': '-226,1271,-194,6,1258', 'Ресторан Gōsht': '-948,1510,-954,6,1470',
};

const LETTERS: Record<string, string> = { ō: 'o', а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export const slug = (name: string) => [...name.toLowerCase()].map(c => LETTERS[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The view in the address of the 3D city: what one looks at, then where from. */
export function view({ name, clear: [[x, z, radius]], face: [fx, fz] }: Landmark) {
  const usual = Math.max(70, radius * 2.7);
  const frame = FRAMES[name] ?? [usual, usual * 0.34];
  if (typeof frame === 'string') return frame;
  const [away, up] = frame;
  return [x, z, x + fx * away, up, z + fz * away].map(Math.round).join(',');
}

export const places = LANDMARKS.filter(l => l.page !== false && l.name !== 'Ряды базара Чорсу');

const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const data = (value: object) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...value }).replace(/</g, '\\u003c')}</script>`;

const page = (path: string, title: string, description: string, image: string, body: string, extra = '') => `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text(title)}</title><meta name="description" content="${text(description)}"><link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${text(title)}"><meta property="og:description" content="${text(description)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/pages.css">${extra}</head>
<body><header><a href="/">${NAME}</a><a href="/places/">Все места</a></header><main>${body}</main><footer>Модель некоммерческая. Данные: © участники <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>. <a href="/credits.html">Авторы моделей</a></footer></body></html>
`;

export function pages() {
  const files = places.map(l => {
    const path = `/places/${slug(l.name)}/`;
    const [x, z] = l.clear[0];
    const [longitude, latitude] = unproject(x, z).map(v => Number(v.toFixed(5)));
    const near = places.filter(p => p !== l).sort((a, b) => Math.hypot(a.clear[0][0] - x, a.clear[0][1] - z) - Math.hypot(b.clear[0][0] - x, b.clear[0][1] - z)).slice(0, 6);
    const image = `/places/${slug(l.name)}.jpg`;
    return {
      path,
      html: page(path, `${l.name} в 3D, Ташкент`, `${l.about} Посмотрите место в трёхмерной модели Ташкента: облетите со всех сторон, днём и ночью.`, image, `
<h1>${text(l.name)}</h1><img src="${image}" width="1200" height="630" alt="${text(l.name)}, Ташкент: вид в 3D-модели города">
${l.closed ? `<p><b>${text(l.closed)}</b></p>` : ''}<p>${text(l.about)}</p>${l.sources ? `<p>Источники: ${l.sources.map(url => `<a href="${text(url)}" rel="nofollow">${text(new URL(url).hostname.replace('www.', ''))}</a>`).join(', ')}</p>` : ''}<p><a class="open" href="/#${view(l)}">Открыть в 3D</a></p>
<h2>Рядом</h2><ul>${near.map(p => `<li><a href="/places/${slug(p.name)}/">${text(p.name)}</a></li>`).join('')}</ul>`,
      data({ '@type': 'Place', name: l.name, description: l.about, image: SITE + image, url: SITE + path, address: { '@type': 'PostalAddress', addressLocality: 'Ташкент', addressCountry: 'UZ' }, geo: { '@type': 'GeoCoordinates', latitude, longitude } })),
    };
  });
  const list = {
    path: '/places/',
    html: page('/places/', 'Достопримечательности Ташкента в 3D', `${places.length} известных мест Ташкента в трёхмерной модели города: мечети и медресе, музеи, театры, базар Чорсу, телебашня.`, '/cover.jpg', `
<h1>Достопримечательности Ташкента в 3D</h1><ul class="grid">${places.map(l => `<li><a href="/places/${slug(l.name)}/"><img src="/places/${slug(l.name)}.jpg" width="1200" height="630" loading="lazy" alt="">${text(l.name)}</a></li>`).join('')}</ul>`),
  };
  return [list, ...files];
}

export const sitemap = (paths: string[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`;
