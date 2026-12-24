/* Opening hours, always worked out in the shop's own time zone. */
import type { Day, Shop } from './shop.ts';

type Hours = Pick<Shop, 'hours' | 'timeZone'>;
export type Clock = { day: Day; minute: number; date: Date };
export type Status = { now: Clock; today: [number, number] | null } & ({ open: true; until: number } | { open: false; next: Opening | null });
export type Opening = { day: Day; when: string; hours: [number, number] };

const WEEK: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_NAME: Record<Day, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

const minutes = (time: string) => { const [h, m = 0] = time.split(':').map(Number); return h * 60 + m; };
/** 450 → "7:30 am" */
export function clockTime(minute: number) {
  const h = Math.floor(minute / 60) % 24, m = minute % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

export function shopClock(at: Date, timeZone: string): Clock {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }).formatToParts(at);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { day: p.weekday.slice(0, 3).toLowerCase() as Day, minute: Number(p.hour) * 60 + Number(p.minute), date: new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day))) };
}

export function openOn(shop: Hours, day: Day): [number, number] | null {
  const h = shop.hours[day];
  return h && [minutes(h[0]), minutes(h[1])];
}

/** The next time the doors open. Pass `today: false` to skip what's left of today. */
export function nextOpening(shop: Hours, now: Clock, today = true): Opening | null {
  for (let i = today ? 0 : 1; i <= 7; i++) {
    const day = WEEK[(WEEK.indexOf(now.day) + i) % 7], hours = openOn(shop, day);
    if (hours && (i > 0 || now.minute < hours[0])) return { day, hours, when: i === 0 ? 'today' : i === 1 ? 'tomorrow' : DAY_NAME[day] };
  }
  return null;
}

export function shopStatus(shop: Hours, at: Date): Status {
  const now = shopClock(at, shop.timeZone), today = openOn(shop, now.day);
  if (today && now.minute >= today[0] && now.minute < today[1]) return { now, today, open: true, until: today[1] };
  return { now, today, open: false, next: nextOpening(shop, now) };
}

/** Days that share the same hours go on one line: "Monday to Friday, 7 am to 9 pm". */
export function hoursTable(shop: Hours) {
  const rows: { days: Day[]; label: string; hours: string }[] = [];
  WEEK.forEach(day => {
    const h = openOn(shop, day), hours = h ? `${clockTime(h[0])} to ${clockTime(h[1])}` : 'Closed', last = rows[rows.length - 1];
    if (last && last.hours === hours) last.days.push(day); else rows.push({ days: [day], label: '', hours });
  });
  return rows.map(row => {
    const first = DAY_NAME[row.days[0]], end = DAY_NAME[row.days[row.days.length - 1]];
    return { ...row, label: row.days.length === 1 ? first : `${first} ${row.days.length === 2 ? 'and' : 'to'} ${end}` };
  });
}

/** "Tuesday 22 December": the latest roast day, today included. */
export function lastRoast(at: Date, timeZone: string, roastDay: Day) {
  const now = shopClock(at, timeZone), back = (WEEK.indexOf(now.day) - WEEK.indexOf(roastDay) + 7) % 7;
  const date = new Date(now.date.getTime() - back * 86_400_000);
  return `${DAY_NAME[roastDay]} ${date.getUTCDate()} ${date.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })}`;
}
