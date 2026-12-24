'use client';
import { useEffect, useRef } from 'react';
import { prefersStill } from '@/lib/client';
import { Liquid } from '@/lib/liquid';
import type { Section } from '@/lib/stage';
import { useStage } from './StageProvider';
import styles from './PourTransition.module.css';

const LOW = 'translateY(calc(100% + 90px))', FULL = 'translateY(-150px)';

/** Near jumps scroll. A jump that would race through the film pours coffee over the screen, then drains to the new place. */
export function PourTransition() {
  const stage = useStage(), cover = useRef<HTMLDivElement>(null), surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = cover.current!, liquid = new Liquid(surface.current!); let busy = false;
    const move = (from: string, to: string, duration: number, easing: string) => el.animate([{ transform: from }, { transform: to }], { duration, easing, fill: 'forwards' }).finished;
    const before = stage.jump;
    stage.jump = async (to: Section) => {
      if (busy) return;
      const target = document.getElementById(to), { vh } = stage.reading; if (!target) return;
      const y = to === 'top' ? 0 : Math.max(0, target.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0));
      const land = () => window.scrollTo({ top: y, behavior: 'instant' });
      const acrossFilm = Math.abs(y - window.scrollY) > vh * .9 && Math.min(y, window.scrollY) < vh * 5.4;
      if (prefersStill()) land();
      else if (!acrossFilm) window.scrollTo({ top: y, behavior: 'smooth' });
      else {
        busy = true; el.hidden = false; liquid.size(); liquid.push(26);
        try {
          await move(LOW, FULL, 520, 'cubic-bezier(.5,0,.25,1)');
          land(); await new Promise(done => setTimeout(done, 90)); liquid.push(-30);
          if (to === 'menu') await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished;   // already the same coffee
          else await move(FULL, LOW, 620, 'cubic-bezier(.55,0,.2,1)');
        } catch { /* interrupted: the page is already in the right place */ }
        el.getAnimations().forEach(a => a.cancel()); el.hidden = true; busy = false;
      }
      window.history.replaceState(window.history.state, '', to === 'top' ? window.location.pathname + window.location.search : `#${to}`);
      if (to !== 'top') target.focus({ preventScroll: true });
    };
    return () => { stage.jump = before; liquid.stop(); };
  }, [stage]);
  return <div ref={cover} className={styles.cover} aria-hidden="true" hidden><canvas ref={surface}/><i/></div>;
}
