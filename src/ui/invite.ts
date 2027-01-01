/** A table and a moment: all that a friend needs to sit down at the same tea. No names, nothing about who sends it. */
export interface Invitation { x: number; z: number; date: string; hour: number }

const two = (n: number) => String(n).padStart(2, '0');

export function inviteLink(base: string, { x, z, date, hour }: Invitation) {
  const minutes = Math.floor(hour * 60 + 1e-6) % 1440;
  return `${base}#tea=${x.toFixed(1)},${z.toFixed(1)},${date}T${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

export function invitationOf(hash: string): Invitation | null {
  const found = hash.match(/^#?tea=(-?\d{1,5}(?:\.\d)?),(-?\d{1,5}(?:\.\d)?),(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)$/);
  if (!found) return null;
  const [, x, z, date, hours, minutes] = found;
  const hour = Number(hours) + Number(minutes) / 60;
  // A date like 2026-02-31 would silently become another day.
  if (hour >= 24 || Number(minutes) > 59 || new Date(`${date}T00:00:00Z`).toJSON()?.slice(0, 10) !== date) return null;
  return { x: Number(x), z: Number(z), date, hour };
}
