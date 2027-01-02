import type { SiteCard } from '../../../../../engine/types.ts';

export const STATUS_WORDS: Record<SiteCard['status'], string> = { building: 'Строится', stopped: 'Остановлена', frozen: 'Заморожена', finished: 'Сдан' };
export const REGISTER = 'https://dshk.shaffofqurilish.uz';
export const TERMS = 'Только для некоммерческого использования, смысл данных менять нельзя.';
export const COLUMNS = ['Стройка', 'Заказчик', 'Состояние', 'В реестре с', 'Срок', 'Блоков', 'Этажей до', 'Квартир'];

export const shortDate = (date: string | null) => (date ? date.split('-').reverse().join('.') : '');

const ORDER = Object.keys(STATUS_WORDS);
export const ofDistrict = (sites: SiteCard[], district: string) =>
  sites.filter(s => s.district === district).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));

export const totals = (sites: SiteCard[]) =>
  [`Всего: ${sites.length}`, ...Object.entries(STATUS_WORDS).map(([status, word]) => `${word}: ${sites.filter(s => s.status === status).length}`)];

export const row = (s: SiteCard) => [s.name, s.customer, STATUS_WORDS[s.status], shortDate(s.start), shortDate(s.deadline), s.blocks.length, s.blocks[0], s.apartments || ''];

/** A value of the register must never run as a formula in a spreadsheet. */
function cell(value: string | number) {
  const text = String(value).replace(/^\s*[=+\-@]/, "'$&");
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** For Excel: a byte order mark so that the letters come out right, semicolons between values. */
export function csv(sites: SiteCard[], district: string, checked: string) {
  const list = ofDistrict(sites, district);
  const lines = [
    [`Стройки: ${district} район Ташкента`], ['Реестр проверен', shortDate(checked)], ['Источник', REGISTER], ['Условия', TERMS], totals(list), [],
    COLUMNS, ...list.map(row),
  ];
  return `\uFEFF${lines.map(l => l.map(cell).join(';')).join('\r\n')}\r\n`;
}
