/* The wait, if there is one. It rains coffee into the splash's drop while the film arrives, and the pointer is an umbrella. */
import { TAU, clamp, seeded } from './motion.ts';

type Drop = { x: number; y: number; vy: number; r: number };
type Spray = { x: number; y: number; vx: number; vy: number; r: number; life: number };
type Pool = { x: number; y: number; r: number };
const GRAVITY = 1500;

export class Rain {
  /** Drops the umbrella has stopped. */
  blocked = 0;
  private drops: Drop[] = []; private spray: Spray[] = []; private random = seeded(31); private owed = 0; private raining = 0;
  // the drop's outline is a circle with a few waves in it, each on its own spring
  private waves = [2, 3, 4].map(n => ({ n, size: 0, speed: 0 }));
  private umbrella = { x: 0, y: 0, lastX: 0, open: 0, tilt: 0, up: false };

  /** Hold the umbrella here. */
  hold(x: number, y: number) { const u = this.umbrella; if (!u.up && u.open < .1) u.lastX = x; u.x = x; u.y = y; u.up = true; }
  letGo() { this.umbrella.up = false; }
  /** A click brings a shower with it. */
  shower(x: number, w: number) { for (let i = 0; i < 14; i++) this.drops.push({ x: x + (this.random() - .5) * w * .22, y: -20 - this.random() * 260, vy: 420 + this.random() * 200, r: 3 + this.random() * 4 }); }
  private ripple(power: number) { this.waves.forEach((w, i) => { w.speed += power * (1 - i * .24) * (i % 2 ? -1 : 1); }); }
  private burst(x: number, y: number, r: number, n: number, up: number) { for (let i = 0; i < n; i++) this.spray.push({ x, y, vx: (this.random() - .5) * 260, vy: -up * (.4 + this.random() * .8), r: r * (.28 + this.random() * .3), life: .55 }); }

  /** Advance `dt` seconds. `falling` is off once the page is ready, so the last drops land and the sky clears. */
  step(dt: number, w: number, h: number, pool: Pool, falling: boolean) {
    const u = this.umbrella, R = this.span(w);
    u.open += ((u.up && falling ? 1 : 0) - u.open) * (1 - Math.exp(-dt * 11)); u.tilt += (clamp((u.x - u.lastX) / Math.max(dt, .008) * .0007, -.42, .42) - u.tilt) * (1 - Math.exp(-dt * 9)); u.lastX = u.x;

    if (falling) {   // it starts as a few drops and builds
      this.raining += dt; this.owed += dt * (7 + 20 * clamp(this.raining / 3)) * clamp(w / 1100, .5, 1.3);
      while (this.owed > 1) { this.owed--; const aimed = this.random() < .42; this.drops.push({ x: aimed ? pool.x + (this.random() - .5) * pool.r * 2.6 : this.random() * w, y: -20, vy: 380 + this.random() * 260, r: 2.6 + this.random() * 4.4 }); }
    }

    const base = u.y - R * .72, lid = (x: number) => { const k = (x - u.x) / R; return Math.abs(k) < 1 ? base - Math.sqrt(1 - k * k) * R * .8 * u.open : Infinity; };
    this.drops = this.drops.filter(d => {
      const from = d.y; d.vy += GRAVITY * dt; d.y += d.vy * dt;
      const roof = u.open > .5 ? lid(d.x) : Infinity;
      if (roof < Infinity && from < base && d.y >= roof) { this.blocked++; this.burst(d.x, roof, d.r, 4, 190); return false; }
      if (Math.hypot(d.x - pool.x, d.y - pool.y) < pool.r * .96) { this.ripple(.2 + d.r * .035); this.burst(d.x, pool.y - Math.sqrt(Math.max(0, pool.r ** 2 - (d.x - pool.x) ** 2)), d.r, 2, 150); return false; }
      return d.y < h + 30;
    });
    this.spray = this.spray.filter(s => { s.life -= dt; s.vy += GRAVITY * .8 * dt; s.x += s.vx * dt; s.y += s.vy * dt; return s.life > 0; });
    this.waves.forEach(w => { w.speed += (-w.size * (150 + w.n * 60) - w.speed * 4.2) * dt; w.size = clamp(w.size + w.speed * dt, -.055, .055); });
  }
  private span = (w: number) => clamp(w * .052, 44, 84);

  /** The outline of the drop, wobbling when it's hit. `calm` flattens it back to a circle. */
  outline(g: CanvasRenderingContext2D, { x, y, r }: Pool, calm: number) {
    g.beginPath();
    for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, k = r * (1 + (1 - calm) * this.waves.reduce((s, w) => s + w.size * Math.cos(w.n * a + w.n), 0)); if (i) g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); else g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    g.closePath();
  }

  draw(g: CanvasRenderingContext2D, w: number) {
    for (const d of this.drops) {
      const long = d.r * (1.5 + d.vy / 900);
      g.fillStyle = '#C98340'; g.beginPath(); g.moveTo(d.x, d.y - long * 1.5); g.quadraticCurveTo(d.x + d.r, d.y - d.r * .3, d.x + d.r * .86, d.y + d.r * .35); g.arc(d.x, d.y + d.r * .35, d.r * .86, 0, Math.PI); g.quadraticCurveTo(d.x - d.r, d.y - d.r * .3, d.x, d.y - long * 1.5); g.fill();
      g.fillStyle = 'rgba(255,236,206,.85)'; g.beginPath(); g.arc(d.x - d.r * .28, d.y, d.r * .24, 0, TAU); g.fill();
    }
    for (const s of this.spray) { g.globalAlpha = clamp(s.life / .3); g.fillStyle = '#DDA05C'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const u = this.umbrella; if (u.open < .02) return;
    const R = this.span(w), tall = R * .8 * u.open, wide = R * (.35 + .65 * u.open);
    g.save(); g.globalAlpha = clamp(u.open * 1.6); g.translate(u.x, u.y); g.rotate(u.tilt); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#F2E6D6'; g.lineWidth = Math.max(2.4, R * .045);                                   // the handle, held at the pointer
    g.beginPath(); g.moveTo(0, -R * .72 - tall * .7); g.lineTo(0, R * .10); g.arc(R * .11, R * .10, R * .11, Math.PI, 0, true); g.stroke();
    g.translate(0, -R * .72);
    const cloth = g.createLinearGradient(0, -tall, 0, R * .1); cloth.addColorStop(0, '#F0C68C'); cloth.addColorStop(.35, '#E3A764'); cloth.addColorStop(1, '#8A4F22');
    g.fillStyle = cloth; g.beginPath(); g.moveTo(-wide, 0); g.bezierCurveTo(-wide, -tall * 1.33, wide, -tall * 1.33, wide, 0);
    for (let i = 0; i < 4; i++) { const x0 = wide - i * wide / 2, x1 = x0 - wide / 2; g.quadraticCurveTo((x0 + x1) / 2, -R * .15, x1, 0); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(74,38,15,.42)'; g.lineWidth = 1.4; for (const x of [-.5, 0, .5]) { g.beginPath(); g.moveTo(0, -tall); g.quadraticCurveTo(x * wide * 1.24, -tall * .74, x * wide, 0); g.stroke(); }
    g.strokeStyle = 'rgba(255,241,218,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-wide * .74, -tall * .52); g.quadraticCurveTo(-wide * .46, -tall * .92, -wide * .12, -tall * .955); g.stroke();
    g.strokeStyle = '#F2E6D6'; g.lineWidth = Math.max(2, R * .04); g.beginPath(); g.moveTo(0, -tall); g.lineTo(0, -tall - R * .12); g.stroke();
    g.restore();
  }
}
