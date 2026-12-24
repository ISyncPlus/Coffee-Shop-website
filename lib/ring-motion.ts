/* How the ring of bags moves. No DOM and no 3D here, just numbers over time:
   landing (1.53 s once the circle covers the screen), switching (0.6 s a step), and the glowing line. */
import { clamp, easeInOut, easeOut, lerp, seg, smooth } from './motion.ts';

const LANDING = 1.53, REWIND = 4.12, STEP_MS = 600;
type Move = { from: number; to: number; start: number; ms: number; next: number; swapped: boolean };

export class RingMotion {
  /** Which bag is at the front. */
  active: number;
  /** Angle the whole ring is turned by. The landing starts one step back. */
  offset: number;
  /** 0 to 1 through a move: bags near the front turn edge-on halfway. */
  spin = 0;
  /** The bags rise into the circle, in mockup px. */
  lift = -560;
  /** Stage light, 0 dim to 1 warm. */
  warm = 0;
  /** Opacities: pager, side labels and caption, button, and the nav coming back. */
  pager = 0; labels = 0; button = 0; nav = 0;
  /** The glowing line is drawn from `from` to `to` along its length. */
  line = { from: 0, to: 0 };

  onActive: (index: number) => void = () => {};
  /** Called when something starts to move and frames are needed. */
  wake: () => void = () => {};

  private step: number; private target: number;
  private landed = 0; private direction = 0; private iris = 6.94;
  private move: Move | null = null; private queued: number | null = null;
  readonly count: number;
  /** Jump instead of moving, for visitors who ask for less movement. */
  still: boolean;

  constructor(count: number, first: number, still = false) {
    this.count = count; this.still = still; this.step = Math.PI * 2 / count; this.active = first;
    this.target = -first * this.step; this.offset = this.target - this.step;
    this.settle();
  }

  /** Follow the scroll: `q` runs 0 to 1 through the dive and circle, `iris` is its reel time. */
  scroll(q: number, iris: number) {
    this.iris = iris;
    this.lift = -560 * (1 - easeOut(seg(iris, 8.30, 8.66)));
    if (q >= .995) { if (this.landed < LANDING && this.direction <= 0) { this.direction = 1; this.wake(); } }
    else if (this.landed > 0) { this.direction = -REWIND; this.wake(); }
    if (!this.landed && !this.move) this.settle();
  }

  /** Bring a bag to the front. One request made during a move waits its turn. */
  goTo(index: number, now: number) {
    if (this.move) { this.queued = index === this.move.next ? null : index; return; }
    const ahead = ((index - this.active) % this.count + this.count) % this.count, steps = ahead > this.count / 2 ? ahead - this.count : ahead;
    if (!steps) return;
    this.target = this.offset - steps * this.step;
    const next = ((this.active + steps) % this.count + this.count) % this.count;
    if (this.still) { this.offset = this.target; this.setActive(next); this.wake(); return; }
    this.move = { from: this.offset, to: this.target, start: now, ms: STEP_MS * Math.sqrt(Math.abs(steps)), next, swapped: false };
    this.wake();
  }
  turn(by: 1 | -1, now: number) { this.goTo(((this.queued ?? this.move?.next ?? this.active) + by + this.count) % this.count, now); }

  /** Advance to `now`, `dt` seconds after the last frame. Returns true while something is still moving. */
  tick(now: number, dt: number) {
    let busy = false;
    if (this.direction) {
      this.landed = this.still ? (this.direction > 0 ? LANDING : 0) : clamp(this.landed + dt * this.direction, 0, LANDING);
      if (this.landed === (this.direction > 0 ? LANDING : 0)) this.direction = 0; else busy = true;
      this.settle();
    }
    return this.runMove(now) || busy;
  }

  /** Where bag `k` stands: position in mockup px, turn, and how visible it and its cups are. */
  place(k: number, rx: number, rz: number) {
    const a = k * this.step + this.offset, angle = Math.atan2(Math.sin(a), Math.cos(a));   // 0 = front, + = right
    const opacity = smooth(clamp((Math.cos(angle) + .35) / .55)), side = smooth(clamp((Math.abs(angle) - .35) / .5)) * opacity;
    const edgeOn = Math.abs(angle) < 1.2 ? Math.sin(Math.PI * this.spin) * (Math.PI / 2) * Math.sign(angle || 1) : 0;
    return { x: rx * Math.sin(angle), z: rz * (Math.cos(angle) - 1), yaw: -angle * .22 + edgeOn, opacity, pair: angle < 0 ? side : 0, single: angle > 0 ? side : 0 };
  }

  private setActive(index: number) { this.active = index; this.onActive(index); }

  /** The landing: bags travel one step and settle, labels, nav, button, then the light comes up. */
  private settle() {
    const t = this.landed, spin = easeInOut(seg(t, 0, .60));
    this.pager = smooth(seg(t, .40, .70)); this.nav = smooth(seg(t, .60, .80));
    this.button = smooth(seg(t, .70, .83)); this.warm = easeInOut(seg(t, 1.17, 1.53));
    if (this.move) return;
    this.offset = this.target - this.step * (1 - spin); this.spin = spin < 1 ? spin : 0; this.labels = this.pager;
    // the line starts inside the circle and has wrapped the front bag about half a second after it lands
    this.line.from = 0; this.line.to = this.still ? 1 : t > 0 ? lerp(.3, 1, easeInOut(seg(t, 0, .55))) : .3 * smooth(seg(this.iris, 8.70, 9));
  }

  private runMove(now: number) {
    const m = this.move; if (!m) return false;
    const k = clamp((now - m.start) / m.ms);
    this.offset = lerp(m.from, m.to, easeInOut(k)); this.spin = k < 1 ? k : 0;
    if (!m.swapped && k > .45) { m.swapped = true; this.setActive(m.next); }
    this.labels = this.pager * (k < .45 ? 1 - smooth(clamp(k / .3)) : smooth(clamp((k - .55) / .3)));
    // the line lets go of the leaving bag, then draws itself around the arriving one
    if (k < .45) { this.line.from = easeInOut(k / .45); this.line.to = 1; } else { this.line.from = 0; this.line.to = easeInOut((k - .45) / .55); }
    if (k >= 1) {
      this.move = null; this.settle();
      if (this.queued !== null) { const next = this.queued; this.queued = null; this.goTo(next, now); }
    }
    return true;
  }
}
