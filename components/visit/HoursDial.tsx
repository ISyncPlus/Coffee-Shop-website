'use client';
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { prefersStill, useNow } from '@/lib/client';
import { clockTime, openOn, shopClock, shopStatus } from '@/lib/hours';
import { shop } from '@/lib/shop';
import { RING_RADIUS, dialAngle, drawStain } from '@/lib/stain';
import styles from './Visit.module.css';

const FIXED = [['north', 'Noon', 720], ['east', '6 pm', 1080], ['south', 'Midnight', 0], ['west', '6 am', 360]] as const;
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 1440 - Math.abs(a - b));

/** Today's hours as the ring a cup leaves on the table. Dark is open, faint is shut, and the bead is the time now. */
export function HoursDial() {
  const now = useNow(), dial = useRef<HTMLDivElement>(null), stain = useRef<HTMLCanvasElement>(null), time = useRef<HTMLSpanElement>(null);
  const status = now && shopStatus(shop, now), day = status?.now.day, angle = status ? dialAngle(status.now.minute) : 0;
  const at = (radius: number): CSSProperties => ({ left: `${50 + Math.cos(angle) * radius}%`, top: `${50 + Math.sin(angle) * radius}%` });

  useEffect(() => { if (day) drawStain(stain.current!, openOn(shop, day)); }, [day]);
  useEffect(() => {   // the ring draws itself the first time it is seen
    const el = dial.current!; if (prefersStill()) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { el.removeAttribute('data-waiting'); seen.disconnect(); } }, { threshold: .4 });
    el.dataset.waiting = ''; seen.observe(el); return () => seen.disconnect();
  }, []);
  // the time sits just outside the ring, as far out as its own size needs
  useLayoutEffect(() => {
    const el = time.current, width = dial.current!.clientWidth; if (!el || !width) return;
    const radius = 40.8 + 50 * (el.offsetWidth * Math.abs(Math.cos(angle)) + el.offsetHeight * Math.abs(Math.sin(angle))) / width;
    el.style.left = `${50 + Math.cos(angle) * radius}%`; el.style.top = `${50 + Math.sin(angle) * radius}%`;
  });

  const opens = status && !status.open && status.next;
  const from = (day && openOn(shop, day)?.[0]) ?? 420;
  return <div ref={dial} className={styles.dial} style={{ '--from': `${(from / 1440 - .5) * 360}deg` } as CSSProperties}>
    <canvas ref={stain} aria-hidden="true"/>
    {FIXED.map(([side, label, minute]) => <span key={side} className={`${styles.hour} ${styles[side]}`} aria-hidden="true" hidden={status ? apart(status.now.minute, minute) < 84 : false}>{label}</span>)}
    <p className={styles.now}>{status && <>
      <strong>{status.open ? 'Open' : 'Closed'}</strong>
      <span>{status.open ? `until ${clockTime(status.until)} today` : opens ? `opens ${opens.when === 'today' ? '' : `${opens.when} `}at ${clockTime(opens.hours[0])}` : ''}</span>
    </>}</p>
    {status && <><span className={styles.bead} style={at(RING_RADIUS * 100 - .6)} aria-hidden="true"/><span ref={time} className={styles.time} aria-hidden="true">{clockTime(status.now.minute)}</span></>}
  </div>;
}

/** The week's hours, with today in bold. */
export function HoursTable({ rows }: { rows: { days: string[]; label: string; hours: string }[] }) {
  const now = useNow(), today = now && shopClock(now, shop.timeZone).day;
  return <table className={styles.hours}><caption className="sr">Opening hours</caption><tbody>{rows.map(row =>
    <tr key={row.label} className={today && row.days.includes(today) ? styles.today : undefined}><th scope="row">{row.label}</th><td>{row.hours}</td></tr>)}</tbody></table>;
}
