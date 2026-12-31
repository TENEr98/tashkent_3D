import { city } from '../city.ts';

export interface TaxiState {
  stage: 'pickup' | 'ride' | 'over';
  target: { x: number; z: number };
  /** Seconds left. */
  left: number;
  money: number;
  trips: number;
  /** What has just happened, for a few seconds. */
  word: string;
}
const NEAR = 11;
const fare = () => city.fare ?? { money: '', start: 5000, metre: 4, crash: 1000, step: 500 };
const sum = (money: number) => `${money.toLocaleString('ru')} ${fare().money}`.trim();

/** Fetch a passenger, take them where they want before the time runs out, again and again. */
export class Taxi {
  state: TaxiState;
  private from: { x: number; z: number };
  private pick: (x: number, z: number, min: number, max: number) => { x: number; z: number } | null;
  private fare = 0;
  private wordFor = 4;

  constructor(x: number, z: number, pick: Taxi['pick']) {
    this.pick = pick;
    this.from = { x, z };
    this.state = { stage: 'pickup', target: pick(x, z, 150, 500) ?? { x, z }, left: 75, money: 0, trips: 0, word: 'Пассажир ждёт у зелёного столба' };
  }

  private say(word: string) {
    this.state.word = word;
    this.wordFor = 4;
  }

  update(dt: number, car: { x: number; z: number; speed: number }, crashed: boolean) {
    const s = this.state;
    if (s.stage === 'over') return;
    this.wordFor -= dt;
    if (this.wordFor < 0) s.word = '';
    s.left -= dt;
    if (crashed && s.stage === 'ride') {
      this.fare = Math.max(0, this.fare - fare().crash);
      this.say(`Осторожнее! Минус ${sum(fare().crash)}`);
    }
    if (s.left <= 0) {
      s.left = 0;
      s.stage = 'over';
      s.word = '';
      return;
    }
    // One has to stop, not to race past.
    if (Math.hypot(car.x - s.target.x, car.z - s.target.z) > NEAR || Math.abs(car.speed) > 2) return;
    if (s.stage === 'pickup') {
      this.from = { x: car.x, z: car.z };
      const target = this.pick(car.x, car.z, 500, 1600);
      if (!target) return;
      const distance = Math.hypot(target.x - car.x, target.z - car.z);
      const { start, metre, step } = fare();
      this.fare = Math.round((start + distance * metre) / step) * step;
      Object.assign(s, { stage: 'ride', target, left: s.left + distance / 9 + 15 });
      this.say('Поехали! Пассажир спешит');
      return;
    }
    s.money += this.fare;
    s.trips++;
    this.say(`Спасибо! Плюс ${sum(this.fare)}`);
    Object.assign(s, { stage: 'pickup', target: this.pick(car.x, car.z, 150, 600) ?? this.from, left: s.left + 25 });
  }
}
