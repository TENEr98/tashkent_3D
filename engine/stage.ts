import type { Found } from './actors.ts';
import { isLoading } from './models/assets.ts';
import type { CityScene, Spot } from './scene.ts';
import type { Weather } from './sky/weather.ts';

const RATE = 30;
/** What has arrived gets its turn. */
const breath = () => new Promise<void>(done => setTimeout(done));

/**
 * The way to run the city from outside, one frame at a time: for pictures, films and checks. Between calls it stands still and costs nothing.
 * The same calls give the same picture, provided the page tells the time by `now` and not by the real clock: see tools/studio/page.
 */
export class Stage {
  /** Milliseconds of life since the moment was chosen. */
  now = 0;
  private scene: CityScene;
  private year: number | null = null;
  /** Nobody has lived yet since the moment was chosen. */
  private asleep = true;

  constructor(scene: CityScene) {
    this.scene = scene;
    scene.freeze();
  }

  /** Everything around the camera is loaded and in its place. Rejects when a part of the city cannot be had. */
  async ready() {
    // Quiet twice in a row: what has come may ask for more.
    for (let quiet = 0; quiet < 2; quiet = this.scene.settle(this.now) ? quiet + 1 : 0) do await breath(); while (isLoading());
  }

  /** The city lives on for so many seconds, a thirtieth at a step. Nothing is drawn. The first step after `moment` fills the streets anew. */
  step(seconds: number) {
    if (this.asleep) this.scene.restart(this.now);
    this.asleep = false;
    for (let left = Math.round(seconds * RATE); left > 0; left--) this.scene.live(1 / RATE, (this.now += 1000 / RATE));
  }

  /** Exactly one frame, all its shadows included. */
  draw() {
    this.scene.draw(this.now);
  }

  /** Metres, and the lens in millimetres of a full-frame camera; without it the city is seen as visitors see it. */
  camera({ from, to, lens }: { from: Spot; to: Spot; lens?: number }) {
    // The frame of such a camera is 24 mm high.
    this.scene.look(from, to, lens && (Math.atan(12 / lens) * 360) / Math.PI);
  }

  /** Stops the clock at this moment; the life of the streets begins again from here. */
  moment({ date, hour, weather, year = null }: { date: string; hour: number; weather: Weather | null; year?: number | null }) {
    this.now = 0;
    this.asleep = true;
    if (year !== this.year) this.scene.showYear((this.year = year));
    this.scene.setMoment(date, hour, weather);
  }

  /**
   * What there is of a kind, the nearest first: 'car' or a model of car with all its trims, 'person', 'bus', 'train', 'topchan', 'landmark'.
   * `size` is length, height and width; `heading` is in radians from east to south.
   */
  find(what: string, near: Spot): Found[] {
    return this.scene.find(what, near);
  }

  /** What stands between the two places, or around one of them: null when nothing does. The famous place called `but` is looked through. */
  between(from: Spot, to: Spot, but?: string) {
    return this.scene.between(from, to, but);
  }

  /** Nothing stands between the two places. */
  clear(from: Spot, to: Spot) {
    return !this.between(from, to);
  }
}
