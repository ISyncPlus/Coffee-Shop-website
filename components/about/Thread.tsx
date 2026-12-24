'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { prefersStill } from '@/lib/client';
import { clamp } from '@/lib/motion';
import { useStage } from '@/components/shared/StageProvider';
import styles from './About.module.css';

export type Moment = { day: number; title: string; detail: string };

/** From the first rain to the cup, to scale: most of it is waiting. The line draws itself as you scroll to it. */
export function Thread({ moments }: { moments: Moment[] }) {
  const stage = useStage(), list = useRef<HTMLOListElement>(null), last = moments[moments.length - 1].day;
  useEffect(() => {
    const el = list.current!; let drawn = prefersStill() ? 1 : 0;
    return stage.subscribe(({ y, vh }) => {
      if (drawn === 1 && el.style.getPropertyValue('--drawn') === '1') return;
      const box = el.getBoundingClientRect(), upright = box.height > 300, bottom = y + window.innerHeight > document.documentElement.scrollHeight - 6;
      drawn = bottom ? 1 : Math.max(drawn, clamp((vh * (upright ? .78 : .92) - box.top) / (upright ? box.height : vh * .34)));
      el.style.setProperty('--drawn', String(drawn));
      [...el.children].forEach((li, i) => li.toggleAttribute('data-lit', drawn > 0 && drawn >= moments[i].day / last - .001));
    });
  }, [stage, moments, last]);
  return <ol ref={list} className={styles.thread}>{moments.map(({ day, title, detail }, i) =>
    <li key={title} className={`${i % 2 ? styles.below : styles.above}${day === last ? ` ${styles.end}` : ''}`} style={{ '--at': day / last } as CSSProperties}><b>{title}</b><span>{detail}</span></li>)}</ol>;
}
