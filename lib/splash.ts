/* The opening splash, 2.05 s, measured frame by frame in the design brief:
   0.00 to 0.25  an amber drop comes into focus, the pour scene seen through it, on a flat dark screen
   0.42 to 1.18  a thin stream falls in from the top edge and spirals inward, thickening into a tight ring
   0.95 to 1.40  the thin outer start of the stream lets go and breaks into drops
   1.16 to 2.05  the ring bursts outward; the page shows inside it and the dark screen fades away
   If the page isn't ready yet, it holds at 0.42, on the drop, and it rains until it is. */
import { Rain } from './rain.ts';
import { sharpness } from './client.ts';
import { TAU, along, clamp, lerp, seeded, seg, smooth, type Knots } from './motion.ts';

const LENGTH = 2.05, BURST = 1.16, HOLD = .42;
// ring radius while it bursts, as a share of the half-diagonal
const RADIUS: Knots = [[1.16, .157], [1.24, .383], [1.32, .436], [1.40, .523], [1.48, .575], [1.56, .784], [1.64, .871], [1.80, 1.08], [2.05, 1.40]];
const TURN = -Math.PI / 2 - .7, END = Math.PI * 3.05 + .4;

type Sample = [x: number, y: number, width: number, nx: number, ny: number];

export type Wait = { /** Seconds spent holding so far. */ held: number; /** Drops the umbrella has stopped. */ blocked: number };
type Cues = {
  /** The drop is already on screen, so there's no need to bring it into focus. */
  begun: boolean;
  /** Asked every frame while holding: how far along the page is (0 to 1), and whether it can open. */
  ready: (wait: Wait) => { progress: number; open: boolean };
  release: () => void; burst: () => void; done: () => void;
};

export function playSplash(canvas: HTMLCanvasElement, pour: string, on: Cues) {
  const g = canvas.getContext('2d')!, scene = new Image(); scene.src = pour;
  const random = seeded(7), rain = new Rain();
  const tailDrops = Array.from({ length: 12 }, () => ({ u: random() * 1.4, v: .3 + random() * .7, size: .05 + random() * .08, jitter: random() - .5 }));
  const ringDrops = Array.from({ length: 34 }, () => ({ angle: random() * TAU, v: .25 + random() * .6, size: .06 + random() * .12, delay: random() * .25 }));
  let raf = 0, last = 0, t = on.begun ? .25 : 0, held = 0, released = false, grown = 0, burst = false;
  const listening = new AbortController(), listen = (type: 'pointermove' | 'pointerdown' | 'pointerup' | 'pointerleave' | 'pointercancel', fn: (event: PointerEvent) => void) => canvas.addEventListener(type, fn, { signal: listening.signal });
  const hold = (event: PointerEvent) => rain.hold(event.clientX, event.clientY);
  listen('pointermove', hold); listen('pointerdown', event => { hold(event); if (!released) rain.shower(event.clientX, window.innerWidth); });
  listen('pointerup', event => { if (event.pointerType !== 'mouse') rain.letGo(); }); listen('pointerleave', () => rain.letGo()); listen('pointercancel', () => rain.letGo());

  // the spiral starts beyond the top edge and falls to a ring around the drop: thin outside, thick on the inner turn
  const spiralRadius = (u: number, drop: number) => drop * (1.45 + 3.4 * Math.exp(-u / 1.5));
  const spiralWidth = (u: number, drop: number) => drop * (.16 + .4 * smooth(clamp((u - Math.PI * .8 - .4) / (Math.PI * 1.6))));

  // glossy liquid along a path: a shadowed rim, a caramel body, a mid tone and a highlight streak
  function liquid(path: Sample[], closed: boolean) {
    if (path.length < 2) return;
    if (!closed) {   // normals from the path itself, on the side the last point names
      const normal = (i: number) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; return [-dy / m, dx / m] as const; };
      const last = path[path.length - 1], end = normal(path.length - 1), side = end[0] * last[3] + end[1] * last[4] < 0 ? -1 : 1;
      path = path.map((p, i) => { const n = normal(i); return [p[0], p[1], p[2], n[0] * side, n[1] * side]; });
    }
    const band = (scale: number, shift: number, colour: string, blur = 0) => {
      const edge = ([x, y, w, nx, ny]: Sample, sign: 1 | -1) => { const o = sign * w / 2 * scale + shift * w; return [x + nx * o, y + ny * o] as const; };
      g.beginPath();
      path.forEach((p, i) => (i ? g.lineTo(...edge(p, 1)) : g.moveTo(...edge(p, 1))));
      if (closed) g.closePath();
      for (let i = path.length - 1; i >= 0; i--) i === path.length - 1 && closed ? g.moveTo(...edge(path[i], -1)) : g.lineTo(...edge(path[i], -1));
      g.closePath(); g.fillStyle = colour; g.shadowBlur = blur; g.shadowColor = 'rgba(0,0,0,.35)'; g.fill(closed ? 'evenodd' : 'nonzero'); g.shadowBlur = 0;
    };
    band(1, 0, '#8A4F22', Math.max(...path.map(p => p[2])) * .35);
    band(.86, -.03, '#C98340'); band(.5, -.1, '#E3A764'); band(.14, -.24, 'rgba(255,236,206,.92)');
  }
  function drip(x: number, y: number, s: number, angle: number) {
    g.fillStyle = '#C98340'; g.beginPath(); g.ellipse(x, y, s * 1.35, s, angle, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,236,206,.85)'; g.beginPath(); g.arc(x - s * .3, y - s * .32, s * .28, 0, TAU); g.fill();
  }

  function frame(now: number) {
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now;
    const page = released ? { progress: 1, open: true } : on.ready({ held, blocked: rain.blocked });
    if (released || t + dt < HOLD) t += dt; else if (page.open) { released = true; t += dt; on.release(); } else { t = HOLD; held += dt; }
    const W = window.innerWidth, H = window.innerHeight, dpr = sharpness(W, H);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, diag = Math.hypot(W, H) / 2, short = Math.min(W, H);
    const drop = Math.min(Math.max(W * .06, short * .09), short * .11);
    grown = held || grown ? grown + (page.progress - grown) * (1 - Math.exp(-dt * (released ? 16 : 5))) : page.progress;
    const pool = { x: cx, y: cy, r: drop * lerp(.5, 1, smooth(clamp(grown))) };                 // it fills as the page loads
    if (t < BURST) rain.step(dt, W, H, pool, !released && t > .12);
    const R = t < BURST ? 1.5 * drop : Math.max(1.5 * drop, along(RADIUS, t) * diag);
    const ringWidth = t < BURST ? 0 : lerp(.5 * drop, diag * lerp(.12, .19, seg(t, 1.24, 1.9)), seg(t, BURST, 1.24));
    const carried = R / (1.5 * drop);                               // the spiral goes out with the ring

    const dark = 1 - smooth(seg(t, 1.22, 1.55));
    if (dark > 0) {
      g.fillStyle = '#1C130E'; g.fillRect(0, 0, W, H);
      const vignette = g.createRadialGradient(cx, cy, diag * .3, cx, cy, diag);
      vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = vignette; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-out';
      if (t >= BURST) { g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, Math.max(0, R - ringWidth * .3), 0, TAU); g.fill(); }
      if (dark < 1) { g.fillStyle = `rgba(0,0,0,${1 - dark})`; g.fillRect(0, 0, W, H); }
      g.globalCompositeOperation = 'source-over';
    }

    const dropOpacity = smooth(seg(t, 0, .25)) * (1 - smooth(seg(t, 1.16, 1.26)));
    if (dropOpacity > 0) {
      g.save(); g.globalAlpha = dropOpacity; g.filter = t < .25 ? `blur(${(1 - t / .25) * 10}px)` : 'none';
      rain.outline(g, pool, seg(t, HOLD, .62)); g.clip();
      g.fillStyle = '#D98A3E'; g.fillRect(cx - drop, cy - drop, drop * 2, drop * 2);
      if (scene.complete && scene.naturalWidth) {
        const s = pool.r * 2.5 / scene.naturalHeight, w = scene.naturalWidth * s, h = scene.naturalHeight * s;
        g.globalAlpha = dropOpacity * .7; g.drawImage(scene, cx - w * .25, cy - h * .5, w, h); g.globalAlpha = dropOpacity;
      }
      const shade = g.createRadialGradient(cx - pool.r * .3, cy - pool.r * .35, pool.r * .1, cx, cy, pool.r);
      shade.addColorStop(0, 'rgba(255,205,140,.25)'); shade.addColorStop(.75, 'rgba(214,138,62,.35)'); shade.addColorStop(1, 'rgba(150,80,30,.75)');
      g.fillStyle = shade; g.fillRect(cx - drop, cy - drop, drop * 2, drop * 2); g.restore();
      g.save(); g.globalAlpha = dropOpacity * .8; g.strokeStyle = 'rgba(255,226,180,.7)'; g.lineWidth = Math.max(1, drop * .04);
      g.beginPath(); g.arc(cx, cy, pool.r - g.lineWidth / 2, Math.PI * .95, Math.PI * 1.6); g.stroke(); g.restore();
      rain.draw(g, W);
    }

    const begin = -1.2, head = t < .42 ? begin : t < .52 ? lerp(begin, 0, seg(t, .42, .52)) : END * seg(t, .52, 1.18) ** 1.1;
    const tail = lerp(begin, Math.PI * 1.1 + .4, smooth(seg(t, .95, 1.35))), streamOpacity = 1 - smooth(seg(t, 1.24, 1.5));
    if (head > begin + .01 && streamOpacity > 0) {
      g.globalAlpha = streamOpacity;
      const thick = 1 + .55 * seg(t, 1, 1.2), path: Sample[] = [], n = Math.max(10, Math.ceil((head - tail) / .03));
      for (let i = 0; i <= n; i++) {
        const u = tail + (head - tail) * i / n, a = TURN - u, r = spiralRadius(u, drop) * carried;
        const taper = (tail > begin + .01 ? smooth(clamp((u - tail) / .5)) : 1) * (.75 + .25 * smooth(clamp((head - u) / .25)));
        path.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, spiralWidth(u, drop) * thick * carried ** .55 * Math.max(.35, taper), Math.cos(a), Math.sin(a)]);
      }
      liquid(path, false);
      const tip = path[path.length - 1]; drip(tip[0], tip[1], tip[2] * .55, 0);
      g.globalAlpha = 1;
    }

    const letGo = seg(t, .95, 1.5);
    if (letGo > 0 && letGo < 1) tailDrops.forEach(d => {
      const a = TURN - d.u, r = spiralRadius(d.u, drop) + drop * d.v * 2.5 * letGo;
      drip(cx + Math.cos(a + d.jitter * .3) * r, cy + Math.sin(a + d.jitter * .3) * r + drop * 1.6 * letGo * letGo, drop * d.size * (1 - letGo * .6), a);
    });

    if (t >= 1.12) {
      g.globalAlpha = seg(t, 1.12, BURST);
      const path: Sample[] = Array.from({ length: 141 }, (_, i) => {
        const a = i / 140 * TAU, r = R * (1 + .05 * Math.sin(a * 3 + t * 5) + .025 * Math.sin(a * 5 - t * 3.2));
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(.5 * drop, ringWidth) * (1 + .22 * Math.sin(a * 2 + 1.3 + t * 2)), Math.cos(a), Math.sin(a)];
      });
      liquid(path, true); g.globalAlpha = 1;
      ringDrops.forEach(d => {
        const k = clamp((t - 1.2 - d.delay * .5) / .7); if (k <= 0 || k >= 1) return;
        const r = R + ringWidth * .5 + diag * d.v * k * .6;
        drip(cx + Math.cos(d.angle) * r, cy + Math.sin(d.angle) * r, drop * d.size * (1 - k * .5) * carried ** .3, d.angle);
      });
    }

    if (!burst && t > BURST) { burst = true; on.burst(); }
    if (t < LENGTH) raf = requestAnimationFrame(frame); else on.done();
  }
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); listening.abort(); };
}
