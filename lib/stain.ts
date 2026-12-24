/* Opening hours drawn as the ring a coffee cup leaves: dark while the shop is open, faint while it's shut.
   It reads like a 24-hour clock with noon at the top. */
import { TAU, clamp, seeded } from './motion.ts';

/** Where a minute of the day sits on the dial, in radians. */
export const dialAngle = (minute: number) => (minute / 1440 - .5) * TAU - Math.PI / 2;
/** The ring's radius, as a share of the dial's width. */
export const RING_RADIUS = .36;

export function drawStain(canvas: HTMLCanvasElement, open: [number, number] | null) {
  const S = 1280, T = 4096, mid = S / 2, R = S * RING_RADIUS, r = seeded(23);
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d')!, image = g.createImageData(S, S), px = image.data;
  // noise that closes on itself around the circle, and blotches across it
  const wave = (n: number, fall: number, size: number) => { const k = Array.from({ length: n }, (_, i) => [i + 1, size * (r() - .5) * 2 / (i + 1) ** fall, r() * TAU]); return Float32Array.from({ length: T }, (_, i) => k.reduce((s, [f, m, p]) => s + m * Math.sin(f * i / T * TAU + p), 0)); };
  const edge = wave(16, 1.05, 7), tone = wave(7, .8, .2), wide = wave(8, .7, 11);
  const cells = Float32Array.from({ length: 4096 }, r), cell = (x: number, y: number) => cells[(y & 63) * 64 + (x & 63)];
  const blotch = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - b) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * b; };
  const strength = Float32Array.from({ length: T }, (_, i) => { if (!open) return .2; const m = (i / T + .75) % 1 * 1440; return .2 + .8 * clamp(Math.min(m - open[0], open[1] - m) / 22 + .5); });

  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - mid + .5, dy = y - mid + .5, d = Math.hypot(dx, dy); if (d < R - 86 || d > R + 26) continue;
    const i = Math.floor((Math.atan2(dy, dx) / TAU + 1) % 1 * T), o = d - R - edge[i]; if (o > 2.5) continue;
    const w = 40 + wide[i], b = .42 + .62 * blotch(x / 34, y / 34) + .34 * blotch(x / 11 + 9, y / 11) + .16 * blotch(x / 3.4, y / 3.4 + 5), inside = clamp((2.5 - o) / 2.2);
    const rim = Math.exp(-((o + 1.6) ** 2) / 11);                                        // the crisp outer edge, where coffee dries darkest
    const body = o < 0 ? Math.exp(o / (w * .55)) * clamp((o + w * 1.45) / (w * .5)) : 1, lip = Math.exp(-((o + w) ** 2) / 14);
    const k = (y * S + x) * 4;
    px[k] = 116 - 34 * rim; px[k + 1] = 66 - 24 * rim; px[k + 2] = 31 - 14 * rim;
    px[k + 3] = 255 * clamp((.60 * rim + .46 * body * b + .20 * lip * b) * (1 + tone[i]) * inside * strength[i], 0, .94);
  }
  g.putImageData(image, 0, 0); g.translate(mid, mid); g.lineCap = 'round';
  for (const [a, k, s] of [[2.62, 1.10, 9], [2.71, 1.135, 4], [2.55, 1.15, 2.6], [.44, .80, 5], [.51, .775, 2.4], [5.50, 1.075, 4]]) {   // a few drips
    g.beginPath(); g.ellipse(Math.cos(a) * R * k, Math.sin(a) * R * k, s * 1.15, s, a, 0, TAU); g.fillStyle = 'rgba(116,66,31,.20)'; g.fill(); g.strokeStyle = 'rgba(92,50,22,.46)'; g.lineWidth = 1.8; g.stroke();
  }
  g.strokeStyle = 'rgba(47,34,25,.40)'; g.lineWidth = 2.6;                               // hour marks
  for (let i = 0; i < 24; i++) if (i % 6) { const a = i / 24 * TAU, q = S * .405, k = i % 3 ? 9 : 18; g.beginPath(); g.moveTo(Math.cos(a) * q, Math.sin(a) * q); g.lineTo(Math.cos(a) * (q + k), Math.sin(a) * (q + k)); g.stroke(); }
}
