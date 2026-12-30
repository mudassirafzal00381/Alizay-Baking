'use client';
import Image from 'next/image';
import Link from 'next/link';
import { flavourChoicesOf } from '../../../customer-app/src/utils/cakeChoices.js';
import { getItemTotal } from '../../../customer-app/src/utils/pricing.js';
import { perUnit, soldByWeight } from '../../../customer-app/src/utils/units.js';
import { addToCart } from '../lib/client/cart';
import { productPath, rupees } from '../lib/format';

const KINDS = [/\bcandles?\b/i, /\bcards?\b/i, /\bcup ?cakes?\b/i];
// Candles, cards and cupcakes, only when they are on the menu and not in the cart yet
export const extrasFor = (menu, cart) => KINDS.flatMap((kind) => {
  const all = Object.values(menu).filter((item) => kind.test(`${item.name} ${item.category}`));
  if (all.some((item) => cart.some((line) => line.productId === item.id))) return [];
  return all.filter((item) => item.inStock && !soldByWeight(item)).slice(0, kind === KINDS[2] ? 2 : 1);
});

const Extras = ({ menu, cart }) => {
  const list = extrasFor(menu, cart);
  if (list.length === 0) return null;
  return (
    <section className="extras">
      <h2>Goes well with it</h2>
      <ul>
        {list.map((item) => (
          <li key={item.id}>
            <Image src={item.photo} alt={item.photoAlt} width={72} height={72} />
            <p><Link href={productPath(item)}>{item.name}</Link> <span>{rupees(getItemTotal({ productPrice: item.basePrice, discount: item.discount, quantity: 1, sizeMultiplier: 1 }))} {perUnit(item)}</span></p>
            {flavourChoicesOf(item).length > 0
              ? <Link className="second" href={productPath(item)} aria-label={`Choose ${item.name}`}>Choose</Link>
              : <button className="second" type="button" aria-label={`Add ${item.name}`} onClick={() => addToCart({ productId: item.id, name: item.name, quantity: 1, customization: {} })}>Add</button>}
          </li>
        ))}
      </ul>
    </section>
  );
};
export default Extras;
