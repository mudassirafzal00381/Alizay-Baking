'use client';
import Link from 'next/link';
import { lastOrder } from '../lib/client/lastOrder';
import { longDate, orderQuestion, rupees } from '../lib/format';
import Advance from './Advance';
import OrderItems from './OrderItems';

const Confirmation = ({ whatsapp, accounts }) => {
  const order = lastOrder.use();
  if (order === undefined) return <p className="waiting">Opening your order...</p>;
  if (!order?.orderNumber) return <div className="empty"><h1>No order here</h1><p>There is no new order in this browser. <Link href="/track">Track an order</Link></p></div>;
  const waiting = order.status === 'awaiting_confirmation';
  const write = whatsapp && `${whatsapp}?text=${encodeURIComponent(orderQuestion(order.orderNumber, order.items, order))}`;
  const byWhatsapp = waiting && order.confirmBy === 'whatsapp' && write;
  return (
    <>
      <h1>Thank you, we have your order</h1>
      <p className="number">Order number <b>{order.orderNumber}</b></p>
      <p>{order.status === 'waiting_for_approval' ? 'You asked for today: we first check if we can make it in time.' : waiting ? '' : 'We check it and then confirm it.'} {waiting && <><b>Awaiting confirmation.</b> {order.confirmBy === 'whatsapp' ? `We write to ${order.phone} on WhatsApp` : `We call you at ${order.phone}`} to confirm it, and start only after that. </>}Keep this number: with your mobile number it shows how far your order is.</p>
      <OrderItems items={order.items} />
      <dl className="bill">
        <div><dt>{order.type === 'pickup' ? 'You collect it' : 'We deliver'}</dt><dd>{longDate(order.date)}, {order.time}</dd></div>
        <div className="total"><dt>{order.advanceRequired > 0 ? 'Total' : 'To pay in cash'}</dt><dd>{rupees(order.totalAmount)}</dd></div>
      </dl>
      <Advance order={order} accounts={accounts} />
      <div className="actions">{write && <a className={byWhatsapp ? 'main' : 'second'} href={write} target="_blank" rel="noopener">{waiting ? 'Confirm on WhatsApp' : 'Ask on WhatsApp'}</a>}<Link className={byWhatsapp ? 'second' : 'main'} href={`/track?order=${order.orderNumber}`}>Track this order</Link></div>
      <p><Link href="/menu">Back to the menu</Link></p>
    </>
  );
};
export default Confirmation;
