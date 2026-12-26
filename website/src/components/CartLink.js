'use client';
import Link from 'next/link';
import { useCart } from '../lib/client/cart';

const CartLink = ({ className, long }) => {
  const count = (useCart() || []).reduce((sum, line) => sum + line.quantity, 0);
  return <Link className={className} href="/cart" prefetch={false}>{long ? `Cart: ${count} ${count === 1 ? 'item' : 'items'}` : `Cart (${count})`}</Link>;
};
export default CartLink;
