import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { shop } from '@/lib/shop';
import './globals.css';

export const metadata: Metadata = {
  title: `${shop.name} Coffee, ${shop.area}, ${shop.city}`,
  description: `A coffee shop in ${shop.area}, ${shop.city}. African coffee roasted every Tuesday, espresso, slow brews and a small kitchen. See the menu, opening hours and how to find us.`,
};
export const viewport: Viewport = { themeColor: '#F2ECE4' };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  for (const file of ['Fraunces-800', 'Manrope-Variable']) preload(`/fonts/${file}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return <html lang="en-NG"><body>{children}</body></html>;
}
