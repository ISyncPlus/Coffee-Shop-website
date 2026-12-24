import { shop } from '@/lib/shop';
import { whatsAppLink } from '@/lib/order';
import { JumpLink } from './JumpLink';
import { Logo } from './Logo';
import styles from './Footer.module.css';

export function Footer() {
  return <footer className={`${styles.foot} wrap`}>
    <p className={styles.logo}><Logo/></p>
    <p>{shop.address}</p>
    <p className={styles.links}>
      <a href={shop.instagram.url} target="_blank" rel="noopener">{shop.instagram.handle}</a>
      <a href={whatsAppLink()} target="_blank" rel="noopener">WhatsApp</a>
      <JumpLink to="top">Back to the top</JumpLink>
    </p>
    <p className={styles.year}>© {new Date().getFullYear()} {shop.name} Coffee</p>
  </footer>;
}
