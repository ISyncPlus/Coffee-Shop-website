'use client';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { linesOf, money, orderMessage, pickupTimes, whatsAppLink, type Details } from '@/lib/order';
import { Icon } from '@/components/shared/Icons';
import { JumpLink } from '@/components/shared/JumpLink';
import { useOrder } from './OrderProvider';
import styles from './OrderPad.module.css';

const BLANK: Details = { name: '', when: '', note: '' };

/** The order pad: a panel that turns the order into a WhatsApp message to the shop. */
export function OrderPad() {
  const { order, count, total, isOpen, set, clear, close } = useOrder();
  const pad = useRef<HTMLDialogElement>(null), empty = useRef<HTMLDivElement>(null);
  const [details, setDetails] = useState(BLANK), [times, setTimes] = useState<string[]>([]), [note, setNote] = useState<'sent' | 'copied' | 'blocked' | null>(null);
  const change = (part: Partial<Details>) => { setDetails(d => ({ ...d, ...part })); setNote(null); };

  useEffect(() => {
    const dialog = pad.current!;
    if (isOpen && !dialog.open) {
      const list = pickupTimes(new Date()); setTimes(list); setDetails(d => (list.includes(d.when) ? d : { ...d, when: list[0] ?? '' })); setNote(null);
      dialog.showModal();
    } else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);
  // the page behind stays put while the pad is open
  useEffect(() => {
    const dialog = pad.current!, hold = (event: Event) => { if (event.target === dialog) event.preventDefault(); };
    dialog.addEventListener('wheel', hold, { passive: false }); dialog.addEventListener('touchmove', hold, { passive: false });
    return () => { dialog.removeEventListener('wheel', hold); dialog.removeEventListener('touchmove', hold); };
  }, []);

  const quantity = (id: string, n: number) => { set(id, n); setNote(null); if (n === 0 && linesOf(order).length === 1) requestAnimationFrame(() => empty.current?.querySelector('a')?.focus()); };
  const message = orderMessage(order, details);
  const copy = async () => { try { await navigator.clipboard.writeText(message); setNote('copied'); } catch { setNote('blocked'); } };
  const submit = (event: SyntheticEvent) => { event.preventDefault(); window.open(whatsAppLink(message), '_blank', 'noopener'); setNote('sent'); };

  return <dialog ref={pad} className={styles.pad} aria-labelledby="order-title" onClose={close} onClick={event => { if (event.target === pad.current) close(); }}>
    <div className={styles.sheet}>
      <div className={styles.top}><h2 id="order-title">Your order</h2><button type="button" className={styles.close} onClick={close} aria-label="Close your order"><Icon name="close"/></button></div>
      {count === 0 ? <div ref={empty} className={styles.empty}>
        <p>Nothing here yet. Add a drink from the menu, or a bag of beans.</p>
        <div className="acts"><JumpLink className="btn" to="menu" onClick={close}>See the menu</JumpLink><JumpLink className="btn line" to="beans" onClick={close}>See the beans</JumpLink></div>
      </div> : <form onSubmit={submit}>
        <ul className={styles.lines}>{linesOf(order).map(({ item, quantity: n, cost }) => <li key={item.id}>
          <div className={styles.quantity}>
            <button type="button" onClick={() => quantity(item.id, n - 1)} aria-label={`One less ${item.name}`}>−</button><span>{n}</span>
            <button type="button" onClick={() => quantity(item.id, n + 1)} aria-label={`One more ${item.name}`}>+</button>
          </div>
          <b>{item.name}</b><span className="price">{money(cost)}</span>
        </li>)}</ul>
        <p className={styles.total}><span>Total</span><strong>{money(total)}</strong></p>
        <label htmlFor="order-name">Name for the cup</label>
        <input id="order-name" type="text" autoComplete="given-name" maxLength={40} value={details.name} onChange={e => change({ name: e.target.value })}/>
        <label htmlFor="order-when">Pick up</label>
        <select id="order-when" value={details.when} onChange={e => change({ when: e.target.value })}>{times.map(t => <option key={t}>{t}</option>)}</select>
        <label htmlFor="order-note">Anything we should know</label>
        <textarea id="order-note" rows={2} maxLength={240} placeholder="Oat milk in the flat white, extra hot" value={details.note} onChange={e => change({ note: e.target.value })}/>
        <div className="acts">
          <a className="btn" href={whatsAppLink(message)} target="_blank" rel="noopener" onClick={() => setNote('sent')}>Send on WhatsApp</a>
          <button className="btn line" type="button" onClick={copy}>Copy the order</button>
        </div>
        <p className={styles.after} role="status">
          {note === 'sent' && <>WhatsApp should have opened with your order filled in. Press send there and we’ll start it. <button type="button" onClick={() => { clear(); setDetails(BLANK); setNote(null); }}>Start a new order</button></>}
          {note === 'copied' && 'Copied. Paste it into any chat.'}
          {note === 'blocked' && 'Your browser blocked copying. Use the WhatsApp button instead.'}
        </p>
      </form>}
    </div>
  </dialog>;
}
