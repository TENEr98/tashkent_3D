import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cityIndex } from './cityIndex.ts';
import { answers, labelled } from '../../../shared/lib/find.ts';
import { pace } from '../../../../../tools/pace.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../../../public/city/${file}.json`, import.meta.url), 'utf8'));
const city = cityIndex(read('search'), read('addresses'), read('old-names'), read('transport').metro);
const districts = read('districts');

/** What the list under the field says, from the top. */
function lines(query: string) {
  const { found, old, like } = answers(city, query);
  return [...labelled(found, districts).map(r => r.label), ...old.map(o => o.street.n), ...labelled(like, districts).map(r => r.label)];
}

/** As people write, and what they mean, by its name in the data of the city. */
const ASKED: [query: string, answer: RegExp][] = [
  ['Чорсу', /^Чорсу/],
  ['chorsu', /^Чорсу/],
  ['Чарсу', /^Чорсу/],
  ['Чорсу бозори', /^Базар Чорсу$/],
  ['базар чорсу', /^Базар Чорсу$/],
  ['Сергели', /^Сергели/],
  ['метро Сергели', /^Станция метро «Сергели»$/],
  ['Юнусабад', /^Юнусабад/],
  ['yunusobod', /^Юнусабад/],
  ['Чиланзар', /^Чиланзар/],
  ['чиланзар 5', /^Чиланзар-5/],
  ['Chilonzor', /^Чиланзар/],
  ['Космонавтов', /Космонавтов/],
  ['Kosmonavtlar', /Космонавтов/],
  ['метро косманавтов', /Космонавтов/],
  ['Пахтакор', /^Пахтакор|«Пахтакор»/],
  ['станция Чаштепа', /«Чаштепа»|Чаштепа/],
  ['Амира Темура 15', /^Amir Temur.*, 15$/],
  ['Амира Тимура 15', /^Amir Temur.*, 15$/],
  ['ул. Навои 5', /Navoiy.*, 5$/],
  ['Alisher Navoiy ko\'chasi 11', /^Alisher Navoiy.*, 11$/],
  ['Шота Руставели, д.12', /Rustaveli.*, 12$/],
  ['Шота Руставелли 12', /Rustaveli.*, 12/],
  ['Фархадский базар', /^Фархадский базар$/],
  ['Алайский базар', /Алайский/],
  ['oloy bozori', /Алайский/],
  ['Паркентский базар', /ПАРКЕНТСКИЙ РЫНОК/i],
  ['Госпиталка', /^Госпиталка$/],
  ['Мирабадский район', /^Мирабадский район/],
  ['Юнусабадский р-н', /^Юнусабадский район/],
  ['Шайхантахур', /^Шайхантахур/],
  ['яккасарой', /Яккасарай|Yakkasaroy/],
  ['Куйлюк', /^Куйлюк/],
  ['Минор', /^Минор/],
  ['Бодомзор', /Бодомзор|Бадамзар/],
  ['Хадра', /^Хадра/],
  ['Пушкинская', /Пушкинская|Мустакиллик проспект/],
  ['улица Энгельса', /Амира (Темура|Тимура) проспект/],
  ['ул.Энгельса', /Амира (Темура|Тимура) проспект/],
  ['Луначарского', /Буюк Ипак Йули/],
  ['Максима Горького', /Феруза|Боткина|Горького/],
  ['телебошня', /телебашня/i],
  ['Телебашня', /^Телебашня$/],
  ['Гастиница Узбекистан', /Узбекистан/],
  ['Хазрати Имам', /^Хазрати Имам$/],
  ['magic city', /^Magic City$/],
  ['Ботанический сад', /^Ботанический [Сс]ад/],
  ['зоопарк', /^Зоопарк$/],
  ['ЦУМ', /^ЦУМ$/],
  ['ташкент сити', /Ташкент.Сити|Tashkent City/],
];

test('fifty queries of living people: at least 47 are answered among the first three, each within 100 ms', () => {
  assert.equal(ASKED.length, 50);
  answers(city, 'разогрев');
  const most = 100 * pace();
  const missed = ASKED.flatMap(([query, answer]) => {
    // Processor time, the best of three: the clock on the wall also counts what the tests run beside this one take.
    let [three, took] = [[] as string[], Infinity];
    for (let turn = 0; turn < 3 && !(took < most); turn++) {
      const from = process.cpuUsage();
      three = lines(query).slice(0, 3);
      const { user, system } = process.cpuUsage(from);
      took = Math.min(took, (user + system) / 1000);
    }
    assert.ok(took < most, `${query}: ${took} ms, at most ${most.toFixed(0)} on a core that is as slow as this one is now`);
    return three.some(line => answer.test(line)) ? [] : [`${query}: ${three.join('; ')}`];
  });
  assert.ok(missed.length <= 3, missed.join('\n'));
});

test('what is called exactly so is always first', () => {
  for (const query of ['Чорсу', 'Сергели', 'Юнусабад', 'Чиланзар', 'Хадра', 'Минор', 'Телебашня', 'Фархадский базар', 'зоопарк', 'ЦУМ', 'Куйлюк', 'Magic City', 'Госпиталка']) {
    assert.equal(lines(query)[0].split(',')[0].toLowerCase(), query.toLowerCase(), query);
  }
});

test('the complaint about Sergeli: the places so called come first, and no line is said twice', () => {
  const three = lines('Сергели').slice(0, 3);
  assert.ok(three.every(line => /^(Станция метро «)?Сергели»?(,|$)/.test(line)), three.join('; '));
  assert.equal(new Set(lines('Сергели')).size, lines('Сергели').length);
});
