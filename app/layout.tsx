import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { BAG_MODEL, CUP_MODEL, FILM } from '@/lib/assets';
import { shop } from '@/lib/shop';
import './globals.css';

const title = `${shop.name} Coffee, ${shop.area}, ${shop.city}`, vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = {
  title, description: `A coffee shop in ${shop.area}, ${shop.city}. ${shop.summary} See the menu, opening hours and how to find us.`,
  // the link preview. Its picture is app/opengraph-image.jpg, which Next.js adds by itself
  metadataBase: new URL(shop.website || (vercel ? `https://${vercel}` : 'http://127.0.0.1:3000')),
  openGraph: { type: 'website', url: '/', siteName: shop.name, locale: 'en_NG', title, description: shop.summary }, twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { themeColor: '#F2ECE4' };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  for (const file of ['Fraunces-800', 'Manrope-Variable']) preload(`/fonts/${file}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  // the big downloads start straight away, instead of waiting for the script that uses them
  preload(FILM, { as: 'fetch', crossOrigin: 'anonymous', media: '(prefers-reduced-motion: no-preference)' });
  for (const model of [BAG_MODEL, CUP_MODEL]) preload(model, { as: 'fetch', crossOrigin: 'anonymous' });
  return <html lang="en-NG"><body>{children}</body></html>;
}
