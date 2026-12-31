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

test('what cannot be understood is said, not guessed', () => {
  for (const [args, says] of [
    [[], /Какое место/], [['1,2', '3,4'], /одно/], [['1,2,3'], /два числа или пять/], [['Чорсу'], /«Чорсу»/], [['4,25', '--view', 'улица'], /--view/], [['4,25', '--time', '25:00'], /--time/], [['4,25', '--time', '21:75'], /--time/],
    [['4,25', '--date', '2026-02-30'], /--date/], [['4,25', '--weather', 'дождь'], /--weather/], [['4,25', '--weather', '{"rian":2}'], /rian/], [['4,25', '--lens', '0'], /--lens/], [['4,25', '--size', '20000x20000'], /--size/], [['4,25', '--out', 'a.gif'], /--out/],
  ]) assert.throws(() => read(args), says, args.join(' '));
});
