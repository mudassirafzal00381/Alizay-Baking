'use client';
import Image from 'next/image';
import Link from 'next/link';
import { DELIVERY_CHARGES } from '../../../customer-app/src/constants/orderConstants.js';
import { getItemTotal } from '../../../customer-app/src/utils/pricing.js';
import { linePerUnit, perUnit } from '../../../customer-app/src/utils/units.js';
import { deliveryWords } from '../../../customer-app/src/utils/shopWords.js';
import { priceCart, removeLine, setQuantity, useCart } from '../lib/client/cart';
import { productPath, rupees } from '../lib/format';
import Bill from './Bill';
import CakeDrawing from './CakeDrawing';
import CountStep from './CountStep';
import Quantity from './Quantity';

// What one lb, piece or box of it costs, for a line of the cart or of a saved order
export const unitPrice = ({ product, ...line }) => {
  const item = product ? { ...product, productPrice: product.basePrice } : line;
  const unit = product ? perUnit(product) : linePerUnit(line);
  return unit && `${rupees(getItemTotal({ productPrice: item.productPrice, discount: item.discount, quantity: 1, sizeMultiplier: 1 }))} ${unit}`;
};
export const describe = ({ customization = {}, ...line }) => [
  unitPrice(line), customization.size !== '1pc' && customization.size?.replace(/(\d)lb/, '$1 lb'), customization.message && `"${customization.message}"`, customization.specialInstructions, customization.designImageUrl && 'with your picture',
].filter(Boolean).join(', ');

const CartView = ({ menu, rules }) => {
  const cart = useCart();
  if (!cart) return <p className="waiting">Opening your cart...</p>;
  if (cart.length === 0) return <div className="empty"><div className="cookie"><CakeDrawing tiers={1} top="Cherries" /></div><p>Your cart is empty.</p><p><Link className="main" href="/menu">See the menu</Link></p></div>;
  const bill = priceCart(cart, menu, 'delivery', rules);
  const missing = DELIVERY_CHARGES.freeAbove - bill.subtotal;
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
              {line.available ? <Quantity label="Number" value={line.quantity} onChange={(value) => setQuantity(line.lineId, value)} /> : <p className="problem">{line.product ? 'Sold out at the moment.' : 'No longer on the menu.'}</p>}
            </div>
            <div className="end"><b>{line.available ? rupees(line.sum) : '-'}</b><button type="button" onClick={() => removeLine(line.lineId)} aria-label={`Remove ${line.product?.name || line.name}`}>Remove</button></div>
          </li>
        ))}
      </ul>
      <Bill bill={bill} />
      {bill.areaMissing && <p className="help">{deliveryWords(rules)} You choose your area at checkout. Collecting it yourself is always free.</p>}
      {bill.deliveryFee > 0 && <p className="help">Order for {rupees(missing)} more and delivery is free. Collecting it yourself is always free.</p>}
      {bill.soldOut.length > 0
        ? <p className="problem" role="alert">Please remove what is sold out before you order.</p>
        : <Link className="main wide" href="/checkout">Go to checkout</Link>}
      <p><Link href="/menu">Add something else</Link></p>
    </>
  );
};
export default CartView;
