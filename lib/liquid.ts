/* Coffee seen from the side of the glass: crema floating on dark coffee. The surface is a row of
   springs. Scrolling and the pointer push it, then it settles flat and stops using any power. */
import { TAU, clamp, seeded } from './motion.ts';

/** The canvas is 226 px tall, with the still surface 84 px down. Below it, the page continues in the same brown. */
export const SURFACE = { height: 226, line: 84 };
const POINTS = 64;

export class Liquid {
  private g: CanvasRenderingContext2D; private w = 0; private h = 0; private raf = 0; private phase = .6;
  private y = new Float32Array(POINTS); private v = new Float32Array(POINTS);
  private bubbles: number[][]; private veins: number[][];
  private canvas: HTMLCanvasElement; private still: boolean;

  constructor(canvas: HTMLCanvasElement, still = false) {
    this.canvas = canvas; this.still = still; this.g = canvas.getContext('2d')!;
    const r = seeded(5);
    this.bubbles = Array.from({ length: 120 }, () => [r(), r(), r()]); this.veins = Array.from({ length: 26 }, () => [r(), r(), r(), r()]);
  }

  size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0); this.draw();
  }
  /** Slosh the whole surface. */
  push(power: number) {
    for (let i = 0; i < POINTS; i++) this.v[i] = clamp(this.v[i] + power * (Math.sin(i * .16 + this.phase) + .5 * Math.sin(i * .39 - this.phase * 1.6)), -110, 110);
    this.phase += .23; this.run();
  }
  /** Touch it at one place. */
  touch(x: number, power: number) {
    const at = x / this.w * (POINTS - 1);
    for (let i = 0; i < POINTS; i++) this.v[i] = clamp(this.v[i] + power * Math.exp(-((i - at) ** 2) / 7), -110, 110);
    this.run();
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  private run() {
    if (this.raf || this.still || !this.w) return;
    let last = performance.now();
    const step = (now: number) => {
      const { y, v } = this, dt = Math.min(.04, (now - last) / 1000) / 4; last = now;
      for (let s = 0; s < 4; s++) {
        for (let i = 0; i < POINTS; i++) v[i] += (-30 * y[i] + 380 * ((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i]) - 2 * y[i]) - 2.6 * v[i]) * dt;
        for (let i = 0; i < POINTS; i++) y[i] = clamp(y[i] + v[i] * dt, -22, 22);
      }
      let energy = 0; for (let i = 0; i < POINTS; i++) energy = Math.max(energy, Math.abs(y[i]) + Math.abs(v[i]) * .1);
      const settled = energy < .12; if (settled) { y.fill(0); v.fill(0); }
      this.draw(); this.raf = settled ? 0 : requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  private at(x: number) {
    const f = clamp(x / this.w) * (POINTS - 1), i = Math.min(POINTS - 2, Math.floor(f)), k = f - i;
    return this.y[i] + (this.y[i + 1] - this.y[i]) * k * k * (3 - 2 * k);
  }

  private draw() {
    const { g, w, h } = this, { line } = SURFACE;
    const climb = (x: number) => 15 * Math.exp(-x / 17) + 15 * Math.exp((x - w) / 17);   // liquid creeps up where it meets the glass
    const top: [number, number][] = [], low: [number, number][] = [];
    for (let x = 0; x <= w + 4; x += 4) {
      const y = this.at(x); top.push([x, line + y - climb(x)]);
      low.push([x, line + y * .5 + 41 + 5 * Math.sin(x * .011 + 1.3) + 3 * Math.sin(x * .029 + .4)]);
    }
    const trace = (path: [number, number][], dy = 0) => path.forEach(([x, y], i) => (i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)));
    const fade = (y0: number, y1: number, stops: [number, string][]) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach(s => f.addColorStop(...s)); return f; };
    g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';

    g.fillStyle = fade(line + 26, h, [[0, '#74411F'], [.42, '#4C2A17'], [1, '#3A2114']]);
    g.beginPath(); trace(low, -6); g.lineTo(w + 4, h); g.lineTo(0, h); g.closePath(); g.fill();
    g.fillStyle = fade(line - 8, line + 52, [[0, '#F0C68C'], [.16, '#E3A764'], [.62, '#CB8A48'], [1, '#8A4F22']]);
    g.beginPath(); trace(top); for (let i = low.length - 1; i >= 0; i--) g.lineTo(...low[i]); g.closePath(); g.fill();
    for (const [width, alpha] of [[16, .16], [8, .22]]) { g.lineWidth = width; g.strokeStyle = `rgba(116,65,31,${alpha})`; g.beginPath(); trace(low, 2); g.stroke(); }

    this.veins.forEach(([a, b, c, k]) => {                                                // marbling, as in the film
      const x0 = a * w * 1.1 - w * .05, length = 90 + b * 260; g.beginPath();
      for (let i = 0; i <= 18; i++) { const x = x0 + length * i / 18, y = line + this.at(x) * .8 + 9 + c * 25 + 4.5 * Math.sin(i * .42 + k * 9) * (1 - i / 26); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.lineWidth = 1.4 + k * 5; g.strokeStyle = k > .5 ? 'rgba(143,82,36,.20)' : 'rgba(255,232,198,.26)'; g.stroke();
    });
    this.bubbles.forEach(([a, b, c], i) => {                                              // bubbles, more of them at the walls
      const x = i % 4 ? a * w : i % 8 ? a * a * 90 : w - a * a * 90, r = .7 + c * c * 3.1, y = line + this.at(x) + 6 + b * b * 27;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = 'rgba(255,238,210,.40)'; g.fill(); g.lineWidth = .8; g.strokeStyle = 'rgba(120,66,28,.42)'; g.stroke();
    });
    g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,241,218,.9)'; g.setLineDash([w * .13, w * .03, w * .05, w * .07]); g.beginPath(); trace(top, 2.4); g.stroke(); g.setLineDash([]);
  }
}
