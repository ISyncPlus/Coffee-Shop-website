import { shop } from '@/lib/shop';
/** The two-word lock-up, one word a line. */
export const Logo = () => shop.logo.map(word => <span key={word} style={{ display: 'block' }}>{word}</span>);
