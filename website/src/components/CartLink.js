'use client';
import Link from 'next/link';
import { useCart } from '../lib/client/cart';

const CartLink = ({ className, long }) => {
  const count = (useCart() || []).reduce((sum, line) => sum + line.quantity, 0);
  const words = long ? `Cart: ${count} ${count === 1 ? 'item' : 'items'}` : `Cart (${count})`;
  return <Link className={className} href="/cart" prefetch={false}><span key={count} className={count > 0 ? 'bump' : undefined}>{words}</span></Link>;
};
export default CartLink;
