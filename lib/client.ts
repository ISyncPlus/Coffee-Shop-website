/* Small browser helpers shared by the client components. */
import { useSyncExternalStore } from 'react';

const STILL = '(prefers-reduced-motion: reduce)';
/** The visitor has asked their device for less movement. */
export const prefersStill = () => window.matchMedia(STILL).matches;
export const useStill = () => useSyncExternalStore(
  notify => { const media = window.matchMedia(STILL); media.addEventListener('change', notify); return () => media.removeEventListener('change', notify); },
  prefersStill, () => false,
);

/** The time, once a minute. Null while the page is being built, so nothing time-based is baked into the HTML. */
export function useNow() {
  const minute = useSyncExternalStore(notify => { const id = setInterval(notify, 5000); return () => clearInterval(id); }, () => Math.floor(Date.now() / 60_000), () => 0);
  return minute ? new Date(minute * 60_000) : null;
}

let webgl: boolean | undefined;
function hasWebGL() {
  if (webgl === undefined) { const gl = document.createElement('canvas').getContext('webgl2'); webgl = Boolean(gl); gl?.getExtension('WEBGL_lose_context')?.loseContext(); }   // hand the test one straight back
  return webgl;
}
/** True on the few devices that can't draw 3D. The page then lays itself out without the film and the ring. */
export const useFlat = () => useSyncExternalStore(() => () => {}, () => !hasWebGL(), () => false);

/** Canvas pixels per screen pixel: sharp on a phone or laptop, held back on very large screens, where it would cost a lot and show little. */
export const sharpness = (w: number, h: number, most = 6e6) => Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (w * h))));

let fonts: Promise<unknown> | undefined;
/** Resolves once the brand fonts can be drawn onto canvases (bag labels and tags). */
export const brandFonts = () => (fonts ??= Promise.all(['800 40px Fraunces', '600 20px Manrope', '700 23px Manrope', '400 40px Anton'].map(font => document.fonts.load(font))));
