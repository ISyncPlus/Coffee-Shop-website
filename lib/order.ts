/* The order pad's logic: what can be ordered, totals, pickup times and the WhatsApp message. */
import { clockTime, nextOpening, openOn, shopClock } from './hours.ts';
import { shop, type Shop } from './shop.ts';

export type Item = { id: string; name: string; price: number };
/** Item id → how many. */
export type Order = Readonly<Record<string, number>>;
export type Details = { name: string; when: string; note: string };

export const MOST = 20;
export const money = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;
export const itemId = (name: string) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const bagId = (coffee: string) => `bag-${itemId(coffee)}`;

export const catalogue: ReadonlyMap<string, Item> = new Map([
  ...[...shop.espresso, ...shop.lists.flatMap(list => list.items)].map(({ name, price }) => ({ id: itemId(name), name, price })),
  ...shop.coffees.map(({ name, price }) => ({ id: bagId(name), name: `${name} beans, ${shop.bagSize}`, price })),
].map(item => [item.id, item]));

export type OrderAction = { type: 'add'; id: string } | { type: 'set'; id: string; quantity: number } | { type: 'clear' } | { type: 'load'; order: unknown };

export function orderReducer(order: Order, action: OrderAction): Order {
  switch (action.type) {
    case 'add': return orderReducer(order, { type: 'set', id: action.id, quantity: (order[action.id] ?? 0) + 1 });
    case 'set': {
      if (!catalogue.has(action.id)) return order;
      const { [action.id]: before, ...rest } = order, quantity = Math.min(MOST, Math.max(0, Math.floor(action.quantity)));
      if (!quantity) return rest;
      return before === undefined ? { ...order, [action.id]: quantity } : { ...order, [action.id]: quantity };
    }
    case 'clear': return {};
    case 'load': {   // whatever was saved in the browser, kept only if it still makes sense
      if (!action.order || typeof action.order !== 'object') return order;
      return Object.fromEntries(Object.entries(action.order).filter(([id, n]) => catalogue.has(id) && Number.isInteger(n) && n > 0 && n <= MOST)) as Order;
    }
  }
}

export const linesOf = (order: Order) => Object.entries(order).flatMap(([id, quantity]) => { const item = catalogue.get(id); return item ? [{ item, quantity, cost: item.price * quantity }] : []; });
export const countOf = (order: Order) => linesOf(order).reduce((n, line) => n + line.quantity, 0);
export const totalOf = (order: Order) => linesOf(order).reduce((n, line) => n + line.cost, 0);
export const itemsText = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/** "As soon as it's ready" if there's time before closing, then every half hour. If the shop is shut, the next day it opens. */
export function pickupTimes(at: Date, s: Pick<Shop, 'hours' | 'timeZone' | 'readyIn'> = shop): string[] {
  const now = shopClock(at, s.timeZone), today = openOn(s, now.day), out: string[] = [];
  const everyHalfHour = (day: string, from: number, to: number) => { for (let m = Math.ceil(from / 30) * 30; m <= to; m += 30) out.push(`${day} at ${clockTime(m)}`); };
  if (today && now.minute >= today[0] && now.minute + s.readyIn <= today[1]) {
    out.push(`As soon as it’s ready, about ${s.readyIn} minutes`);
    everyHalfHour('Today', now.minute + s.readyIn + 1, today[1] - s.readyIn);
  } else {
    const next = nextOpening(s, now, !today || now.minute < today[0]);
    if (next) everyHalfHour(next.when[0].toUpperCase() + next.when.slice(1), next.hours[0] + s.readyIn, next.hours[1] - s.readyIn);
  }
  return out;
}

export function orderMessage(order: Order, { name, when, note }: Details) {
  return [
    `Hi ${shop.name}, I’d like to order for pickup:`,
    ...linesOf(order).map(({ item, quantity, cost }) => `${quantity} x ${item.name}, ${money(cost)}`),
    `Total: ${money(totalOf(order))}`,
    when && `Pick up: ${when}`,
    name.trim() && `Name: ${name.trim()}`,
    note.trim() && `Note: ${note.trim()}`,
  ].filter(Boolean).join('\n');
}
export const whatsAppLink = (message?: string) => `https://wa.me/${shop.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
