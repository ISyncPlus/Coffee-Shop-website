/* The scroll timeline, in "reel" seconds, as measured in the design brief.
   3.94 to 6.94 is the film (300vh of scrolling), then 6.94 to 9.00 is the dive and circle (100vh). */
import { along, clamp, seg, smooth, type Knots } from './motion.ts';

export const REEL_START = 3.94;
/** The stream falls into the cup on load, from film second 0 to here. */
export const INTRO_END = .84;

// push-in, crema close, crown, sphere rising, settled low view, end.
// The brief also holds the pour almost still from 3.94 to 4.50. That made the first 600 px of scrolling feel stuck, so it's gone:
// the camera now starts moving with the first pixel, and the headline makes way sooner to match.
const FILM: Knots = [[3.94, INTRO_END], [5.30, 2.10], [5.60, 2.55], [5.80, 2.95], [6.05, 3.25], [6.94, 5.16]];
/** Which second of the film to show. Until the opening pour has finished, everything runs that much behind it. */
export const filmSecond = (reel: number, intro: number) => Math.max(0, along(FILM, reel) - (INTRO_END - intro));

export function readScroll(scrolled: number, vh: number) {
  const q = clamp((scrolled - 3 * vh) / vh);
  return {
    reel: REEL_START + 3 * clamp(scrolled / (3 * vh)),
    /** 0 to 1 through the dive and circle. */
    q,
    /** Reel time for that part. The dive takes the first 30%. */
    iris: q < .3 ? 6.94 + 1.36 * q / .3 : 8.30 + .70 * (q - .3) / .7,
  };
}

// circle radius as a share of the frame width (8.30 to 8.86), then out to full cover at 9.00
const IRIS: Knots = [[8.30, 0], [8.38, .09], [8.50, .12], [8.62, .20], [8.74, .32], [8.86, .45]];
export function irisRadius(iris: number, w: number, h: number) {
  const full = Math.hypot(w, h) / 2 + 40;
  if (iris >= 9) return full;
  if (iris <= 8.86) return iris <= 8.30 ? 0 : along(IRIS, iris) * w;
  return along([[8.86, .45 * w], [9, full]], iris);
}

/** Opacities that depend only on where the film is. */
export const headlineAt = (reel: number) => 1 - smooth(seg(reel, 4.10, 4.46));
/** 0 to 1 as the headline drifts up and away. */
export const headlineDrift = (reel: number) => seg(reel, 3.94, 4.46);
export const outlineAt = (reel: number) => smooth(seg(reel, 4.36, 4.72)) * (1 - smooth(seg(reel, 5.80, 6.00)));
export const outlineScale = (reel: number) => 1 + .07 * seg(reel, 4.36, 5.38);
export const navAt = (reel: number) => 1 - smooth(seg(reel, 5.85, 6.15));
export const tagsAt = (t: number) => (t > 6.3 && t < 7.3 ? smooth(seg(t, 6.3, 6.42)) * (1 - smooth(seg(t, 6.94, 7.25))) : 0);
export const diveAt = (iris: number) => smooth(seg(iris, 6.94, 8.30));
