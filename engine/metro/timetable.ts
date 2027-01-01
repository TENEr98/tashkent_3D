// How a train of the metro goes: into a station, out of it, and between two of them. One and the same movement seen from the platform and from inside.

/** Metres a second, and the seconds it takes to gather that speed or to lose it again. */
export const TOP = 20;
export const GATHER = 19;
/** Metres it takes: this far from its stop a train that comes in begins to brake. */
export const AWAY = (TOP * GATHER) / 2;
/** Seconds at a platform, and from one train to the next where nobody says how often they go. */
export const STOP = 25;
export const CYCLE = 90;

export const phase = (t: number, cycle = CYCLE) => ((t % cycle) + cycle) % cycle;
/** Where a train is `t` seconds into its round, metres from its stop, and how long until one stands at the platform (0: it does now). */
export function trainAt(t: number, cycle = CYCLE): { x: number | null; wait: number } {
  t = phase(t, cycle);
  if (t < GATHER) return { x: -AWAY * (1 - t / GATHER) ** 2, wait: GATHER - t };
  const wait = t < GATHER + STOP ? 0 : cycle - t + GATHER;
  if (!wait) return { x: 0, wait };
  const gone = (t - GATHER - STOP) / GATHER;
  return { x: gone < 1 ? AWAY * gone ** 2 : null, wait };
}
/** The second track runs half a round later. Trains keep to the right. */
export const TRACKS = [{ sign: 1, late: 0 }, { sign: -1, late: CYCLE / 2 }] as const;

/** Seconds it goes on standing there; null when none does. */
export const stays = (t: number, cycle = CYCLE) => (trainAt(t, cycle).wait ? null : GATHER + STOP - phase(t, cycle));
/** How far its doors are open, 0 to 1: a moment after it has stopped, and shut a moment before it goes. */
export function doorsAt(t: number, cycle = CYCLE) {
  const left = stays(t, cycle);
  return left === null ? 0 : Math.max(0, Math.min(1, (STOP - left - 0.7) / 1.3, (left - 1.1) / 1.6));
}

/** Seconds from one station to the next, `length` metres away. */
export const lasts = (length: number) => {
  const top = Math.min(TOP, Math.sqrt((length * TOP) / GATHER));
  return length / top + (top * GATHER) / TOP;
};
/** How far a train has got `t` seconds after it set off for a station `length` metres away, and how fast it goes. */
export function runAt(length: number, t: number) {
  const pull = TOP / GATHER, all = lasts(length);
  // On a short run it brakes before it has gathered its full speed.
  const top = Math.min(TOP, Math.sqrt(length * pull)), gather = top / pull;
  if (t <= 0 || t >= all) return { s: t <= 0 ? 0 : length, speed: 0 };
  if (t < gather) return { s: (pull * t ** 2) / 2, speed: pull * t };
  const left = all - t;
  if (left < gather) return { s: length - (pull * left ** 2) / 2, speed: pull * left };
  return { s: (pull * gather ** 2) / 2 + top * (t - gather), speed: top };
}
