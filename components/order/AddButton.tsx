'use client';
import { catalogue, money } from '@/lib/order';
import { useOrder } from './OrderProvider';
import styles from './AddButton.module.css';

/** A plus sign that turns into the number you've added. */
export function AddButton({ id, tone = 'dark' }: { id: string; tone?: 'dark' | 'light' }) {
  const { order, add } = useOrder(), item = catalogue.get(id), n = order[id] ?? 0;
  if (!item) return null;
  return <button type="button" className={styles.add} data-tone={tone} data-has={n > 0 || undefined} onClick={() => add(id)}
    aria-label={`Add ${item.name}, ${money(item.price)}${n ? `, ${n} in your order` : ''}`}>{n || ''}</button>;
}
