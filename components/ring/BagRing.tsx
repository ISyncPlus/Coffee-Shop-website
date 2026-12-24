'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { POUR_LARGE, POUR_SIZE } from '@/lib/assets';
import { brandFonts, prefersStill, useFlat, useNow } from '@/lib/client';
import { arcLabel, type ArcLabel } from '@/lib/arc-labels';
import { frontBag, measureFrame, type Frame } from '@/lib/frame';
import { lastRoast } from '@/lib/hours';
import { clamp, lerp } from '@/lib/motion';
import { bagId, money } from '@/lib/order';
import { irisRadius } from '@/lib/reel';
import { RingMotion } from '@/lib/ring-motion';
import { shop } from '@/lib/shop';
import { AddButton } from '@/components/order/AddButton';
import { useOrder } from '@/components/order/OrderProvider';
import { SceneBoundary } from '@/components/shared/SceneBoundary';
import { useStage } from '@/components/shared/StageProvider';
import styles from './BagRing.module.css';

const RingScene = dynamic(() => import('./RingScene'), { ssr: false });
const FIRST = 2, COUNT = shop.coffees.length;
// loose beans, cut out of the pour still: where they lie, how wide, and which part of the picture they are
const BEANS = [{ x: 310, y: 122, w: 76, cut: [71, 120, 186, 168], blur: 0 }, { x: 962, y: 170, w: 64, cut: [2333, 898, 246, 184], blur: 0 }, { x: 900, y: 612, w: 138, cut: [71, 120, 186, 168], blur: 5 }];
const DIM = [217, 206, 193], WARM = [242, 236, 228];

/** The tasting notes of the bags either side, set along two arcs. */
function ArcLabels({ frame, active }: { frame: Frame; active: number }) {
  const [labels, setLabels] = useState<ArcLabel[]>([]);
  useLayoutEffect(() => {
    let live = true;
    const fit = () => {
      const ruler = document.createElement('canvas').getContext('2d')!; ruler.font = '700 100px Manrope'; const measure = (text: string) => ruler.measureText(text).width / 100;
      if (live) setLabels([arcLabel(shop.coffees[(active + COUNT - 1) % COUNT], 'left', frame, measure), arcLabel(shop.coffees[(active + 1) % COUNT], 'right', frame, measure)]);
    };
    fit(); brandFonts().then(fit);   // and again once the lettering is certain to be there
    return () => { live = false; };
  }, [frame, active]);
  return labels.map(({ path, size, lines }, i) => <svg key={i} className={styles.arc}><path id={`arc-${i}`} d={path} fill="none"/>{lines.map(({ text, start, dy }) => <text key={text} fontSize={size} dy={dy}><textPath href={`#arc-${i}`} startOffset={start}>{text}</textPath></text>)}</svg>);
}

/** Section 2. Six bags on a ring, opening through a circle at the end of the film. */
export function BagRing() {
  const stage = useStage(), { add } = useOrder(), flat = useFlat(), now = useNow();
  const section = useRef<HTMLElement>(null), pager = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), caption = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), beans = useRef<HTMLDivElement>(null), stand = useRef<HTMLDivElement>(null);
  const draw = useRef<((now: number) => void) | null>(null), dragFrom = useRef<number | null>(null);
  const [motion] = useState(() => new RingMotion(COUNT, FIRST));
  const [active, setActive] = useState(FIRST), [frame, setFrame] = useState<Frame | null>(null), [opened, setOpened] = useState(false), [failed, setFailed] = useState(false), [thanked, setThanked] = useState(0);
  const coffee = shop.coffees[active], plain = flat || failed;

  useEffect(() => {
    if (flat) return;
    const el = section.current!; let raf = 0, last = 0, running = false, size: Frame | null = null, warmedUp = false, was = '';
    motion.still = prefersStill(); motion.onActive = setActive;
    const reveal = (target: HTMLElement | null, opacity: number) => { if (target) { target.style.opacity = String(opacity); target.style.visibility = opacity < .03 ? 'hidden' : ''; } };
    const paint = () => {
      reveal(pager.current, motion.pager); reveal(button.current, motion.button); reveal(labels.current, motion.labels); reveal(caption.current, motion.labels);
      button.current?.style.setProperty('--fill', String(motion.warm)); beans.current?.style.setProperty('opacity', String(lerp(.55, 1, motion.warm)));
      el.style.background = `rgb(${DIM.map((c, i) => Math.round(lerp(c, WARM[i], motion.warm)))})`;
      if (stage.reading.q > 0) stage.setNav(motion.nav);
    };
    // one loop, running only while something moves. The light in the line keeps it going while the ring is on screen
    const tick = (time: number) => {
      raf = 0; const moving = motion.tick(time, clamp((time - last) / 1000, 0, .2)); last = time; paint();
      const { ringLive } = stage.reading;
      if (draw.current && (ringLive || !warmedUp)) { draw.current(time); if (!warmedUp) { warmedUp = true; stage.built('ring'); } }   // drawn once early, so scrolling in never stutters
      running = moving || (ringLive && !motion.still && !!draw.current); if (running) raf = requestAnimationFrame(tick);
    };
    motion.wake = () => { if (raf) return; if (!running) last = performance.now(); raf = requestAnimationFrame(tick); };
    const off = stage.subscribe(({ vw: w, vh: h, q, iris, ringLive }) => {
      const now = [w, h, q, ringLive].join(); if (now === was) return; was = now;
      if (!size || size.w !== w || size.h !== h) { size = measureFrame(w, h); setFrame(size); }
      const [x, y] = frontBag(size);
      el.style.clipPath = q >= .995 || (motion.still && q > .5) ? 'none' : `circle(${irisRadius(iris, w, h).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
      motion.scroll(q, iris); if (ringLive) motion.wake();
    });
    paint(); stage.update();
    const offEnter = stage.entered.on(() => setOpened(true));
    const keys = (event: KeyboardEvent) => {
      const { q, cupTop, vh } = stage.reading;
      if (q < .995 || cupTop < vh * .5 || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]') || (event.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName))) return;
      if (event.key === 'ArrowRight') motion.turn(1, performance.now()); if (event.key === 'ArrowLeft') motion.turn(-1, performance.now());
    };
    window.addEventListener('keydown', keys);
    return () => { off(); offEnter(); window.removeEventListener('keydown', keys); cancelAnimationFrame(raf); motion.wake = () => {}; };
  }, [stage, motion, flat]);

  const onReady = useCallback((fn: (now: number) => void) => { draw.current = fn; motion.wake(); }, [motion]);
  useEffect(() => { if (!thanked) return; const id = setTimeout(() => setThanked(0), 1300); return () => clearTimeout(id); }, [thanked]);

  // drag: one step a gesture, past 60 px. A click on a side bag brings it to the front
  const letGo = () => { dragFrom.current = null; stand.current?.removeAttribute('data-dragging'); };
  const down = (event: PointerEvent) => { if (event.button) return; dragFrom.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.setAttribute('data-dragging', ''); };
  const up = (event: PointerEvent) => {
    if (dragFrom.current === null) return; const moved = event.clientX - dragFrom.current, time = performance.now(); letGo();
    if (Math.abs(moved) > 60) return motion.turn(moved < 0 ? 1 : -1, time);
    const at = event.clientX / event.currentTarget.clientWidth; if (at < .33) motion.turn(-1, time); else if (at > .67) motion.turn(1, time);
  };

  return <div className={styles.wrap} data-flat={flat || undefined}>
    <span id="beans" className={styles.anchor} tabIndex={-1}/>
    <section ref={section} className={styles.ring} data-small={frame?.small || undefined} aria-label="Beans to take home"
      style={frame ? { '--r': `${frame.unit}px`, '--ox': `${frame.ox}px`, '--oy': `${frame.oy}px` } as CSSProperties : undefined}>
      {plain ? <ul className={styles.shelf}>{shop.coffees.map(c => <li key={c.name}>
        <i style={{ background: c.bag }}/><div><b>{c.name}, {c.country}</b>{c.notes.replace(' / ', ', ')}. {shop.bagSize}, {money(c.price)}</div><AddButton id={bagId(c.name)} tone="light"/>
      </li>)}</ul> : <>
        <div ref={stand} className={styles.stand} role="img" aria-label="Six bags of coffee on a ring. Drag, or use the dots, to turn it." onPointerDown={down} onPointerUp={up} onPointerCancel={letGo}>
          {frame && <SceneBoundary onFail={() => { stage.built('ring'); setFailed(true); }}><RingScene motion={motion} frame={frame} onReady={onReady}/></SceneBoundary>}
        </div>
        <div ref={beans} className={styles.beans} aria-hidden="true">{frame && opened && BEANS.map(({ x, y, w, cut, blur }, i) => {
          const s = w / cut[2] * frame.unit; if (frame.small && i === 2) return null;
          return <i key={i} style={{ left: frame.ox + x * frame.unit, top: frame.oy + y * frame.unit, width: cut[2] * s, height: cut[3] * s, backgroundImage: `url("${POUR_LARGE}")`, backgroundSize: `${POUR_SIZE[0] * s}px ${POUR_SIZE[1] * s}px`, backgroundPosition: `${-cut[0] * s}px ${-cut[1] * s}px`, filter: blur ? `blur(${blur * frame.unit}px)` : undefined }}/>;
        })}</div>
        <div ref={labels} className={styles.labels} aria-hidden="true">{frame && <ArcLabels frame={frame} active={active}/>}</div>
        <div ref={pager} className={styles.pager} role="group" aria-label="Choose a coffee">{shop.coffees.map((c, i) => <button key={c.name} type="button" aria-label={`${c.name}, ${c.country}`} aria-pressed={i === active} onClick={() => motion.goTo(i, performance.now())}><i/></button>)}</div>
        <div ref={caption} className={styles.caption} aria-live="polite"><strong>{coffee.name}, {coffee.country}</strong><span>{coffee.grown}</span><span>{shop.bagSize}{now && `, roasted ${lastRoast(now, shop.timeZone, shop.roastDay)}`}</span></div>
        <button ref={button} type="button" className={styles.button} onClick={() => { add(bagId(coffee.name)); setThanked(Date.now()); }} aria-label={`Add a ${shop.bagSize} bag of ${coffee.name} for ${money(coffee.price)}`}><span>{thanked ? 'Added' : `Add for ${money(coffee.price)}`}</span></button>
      </>}
    </section>
  </div>;
}
