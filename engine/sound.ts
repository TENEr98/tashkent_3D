// The sound of the city: a rule that says how loud everything is, and a small player on WebAudio.
// The recordings and their authors are listed in frontend/public/credits.html.

import { SECONDS, usul } from './usul.ts';

export type Layer = 'traffic' | 'birds' | 'crickets' | 'rain' | 'wind' | 'water' | 'crowd' | 'music';
export type Shot = 'pass' | 'horn' | 'pigeon' | 'myna' | 'crow' | 'cup' | 'dog' | 'steps';
/** What is around the listener. Distances in metres, null: there is none nearby. */
export interface Hearing { height: number; hour: number; month: number; rain: number; wind: number; cars: number; carSpeed: number; people: number; trees: number; water: number | null; teahouse: number | null; /** To a car with music in it. */ music: number | null }

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Loudness of every layer 0..1 and how often a minute each single sound is heard. */
export function mix(h: Hearing): { layers: Record<Layer, number>; shots: Record<Shot, number> } {
  // Everything on the ground fades with height and is gone at 400 m: only the wind is left.
  const near = clamp((400 - h.height) / 340);
  const night = h.hour >= 20 || h.hour < 5;
  const day = !night;
  const dawn = h.hour >= 5 && h.hour < 10;
  const winter = h.month >= 11 || h.month <= 2;
  const summer = h.month >= 6 && h.month <= 9;
  const dry = 1 - clamp(h.rain / 2) * 0.8;
  const green = clamp(h.trees / 40);
  const birds = (dawn ? 1 : day ? 0.45 : 0) * (winter ? 0.5 : 1) * dry * near;
  const chance = (yes: boolean, rate: number) => (yes ? rate * near : 0);
  return {
    layers: {
      traffic: clamp(h.cars / 20) * (0.6 + 0.4 * clamp(h.carSpeed / 12)) * near,
      birds: birds * (0.35 + 0.65 * green),
      crickets: night && summer && !h.rain ? (1 - 0.6 * clamp(h.cars / 20)) * (0.5 + 0.5 * green) * near : 0,
      rain: h.rain > 0 ? (0.25 + 0.75 * clamp(h.rain / 4)) * near : 0,
      // Wind grows with height and stays when all else is gone.
      wind: clamp(0.04 + clamp(h.wind / 40) * 0.4 + clamp(h.height / 500) * 0.45),
      water: h.water === null ? 0 : clamp(1 - h.water / 60) * near,
      crowd: clamp(h.people / 30) * near,
      music: h.music === null ? 0 : clamp(1 - h.music / 20) ** 2 * near,
    },
    shots: {
      pass: chance(h.cars > 0, Math.min(14, h.cars * 0.7)),
      horn: chance(h.cars >= 6, night ? 0.3 : 1.5),
      pigeon: chance(day && h.rain === 0, 3),
      myna: chance(day && h.rain === 0, (dawn ? 6 : 2) * (0.3 + 0.7 * green)),
      crow: chance(day && winter, 4),
      cup: chance(h.teahouse !== null && h.teahouse < 20, 8),
      dog: chance(night && h.trees > 0, 0.6),
      steps: h.height < 15 ? chance(h.people > 0, Math.min(20, h.people * 2)) : 0,
    },
  };
}

/** Distance from a point to a line of flat x, z pairs; a ring is closed and a point inside it is at zero. */
export function toLine(p: number[], x: number, z: number, ring = false): number {
  let best = Infinity, inside = false;
  for (let i = 0, n = p.length; i < n - (ring ? 0 : 2); i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[(i + 2) % n], p[(i + 3) % n]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    if (ring && az > z !== bz > z && x < ax + ((z - az) / dz) * dx) inside = !inside;
  }
  return inside ? 0 : best;
}

// A loop file holds its period and half a second of it again: AAC adds silence of unknown length at the ends.
const LOOP_FROM = 0.25;
const LOOPS = { traffic: 'traffic', birds: 'sparrows', swifts: 'swifts', crickets: 'crickets', rain: 'rain', water: 'water' } as const;
const SHOTS: Record<Shot, string[]> = {
  pass: ['pass-1', 'pass-2'], horn: ['horn-1', 'horn-2'], pigeon: ['pigeon', 'dove'], myna: ['myna'],
  crow: ['rook'], cup: ['cup'], dog: ['dog'], steps: ['steps'],
};
/** How loud each is against the others: the files themselves are all levelled. */
const LEVEL: Record<Layer | Shot, number> = {
  traffic: 0.8, birds: 0.6, crickets: 0.35, rain: 0.9, wind: 0.5, water: 0.7, crowd: 0.25, music: 0.55,
  pass: 0.5, horn: 0.25, pigeon: 0.5, myna: 0.45, crow: 0.5, cup: 0.5, dog: 0.3, steps: 0.4,
};
const PERIOD = 0.5; // how often the scene calls set()

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private gains: Partial<Record<Layer | 'swifts', GainNode>> = {};
  private buffers = new Map<string, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private on = false;
  private loud = 0.7;

  get volume() { return this.loud; }
  set volume(v: number) {
    this.loud = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  /** Must be called from a click or a key press, or the browser keeps silent. */
  start(): Promise<void> {
    this.on = true;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.loud;
      this.master.connect(this.ctx.destination);
      document.addEventListener('visibilitychange', this.awake);
      this.synth();
    }
    void this.ctx.resume();
    return (this.loading ??= this.load().catch(error => {
      this.loading = null; // the next press tries again
      throw error;
    }));
  }

  stop(): void {
    this.on = false;
    void this.ctx?.suspend();
  }

  set(h: Hearing): void {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const { layers, shots } = mix(h);
    const summer = h.month >= 5 && h.month <= 8;
    for (const [name, node] of Object.entries(this.gains) as [Layer | 'swifts', GainNode][]) {
      const layer = name === 'swifts' ? 'birds' : name;
      node.gain.setTargetAtTime(name === 'swifts' && !summer ? 0 : layers[layer] * LEVEL[layer], ctx.currentTime, 0.7);
    }
    for (const [name, rate] of Object.entries(shots) as [Shot, number][]) {
      // By chance, so the gaps are never the same.
      if (Math.random() < (rate * PERIOD) / 60) this.fire(name);
    }
  }

  private awake = () => {
    if (document.hidden) void this.ctx?.suspend();
    else if (this.on) void this.ctx?.resume();
  };

  private async load() {
    const names = [...Object.values(LOOPS), ...Object.values(SHOTS).flat()];
    await Promise.all(names.filter(n => !this.buffers.has(n)).map(async name => {
      const res = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.m4a`);
      if (!res.ok) throw new Error(`sound ${name}: HTTP ${res.status}`);
      this.buffers.set(name, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
    }));
    for (const [layer, name] of Object.entries(LOOPS) as [Layer | 'swifts', string][]) {
      const buffer = this.buffers.get(name)!;
      this.gains[layer] = this.loop(buffer, LOOP_FROM, buffer.duration - LOOP_FROM);
    }
  }

  private loop(buffer: AudioBuffer, from: number, to: number, ...through: AudioNode[]) {
    const source = new AudioBufferSourceNode(this.ctx!, { buffer, loop: true, loopStart: from, loopEnd: to });
    const gain = new GainNode(this.ctx!, { gain: 0 });
    [...through, gain, this.master].reduce<AudioNode>((a, b) => a.connect(b), source);
    source.start(0, from + Math.random() * (to - from));
    return gain;
  }

  /** Wind and the shuffle of a crowd are not recordings: filtered noise made here. */
  private synth() {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const noise = (seconds: number, swell: (t: number) => number) => {
      const buffer = ctx.createBuffer(1, seconds * rate, rate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * swell(i / rate);
      return buffer;
    };
    // Every swell fits a whole number of times into the loop, so its seam is not heard.
    const wave = (t: number, times: number, seconds: number) => Math.sin((2 * Math.PI * times * t) / seconds);
    this.gains.wind = this.loop(noise(11, t => 0.6 + 0.25 * wave(t, 2, 11) + 0.15 * wave(t, 5, 11)), 0, 11, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420 }));
    this.tune();
    this.gains.crowd = this.loop(noise(13, t => 0.15 + Math.max(0, wave(t, 23, 13) * wave(t, 37, 13)) * 0.8), 0, 13, new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1200, Q: 0.6 }));
  }

  /** Through the glass of the doors: mostly the drum and the bass. */
  private tune() {
    const ctx = this.ctx!, rate = 12_000, buffer = ctx.createBuffer(1, Math.round(SECONDS * rate), rate);
    buffer.copyToChannel(usul(rate), 0);
    this.gains.music = this.loop(buffer, 0, buffer.duration, new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 640, Q: 0.5 }));
  }

  /** Somebody close by sounds the horn. */
  honk() {
    if (this.ctx && this.on && !document.hidden) this.fire('horn');
  }
  /** Compressed air lets go: the doors of a bus. */
  hiss() {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const now = ctx.currentTime, air = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.7), ctx.sampleRate), data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.min(1, i / 900) * (1 - i / data.length) ** 2;
    const tone = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 2600 });
    tone.frequency.exponentialRampToValueAtTime(900, now + 0.6);
    const source = new AudioBufferSourceNode(ctx, { buffer: air });
    source.connect(tone).connect(new GainNode(ctx, { gain: 0.16 })).connect(this.master);
    source.start();
  }
  /** Metal on metal, `blow` metres a second fast: a dull thud, and the harder it was the longer things rattle. */
  bang(blow: number) {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const loud = Math.min(1, 0.2 + blow / 14), long = 0.15 + loud * 0.5, now = ctx.currentTime;
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * long), ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3 * (Math.random() < 0.35 ? 1 : 0.35);
    const metal = new AudioBufferSourceNode(ctx, { buffer: noise }), tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900 + blow * 90, Q: 0.7 });
    const thud = new OscillatorNode(ctx, { type: 'sine', frequency: 90 }), body = new GainNode(ctx, { gain: loud * 0.9 });
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    body.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    metal.connect(tone).connect(new GainNode(ctx, { gain: loud * 0.8 })).connect(this.master);
    thud.connect(body).connect(this.master);
    metal.start();
    thud.start();
    thud.stop(now + 0.25);
  }
  /** A wheel drops so many metres: a dull knock from below, and a loose iron lid rings after it. */
  bump(deep: number, rattles: boolean) {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const now = ctx.currentTime, loud = Math.min(0.5, 0.05 + deep * 5);
    const knock = new OscillatorNode(ctx, { type: 'triangle', frequency: 74 }), body = new GainNode(ctx, { gain: loud });
    knock.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    body.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    knock.connect(body).connect(this.master);
    knock.start();
    knock.stop(now + 0.14);
    if (rattles) for (const [pitch, after, long] of [[512, 0.015, 0.16], [1187, 0.018, 0.11], [1930, 0.06, 0.07], [530, 0.1, 0.12]]) {
      const ring = new OscillatorNode(ctx, { type: 'sine', frequency: pitch }), fades = new GainNode(ctx, { gain: 0 });
      fades.gain.setValueAtTime(loud * 0.35, now + after);
      fades.gain.exponentialRampToValueAtTime(0.0006, now + after + long);
      ring.connect(fades).connect(this.master);
      ring.start(now + after);
      ring.stop(now + after + long + 0.01);
    }
  }
  /** Birds take wing: quick soft claps, more of them the more there are. */
  wings(birds: number) {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const now = ctx.currentTime, loud = Math.min(0.16, 0.05 + birds * 0.02);
    for (let b = 0; b < Math.min(3, birds); b++) for (let k = 0; k < 7; k++) {
      const at = now + b * 0.06 + k * (0.085 + b * 0.007), clap = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.045), ctx.sampleRate), data = clap.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length) ** 2;
      const source = new AudioBufferSourceNode(ctx, { buffer: clap });
      source.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900 + b * 260, Q: 0.9 })).connect(new GainNode(ctx, { gain: loud * (1 - k / 8) })).connect(this.master);
      source.start(at);
    }
  }
  /** The relay of the indicators: tick, and a little lower, tock. */
  tick(on: boolean) {
    const { ctx } = this;
    if (!ctx || !this.on || document.hidden) return;
    const click = new OscillatorNode(ctx, { type: 'square', frequency: on ? 1900 : 1500 }), gain = new GainNode(ctx, { gain: 0.035 });
    gain.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + 0.02);
    click.connect(gain).connect(this.master);
    click.start();
    click.stop(ctx.currentTime + 0.025);
  }

  /** A bowl is put back on the table at which the listener sits. */
  clink() {
    if (this.ctx && this.on && !document.hidden) this.fire('cup');
  }

  private fire(shot: Shot) {
    const list = SHOTS[shot];
    const buffer = this.buffers.get(list[Math.floor(Math.random() * list.length)]);
    if (!buffer) return;
    const ctx = this.ctx!;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: 0.94 + Math.random() * 0.12 });
    const gain = new GainNode(ctx, { gain: LEVEL[shot] * (0.5 + Math.random() * 0.5) });
    source.connect(gain).connect(new StereoPannerNode(ctx, { pan: Math.random() * 1.6 - 0.8 })).connect(this.master);
    source.start(ctx.currentTime + Math.random() * PERIOD);
  }
}
