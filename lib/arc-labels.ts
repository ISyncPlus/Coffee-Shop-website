/* The curved tasting notes either side of the front bag, along arcs measured on the mockup. */
import type { Frame } from './frame.ts';
import type { Coffee } from './shop.ts';

export type ArcLabel = { path: string; size: number; lines: { text: string; start: number; dy: number }[] };
type Point = [number, number];
const ARCS: Record<'wide' | 'small', Record<'left' | 'right', [Point, Point, Point]>> = {
  wide: { left: [[394, 352], [484, 288], [612, 278]], right: [[892, 306], [1012, 310], [1106, 398]] },
  small: { left: [[440, 150], [530, 92], [700, 84]], right: [[745, 84], [905, 92], [1010, 150]] },
};
const OFFSETS = { left: { indent: 46, dy: [-12, 14] }, right: { indent: 40, dy: [-10, 16] } };

function lengthOf([a, b, c]: Point[]) {
  let total = 0, last = a;
  for (let i = 1; i <= 60; i++) { const t = i / 60, u = 1 - t, p: Point = [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; total += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; }
  return total;
}

/** `measure` gives a text's width at 1 px. Text past the end of an arc would vanish, so lines are broken, then shrunk, to fit. */
export function arcLabel(coffee: Coffee, side: 'left' | 'right', { small, unit, ox, oy }: Frame, measure: (text: string) => number): ArcLabel {
  const arc = ARCS[small ? 'small' : 'wide'][side].map(([x, y]) => [ox + x * unit, oy + y * unit] as Point), room = lengthOf(arc);
  const base = Math.max(12, (small ? 25 : 23) * unit), width = (text: string) => measure(text) * base, [first, second] = coffee.notes.split(' / ');
  let lines = second ? [`${coffee.name} · ${first} /`, second] : [`${coffee.name} · ${first}`, ''];
  if (width(lines[0]) > room) lines = [`${coffee.name} ·`, coffee.notes];
  const { indent, dy } = OFFSETS[side], longest = Math.max(width(lines[0]), width(lines[1]));
  return {
    path: `M${arc[0]} Q${arc[1]} ${arc[2]}`, size: base * Math.min(1, room / longest),
    lines: lines.map((text, i) => ({ text, start: i ? Math.max(0, Math.min(indent * unit, room - width(text))) : 0, dy: dy[i] * unit })).filter(line => line.text),
  };
}
