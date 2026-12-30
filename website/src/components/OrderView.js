'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getRequestChoices } from '../../../customer-app/src/utils/customRequest.js';
import { orderLabel } from '../../../customer-app/src/utils/orderNumber.js';
import { chosenFlavour } from '../../../customer-app/src/utils/cakeChoices.js';
import { getItemTotal } from '../../../customer-app/src/utils/pricing.js';
import { canCancel, cancelOrder, watchOrder } from '../lib/client/account';
import { addToCart } from '../lib/client/cart';
import { useSession } from '../lib/client/session';
import { longDate, orderQuestion, rupees } from '../lib/format';
import { describe } from './CartView';
import Advance from './Advance';
import Money from './Money';
import { NeedsLogin } from './OrderList';
import Progress from './Progress';
import Waiting from './Waiting';

const OrderView = ({ kind, id, whatsapp }) => {
  const router = useRouter();
  const session = useSession();
  const uid = session.user?.uid;
  const [order, setOrder] = useState();
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  // Another customer's order and one that does not exist look the same
  useEffect(() => (uid ? watchOrder(kind, id, setOrder, () => setOrder(null)) : undefined), [uid, kind, id]);

  if (session.status === 'out') return <><h1>My order</h1><NeedsLogin next="/account/orders" /></>;
  if (order === undefined) return <Waiting>Opening the order...</Waiting>;
  if (order === null) return <div className="empty tall"><h1>Order not found</h1><p><Link href="/account/orders">My orders</Link></p></div>;

  const cancel = async () => {
    setBusy(true);
    setProblem('');
    try { await cancelOrder(order, session.user, session.profile?.name); } catch (error) { setProblem(error.message); } finally { setBusy(false); setAsking(false); }
  };
  // Something agreed with the bakery has no product on the menu
  const again = (order.products || []).filter((line) => line.productId && line.productId !== 'custom_item' && !order.customOrderId);
  const orderAgain = () => {
    again.forEach((line) => {
      const { size = '', flavor, message = '', specialInstructions = '', designImageUrl } = line.customization || {};
      addToCart({ productId: line.productId, name: line.productName || 'Item', quantity: line.quantity || 1, customization: { ...(line.isCake ? { size, message, specialInstructions, ...(designImageUrl ? { designImageUrl } : {}) } : {}), ...(chosenFlavour(flavor) ? { flavor: chosenFlavour(flavor) } : {}) } });
    });
    router.push('/cart');
  };

  return (
    <>
      <p className="path"><Link href="/account/orders">My orders</Link></p>
      <h1>Order {orderLabel(order)}</h1>
      <Progress order={order} />
      {order.isCustomRequest
        ? <ul className="short"><li><span>{order.category}</span></li>{getRequestChoices(order).map(({ name, value }) => <li key={name}><span>{name}</span><b>{value}</b></li>)}</ul>
        : <ul className="short">{(order.products || []).map((line, index) => <li key={index}><span>{line.quantity || 1} x {line.productName || 'Item'} <small>{describe(line)}</small></span>{line.productPrice !== undefined && <b>{rupees(getItemTotal(line))}</b>}</li>)}</ul>}
      {order.specialInstructions && <p>Note: {order.specialInstructions}</p>}
      <dl className="bill">
        {order.deliveryDate && <div><dt>{order.fulfillmentType === 'pickup' ? 'You collect it' : 'Date'}</dt><dd>{longDate(order.deliveryDate)}{order.deliveryTime && `, ${order.deliveryTime}`}</dd></div>}
        {order.fulfillmentType === 'delivery' && <><div><dt>Address</dt><dd>{[order.venue, order.deliveryAddress, order.landmark, order.deliveryArea, order.deliveryCity].filter(Boolean).join(', ')}</dd></div><div><dt>Delivery</dt><dd>{order.isCustomRequest && order.deliveryFee === undefined ? 'We tell you with the price' : order.deliveryFee > 0 ? rupees(order.deliveryFee) : 'Free'}</dd></div></>}
        <Money order={order} />
      </dl>
      <Advance order={order} />
      <p className="problem" role="alert">{problem}</p>
      <div className="actions">
        {again.length > 0 && <button className="main" type="button" onClick={orderAgain}>Order again</button>}
        {whatsapp && <a className="second" href={`${whatsapp}?text=${encodeURIComponent(orderQuestion(orderLabel(order), (order.products || []).map((line) => ({ quantity: line.quantity || 1, name: line.productName || 'Item', details: describe(line) }))))}`} target="_blank" rel="noopener">Ask on WhatsApp</a>}
        {/* a guest has no account that may change an order (firestore.rules) */}
        {canCancel(order) && session.profile && !asking && <button className="second" type="button" onClick={() => setAsking(true)}>Cancel order</button>}
      </div>
      {asking && <div className="message" role="group" aria-label="Cancel order"><p>Cancel this order?</p><div className="actions"><button className="main" type="button" onClick={cancel} disabled={busy}>Yes, cancel it</button><button className="second" type="button" onClick={() => setAsking(false)}>No, keep it</button></div></div>}
    </>
  );
};
export default OrderView;
