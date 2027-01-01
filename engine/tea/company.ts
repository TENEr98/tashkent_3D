import * as THREE from 'three';
import { bowl, china, FOOT, SPOUT, teapot } from './china.ts';
import type { Name } from '../people/people.ts';
import { BOWL, bowlOf, CLOTH, eyes, FULL, GREET, greeting, HOST, MAT, placed, POT, POUR, pouring, SIP, sipping, type Table } from './seat.ts';
import { Sitter } from './sitter.ts';

/** Somebody at the visitor's table as the street knows them: the model, its tones, and where they sit. */
export interface Neighbour { id: number; name: Name; skin: THREE.Color; clothes: THREE.Color; tall: number; x: number; y: number; z: number; heading: number }

const OWNER = -1;
/** Who may keep a teahouse; one of them is never at the table already. */
const HOSTS: Name[] = ['m05', 'm03', 'm14', 'm02', 'b06', 'm08', 'm17'];
const WHITE = new THREE.Color('#ffffff');
const TANNED = new THREE.Color(0.94, 0.88, 0.84);

/** One of the company. `act` began at `from`; `say` is how much of a talker they are at the moment. */
interface Mate {
  id: number; who: Sitter; bowl: Bowl; say: number;
  act: { kind: 'greet' | 'sip' | 'pour'; from: number; before: number } | null;
  /** When they will next drink, seconds. */
  thirst: number;
}

/** Black tea takes the blue and the green out of whatever is seen through it: amber where it is shallow, dark over the bottom. */
const brew = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false, fog: false, transparent: true });
const tinted = (shape: THREE.BufferGeometry, tone: (i: number) => string) =>
  shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: shape.getAttribute('position').count }, (_, i) => new THREE.Color(tone(i)).toArray()).flat(), 3));
const pool = () => tinted(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), i => (i ? '#eeb060' : '#a8480f'));

/** The ball the inside of a bowl is a part of, and how high the tea stands in it. */
const ROUND = { middle: 0.0379, radius: 0.0488 };
const top = (level: number) => -0.009 + Math.max(0.02, level) * 0.036;

/** A bowl with its own share of tea. */
class Bowl {
  readonly mesh = new THREE.Group();
  level = FULL;
  /** Off the table at the last look. */
  raised = false;
  private tea = new THREE.Mesh(pool(), brew);
  home = new THREE.Vector3();
  constructor(shape: THREE.BufferGeometry) {
    this.mesh.add(new THREE.Mesh(shape, china()), this.tea);
    for (const o of this.mesh.children) o.castShadow = o.receiveShadow = true;
  }
  put(at: THREE.Vector3, turn: THREE.Quaternion) {
    this.mesh.position.copy(at);
    this.mesh.quaternion.copy(turn);
    // Inside it is a part of a ball, so however it is tipped the tea stays level and there is as much of it.
    const deep = ROUND.middle - top(this.level);
    const up = Y.clone().applyQuaternion(turn.clone().invert());
    this.tea.visible = this.level > 0.015;
    this.tea.position.set(0, ROUND.middle, 0).addScaledVector(up, -deep);
    this.tea.quaternion.setFromUnitVectors(Y, up);
    this.tea.scale.setScalar(Math.sqrt(ROUND.radius ** 2 - deep ** 2) * 0.985);
  }
}

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const STILL = new THREE.Quaternion();

/**
 * The visitor at a tea table and those who sit there: bowls, the teapot and every hand that takes them.
 * There is always a host, who greets, pours and pours again.
 */
export class Company {
  readonly group = new THREE.Group();
  table: Table | null = null;
  private shape = bowl(48);
  private own = new Bowl(this.shape);
  private pot = new THREE.Mesh(teapot(), china());
  private stream = new THREE.Mesh(tinted(new THREE.CylinderGeometry(0.0032, 0.0022, 1, 8).translate(0, -0.5, 0), () => '#d98a35'), brew);
  private steam = steam();
  private known = new Map<string, Sitter | null>();
  private mates: Mate[] = [];
  private guest: Sitter | null = null;
  /** The visitor's sip: when it began, and how full the bowl was. */
  private drinks: { from: number; before: number } | null = null;
  private since = 0;
  private met = false;
  private speaker = { id: OWNER, until: 0 };
  /** Called when somebody puts a bowl on the table. */
  clink = () => {};

  constructor() {
    this.own.mesh.add(this.steam);
    this.pot.castShadow = this.pot.receiveShadow = true;
    this.group.add(this.own.mesh, this.pot, this.stream);
    this.group.visible = false;
  }

  /** Is this one of the street drawn here instead? */
  has = (id: number) => this.mates.some(m => m.id === id);
  /** Share of the visitor's bowl that is full. */
  get level() {
    return this.own.level;
  }

  /** How much the eyes of the visitor follow the bowl by themselves: while a hand goes for it, and while it is filled. */
  glance(now: number) {
    const pours = this.mates[0]?.act?.kind === 'pour' ? now - this.mates[0].act.from : -1;
    const drinks = this.drinks ? now - this.drinks.from : -1;
    return Math.max(rise(pours, 0.5, 2.2, 4.4, 5.6), rise(drinks, 0, 0.7, 1.2, 2.1), rise(drinks, 3.1, 3.7, 4.2, 5));
  }

  /** `now` in seconds. */
  lay(table: Table | null, now = 0) {
    for (const m of this.mates) this.group.remove(m.who.group, m.bowl.mesh);
    if (this.guest) this.group.remove(this.guest.group);
    Object.assign(this, { table, mates: [], drinks: null, met: false, since: now });
    this.group.visible = !!table;
    this.own.level = 0;
    if (!table) return;
    this.own.home.set(...this.on(BOWL[0], BOWL[1], CLOTH + FOOT));
    this.call('guest');
  }
  /** Asks for the models beforehand, while the visitor is on the way. */
  prepare() {
    for (const name of ['guest', HOSTS[0]]) this.call(name);
  }
  private on(ahead: number, aside: number, y: number): [x: number, y: number, z: number] {
    const [x, z] = placed(this.table!, ahead, aside);
    return [x, y, z];
  }

  /** Somebody in full detail, or nothing while they are on their way. */
  private call(name: string) {
    if (!this.known.has(name)) {
      this.known.set(name, null);
      Sitter.load(name).then(
        who => this.known.set(name, who),
        error => console.error(`${name} is seen only from afar`, error),
      );
    }
    return this.known.get(name) ?? null;
  }

  /** The visitor drinks; false while the bowl is empty or already at the lips. */
  sip(now: number) {
    if (!this.table || this.drinks !== null || this.own.level < 0.01 || this.mates.some(m => m.act?.kind === 'pour')) return false;
    this.drinks = { from: now, before: this.own.level };
    return true;
  }

  /** Those who sit down get their full likeness as soon as it has come. */
  private seat(neighbours: Neighbour[], now: number) {
    const table = this.table!;
    const hosts = (n: Neighbour) => Math.hypot(n.x - placed(table, HOST[0], HOST[1])[0], n.z - placed(table, HOST[0], HOST[1])[1]) < 0.3;
    const all = [...neighbours];
    if (!all.some(hosts)) {
      const [x, z] = placed(table, HOST[0], HOST[1]);
      all.push({ id: OWNER, name: HOSTS.find(name => !all.some(n => n.name === name))!, skin: TANNED, clothes: WHITE, tall: 0.98, x, y: 0.62, z, heading: table.angle + (HOST[2] * Math.PI) / 2 });
    }
    for (const m of [...this.mates]) if (!all.some(n => n.id === m.id)) {
      this.group.remove(m.who.group, m.bowl.mesh);
      this.mates.splice(this.mates.indexOf(m), 1);
    }
    let waiting = 0;
    for (const n of all) {
      if (this.has(n.id)) continue;
      const who = this.call(n.name);
      if (!who || this.mates.some(m => m.who === who)) {
        waiting++;
        continue;
      }
      who.wear(n.skin, n.clothes);
      who.place(n.x, n.y, n.z, n.heading, n.tall);
      const mate: Mate = { id: n.id, who, bowl: new Bowl(this.shape), say: 0, act: null, thirst: now + 9 + this.mates.length * 11 };
      const [dx, dz] = [n.x - table.x, n.z - table.z];
      const [c, s] = [Math.cos(table.angle), Math.sin(table.angle)];
      mate.bowl.home.set(...this.on(...bowlOf(dx * c + dz * s, dz * c - dx * s), CLOTH + FOOT));
      if (hosts(n)) this.mates.unshift(mate);
      else this.mates.push(mate);
      this.group.add(who.group, mate.bowl.mesh);
    }
    return waiting;
  }

  /** The hand of `who` with a bowl at one moment of a sip; `lips` is where the bowl goes. */
  private drink(who: Sitter, cup: Bowl, t: number, before: number, lips: THREE.Vector3) {
    const { arm, hold, lift, tip, drunk } = sipping(t);
    const at = cup.home.clone().lerp(lips, lift);
    at.y += Math.sin(Math.PI * lift) * 0.03;
    const turn = who.facing(who.moves.grips.bowl, at, lift);
    // Tipped towards the one who drinks, whichever way the hand holds it.
    const face = lips.clone().sub(who.eyes).setY(0).normalize();
    turn.premultiply(new THREE.Quaternion().setFromAxisAngle(face.cross(Y).normalize(), tip * 0.58));
    who.hold(who.moves.grips.bowl, at, turn, arm, hold, lift);
    cup.level = before - (FULL / 3) * drunk;
    if (drunk === 1 && lift === 0 && cup.raised) this.clink();
    cup.raised = lift > 0;
    // In the hand once it is held: nobody's arm is as long as another's.
    cup.put(at, hold > 0 ? STILL.clone().slerp(turn, smooth(lift * 6)) : STILL);
  }

  /** `cold`: 0 in the heat, 1 in the frost; `height` of the picture in pixels. */
  update(now: number, camera: THREE.PerspectiveCamera, height: number, cold: number, neighbours: Neighbour[]) {
    const { table, own, pot, stream } = this;
    if (!table) return;
    const waiting = this.seat(neighbours, now);
    const host = this.mates[0]?.id !== undefined && this.isHost(this.mates[0]) ? this.mates[0] : null;
    if (!this.met && host && (!waiting || now - this.since > 6)) {
      this.met = true;
      this.mates.forEach((m, i) => (m.act = { kind: 'greet', from: now + 0.5 + i * 0.35, before: 0 }));
    }
    // Without a host, on a slow line, there is tea in the bowl all the same.
    if (!host && now - this.since > 12 && !own.level && this.drinks === null) own.level = FULL;
    if (host && this.met && !host.act && own.level < 0.01 && this.drinks === null) host.act = { kind: 'pour', from: now + 0.6, before: 0 };
    this.converse(now);

    pot.position.set(...this.on(POT[0], POT[1], CLOTH));
    pot.quaternion.setFromAxisAngle(Y, -table.angle + 0.9);
    stream.visible = false;
    own.put(own.home, STILL);
    for (const mate of this.mates) this.live(mate, now, camera.position);

    const guest = this.call('guest');
    if (guest) {
      if (guest !== this.guest) this.welcome(guest);
      guest.pose(now, 0);
      if (this.drinks !== null) {
        const t = now - this.drinks.from;
        const lips = new THREE.Vector3(0, -0.085, -0.19).applyMatrix4(camera.matrixWorld);
        this.drink(guest, own, t, this.drinks.before, lips);
        if (t >= SIP) this.drinks = null;
      }
    } else if (this.drinks !== null && now - this.drinks.from > 1) {
      own.level = Math.max(0, own.level - FULL / 3);
      this.drinks = null;
    }
    const { uniforms } = this.steam.material;
    uniforms.time.value = now;
    uniforms.thick.value = own.level > 0.02 ? 0.1 + cold * 0.22 : 0;
    uniforms.size.value = height;
  }
  private isHost(m: Mate) {
    const [x, z] = placed(this.table!, HOST[0], HOST[1]);
    return Math.hypot(m.who.group.position.x - x, m.who.group.position.z - z) < 0.3;
  }

  /** The visitor's own body: its eyes are where the camera is. */
  private welcome(guest: Sitter) {
    if (this.guest) this.group.remove(this.guest.group);
    this.guest = guest;
    guest.wear(TANNED, WHITE);
    const [x, , z] = eyes(this.table!);
    guest.place(x, MAT, z, this.table!.angle);
    guest.pose(0, 0);
    const seen = guest.eyes;
    guest.group.position.x += x - seen.x - Math.cos(this.table!.angle) * 0.03;
    guest.group.position.z += z - seen.z - Math.sin(this.table!.angle) * 0.03;
    this.group.add(guest.group);
  }

  /** One talks, the others listen, and by turns. */
  private converse(now: number) {
    if (now < this.speaker.until || this.mates.length < 1) return;
    const free = this.mates.filter(m => !m.act && m.id !== this.speaker.id);
    const next = free[Math.floor(Math.random() * free.length)];
    // Alone with the guest the host now and then says nothing.
    this.speaker = { id: next?.id ?? NaN, until: now + 5 + Math.random() * 6 };
  }

  private live(mate: Mate, now: number, guest: THREE.Vector3) {
    const { who, bowl: cup } = mate;
    const speaks = this.met && !mate.act && this.speaker.id === mate.id;
    mate.say += ((speaks ? 1 : 0) - mate.say) * 0.05;
    who.pose(now + (mate.id % 7) * 1.7, mate.say);
    const t = mate.act ? now - mate.act.from : 0;
    const talker = this.mates.find(m => m.id === this.speaker.id);
    // Whoever talks looks now at the guest, now at the others.
    const others = this.mates.filter(m => m !== mate);
    const listener = Math.floor(now / 3.7) % 2 && others.length ? others[Math.floor(now / 7.4) % others.length].who.eyes : guest;
    const sees = speaks ? listener : (talker && talker !== mate ? talker.who.eyes : guest);
    if (mate.act?.kind === 'greet') {
      const { heart, bow } = greeting(t);
      who.watch(guest, smooth(t * 2) * 0.9);
      who.smile(heart);
      who.nod(bow);
      who.heart('R', heart);
      if (t > GREET) mate.act = null;
    } else if (mate.act?.kind === 'pour') {
      const { heart } = pouring(t);
      this.pour(who, t, guest);
      who.smile(0.25 + heart * 0.6);
      who.heart('L', heart);
      who.nod(heart * 0.6);
      if (t > POUR) {
        mate.act = null;
        for (const m of this.mates) m.bowl.level = FULL; // and the others got theirs
      }
    } else if (mate.act?.kind === 'sip') {
      who.watch(t > 0.6 && t < 1.8 ? cup.home : sees, 0.5);
      const lips = who.mouth;
      // The rim touches the lip, the bowl is before the face.
      const face = lips.clone().sub(who.eyes).setY(0).normalize();
      const front = new THREE.Vector3(Math.cos(-who.group.rotation.y), 0, Math.sin(-who.group.rotation.y));
      this.drink(who, cup, t, mate.act.before, lips.addScaledVector(face.lengthSq() ? front : face, 0.05).setY(lips.y - 0.027));
      if (t > SIP) Object.assign(mate, { act: null, thirst: now + 14 + Math.random() * 22 });
      return;
    } else {
      who.watch(sees, this.met ? 0.8 : 0.3);
      who.smile(0.3);
      if (this.met && now > mate.thirst && !speaks && cup.level > 0.01) mate.act = { kind: 'sip', from: now, before: cup.level };
    }
    cup.put(cup.home, STILL);
  }

  /** The host at one moment of pouring. */
  private pour(who: Sitter, t: number, guest: THREE.Vector3) {
    const { pot, stream, own } = this;
    const { arm, hold, over, tip, runs, filled } = pouring(t);
    const grip = who.moves.grips.handle;
    const home = pot.position.clone();
    // Its handle already waits for the host's hand.
    const stands = who.facing(grip, home);
    const spout = new THREE.Vector3(...SPOUT);
    const above = own.home.clone().add(new THREE.Vector3(0, 0.115, 0));
    const turned = who.facing(grip, above);
    const pours = turned.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, -0.72 * tip));
    pot.quaternion.copy(stands).slerp(pours, over);
    pot.position.lerp(above.clone().sub(spout.clone().applyQuaternion(pours)), over);
    pot.position.y += Math.sin(Math.PI * over) * 0.05;
    const wrist = who.wrist(grip, pot.position, pot.quaternion).at;
    who.lean('R', wrist, arm);
    // Eyes on the tea first, then on the guest. The arms come after the head: they hang from the same neck.
    who.watch(t > 0.4 && t < 4.8 ? own.home : guest, 0.85);
    who.hold(grip, pot.position, pot.quaternion, arm, hold);
    if (t > 0 && this.own.level < 0.01 + FULL * filled) own.level = FULL * filled;
    if (!runs) return;
    const from = spout.applyQuaternion(pot.quaternion).add(pot.position);
    const to = own.home.clone().setY(own.home.y + top(own.level));
    stream.visible = true;
    stream.position.copy(from);
    stream.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
    stream.scale.y = to.distanceTo(from);
  }
}
const smooth = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);
const rise = (t: number, a: number, b: number, c: number, d: number) => THREE.MathUtils.smoothstep(t, a, b) * (1 - THREE.MathUtils.smoothstep(t, c, d));

function steam() {
  const seeds = Float32Array.from({ length: 14 }, (_, i) => (i * 0.618) % 1);
  const cloud = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(seeds.length * 3), 3)).setAttribute('seed', new THREE.BufferAttribute(seeds, 1)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, thick: { value: 0.3 }, size: { value: 300 } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float seed; uniform float time, thick, size; varying float alpha;
        void main() {
          float t = fract(time * 0.22 + seed);
          vec3 p = vec3(sin(t * 5.0 + seed * 40.0) * 0.012 * (0.5 + t * 2.0) + (seed - 0.5) * 0.03, 0.01 + t * 0.2, cos(t * 4.0 + seed * 25.0) * 0.012 * (0.5 + t * 2.0));
          alpha = thick * smoothstep(0.0, 0.2, t) * (1.0 - t);
          vec4 seen = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = size * (0.035 + t * 0.06) / -seen.z;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <logdepthbuf_pars_fragment>
        varying float alpha;
        void main() {
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4(vec3(1.0), alpha * smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)));
        }`,
    }),
  );
  cloud.frustumCulled = false;
  return cloud;
}
