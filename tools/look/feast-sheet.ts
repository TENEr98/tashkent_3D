// The things of FEAST for a picture of them side by side, with what is held in the hands raised. Not part of the site.
import { FEAST } from '../../frontend/tashkent/customs/feast.ts';

const HELD: Record<string, number> = { karnay: 1.2, surnay: 1.2, doira: 0.95 };

export const sheet = Object.fromEntries(Object.entries(FEAST).map(([name, thing]) => [name, () => thing.make().translate(0, HELD[name] ?? 0, 0)]));
