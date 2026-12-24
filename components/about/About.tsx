import { Thread, type Moment } from './Thread';
import styles from './About.module.css';

// days since the first rain
const MOMENTS: Moment[] = [
  { day: 0, title: 'First rain', detail: 'The dry season breaks' },
  { day: 9, title: 'Blossom', detail: 'Nine days later' },
  { day: 243, title: 'Picked', detail: 'Eight months in, by hand' },
  { day: 335, title: 'Poured', detail: 'Shipped, roasted, 28 seconds' },
];

/** Section 5. Why the shop has its name. */
export function About() {
  return <section id="about" className={`${styles.about} wrap`} aria-labelledby="about-title" tabIndex={-1}>
    <h2 id="about-title"><span>Eight months to grow. </span><span>28 seconds to pour.</span></h2>
    <p className={styles.story}>A coffee tree sits out the dry season doing nothing. Then the first real rain comes, and about nine days later the whole hillside is white and smells of jasmine. Every cherry starts that week, so that’s what we named the shop after.</p>
    <Thread moments={MOMENTS}/>
  </section>;
}
