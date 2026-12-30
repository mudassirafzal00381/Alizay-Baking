'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { chosenFlavour, flavourChoicesOf } from '../../../customer-app/src/utils/cakeChoices.js';
import { hoursNeeded } from '../../../customer-app/src/utils/delivery.js';
import { getItemTotal } from '../../../customer-app/src/utils/pricing.js';
import { linePerUnit, perUnit } from '../../../customer-app/src/utils/units.js';
import { deliveryWords, hoursText } from '../../../customer-app/src/utils/shopWords.js';
import { priceCart, removeLine, setQuantity, useCart, useWay } from '../lib/client/cart';
import { productPath, rupees } from '../lib/format';
import Bill from './Bill';
import CakeDrawing from './CakeDrawing';
import ChooseProduct, { hasChoices } from './ChooseProduct';
import CountStep from './CountStep';
import Extras from './Extras';
import OrderBy from './OrderBy';
import Quantity from './Quantity';
import WayChoice from './WayChoice';
import Waiting from './Waiting';

// What one lb, piece or box of it costs, for a line of the cart or of a saved order
export const unitPrice = ({ product, ...line }) => {
  const item = product ? { ...product, productPrice: product.basePrice } : line;
  const unit = product ? perUnit(product) : linePerUnit(line);
  return unit && `${rupees(getItemTotal({ productPrice: item.productPrice, discount: item.discount, quantity: 1, sizeMultiplier: 1 }))} ${unit}`;
};
// "3 lb each" with more than one, so that nobody reads 2 cakes of 3 lb as 3 lb altogether
export const weightOf = ({ customization, quantity }) => (customization?.size && customization.size !== '1pc' ? `${customization.size.replace(/(\d)lb/, '$1 lb')}${quantity > 1 ? ' each' : ''}` : '');
export const describe = ({ customization = {}, ...line }) => [
  unitPrice(line), weightOf({ customization, quantity: line.quantity }), chosenFlavour(customization.flavor), customization.message && `"${customization.message}"`, customization.specialInstructions, customization.designImageUrl && 'with your picture',
].filter(Boolean).join(', ');

const TROUBLE = { gone: 'No longer on the menu.', 'sold-out': 'Sold out at the moment.', weight: 'Please choose the weight again.', flavour: 'This flavour is not available any more. Please choose again.' };

const CartView = ({ menu, rules }) => {
  const cart = useCart();
  const way = useWay();
  const [editing, setEditing] = useState('');
  if (!cart) return <Waiting>Opening your cart...</Waiting>;
  if (cart.length === 0) return <div className="empty tall"><div className="cookie"><CakeDrawing tiers={1} top="Cherries" /></div><p>Your cart is empty.</p><p><Link className="main" href="/menu">See the menu</Link></p></div>;
  const bill = priceCart(cart, menu, way, rules);
  const wanted = bill.lines.filter((line) => line.available).map((line) => ({ product: line.product, custom: Boolean(line.customization.designImageUrl) }));
  const hours = hoursNeeded(rules, wanted);
  return (
    <>
      <CountStep step="cart" />
      <ul className="lines">
        {bill.lines.map((line) => (
          <li key={line.lineId}>
            {line.product && <Image src={line.product.photo} alt={line.product.photoAlt} width={96} height={96} />}
            <div>
              <h2>{line.product ? <Link href={productPath(line.product)}>{line.product.name}</Link> : line.name}</h2>
              <p className="help">{describe(line)}</p>
              {line.available && flavourChoicesOf(line.product).length > 0 && !chosenFlavour(line.customization.flavor) && <p className="help">No flavour chosen yet. Press Edit, or we ask you.</p>}
              {line.trouble ? <p className="problem">{TROUBLE[line.trouble]}</p> : editing !== line.lineId && <Quantity label="Number" value={line.quantity} onChange={(value) => setQuantity(line.lineId, value)} />}
            </div>
            <div className="end"><b>{line.available ? rupees(line.sum) : '-'}</b>{line.product?.inStock && hasChoices(line.product) && <button type="button" aria-expanded={editing === line.lineId} onClick={() => setEditing(editing === line.lineId ? '' : line.lineId)} aria-label={`Edit ${line.product.name}`}>Edit</button>}<button type="button" onClick={() => removeLine(line.lineId)} aria-label={`Remove ${line.product?.name || line.name}`}>Remove</button></div>
            {editing === line.lineId && line.product?.inStock && <div className="edit"><ChooseProduct product={line.product} rules={rules} line={line} onDone={() => setEditing('')} /></div>}
          </li>
        ))}
      </ul>
      <Extras menu={menu} cart={cart} />
      <WayChoice value={way} />
      <Bill bill={bill} pickup={way === 'pickup'} />
      {bill.forFree > 0 && <p className="message">Add {rupees(bill.forFree)} for free delivery.</p>}
      {hours > 0 && <div className="message"><p>This order needs {hoursText(hours)} to prepare. You choose the day and time at checkout.</p><OrderBy rules={rules} hours={hours} /></div>}
      {bill.areaMissing && <p className="help">{deliveryWords(rules)} You choose your area at checkout. Collecting it yourself is always free.</p>}
      {bill.unclear.length > 0 && <p className="problem" role="alert">Please press Edit where something has to be chosen again.</p>}
      {bill.soldOut.length > 0
        ? <p className="problem" role="alert">Please remove what is sold out before you order.</p>
        : bill.unclear.length === 0 && <Link className="main wide" href="/checkout">Go to checkout</Link>}
      <p><Link href="/menu">Add something else</Link></p>
    </>
  );
};
export default CartView;
