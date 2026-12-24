'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef } from 'react';
import { FILM, FILM_STILL } from '@/lib/assets';
import { prefersStill, sharpness, useFlat, useNow } from '@/lib/client';
import { createFilm, type Film } from '@/lib/film';
import { filmFrames } from '@/lib/film-frames';
import { navUnit } from '@/lib/frame';
import { clockTime, shopStatus } from '@/lib/hours';
import { diveAt, headlineAt, headlineDrift, navAt, outlineAt, outlineScale } from '@/lib/reel';
import { shop } from '@/lib/shop';
import { SceneBoundary } from '@/components/shared/SceneBoundary';
import { useStage } from '@/components/shared/StageProvider';
import styles from './FilmHero.module.css';

const FlyingTags = dynamic(() => import('./FlyingTags'), { ssr: false });

/** "IKOYI · OPEN TILL 9PM", live. */
function Spec() {
  const now = useNow(), short = (minute: number) => clockTime(minute).replace(' ', '').toUpperCase();
  if (!now) return <p className={styles.spec}>{shop.area.toUpperCase()}, {shop.city.toUpperCase()}</p>;
  const s = shopStatus(shop, now);
  return <p className={styles.spec}>{shop.area.toUpperCase()} · {s.open ? `OPEN TILL ${short(s.until)}` : s.next ? `OPENS ${short(s.next.hours[0])}` : 'CLOSED'}</p>;
}

/** Section 1. The stream falls into the cup as the page opens, then scrolling runs the film. */
export function FilmHero() {
  const stage = useStage(), flat = useFlat();
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stream = useRef<HTMLCanvasElement>(null), headline = useRef<HTMLDivElement>(null), outline = useRef<HTMLDivElement>(null);
  const film = useRef<Film>(null);
  const shift = useCallback(() => film.current?.shift ?? 0, []);

  useEffect(() => {
    const el = box.current!; stage.film = el;
    const arrive = () => {
      film.current?.pour();
      if (!prefersStill()) headline.current!.querySelectorAll('[data-rise]').forEach((line, i) => line.animate([{ opacity: 0, translate: '0 18px' }, { opacity: 1, translate: '0 0' }], { duration: 1000, delay: 220 + 120 * i, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    };
    const made = flat ? null : createFilm(canvas.current!, stream.current!, prefersStill() ? null : filmFrames(FILM), FILM_STILL);
    film.current = made; let w = 0, h = 0, was = '';
    const off = made ? stage.subscribe(({ vw, vh, reel, q, iris }) => {
      const now = [vw, vh, reel, iris].join(); if (now === was) return; was = now;   // past the film, there's nothing to do
      if (vw !== w || vh !== h) { w = vw; h = vh; made.size(w, h, 150 * navUnit(w, h), sharpness(w, h, 4e6)); }
      made.scrub(reel, q > 0);
      const dive = diveAt(iris), view = canvas.current!.style, title = headline.current!.style, word = outline.current!.style;   // down through the surface: closer and darker
      view.transform = dive ? `scale(${1 + .22 * dive})` : ''; view.filter = dive ? `brightness(${1 - .38 * dive}) saturate(${1 + .25 * dive})` : '';
      title.opacity = String(headlineAt(reel)); title.transform = `translate3d(0,calc(${(-90 * headlineDrift(reel)).toFixed(2)} * var(--u)),0)`; title.visibility = reel > 4.46 ? 'hidden' : '';
      word.opacity = String(outlineAt(reel)); word.transform = `scale(${outlineScale(reel)})`;
      if (q === 0) stage.setNav(navAt(reel));
    }) : () => {};
    if (made) stage.update();
    const offEnter = stage.entered.on(arrive);
    return () => { off(); offEnter(); made?.stop(); film.current = null; };
  }, [stage, flat]);

  return <>
    <canvas ref={stream} className={styles.stream} aria-hidden="true"/>
    <section className={styles.film} data-flat={flat || undefined} aria-label="Welcome">
      <div ref={box} className={styles.stage}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true"/>
        <div ref={outline} className={styles.outline} aria-hidden="true">{shop.bigWord}</div>
        <div ref={headline} className={styles.headline}>
          <h1><span className="sr">{shop.name} Coffee, {shop.area}, {shop.city}. </span>{shop.headline.map(line => <span key={line} className={styles.line} data-rise>{line}</span>)}</h1>
          <div data-rise><Spec/></div>
        </div>
        {!flat && <SceneBoundary onFail={() => stage.built('tags')}><FlyingTags shift={shift}/></SceneBoundary>}
      </div>
    </section>
  </>;
}
