import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hoursTable, lastRoast, openOn, shopStatus } from '../lib/hours.ts';
import { MOST, catalogue, countOf, linesOf, orderMessage, orderReducer, pickupTimes, totalOf, whatsAppLink, type Order } from '../lib/order.ts';
import { shop, type Day } from '../lib/shop.ts';

/* These use a shop of their own, so changing your real hours in lib/shop.ts never breaks them. Lagos is one hour ahead of UTC. */
const day = ['7:00', '21:00'] as [string, string];
const test_ = { timeZone: 'Africa/Lagos', readyIn: 15, hours: { mon: day, tue: day, wed: day, thu: day, fri: day, sat: ['8:00', '22:00'], sun: null } as Record<Day, [string, string] | null> };
const at = (utc: string) => new Date(`${utc}Z`);

test('open and closed, to the minute', () => {
  const open = shopStatus(test_, at('2026-12-24T19:59')); assert.ok(open.open && open.until === 1260);
  const shut = shopStatus(test_, at('2026-12-24T20:00')); assert.ok(!shut.open && shut.next?.when === 'tomorrow' && shut.next.hours[0] === 420);
  const early = shopStatus(test_, at('2026-12-26T06:59')); assert.ok(!early.open && early.next?.when === 'today' && early.next.hours[0] === 480);
});
test('a closed day is skipped', () => { const s = shopStatus(test_, at('2026-12-26T21:30')); assert.ok(!s.open && s.next?.when === 'Monday'); });
test('a shop with no hours at all doesn’t crash', () => {
  const never = { ...test_, hours: Object.fromEntries(Object.keys(test_.hours).map(d => [d, null])) as Record<Day, null> };
  const s = shopStatus(never, at('2026-12-24T12:00')); assert.ok(!s.open && s.next === null); assert.deepEqual(pickupTimes(at('2026-12-24T12:00'), never), []);
});
test('days with the same hours share a line', () => assert.deepEqual(hoursTable(test_).map(r => `${r.label}: ${r.hours}`), ['Monday to Friday: 7 am to 9 pm', 'Saturday: 8 am to 10 pm', 'Sunday: Closed']));
test('the last roast is the latest Tuesday, today included', () => {
  assert.equal(lastRoast(at('2026-12-24T12:00'), test_.timeZone, 'tue'), 'Tuesday 22 December'); assert.equal(lastRoast(at('2026-12-22T12:00'), test_.timeZone, 'tue'), 'Tuesday 22 December');
  assert.equal(lastRoast(at('2026-12-21T12:00'), test_.timeZone, 'tue'), 'Tuesday 15 December');
});

const [first, second] = [...catalogue.keys()];
const order = [first, first, second].reduce<Order>((o, id) => orderReducer(o, { type: 'add', id }), {});
test('adding, counting and totals', () => { assert.equal(countOf(order), 3); assert.equal(totalOf(order), catalogue.get(first)!.price * 2 + catalogue.get(second)!.price); });
test('quantities stay sensible', () => {
  assert.equal(orderReducer(order, { type: 'set', id: first, quantity: 999 })[first], MOST); assert.ok(!(first in orderReducer(order, { type: 'set', id: first, quantity: 0 })));
  assert.equal(orderReducer(order, { type: 'add', id: 'not-on-the-menu' }), order);
});
test('a saved order is only kept if it still makes sense', () => {
  assert.deepEqual(orderReducer({}, { type: 'load', order: { [first]: 2, gone: 1, [second]: -4 } }), { [first]: 2 }); assert.deepEqual(orderReducer({}, { type: 'load', order: 'nonsense' }), {});
});
test('the WhatsApp message has the whole order', () => {
  const message = orderMessage(order, { name: ' Ada ', when: 'Today at 3 pm', note: '' }); for (const { item, quantity } of linesOf(order)) assert.ok(message.includes(`${quantity} x ${item.name}`));
  assert.ok(message.includes('Name: Ada') && message.includes('Pick up: Today at 3 pm') && !message.includes('Note:')); assert.equal(decodeURIComponent(whatsAppLink(message).split('text=')[1]), message);
});
test('pickup times', () => {
  const now = pickupTimes(at('2026-12-24T13:41'), test_); assert.match(now[0], /^As soon as it’s ready/); assert.equal(now[1], 'Today at 3 pm'); assert.equal(now.at(-1), 'Today at 8:30 pm');
  const late = pickupTimes(at('2026-12-24T19:50'), test_); assert.equal(late[0], 'Tomorrow at 7:30 am');   // no time left to make it tonight
  assert.equal(pickupTimes(at('2026-12-24T04:00'), test_)[0], 'Today at 7:30 am'); assert.match(pickupTimes(at('2026-12-26T21:30'), test_)[0], /^Monday at/);
});
test('the shop’s own details are complete', () => {
  assert.equal(shop.coffees.length, 6); assert.equal(shop.tags.length, 4); assert.equal(shop.logo.length, 2); assert.match(shop.whatsapp, /^\d{8,15}$/);
  assert.equal(catalogue.size, shop.espresso.length + shop.lists.flatMap(l => l.items).length + shop.coffees.length, 'two things on the menu have the same name');
  assert.ok(shop.website === '' || /^https:\/\/[^/\s]+$/.test(shop.website), 'website should look like https://firstrain.ng, with nothing after it');
  for (const d of Object.keys(shop.hours) as Day[]) { const h = openOn(shop, d); assert.ok(!h || h[0] < h[1], `${d} closes before it opens`); }
});
