import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DataUtils } from 'three';
import { astride, BONES, bytes, hailing, HELM, MOTIONS, onRim, readClips, RIGHT_HAND, SCOOTER, seated, skeleton } from './motions.ts';

const folder = new URL('../../frontend/public/models/people/', import.meta.url);
const clips = readClips(JSON.parse(readFileSync(new URL('motions.json', folder), 'utf8')));
const HEAD = 5;
const FRAMES = 24;

const people = readdirSync(folder).filter(f => f.endsWith('.glb')).map(file => {
  const glb = readFileSync(new URL(file, folder));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  const { rig, scale, sex, lift, frames } = json.nodes.find((n: { extras?: { poses?: string } }) => n.extras?.poses).extras;
  assert.equal(frames, FRAMES, file);
  return { file, sex: sex as 'm' | 'f', lift, rig: { scale, bones: Array.from(new Uint16Array(bytes(rig)), DataUtils.fromHalfFloat) } };
});
const height = (bone: number[], lift: number) => bone[7] + lift;

test('every movement is there for men and women, whole and smooth', () => {
  for (const name of MOTIONS) for (const sex of ['m', 'f'] as const) {
    const { turns, root, seconds } = clips[name][sex];
    assert.equal(turns.length, FRAMES * (BONES + 1) * 4, name);
    assert.equal(root.length, FRAMES * 3, name);
    assert.ok(seconds > 0.5 && seconds < 20, name);
  }
});

test('everybody sits on the seat or on the mat, and brings the bowl to the mouth', () => {
  assert.ok(people.length > 20);
  for (const { file, sex, lift, rig } of people) {
    const child = rig.scale < 0.9;
    const hips = (motion: 'sit' | 'tea' | 'talk') => height(skeleton(rig, clips[motion][sex], 0)[0], lift[motion]);
    assert.ok(hips('sit') > (child ? 0.3 : 0.45) && hips('sit') < 0.7, `${file} sits at ${hips('sit')}`);
    assert.ok(hips('tea') > 0.05 && hips('tea') < 0.3, `${file} is ${hips('tea')} above the mat`);
    assert.ok(hips('talk') > hips('sit') + 0.1, `${file} stands while talking`);
    const reach = Array.from({ length: FRAMES }, (_, f) => {
      const bones = skeleton(rig, clips.tea[sex], f);
      return Math.hypot(...[3, 7, 11].map(i => bones[RIGHT_HAND][i] - bones[HEAD][i]));
    });
    assert.ok(Math.min(...reach) < 0.3 && Math.max(...reach) > 0.4, `${file}: from ${Math.min(...reach)} to ${Math.max(...reach)} metres from the head`);
  }
});

test('whoever stops a car stands with the right arm held out to the road, not up in the air, and the other one down', () => {
  for (const { file, sex, rig } of people.filter(p => p.rig.scale > 0.9)) {
    const clip = hailing(rig, clips.wave[sex], FRAMES);
    for (let f = 0; f < FRAMES; f++) {
      const bones = skeleton(rig, clip, f), at = (b: number) => [3, 7, 11].map(i => bones[b][i]), arm = (shoulder: number, hand: number) => at(hand).map((v, i) => v - at(shoulder)[i]);
      const [left, right] = [arm(7, 9), arm(11, RIGHT_HAND)];
      assert.ok(right[2] > 0.3 && right[0] > 0.15 && right[1] < 0.02 && right[1] > -0.25, `${file}, frame ${f}: the right hand is ${right.map(v => v.toFixed(2))} from the shoulder`);
      assert.ok(left[1] < -0.4 && Math.abs(left[2]) < 0.2, `${file}, frame ${f}: the left one ${left.map(v => v.toFixed(2))}`);
    }
  }
});

test('a courier holds both grips, has the feet on the board, sits upright and keeps still', () => {
  for (const { file, sex, rig } of people.filter(p => p.rig.scale > 0.9)) {
    const clip = astride(rig, clips.sit[sex], FRAMES), at = (f: number, b: number) => { const bones = skeleton(rig, clip, f); return [3, 7, 11].map(i => bones[b][i] - bones[0][i]); };
    for (const [hand, foot, side] of [[9, 16, -1], [RIGHT_HAND, 20, 1]]) {
      const [grip, board] = [at(0, hand), at(0, foot)], off = Math.hypot(...grip.map((v, i) => v - [SCOOTER.grip[0] - 0.07, SCOOTER.grip[1] + 0.03, side * SCOOTER.grip[2]][i]));
      assert.ok(off < 0.09, `${file}: a hand is ${off.toFixed(3)} m off the grip`);
      assert.ok(Math.hypot(...board.map((v, i) => v - [SCOOTER.foot[0], SCOOTER.foot[1], side * SCOOTER.foot[2]][i])) < 0.06, `${file}: a foot at ${board}`);
    }
    // At a light the left foot is on the road, as far below the hips as these are above it.
    const waits = astride(rig, clips.sit[sex], FRAMES, true), bones = skeleton(rig, waits, 0), down = bones[16][7] - bones[0][7];
    assert.ok(down < -0.66 && bones[16][11] < bones[0][11] - 0.2, `${file}: the foot is ${down.toFixed(2)} below the hips`);
    const head = at(0, HEAD);
    assert.ok(Math.abs(head[0]) < 0.2 && Math.abs(head[2]) < 0.05 && head[1] > 0.48, `${file}: the head is at ${head}`);
    assert.ok(Math.hypot(...head.map((v, i) => v - at(13, HEAD)[i])) < 1e-3);
  }
});

test('whoever drives holds the wheel with both hands however far it is turned, sits back and looks ahead', () => {
  for (const { file, sex, rig } of people.filter(p => p.rig.scale > 0.9)) {
    const clip = seated(rig, clips.sit[sex], FRAMES, true);
    for (let f = 0; f < FRAMES; f++) {
      const bones = skeleton(rig, clip, f), at = (b: number) => [3, 7, 11].map(i => bones[b][i] - bones[0][i]);
      for (const [hand, side] of [[9, -1], [RIGHT_HAND, 1]]) {
        const rim = onRim(side * 1.15 + ((f / (FRAMES - 1)) * 2 - 1) * HELM.turns).toArray(), place = [HELM.ahead + rim[0], HELM.up + rim[1], rim[2]];
        // The fingers reach on from the wrist.
        const fingers = at(hand).map((v, i) => v + bones[hand][i * 4] * 100 * 0.085), off = Math.hypot(...fingers.map((v, i) => v - place[i]));
        assert.ok(off < (Math.abs(f / (FRAMES - 1) - 0.5) < 0.3 ? 0.04 : 0.1), `${file}, frame ${f}: hand ${hand} is ${off.toFixed(3)} m off the rim`);
      }
      const head = at(HEAD), feet = [at(16), at(20)];
      assert.ok(head[0] < -0.1 && head[0] > -0.35 && head[1] > 0.45 && head[1] < 0.68, `${file}: the head is at ${head}`);
      assert.ok(feet.every(p => p[0] > 0.45 && p[1] > -0.4), `${file}: feet at ${feet}`);
    }
  }
});
