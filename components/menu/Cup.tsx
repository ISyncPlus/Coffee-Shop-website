'use client';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { prefersStill, useFlat } from '@/lib/client';
import { Liquid } from '@/lib/liquid';
import { clamp } from '@/lib/motion';
import { useStage } from '@/components/shared/StageProvider';
import styles from './Menu.module.css';

/** The menu section as a giant glass. Its liquid surface rises over the ring and sloshes as you scroll. */
export function Cup({ children, labelledBy }: { children: ReactNode; labelledBy: string }) {
  const stage = useStage(), flat = useFlat(), cup = useRef<HTMLElement>(null), surface = useRef<HTMLCanvasElement>(null), liquid = useRef<Liquid>(null);
  useEffect(() => {
    const made = liquid.current = new Liquid(surface.current!, prefersStill()); stage.cup = cup.current;
    const off = stage.subscribe(({ dy, vh, cupTop }) => { made.size(); if (cupTop < vh + 90 && cupTop > -240) made.push(clamp(dy, -80, 80) * .34); });
    made.size(); stage.update();
    return () => { off(); made.stop(); stage.cup = null; };
  }, [stage]);
  const touch = (event: PointerEvent) => {
    const y = event.clientY - cup.current!.getBoundingClientRect().top;
    if (event.pointerType === 'mouse' && y > -40 && y < 70) liquid.current?.touch(event.clientX, clamp(event.movementY * 2.2 + Math.abs(event.movementX) * .5, -34, 34));
  };
  return <section ref={cup} className={styles.cup} data-flat={flat || undefined} aria-labelledby={labelledBy} onPointerMove={touch}>
    <canvas ref={surface} className={styles.surface} aria-hidden="true"/>
    <div className={styles.wall}><div className={styles.coffee}>{children}</div></div>
  </section>;
}
