'use client';
import { useEffect, useRef, useState } from 'react';
import { FILM, POUR_SMALL } from '@/lib/assets';
import { prefersStill, useFlat } from '@/lib/client';
import { filmFrames } from '@/lib/film-frames';
import { clamp } from '@/lib/motion';
import { playSplash } from '@/lib/splash';
import { useStage } from '@/components/shared/StageProvider';
import styles from './Splash.module.css';

/** The longest anyone waits, in seconds. After that the page opens with what it has. */
const PATIENCE = 14;
/** Where the first few drops fall while the page's own script is still loading, and how long each takes. */
const DRIZZLE = [[7, 1.3, 0], [19, .95, .5], [33, 1.15, .85], [44, .9, .2], [57, 1.25, .65], [68, 1, .05], [81, 1.1, .95], [93, .9, .4]];

/** The opening. It plays straight through when the page is ready. When it isn't, it rains coffee until it is, the pointer
    is an umbrella, and "First, rain." sets up the headline. Skipped for less movement, or when landing partway down the page.
    Add ?rain to the address to see the wait on a fast connection. */
export function Splash() {
  const stage = useStage(), flat = useFlat(), root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), words = useRef<HTMLDivElement>(null);
  const [act, setAct] = useState<'loading' | 'raining' | 'leaving' | 'over'>('loading'), [hint, setHint] = useState('Hold on to your umbrella.');
  useEffect(() => {
    const page = document.documentElement, gone = getComputedStyle(root.current!);
    const finish = () => { page.style.overflow = ''; stage.entered.now(); setAct('over'); };
    if (prefersStill() || window.scrollY > 20 || gone.visibility === 'hidden') { finish(); return; }
    page.style.overflow = 'hidden'; setAct('raining');
    const film = flat ? null : filmFrames(FILM), rehearsal = new URLSearchParams(window.location.search).has('rain'), lettering = getComputedStyle(words.current!); let spoke = 0;
    const stop = playSplash(canvas.current!, POUR_SMALL, {
      begun: performance.now() > 1200,
      ready: ({ held, blocked }) => {
        const built = flat || stage.building.size === 0, share = film ? film.progress : 1;
        if (!spoke && +lettering.opacity > .05) spoke = held + .001;   // the words come in by themselves if the wait gets long enough
        setHint(blocked > 11 && held > 2 ? 'Nice umbrella.' : held > 8 ? 'Nearly pouring.' : 'Hold on to your umbrella.');
        // the film plays in order, so the page can open while the last of it is still arriving
        const open = rehearsal ? held > 9 : (built && (!film || film.failed || (share >= .35 && film.remaining < 1800))) || held > PATIENCE;
        return { progress: rehearsal ? held / 9 : clamp(share / .7) * .8 + (built ? .2 : 0), open: open && (!spoke || held - spoke > 1.6) };
      },
      release: () => setAct('leaving'), burst: stage.entered.now, done: finish,
    });
    return () => { stop(); page.style.overflow = ''; };
  }, [stage, flat]);
  if (act === 'over') return null;
  return <div ref={root} className={styles.splash} data-act={act} aria-hidden="true">
    <canvas ref={canvas}/>
    <div className={styles.drizzle}><b/>{DRIZZLE.map(([left, time, delay]) => <i key={left} style={{ left: `${left}%`, animationDuration: `${time}s`, animationDelay: `${delay}s` }}/>)}</div>
    <div ref={words} className={styles.words}><p className={styles.title}><span>First, </span><span>rain.</span></p><p className={styles.hint}>{hint}</p></div>
    <noscript><style>{`.${styles.splash}{display:none}`}</style></noscript>
  </div>;
}
