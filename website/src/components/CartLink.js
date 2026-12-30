'use client';
import Link from 'next/link';
import { useCart } from '../lib/client/cart';

const CartLink = ({ className }) => {
  const count = (useCart() || []).reduce((sum, line) => sum + line.quantity, 0);
  return <Link className={className} href="/cart" prefetch={false}><span key={count} className={count > 0 ? 'bump' : undefined}>{`Cart (${count})`}</span></Link>;
};
export default CartLink;
