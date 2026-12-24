'use client';
import { useEffect, useRef, type ComponentProps } from 'react';

/** A list that marks itself `data-poured` the first time it is seen, which fills the glasses. */
export function PourOnView(props: ComponentProps<'ul'>) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = list.current!, seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { el.dataset.poured = ''; seen.disconnect(); } }, { rootMargin: '0px 0px -22% 0px' });
    seen.observe(el); return () => seen.disconnect();
  }, []);
  return <ul ref={list} {...props}/>;
}
