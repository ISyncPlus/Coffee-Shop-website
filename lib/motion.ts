/* Small maths used by everything that moves. */
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far `t` has travelled from `a` to `b`, held between 0 and 1. */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

export type Knots = readonly (readonly [x: number, y: number])[];
/** Straight lines between measured points, held flat past either end. */
export function along(knots: Knots, x: number) {
  if (x <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) if (x <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], seg(x, knots[i - 1][0], knots[i][0]));
  return knots[knots.length - 1][1];
}

/** The same "random" numbers on every load. */
export const seeded = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
