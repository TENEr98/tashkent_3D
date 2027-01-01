import assert from 'node:assert/strict';
import { test } from 'node:test';
import { invitationOf, inviteLink } from './invite.ts';

test('a friend comes to the same table at the same minute', () => {
  for (const at of [{ x: -3613.4, z: -1646.9, date: '2026-12-31', hour: 19.75 }, { x: 0, z: 12.25, date: '2027-03-21', hour: 0 }, { x: 11500, z: -12999.96, date: '2026-07-01', hour: 23 + 59 / 60 }]) {
    const link = inviteLink('https://view-tashkent3d.uz/', at);
    assert.ok(link.length < 120, link);
    const got = invitationOf(new URL(link).hash)!;
    assert.ok(Math.hypot(got.x - at.x, got.z - at.z) < 1 && got.date === at.date && Math.abs(got.hour - at.hour) < 1 / 60, link);
  }
});

test('views, sites and nonsense are not invitations', () => {
  for (const hash of ['', '#104,-611,300,260,-300', '#site=75802', '#tea=1,2', '#tea=1,2,2026-02-31T10:00', '#tea=1,2,2026-12-31T25:00', '#tea=1,2,2026-12-31T10:75', '#tea=1e9,2,2026-12-31T10:00']) assert.equal(invitationOf(hash), null, hash);
});
