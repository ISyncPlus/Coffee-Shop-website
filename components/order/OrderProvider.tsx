'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { catalogue, countOf, itemsText, money, orderReducer, totalOf, type Order } from '@/lib/order';

const SAVED = 'first-rain-order';
type OrderContextValue = {
  order: Order; count: number; total: number; isOpen: boolean;
  add: (id: string) => void; set: (id: string, quantity: number) => void; clear: () => void; open: () => void; close: () => void;
};
const OrderContext = createContext<OrderContextValue | null>(null);

/** Holds the order for the whole page. It survives a reload, and is forgotten when the tab closes. */
export function OrderProvider({ children }: { children: ReactNode }) {
  const [order, dispatch] = useReducer(orderReducer, {}), [isOpen, setOpen] = useState(false), [added, setAdded] = useState<{ id: string; at: number } | null>(null), loaded = useRef(false);
  useEffect(() => { try { dispatch({ type: 'load', order: JSON.parse(sessionStorage.getItem(SAVED) ?? '{}') }); } catch { /* storage is off: start empty */ } }, []);
  useEffect(() => { if (!loaded.current) { loaded.current = true; return; } try { sessionStorage.setItem(SAVED, JSON.stringify(order)); } catch { /* fine */ } }, [order]);

  const add = useCallback((id: string) => { dispatch({ type: 'add', id }); setAdded({ id, at: Date.now() }); }, []);
  const set = useCallback((id: string, quantity: number) => dispatch({ type: 'set', id, quantity }), []);
  const clear = useCallback(() => dispatch({ type: 'clear' }), []);
  const open = useCallback(() => setOpen(true), []), close = useCallback(() => setOpen(false), []);
  const count = countOf(order), total = totalOf(order);
  const value = useMemo(() => ({ order, count, total, isOpen, add, set, clear, open, close }), [order, count, total, isOpen, add, set, clear, open, close]);

  return <OrderContext value={value}>
    {children}
    <div className="sr" role="status">{added && count > 0 && `Added ${catalogue.get(added.id)?.name}. ${itemsText(count)} in your order, ${money(total)}.`}</div>
  </OrderContext>;
}

export function useOrder() {
  const value = useContext(OrderContext);
  if (!value) throw new Error('useOrder needs an OrderProvider above it.');
  return value;
}
