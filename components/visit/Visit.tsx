import { hoursTable } from '@/lib/hours';
import { shop } from '@/lib/shop';
import { HoursDial, HoursTable } from './HoursDial';
import styles from './Visit.module.css';

/** Section 4. Where the glass stood: opening hours, and how to find the shop. */
export function Visit() {
  const map = shop.mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}`;
  return <section id="visit" className={`${styles.visit} wrap`} aria-labelledby="visit-title" tabIndex={-1}>
    <HoursDial/>
    <div className={styles.where}>
      <h2 id="visit-title">{shop.street.map(line => <span key={line}>{line} </span>)}</h2>
      <p className={styles.find}>{shop.findUs}</p>
      <div className="acts"><a className="btn" href={map} target="_blank" rel="noopener">Get directions</a><a className="btn line" href={`tel:${shop.phone.replace(/[^\d+]/g, '')}`}>Call {shop.phone}</a></div>
      <HoursTable rows={hoursTable(shop)}/>
      <dl className={styles.good}>{shop.goodToKnow.map(([term, detail]) => <div key={term}><dt>{term}</dt><dd>{detail}</dd></div>)}</dl>
    </div>
  </section>;
}
