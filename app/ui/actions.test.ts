import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, type Action, actionsOf, type Handlers, type Kind, OF } from './actions.ts';

const all = Object.fromEntries(Object.keys(ACTIONS).map(a => [a, () => {}])) as Record<Action, () => void>;
const names = (kind: Kind, handlers: Handlers = all) => actionsOf(kind, handlers).map(a => a.name);

test('each kind of thing has its own actions, called the same everywhere', () => {
  assert.deepEqual(names('house'), ['Подлететь', 'Войти', 'Маршрут', 'Что рядом', 'Вид из окна', 'Встать здесь', 'Что строится рядом']);
  assert.deepEqual(names('monument'), ['Подлететь', 'Маршрут', 'Что рядом', 'Вид из окна', 'Встать здесь']);
  assert.deepEqual(names('place'), ['Подлететь', 'Маршрут', 'Что рядом']);
  assert.deepEqual(names('site'), ['Подлететь', 'Маршрут', 'Что рядом', 'Вид из окна']);
  assert.deepEqual(names('station'), ['Подлететь', 'Войти', 'Маршрут', 'Что рядом']);
  assert.deepEqual(names('park'), ['Подлететь', 'Маршрут', 'Что рядом']);
  assert.deepEqual(names('walker'), ['Подлететь']);
  assert.deepEqual(names('street'), []);
});

test('an action with nothing behind it has no button', () => {
  for (const kind of Object.keys(OF) as Kind[]) {
    assert.deepEqual(actionsOf(kind, {}), [], kind);
    for (const { run } of actionsOf(kind, { fly: all.fly, window: undefined })) assert.equal(typeof run, 'function', kind);
  }
  assert.deepEqual(names('site', { fly: all.fly, window: undefined }), ['Подлететь']);
});
