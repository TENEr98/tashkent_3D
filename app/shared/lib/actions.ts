// What can be done from the card of a thing: the same words everywhere, and no button without something behind it.
export const ACTIONS = { fly: 'Подлететь', enter: 'Войти', route: 'Маршрут', near: 'Что рядом', window: 'Вид из окна', stand: 'Встать здесь', sites: 'Что строится рядом' } as const;
export type Action = keyof typeof ACTIONS;

/** Which of them a thing of each kind may have at all. */
export const OF = {
  house: ['fly', 'enter', 'route', 'near', 'window', 'stand', 'sites'],
  /** A famous place has no made-up rooms to walk into. */
  monument: ['fly', 'route', 'near', 'window', 'stand'],
  place: ['fly', 'route', 'near'],
  site: ['fly', 'route', 'near', 'window'],
  station: ['fly', 'enter', 'route', 'near'],
  park: ['fly', 'route', 'near'],
  walker: ['fly'],
  street: [],
} as const satisfies Record<string, readonly Action[]>;
export type Kind = keyof typeof OF;

export type Handlers = Partial<Record<Action, () => void>>;

export const actionsOf = (kind: Kind, handlers: Handlers) =>
  (OF[kind] as readonly Action[]).flatMap(action => {
    const run = handlers[action];
    return run ? [{ action, name: ACTIONS[action], run }] : [];
  });
