// The public map of building sites of the Ministry of Construction, dshk.shaffofqurilish.uz.
//
// The ministry allows non-commercial sites to use its tables, texts and photos in part or in full when the meaning is kept
// and an active link to the source stands beside them: https://gov.uz/oz/mc/pages/sayt-ma-lumotlaridan-foydalanish-shartlari
//
// Only sites of organisations are taken: the register also holds private houses with the names and addresses of their owners,
// and those must not end up on a public page.
import type { SiteCard } from '../../engine/types.ts';
import { STATUS_WORDS } from '../../frontend/src/entities/site/model/register.ts';
import { project } from './geo.ts';

const API = 'https://api-dshk.shaffofqurilish.uz/api';
const TASHKENT = 1726;
const ORGANISATION = /\b(MCHJ|МЧЖ|ООО|OOO|MAS.?ULIYATI|МАС.?УЛИЯТИ|AJ|АЖ|АО|QK|ҚК|СП|XK|ХК|ЧП|DUK|ДУК|ГУП|DM|ДМ|LLC|JV|JSC)(?!\p{L})|XUSUSIY|ХУСУСИЙ|JAMIYAT|ЖАМИЯТ|KORXONA|КОРХОНА|BANK|БАНК|MAKTAB|МАКТАБ|HOKIM|[ҲХ]ОКИМ|BOSHQARMA|БОШ[ҚК]АРМА|UNIVERSIT|УНИВЕРСИТ|INSTITUT|ИНСТИТУТ|DIREKSIYA|ДИРЕКЦИЯ|MARKAZ|МАРКАЗ|VAZIRLI|ВАЗИРЛИ|JAMG|ЖАМ[ҒГ]|AGENTLI|DAVLAT|ДАВЛАТ|SHIRKAT|ШИРКАТ|KOOPERATIV|КООПЕРАТИВ/iu;
const PERSON = /\p{L}+(ovich|evich|ovna|evna|ович|евич|овна|евна)(?!\p{L})|o.?g.?li(?!\p{L})|qizi(?!\p{L})|ў[ғг]ли|[қк]изи/iu;
const STATUS: Record<number, SiteCard['status']> = { 2: 'building', 3: 'frozen', 4: 'stopped', 5: 'finished', 6: 'stopped' };

/** A line of the list: everything but contractor, designer and photos. */
export interface Listed {
  object_id: number;
  region_soato: number;
  object_status: number;
  max_floor: number;
  lat: string;
  long: string;
  object_json: string;
  blocks: string;
  dedline: string | null;
  apartment_count: number | null;
}

async function post(path: string, body: unknown) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise(r => setTimeout(r, attempt * 3000));
    }
  }
}

export const list = async (): Promise<Listed[]> => (await post('list-construction', { country_id: 0, sphere_id: 0, status: 'in_progress' })).data;

/** An unfinished site of an organisation in Tashkent, three floors or more. */
export function wanted(x: Listed) {
  const [lat, lon] = [Number(x.lat), Number(x.long)];
  if (x.region_soato !== TASHKENT || ![2, 3, 4].includes(x.object_status) || x.max_floor < 3 || !(lat > 41.16 && lat < 41.43 && lon > 69.11 && lon < 69.42)) return false;
  const customer: string = JSON.parse(x.object_json).organization_name ?? '';
  return ORGANISATION.test(customer) && !PERSON.test(customer);
}

export const floorsOf = (x: Listed) => (JSON.parse(x.blocks) as { floor: string }[]).map(b => Number.parseInt(b.floor, 10) || 0).filter(Boolean).sort((a, b) => b - a);
export const statusOf = (x: Listed) => STATUS[x.object_status];

/** One picture per inspection; five of them, evenly from the first to the latest, tell the story. */
export async function photos(id: number): Promise<SiteCard['photos']> {
  const albums = (await post('get-construction-images', { gasn_id: id })).data;
  const days = (albums && typeof albums === 'object' ? Object.entries(albums) : []).filter(([, a]) => Array.isArray(a) && a.length).map(([date, a]) => ({ date, url: (a as { url: string }[])[0].url })).sort((a, b) => a.date.localeCompare(b.date));
  return days.length <= 5 ? days : [0, 1, 2, 3, 4].map(i => days[Math.round((i * (days.length - 1)) / 4)]);
}

const clean = (text: string | null) => (text && !PERSON.test(text) ? text.replace(/\s+/g, ' ').trim() : null);
export async function card(x: Listed): Promise<SiteCard> {
  const info = (await post('get-gasn-info', { object_id: x.object_id })).data;
  const [px, pz] = project(Number(x.long), Number(x.lat));
  return {
    id: x.object_id, x: Math.round(px), z: Math.round(pz), status: statusOf(x),
    name: clean(info.name) ?? 'Строительство', customer: clean(info.organization_name) ?? '', contractor: clean(info.pudrat), designer: clean(info.loyiha),
    start: info.created_at?.slice(0, 10) ?? null, deadline: x.dedline, apartments: x.apartment_count ?? 0, blocks: floorsOf(x), task: info.task_id ?? null, photos: await photos(x.object_id),
  };
}

const day = (date: string | null) => (date ? date.split('-').reverse().join('.') : 'не указан');
/** What a neighbour would want to know, in words. */
export function whatChanged(before: SiteCard, after: Pick<SiteCard, 'status' | 'deadline' | 'blocks'>): string[] {
  const news: string[] = [];
  if (before.status !== after.status) {
    const now = { building: 'Работы снова идут', stopped: 'Стройка остановлена', frozen: 'Стройка заморожена', finished: 'Дом сдан' }[after.status];
    news.push(`${now} (было: ${STATUS_WORDS[before.status].toLowerCase()})`);
  }
  if (before.deadline !== after.deadline) news.push(`Срок изменён: был ${day(before.deadline)}, стал ${day(after.deadline)}`);
  if (after.blocks.length && before.blocks[0] !== after.blocks[0]) news.push(`Этажность изменена: было ${before.blocks[0]}, стало ${after.blocks[0]}`);
  if (after.blocks.length && before.blocks.length !== after.blocks.length) news.push(`Блоков было ${before.blocks.length}, стало ${after.blocks.length}`);
  return news;
}
