/* The ring section is laid out in the mockup's own pixels: a 1440 × 728 frame, scaled to fit the screen. */
export type Frame = {
  w: number; h: number; small: boolean;
  /** Screen px per mockup px, and where the frame starts. */
  unit: number; ox: number; oy: number;
  /** Camera framing in mockup px. */
  distance: number; cx: number; cy: number;
};

export const FOV = 24;
export const RING = { rx: 720, rxSmall: 520, rz: 1190, base: -266 };
const TAN = Math.tan(FOV / 2 * Math.PI / 180);

/** Phones and tablets held upright. The opening, the nav and the ring have a taller layout there (same rule as in the CSS). */
export const isSmall = (w: number, h: number) => (h >= w ? w <= 1024 : w < 560);
/** The nav's own unit: its px per mockup px. */
export const navUnit = (w: number, h: number) => (isSmall(w, h) ? Math.min(w / 600, 1) : Math.min(w / 1440, 1.25));

export function measureFrame(w: number, h: number): Frame {
  const small = isSmall(w, h), n = navUnit(w, h), linksBottom = 100 * n + Math.max(12, 18 * n) * 1.37;
  // on small screens the last term keeps room under the button for the bag's caption
  const unit = small ? Math.min(w / 620, h / 960, (h - linksBottom - 114) / 763) : Math.min(w / 1440, h / 728);
  const ox = (w - 1440 * unit) / 2;
  const oy = small ? Math.max(h / 2 - 440 * unit, linksBottom + 14 - 52 * unit) : (h - 728 * unit) / 2;
  return { w, h, small, unit, ox, oy, distance: h / unit / 2 / TAN, cx: (w / 2 - ox) / unit - 720, cy: 364 - (h / 2 - oy) / unit };
}

/** Where the middle of the front bag lands on screen. The circle opens from there. */
export function frontBag({ w, h, distance: d, cx, cy }: Frame): [x: number, y: number] {
  const reach = Math.hypot(40, d), dy = RING.base + 235 - cy - 40;
  const up = (dy * d + d * 40) / reach, depth = (d * d - dy * 40) / reach;
  return [w / 2 - cx / (depth * TAN * w / h) * w / 2, h / 2 - up / (depth * TAN) * h / 2];
}
