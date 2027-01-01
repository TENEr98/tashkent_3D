/**
 * Milliseconds between two pictures of the city for somebody who has not touched it for `idle` milliseconds; 0: every frame of the screen.
 * An open page that nobody steers went on heating the computer as if it were being played. The city lives on, only calmer, and the first
 * touch brings everything back.
 */
export function restAfter(idle: number, halted: boolean) {
  // On a pause nothing moves but what has just been loaded.
  if (halted && idle > 3_000) return 250;
  return idle > 300_000 ? 66 : idle > 30_000 ? 33 : 0;
}
