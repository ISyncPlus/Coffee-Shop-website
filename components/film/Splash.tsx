'use client';
import { useEffect, useRef, useState } from 'react';
import { POUR_SMALL } from '@/lib/assets';
import { prefersStill } from '@/lib/client';
import { playSplash } from '@/lib/splash';
import { useStage } from '@/components/shared/StageProvider';
import styles from './Splash.module.css';

/** The 2 second opening. Skipped if the visitor prefers less movement, or lands partway down the page. */
export function Splash() {
  const stage = useStage(), canvas = useRef<HTMLCanvasElement>(null), [over, setOver] = useState(false);
  useEffect(() => {
    const finish = () => { document.documentElement.style.overflow = ''; stage.entered.now(); stage.opened.now(); setOver(true); };
    if (prefersStill() || window.scrollY > 20) { finish(); return; }
    document.documentElement.style.overflow = 'hidden';
    const stop = playSplash(canvas.current!, POUR_SMALL, { burst: stage.entered.now, done: finish });
    return () => { stop(); document.documentElement.style.overflow = ''; };
  }, [stage]);
  return over ? null : <><canvas ref={canvas} className={styles.splash} aria-hidden="true"/><noscript><style>{`.${styles.splash}{display:none}`}</style></noscript></>;
}
