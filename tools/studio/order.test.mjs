import assert from 'node:assert/strict';
import test from 'node:test';
import { read } from './order.ts';

test('a place alone is a summer noon seen from above, whatever the signs of its numbers', () => {
  const { order, town } = read(['-3613,-1646']);
  assert.deepEqual([order.at, order.date, order.hour, order.weather, order.size, town], [[-3613, -1646], '2026-06-15', 13, null, [1400, 900], false]);
  assert.deepEqual(read(['330,-760,372,2.2,-742']).order.at, [330, -760, 372, 2.2, -742]);
  assert.deepEqual(read(['-7200, 3500']).order.at, [-7200, 3500], 'with a space, as people write');
});

test('time, day, weather, lens and size are taken as they are said', () => {
  const { order, town } = read(['--time', '21:30', '4,25', '--date=2026-01-15', '--weather', '{"snow":1,"snowDepth":0.1}', '--year', '1985', '--lens', '50', '--after', '0', '--size', '640x400', '--out', 'a.png', '--town']);
  assert.deepEqual([order.at, order.hour, order.date, order.year, order.lens, order.after, order.size, order.out, town], [[4, 25], 21.5, '2026-01-15', 1985, 50, 0, [640, 400], 'a.png', true]);
  assert.deepEqual([order.weather.snow, order.weather.rain, order.weather.wind], [1, 0, 6], 'what is not named is calm');
  assert.equal(read(['4,25', '--time', '6.25']).order.hour, 6.25);
});

test('a place is also a name, an address without quotes, or a link from the browser', () => {
  assert.equal(read(['Чорсу']).order.at, 'Чорсу');
  assert.equal(read(['Амира', 'Темура', '15', '--view', 'из окна 5']).order.at, 'Амира Темура 15');
  for (const link of ['https://example.org/tashkent/#-3613,-1646,-3400,95,-1440', 'http://localhost:5173/#-3613%2C-1646%2C-3400%2C95%2C-1440']) assert.deepEqual(read([link]).order.at, [-3613, -1646, -3400, 95, -1440]);
});

test('view, side, sheet of drafts and shape of the picture are taken as they are said', () => {
  const { order } = read(['Чорсу', '--view', 'улица', '--side', 'сзади', '--around', '--format', '9:16', '--out', 'вечер-чорсу']);
  assert.deepEqual([order.view, order.side, order.around, order.size, order.out], ['улица', 'сзади', true, [1080, 1920], 'вечер-чорсу']);
  for (const [side, view] of [['север', 'снизу'], ['330', 'улица 5'], ['120', '5']]) assert.equal(read(['1,2', '--side', side, '--view', view]).order.side, side);
});

test('what cannot be understood is said, not guessed', () => {
  for (const [args, says] of [
    [[], /Какое место/], [['1,2', '3,4'], /одно/], [['1,2,3'], /два числа или пять/], [['Чорсу', '3,4'], /одно/], [['4,25', '--view', 'сбоку'], /--view/], [['4,25', '--view', 'constructor'], /--view/], [['4,25', '--side', 'сбоку'], /--side/], ...['вдоль', 'из окна 5', 'улица 5'].map(view => [['4,25', '--around', '--view', view], /--around/]), [['4,25', '--format', '4:3'], /--format/], [['4,25', '--format', '1:1', '--size', '9x9'], /вместе/],
    [['https://example.org/#site=12'], /Поделиться видом/], [['Чорсу', '--town'], /городке/], [['4,25', '--time', '25:00'], /--time/], [['4,25', '--time', '21:75'], /--time/],
    [['4,25', '--date', '2026-02-30'], /--date/], [['4,25', '--weather', 'дождь'], /--weather/], [['4,25', '--weather', '{"rian":2}'], /rian/], [['4,25', '--lens', '20'], /--lens/], [['4,25', '--lens', '300'], /--lens/], [['4,25', '--size', '20000x20000'], /--size/], [['4,25', '--out', 'a.gif'], /--out/],
  ]) assert.throws(() => read(args), says, args.join(' '));
});
