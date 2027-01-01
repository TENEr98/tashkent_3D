// To be loaded before the engine. Time stands still and luck is always the same, so the city on this page comes out the same every time.
import { MathUtils } from 'three';

let time = () => 0;
/** From now on the page shows this time, milliseconds. */
export const follow = (stage: () => number) => { time = stage; };

const RealDate = Date;
/** The day matters to nobody: every order names its own. */
const START = RealDate.UTC(2026, 5, 15, 8);
globalThis.Date = class extends RealDate {
  constructor(...when: [number]) { super(...(when.length ? when : [START + time()] as [number])); }
  static override now = () => START + time();
} as DateConstructor;
performance.now = () => time();
Math.random = () => MathUtils.seededRandom();
