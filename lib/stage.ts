/* One scroll listener for the whole page. It turns scrolling into numbers, at most once per frame, and tells
   whoever is listening. Nothing here re-renders React, so scrolling stays smooth. */
import { REEL_START, readScroll } from './reel.ts';

/** How closely the film follows the scroll, in ms. Enough to smooth out a mouse wheel's steps, too little to feel late. */
const FOLLOW = 70;

export type Section = 'top' | 'beans' | 'menu' | 'visit' | 'about';
export type Reading = {
  y: number;
  /** Scrolled since the last reading. */
  dy: number;
  /** The CSS 100vh, which stays put while a phone's toolbar slides away. */
  vh: number; vw: number;
  /** Where the film and circle are. These follow the scroll with a little ease. */
  reel: number; q: number; iris: number;
  /** Where the menu's liquid surface is on screen. */
  cupTop: number;
  /** The ring is on screen: opening, open, or not yet covered by the menu. */
  ringLive: boolean;
};
type Listener = (reading: Reading) => void;

/** Something that happens once. Listeners that arrive late are told straight away. */
class Moment {
  private happened = false; private listeners = new Set<() => void>();
  on = (fn: () => void) => { if (this.happened) { fn(); return () => {}; } this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  now = () => { if (this.happened) return; this.happened = true; this.listeners.forEach(fn => fn()); this.listeners.clear(); };
}

export class Stage {
  reading: Reading = { y: 0, dy: 0, vh: 1, vw: 1, reel: REEL_START, q: 0, iris: 6.94, cupTop: Infinity, ringLive: false };
  /** The film's sticky stage and the menu section, set by the components that render them. */
  film: HTMLElement | null = null; cup: HTMLElement | null = null;
  /** The splash ring has burst: the page can make its entrance. */
  entered = new Moment();
  /** The 3D scenes still being built. The splash waits for them, so nothing heavy is left to do while scrolling. */
  building = new Set(['tags', 'ring']);
  built = (scene: 'tags' | 'ring') => { this.building.delete(scene); };
  /** Moves to a section. Replaced by the pour transition once it is ready. */
  jump: (to: Section) => void = to => { location.hash = to; };

  private listeners = new Set<Listener>();
  private navListeners = new Set<(opacity: number) => void>();
  private raf = 0; private last = 0; private eased = 0; private still = false;

  subscribe = (fn: Listener) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };

  /** How visible the wide nav is. The film decides until the circle opens, then the ring does. */
  setNav = (opacity: number) => this.navListeners.forEach(fn => fn(opacity));
  onNav = (fn: (opacity: number) => void) => { this.navListeners.add(fn); return () => { this.navListeners.delete(fn); }; };

  /** Read the page now, without any ease. */
  update = () => { this.eased = window.scrollY; this.read(); };

  private follow = () => { if (this.raf) return; this.last = performance.now(); this.raf = requestAnimationFrame(this.step); };
  private step = (now: number) => {
    this.raf = 0; const y = window.scrollY, gap = y - this.eased, dt = Math.max(8, Math.min(100, now - this.last));
    this.eased = this.still || Math.abs(gap) < .5 || Math.abs(gap) > this.reading.vh * 3 ? y : this.eased + gap * (1 - Math.exp(-dt / FOLLOW));
    this.read(); if (this.eased !== y) this.follow();
  };
  private read = () => {
    const y = window.scrollY, vh = this.film?.clientHeight || window.innerHeight, scroll = readScroll(this.eased, vh);
    const cupTop = this.cup ? this.cup.getBoundingClientRect().top : Infinity;
    this.reading = { y, dy: y - this.reading.y, vh, vw: document.documentElement.clientWidth, ...scroll, cupTop, ringLive: scroll.q > 0 && cupTop > 0 };
    this.listeners.forEach(fn => fn(this.reading));
  };

  connect = () => {
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.addEventListener('scroll', this.follow, { passive: true }); window.addEventListener('resize', this.update);
    this.update();
    return () => { window.removeEventListener('scroll', this.follow); window.removeEventListener('resize', this.update); cancelAnimationFrame(this.raf); this.raf = 0; };
  };
}
