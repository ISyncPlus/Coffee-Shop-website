'use client';
import { useEffect, useRef, useState } from 'react';
import { prefersStill } from '@/lib/client';
import { itemsText } from '@/lib/order';
import { shop } from '@/lib/shop';
import type { Section } from '@/lib/stage';
import { useOrder } from '@/components/order/OrderProvider';
import { Icon } from '@/components/shared/Icons';
import { JumpLink } from '@/components/shared/JumpLink';
import { Logo } from '@/components/shared/Logo';
import { useStage } from '@/components/shared/StageProvider';
import styles from './Nav.module.css';

const LINKS: [Section, string][] = [['top', 'Home'], ['beans', 'Beans'], ['menu', 'Menu'], ['visit', 'Visit'], ['about', 'About']];

/** The wide nav belongs to the film and the ring. The rising coffee covers it, and from there
    a slim bar takes over, which shows when you scroll up or add something. */
export function Nav() {
  const stage = useStage(), { count, open } = useOrder(), nav = useRef<HTMLElement>(null), peek = useRef(() => {}), before = useRef(0);
  const [here, setHere] = useState<Section>('top');

  useEffect(() => {
    const el = nav.current!; let bar = false, opacity = 1, up = false, turn = 0, holdUntil = 0;
    const paint = () => {
      el.style.opacity = bar ? '' : String(opacity); el.style.visibility = !bar && opacity < .02 ? 'hidden' : '';
      el.toggleAttribute('data-off', !bar && opacity <= .5);
    };
    const show = (on: boolean) => { if (bar) el.toggleAttribute('data-away', !on); };
    const switchTo = (slim: boolean) => {   // no transition here: the coffee is covering it either way
      bar = slim; el.style.transition = 'none'; el.style.clipPath = '';
      el.toggleAttribute('data-bar', slim); el.toggleAttribute('data-away', slim); paint();
      void el.offsetHeight; el.style.transition = '';
    };
    peek.current = () => { show(true); holdUntil = performance.now() + 2600; };
    const offNav = stage.onNav(value => { opacity = value; if (!bar) paint(); });
    const off = stage.subscribe(({ y, dy, vh, cupTop }) => {
      if (bar !== cupTop <= 0) switchTo(cupTop <= 0);
      if (!bar) { const h = el.offsetHeight; el.style.clipPath = cupTop < h ? `inset(0 0 ${(h - cupTop).toFixed(1)}px 0)` : ''; }
      else {
        if (dy && dy < 0 !== up) { up = dy < 0; turn = y - dy; }
        if (cupTop > -150) show(false);
        else if (up && turn - y > 12) show(true);
        else if (dy > 0 && y - turn > 12 && performance.now() > holdUntil) show(false);
      }
      let current: Section = 'top';
      for (const [id] of LINKS.slice(1)) { const at = document.getElementById(id); if (at && at.getBoundingClientRect().top < vh * (id === 'beans' ? .6 : .5)) current = id; }
      setHere(current);
    });
    // `translate`, not `transform`, so the centred logo and links keep their place while they arrive
    const offEnter = stage.entered.on(() => {
      if (!prefersStill()) [...el.children].forEach((child, i) => child.animate([{ opacity: 0, translate: '0 -10px' }, { opacity: 1, translate: '0 0' }], { duration: 1000, delay: 80 * i, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    });
    return () => { off(); offNav(); offEnter(); };
  }, [stage]);
  useEffect(() => { if (count > before.current) peek.current(); before.current = count; }, [count]);

  return <header ref={nav} className={styles.nav}>
    <JumpLink to="top" className={styles.logo} aria-label={`${shop.name}, back to the top`}><Logo/></JumpLink>
    <nav className={styles.links} aria-label="Main">{LINKS.map(([to, label]) => <JumpLink key={to} to={to} aria-current={here === to ? 'true' : undefined}>{label}</JumpLink>)}</nav>
    <div className={styles.tools}>
      <JumpLink to="visit" className={styles.tool} aria-label="Find the shop"><Icon name="pin"/></JumpLink>
      <a className={styles.tool} href={`tel:${shop.phone.replace(/[^\d+]/g, '')}`} aria-label="Call the shop"><Icon name="phone"/></a>
      <button type="button" className={styles.order} data-has={count > 0 || undefined} onClick={open} aria-label={count ? `Your order, ${itemsText(count)}` : 'Order ahead'}>{count ? `Order (${count})` : 'Order Ahead'}</button>
    </div>
  </header>;
}
