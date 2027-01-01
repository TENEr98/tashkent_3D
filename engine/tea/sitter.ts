import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bytes } from '../people/motions.ts';

/**
 * People as one sees them across a table, with every finger, eyelid and lip, moved bone by bone.
 * In the street people.ts draws them, hundreds at a time and much simpler.
 */
type Side = 'L' | 'R';
/** How the right hand holds a thing: turns of the fingers, and where the thing is from the wrist, centimetres. */
export interface Grip { fingers: THREE.Quaternion[]; at: THREE.Vector3; turn: THREE.Quaternion }
/** Recorded sitting: `turns` of the root and the bones, `eyes` with the jaw, `parts` of the face as they shift, thousandths of a centimetre. */
interface Move { frames: number; root: Int16Array; turns: Int16Array; eyes: Int16Array; parts: Int16Array }
export interface Moves {
  fps: number; bones: string[]; turned: string[]; moved: string[]; fingers: string[];
  moves: Record<'listen' | 'talk', Move>;
  grips: { bowl: Grip; handle: Grip; flat: Record<Side, THREE.Quaternion[]> };
}

const four = (list: number[][]) => list.map(q => new THREE.Quaternion().fromArray(q));
/** models/people/near/moves.json; its numbers are base64. */
export function readMoves(file: any): Moves {
  const list = (text: string) => new Int16Array(bytes(text));
  const move = (m: Record<string, string> & { frames: number }): Move => ({ frames: m.frames, root: list(m.root), turns: list(m.turns), eyes: list(m.eyes), parts: list(m.parts) });
  const grip = (g: { fingers: number[][]; at: number[]; turn: number[] }): Grip => ({ fingers: four(g.fingers), at: new THREE.Vector3().fromArray(g.at), turn: new THREE.Quaternion().fromArray(g.turn) });
  const { bowl, handle, flat } = file.grips;
  return { ...file, moves: { listen: move(file.moves.listen), talk: move(file.moves.talk) }, grips: { bowl: grip(bowl), handle: grip(handle), flat: { R: four(flat.fingers), L: four(flat.left) } } };
}
let known: Promise<Moves> | undefined;
const near = () => `${import.meta.env.BASE_URL}models/people/near/`;
export const moves = () => (known ??= fetch(`${near()}moves.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`moves.json: HTTP ${res.status}`)))).then(readMoves));

const [A, B, C, D] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [P, Q, R, S] = Array.from({ length: 4 }, () => new THREE.Quaternion());
const UP = new THREE.Vector3(0, 1, 0);

/**
 * The elbow of an arm that reaches from the shoulder `from` for `to`: bones of `a` and `b`, bent towards `hint`.
 * `to` comes back where the wrist really gets: an arm is never quite straight.
 */
export function bend(from: THREE.Vector3, to: THREE.Vector3, a: number, b: number, hint: THREE.Vector3, elbow: THREE.Vector3) {
  const way = to.clone().sub(from);
  const far = THREE.MathUtils.clamp(way.length(), Math.abs(a - b) * 1.05, (a + b) * 0.995);
  way.normalize();
  to.copy(from).addScaledVector(way, far);
  const along = (a * a - b * b + far * far) / (2 * far);
  const side = hint.clone().sub(from);
  side.addScaledVector(way, -side.dot(way)).normalize();
  return elbow.copy(from).addScaledVector(way, along).addScaledVector(side, Math.sqrt(Math.max(0, a * a - along * along)));
}

/** How far a head turns from straight on, and eyes from the head, radians. */
const NECK = 1.15;
const EYE = 0.5;
/** What moves in a smile, both sides alike: up and apart, centimetres. */
const SMILE = [['MouthCorner', 0.56, 0.44], ['Cheek', 0.42, 0.16], ['Caninus', 0.22, 0.1], ['EyeBlinkBottom', 0.17, 0]] as const;
/** From the wrist to the middle of the palm. */
const PALM = 0.085;

export class Sitter {
  readonly group = new THREE.Group();
  readonly moves: Moves;
  private bone: Record<string, THREE.Object3D> = {};
  private rest: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }> = {};
  /** Which way is ahead for the head and the eyes, seen from the bone itself. */
  private ahead: Record<string, THREE.Vector3> = {};
  private size: number;
  private lift: number;
  private chest: number;

  /** `person`: a file of models/people/near. */
  constructor(person: THREE.Object3D, all: Moves) {
    this.moves = all;
    this.group.add(person);
    this.group.updateMatrixWorld(true);
    person.traverse(o => {
      if (o.name.startsWith('Bip01')) {
        const name = o.name.replace(/^Bip01_?/, '') || 'root';
        this.bone[name] = o;
        this.rest[name] = { p: o.position.clone(), q: o.quaternion.clone() };
      }
      if (o instanceof THREE.SkinnedMesh) Object.assign(o, { frustumCulled: false, castShadow: true, receiveShadow: true });
    });
    for (const name of ['Head', 'LEye', 'REye', 'Spine2']) this.ahead[name] = new THREE.Vector3(1, 0, 0).applyQuaternion(this.bone[name].getWorldQuaternion(Q).invert());
    const { scale, lift, chest } = person.getObjectByName('person')!.userData as { scale: number; lift: number; chest: number };
    [this.size, this.lift, this.chest] = [scale, lift, chest / 100];
  }

  static async load(name: string) {
    const [{ scene }, all] = await Promise.all([new GLTFLoader().loadAsync(`${near()}${name}.glb`), moves()]);
    return new Sitter(scene, all);
  }

  /** The tone of the skin and of the clothes this very person has in the street. */
  wear(skin: THREE.Color, clothes: THREE.Color) {
    this.group.traverse(o => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      const cloth = o.geometry.getAttribute('_cloth');
      const tone = new Float32Array(cloth.count * 3);
      const mixed = new THREE.Color();
      for (let i = 0; i < cloth.count; i++) mixed.lerpColors(skin, clothes, cloth.getX(i)).toArray(tone, i * 3);
      o.geometry.setAttribute('color', new THREE.BufferAttribute(tone, 3));
      const look = o.material as THREE.MeshStandardMaterial;
      look.vertexColors = true;
      look.needsUpdate = true;
      if (look.map) look.map.anisotropy = 8;
      // Creases of the skin and ribs of the wool, as far as the picture tells them.
      Object.assign(look, { bumpMap: look.map, bumpScale: 1.2 });
    });
  }

  /** On a mat: `y` is its top. */
  place(x: number, y: number, z: number, heading: number, tall = 1) {
    this.group.position.set(x, y + this.lift * tall, z);
    this.group.rotation.y = -heading;
    this.group.scale.setScalar(tall);
  }

  /** The person as recorded at one moment; `talk`: from 0, listening, to 1. Everything else goes on top of it. */
  pose(now: number, talk: number) {
    const { bones, turned, moved, fps } = this.moves;
    const { bone, rest } = this;
    const root = bone.root.position.set(0, 0, 0);
    for (const name of moved) bone[name]?.position.copy(rest[name].p);
    for (const [move, share, first] of [[this.moves.moves.listen, 1 - talk, true], [this.moves.moves.talk, talk, false]] as const) {
      const at = (now * fps) % move.frames;
      const [a, part] = [Math.floor(at), at % 1];
      const b = (a + 1) % move.frames;
      const read = (list: Int16Array, wide: number, i: number) => P.fromArray(list, (a * wide + i) * 4).normalize().slerp(Q.fromArray(list, (b * wide + i) * 4).normalize(), part);
      const both = (o: THREE.Object3D | undefined, q: THREE.Quaternion) => o && (first ? o.quaternion.copy(q) : talk && o.quaternion.slerp(q, talk));
      for (let i = 0; i <= bones.length; i++) both(i ? bone[bones[i - 1]] : bone.root, read(move.turns, bones.length + 1, i));
      turned.forEach((name, i) => both(bone[name], R.copy(rest[name]?.q ?? Q).multiply(read(move.eyes, turned.length, i))));
      const mid = (list: Int16Array, wide: number, i: number) => list[a * wide + i] * (1 - part) + list[b * wide + i] * part;
      root.add(A.set(mid(move.root, 3, 0), mid(move.root, 3, 1), mid(move.root, 3, 2)).multiplyScalar((this.size / 10) * share));
      moved.forEach((name, i) => bone[name]?.position.add(A.set(mid(move.parts, moved.length * 3, i * 3), mid(move.parts, moved.length * 3, i * 3 + 1), mid(move.parts, moved.length * 3, i * 3 + 2)).multiplyScalar(share / 1000)));
    }
    this.group.updateMatrixWorld(true);
  }

  private turnBy(o: THREE.Object3D, by: THREE.Quaternion) {
    o.parent!.getWorldQuaternion(S);
    o.quaternion.premultiply(S).premultiply(by).premultiply(S.invert());
    o.updateMatrixWorld(true);
  }
  private spot = (name: string, out = new THREE.Vector3()) => out.setFromMatrixPosition(this.bone[name].matrixWorld);
  /** From the body: ahead, up and to its right. */
  private from(ahead: number, up: number, right: number, out = new THREE.Vector3()) {
    return out.set(ahead, up, right).applyQuaternion(this.group.quaternion);
  }

  get eyes() {
    return this.spot('LEye').lerp(this.spot('REye', B), 0.5);
  }
  /** Between the lips. */
  get mouth() {
    return this.spot('LMouthCorner').lerp(this.spot('RMouthCorner', B), 0.5);
  }
  shoulder = (side: Side) => this.spot(`${side}_UpperArm`);

  /** Bends the back until the shoulder is near enough for the arm to reach `at`. */
  lean(side: Side, at: THREE.Vector3, share: number) {
    const arm = this.spot(`${side}_UpperArm`, A).distanceTo(this.spot(`${side}_Forearm`, B)) + B.distanceTo(this.spot(`${side}_Hand`, C));
    for (const name of ['Spine1', 'Spine2', 'Spine1', 'Spine2']) {
      const lack = (this.spot(`${side}_UpperArm`, A).distanceTo(at) - arm * 0.88) * share;
      if (lack <= 0) return;
      const from = this.spot(name, B);
      const shoulder = this.spot(`${side}_UpperArm`, A).sub(from);
      const axis = C.copy(at).sub(from).sub(shoulder).cross(shoulder).negate();
      if (axis.lengthSq() > 1e-9) this.turnBy(this.bone[name], P.setFromAxisAngle(axis.normalize(), Math.min(0.3, lack / 1.6 / shoulder.length())));
    }
  }

  /** Turns the head and then the eyes to a place, as far as a neck allows. */
  watch(at: THREE.Vector3, share: number) {
    if (share <= 0) return;
    const { Head, Neck, L_Clavicle, R_Clavicle } = this.bone;
    const want = C.copy(at).sub(this.eyes).normalize();
    const front = this.from(1, 0, 0, D);
    const off = front.angleTo(want);
    if (off > NECK) want.lerp(front, 1 - NECK / off).normalize();
    const now = A.copy(this.ahead.Head).applyQuaternion(Head.getWorldQuaternion(Q));
    const turn = new THREE.Quaternion().setFromUnitVectors(now, want);
    // The neck takes a third; the arms hang from it in this skeleton and must not follow.
    const arms = [L_Clavicle, R_Clavicle].map(o => o.getWorldQuaternion(new THREE.Quaternion()));
    this.turnBy(Neck, P.identity().slerp(turn, share * 0.35));
    [L_Clavicle, R_Clavicle].forEach((o, i) => o.quaternion.copy(Neck.getWorldQuaternion(Q).invert().multiply(arms[i])));
    now.copy(this.ahead.Head).applyQuaternion(Head.getWorldQuaternion(Q));
    this.turnBy(Head, P.identity().slerp(turn.setFromUnitVectors(now, want), share));
    for (const name of ['LEye', 'REye']) {
      const eye = this.bone[name];
      const sees = A.copy(this.ahead[name]).applyQuaternion(eye.getWorldQuaternion(Q));
      const aim = B.copy(at).sub(this.spot(name, D)).normalize();
      this.turnBy(eye, P.identity().slerp(turn.setFromUnitVectors(sees, aim), share * Math.min(1, EYE / (sees.angleTo(aim) + 1e-6))));
    }
    Neck.updateMatrixWorld(true);
  }
  smile(share: number) {
    for (const [name, up, apart] of SMILE) for (const side of [1, -1]) this.bone[`${side > 0 ? 'L' : 'R'}${name}`]?.position.add(A.set(up, 0, apart * side).multiplyScalar(share));
    this.bone.Head.updateMatrixWorld(true);
  }
  /** Bows the head and a little of the back. */
  nod(share: number) {
    if (share <= 0) return;
    const axis = this.from(0, 0, 1);
    for (const [name, by] of [['Spine1', 0.1], ['Head', 0.24]] as const) this.turnBy(this.bone[name], P.setFromAxisAngle(axis, -by * share));
  }

  /** Where an elbow likes to be: low and a little out, and lifted aside when one drinks; `raised` from 0 to 1. */
  private ease = (side: Side, shoulder: THREE.Vector3, raised: number) => this.from(0.02 + 0.08 * raised, -0.25 + 0.27 * raised, (0.16 + 0.2 * raised) * (side === 'R' ? 1 : -1)).add(shoulder);
  /** Brings a hand to a place in the city, `share` of the way from where it is. */
  private reach(side: Side, at: THREE.Vector3, turn: THREE.Quaternion, share: number, raised = 0) {
    const [upper, fore, hand] = ['UpperArm', 'Forearm', 'Hand'].map(n => this.bone[`${side}_${n}`]);
    const [shoulder, elbow, wrist] = ['UpperArm', 'Forearm', 'Hand'].map(n => this.spot(`${side}_${n}`));
    const palm = hand.getWorldQuaternion(new THREE.Quaternion()).slerp(turn, share);
    const goal = wrist.clone().lerp(at, share);
    goal.y += Math.sin(Math.PI * share) * 0.05; // over the edge of the table, not through it
    const hint = elbow.clone().lerp(this.ease(side, shoulder, raised), share * 0.8);
    const bent = bend(shoulder, goal, shoulder.distanceTo(elbow), elbow.distanceTo(wrist), hint, new THREE.Vector3());
    this.turnBy(upper, P.setFromUnitVectors(A.copy(elbow).sub(shoulder).normalize(), B.copy(bent).sub(shoulder).normalize()));
    this.spot(`${side}_Hand`, wrist);
    this.turnBy(fore, P.setFromUnitVectors(A.copy(wrist).sub(bent).normalize(), B.copy(goal).sub(bent).normalize()));
    // A forearm twists along with the palm, or the cuff would be wrung like a wet cloth.
    const twist = (q: THREE.Quaternion) => 2 * Math.atan2(q.x, q.w);
    const wrung = twist(P.copy(fore.getWorldQuaternion(Q)).invert().multiply(palm)) - twist(this.rest[`${side}_Hand`].q);
    fore.quaternion.multiply(P.setFromAxisAngle(A.set(1, 0, 0), Math.atan2(Math.sin(wrung), Math.cos(wrung)) * 0.55));
    hand.quaternion.copy(fore.getWorldQuaternion(Q).invert().multiply(palm));
    upper.updateMatrixWorld(true);
  }
  private shape(side: Side, fingers: THREE.Quaternion[], share: number) {
    this.moves.fingers.forEach((name, i) => this.bone[name.replace('R_', `${side}_`)]?.quaternion.slerp(fingers[i], share));
    this.bone[`${side}_Hand`].updateMatrixWorld(true);
  }

  /** The turn about the upright that lets the hand take a thing at `at` with the straightest wrist. */
  facing(grip: Grip, at: THREE.Vector3, raised = 0) {
    const fingers = new THREE.Vector3(1, 0, 0).applyQuaternion(P.copy(grip.turn).invert());
    const [shoulder, was, hand] = ['UpperArm', 'Forearm', 'Hand'].map(n => this.spot(`R_${n}`));
    const [a, b] = [shoulder.distanceTo(was), was.distanceTo(hand)];
    const elbow = shoulder.clone().add(this.from(0.12, 0, 0.1));
    const turn = new THREE.Quaternion();
    // The elbow depends on the wrist, and the wrist on where the elbow is: a few rounds bring them together.
    for (let i = 0; i < 4; i++) {
      turn.setFromAxisAngle(UP, Math.atan2(fingers.z, fingers.x) - Math.atan2(at.z - elbow.z, at.x - elbow.x));
      bend(shoulder, this.wrist(grip, at, turn).at, a, b, this.ease('R', shoulder, raised), elbow);
    }
    return turn;
  }
  /** Where the wrist is when the hand holds a thing that stands `at` and is turned `turn`. */
  wrist(grip: Grip, at: THREE.Vector3, turn: THREE.Quaternion, open = 0) {
    const palm = turn.clone().multiply(P.copy(grip.turn).invert());
    return { palm, at: at.clone().sub(A.copy(grip.at).multiplyScalar((this.size * this.group.scale.x) / 100).applyQuaternion(palm)).sub(A.set(0, open, 0).applyQuaternion(palm)) };
  }
  /** The right hand takes a thing: `arm` is how far it is on the way to it, `close` how firmly the fingers hold. */
  hold(grip: Grip, at: THREE.Vector3, turn: THREE.Quaternion, arm: number, close: number, raised = 0) {
    if (arm <= 0) return;
    // It comes from the side, with room for the fingers.
    const wrist = this.wrist(grip, at, turn, 0.045 * (1 - close));
    this.reach('R', wrist.at, wrist.palm, arm, raised);
    this.shape('R', this.moves.grips.flat.R, arm * (1 - close) * 0.5);
    this.shape('R', grip.fingers, close);
  }
  /** A hand on the heart: thank you, welcome, peace be upon you. */
  heart(side: Side, share: number) {
    if (share <= 0) return;
    const back = this.bone.Spine2.getWorldQuaternion(new THREE.Quaternion());
    const front = this.ahead.Spine2.clone().applyQuaternion(back);
    const across = this.from(0, 0, 1);
    const up = across.clone().cross(front).normalize();
    // Flat on the left of the chest, the fingers a little up and their tips as close as the wrist.
    const fingers = up.clone().multiplyScalar(0.36).addScaledVector(across, side === 'R' ? -0.93 : 0.93).addScaledVector(front, -0.1).normalize();
    const palm = front.clone().negate().addScaledVector(fingers, front.dot(fingers)).normalize();
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, palm, fingers.clone().cross(palm)));
    const at = this.spot('Spine2').addScaledVector(front, (this.chest + 0.026) * this.group.scale.x).addScaledVector(up, 0.065).addScaledVector(across, -0.035).addScaledVector(fingers, -PALM);
    this.reach(side, at, turn, share);
    this.shape(side, this.moves.grips.flat[side], share);
  }
}
