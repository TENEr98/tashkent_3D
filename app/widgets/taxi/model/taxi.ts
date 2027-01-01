/** The arrow of the taxi in words; degrees, positive to the right. */
export const side = (turn: number) => (Math.abs(turn) < 25 ? 'прямо' : Math.abs(turn) > 150 ? 'сзади' : turn > 0 ? 'направо' : 'налево');

/** The stored record may be missing or not a number at all. */
export function parseBest(text: string | null) {
  const best = Number(text);
  return Number.isFinite(best) && best > 0 ? best : 0;
}
