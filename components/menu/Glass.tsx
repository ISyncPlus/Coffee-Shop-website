import type { EspressoDrink } from '@/lib/shop';
import styles from './Menu.module.css';

/** px per ml. Every glass uses the same scale, so you can compare them at a glance. */
const SCALE = 1.14, WIDTH = 98, HEAD = 17, BASE = 12;
const LAYERS = ['coffee', 'chocolate', 'water', 'milk', 'foam'] as const;
const FILLS: Record<(typeof LAYERS)[number], [number, string][]> = {
  coffee: [[0, '#3B1D0C'], [.7, '#7A431D'], [1, '#97572A']], chocolate: [[0, '#5A3220'], [1, '#4A2618']], water: [[0, '#8C5027'], [1, '#6B3B1C']],
  milk: [[0, '#A9744A'], [.16, '#DBBC98'], [1, '#EFE0CC']], foam: [[0, '#F3E6D4'], [1, '#FFFAF1']],
};
export const volume = (drink: EspressoDrink) => LAYERS.reduce((ml, layer) => ml + (drink[layer] ?? 0), 0);

/** The colours of what's poured, shared by every glass. Render once. */
export const GlassFills = () => <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>{LAYERS.map(layer =>
  <linearGradient key={layer} id={`pour-${layer}`} x1="0" y1="1" x2="0" y2="0">{FILLS[layer].map(([at, colour]) => <stop key={at} offset={at} stopColor={colour}/>)}</linearGradient>)}</defs></svg>;

/** One drink, seen from the side and drawn to scale. */
export function Glass({ drink, id }: { drink: EspressoDrink; id: string }) {
  const H = Math.round((volume(drink) * SCALE + HEAD + BASE + 2) * 10) / 10, floor = H - BASE;
  const side = (y: number) => Math.round((2 + 7 * y / H) * 100) / 100;   // the walls lean in toward the base
  const inside = `M${side(0)} 0L${side(floor - 9)} ${floor - 9}Q${side(floor)} ${floor} ${side(H) + 10} ${floor}L${WIDTH - side(H) - 10} ${floor}Q${WIDTH - side(floor)} ${floor} ${WIDTH - side(floor - 9)} ${floor - 9}L${WIDTH - side(0)} 0Z`;
  const outside = `M${side(0)} 1L${side(H - 9)} ${H - 9}Q${side(H)} ${H - 1} ${side(H) + 9} ${H - 1}L${WIDTH - side(H) - 9} ${H - 1}Q${WIDTH - side(H)} ${H - 1} ${WIDTH - side(H - 9)} ${H - 9}L${WIDTH - side(0)} 1`;
  let top = floor;
  const poured = LAYERS.filter(layer => drink[layer]).map(layer => { const h = drink[layer]! * SCALE; top -= h; return <rect key={layer} x="0" y={top.toFixed(2)} width={WIDTH} height={(h + .6).toFixed(2)} fill={`url(#pour-${layer})`}/>; });
  return <svg className={styles.glass} viewBox={`0 0 ${WIDTH} ${H}`} style={{ '--w': WIDTH, '--h': H } as React.CSSProperties} aria-hidden="true">
    <clipPath id={`glass-${id}`}><path d={inside}/></clipPath>
    <path d={outside} fill="rgba(255,240,220,.07)"/>
    <g clipPath={`url(#glass-${id})`}><g className={styles.poured}>
      {poured}
      {!drink.milk && <><rect x="0" y={top.toFixed(2)} width={WIDTH} height="6" fill="#DDA562"/><rect x="0" y={top.toFixed(2)} width={WIDTH} height="1.8" fill="#FFE9C8"/></>}
    </g></g>
    <path d={`M${side(floor) + 7} ${floor + 3.5}H${WIDTH - side(floor) - 7}`} stroke="rgba(255,244,228,.5)" strokeWidth="2.4" strokeLinecap="round"/>
    <path d={outside} fill="none" stroke="rgba(255,240,220,.72)" strokeWidth="1.7" strokeLinecap="round"/>
    <path d={`M${side(10) + 6} 10L${side(H - 34) + 6} ${Math.max(16, H - 34)}`} stroke="rgba(255,255,255,.34)" strokeWidth="2.6" strokeLinecap="round"/>
  </svg>;
}
