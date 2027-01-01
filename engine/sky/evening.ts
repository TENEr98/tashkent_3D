// The sky after rain and at the end of the day. Pure: the weather of the day decides, so no two evenings are alike.
const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Angles from the point opposite the sun, degrees: the bright bow, red outside, and the faint one, red inside. */
export const BOW = 42;
export const SECOND = 51;

/**
 * How bright a rainbow is, 0 to 1. `height` of the sun is the sine of its angle over the horizon; `rain` in mm falls now, `wet` says
 * that it has only just stopped. The sun must be up and under 42 degrees, and the clouds must let it through. Where it stands needs
 * no telling: round the point opposite the sun.
 */
export function rainbow(height: number, rain: number, wet: number, cloud: number) {
  const top = Math.sin((BOW * Math.PI) / 180);
  if (height <= 0 || height >= top) return 0;
  const drops = Math.max(step(0, 0.3, rain), step(0.6, 1, wet) * 0.8);
  return drops * (1 - step(65, 95, cloud)) * step(0, 0.06, height) * step(0, 0.08, top - height);
}

export type Rgb = [number, number, number];
/** The colour of a low sun through dust. */
const DUSTY: Rgb = [1, 0.22, 0.05];

/** How low the sun is, 0 by day, 1 when it touches the horizon. */
export const lowness = (height: number) => 1 - step(0.04, 0.3, Math.abs(height));

/** A colour of the low sky as the dust of the air (PM2.5, µg/m³) turns it: the more dust, the redder. Under a lid of clouds nothing glows. */
export function dusty([r, g, b]: Rgb, height: number, cloud: number, pm25: number): Rgb {
  const much = Math.min(1, pm25 / 120) * lowness(height) * (1 - step(75, 100, cloud)) * 0.75;
  return [r + (DUSTY[0] - r) * much, g + (DUSTY[1] - g) * much, b + (DUSTY[2] - b) * much];
}

/** How much the clouds are lit from below: after the sun has set, and only when there are some but not a whole lid. */
export const underlight = (height: number, cloud: number) => step(-0.14, -0.05, height) * (1 - step(0, 0.08, height)) * step(5, 30, cloud) * (1 - step(70, 95, cloud));
