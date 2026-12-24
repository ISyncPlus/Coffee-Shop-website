import type { CSSProperties } from 'react';
import { itemId, money } from '@/lib/order';
import { shop } from '@/lib/shop';
import { AddButton } from '@/components/order/AddButton';
import { Cup } from './Cup';
import { Glass, GlassFills, volume } from './Glass';
import { PourOnView } from './PourOnView';
import styles from './Menu.module.css';

/** Section 3. The menu, inside the glass. */
export function Menu() {
  return <Cup labelledBy="menu-title">
    <div id="menu" className={`${styles.menu} wrap`} tabIndex={-1}>
      <GlassFills/>
      <div className={styles.head}><h2 id="menu-title">In the cup</h2><p>They all start with the same double shot. What changes is the milk.</p></div>
      <PourOnView className={styles.glasses}>{shop.espresso.map((drink, i) => <li key={drink.name} style={{ '--i': i } as CSSProperties}>
        <Glass drink={drink} id={itemId(drink.name)}/>
        <div className={styles.label}><b>{drink.name}</b><span>{volume(drink)} ml</span><div className={styles.buy}><span className="price">{money(drink.price)}</span><AddButton id={itemId(drink.name)}/></div></div>
      </li>)}</PourOnView>
      <div className={styles.lists}>{shop.lists.map(list => <div key={list.title}>
        <h3>{list.title}</h3>
        <ul>{list.items.map(item => <li key={item.name}><div><h4>{item.name}</h4><p>{item.about}</p></div><span className="price">{money(item.price)}</span><AddButton id={itemId(item.name)}/></li>)}</ul>
      </div>)}</div>
      <p className={styles.note}>{shop.menuNote}</p>
    </div>
  </Cup>;
}
