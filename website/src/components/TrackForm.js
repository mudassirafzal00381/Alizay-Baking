'use client';
import Link from 'next/link';
import { useState } from 'react';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { trackOrder } from '../lib/client/server';
import { useReady } from '../lib/client/useReady';
import { longDate } from '../lib/format';
import Advance from './Advance';
import Field from './Field';
import Money from './Money';
import Progress from './Progress';

const TrackForm = ({ number, whatsapp, accounts }) => {
  const ready = useReady();
  const [form, setForm] = useState({ number, phone: '' });
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (field) => (event) => setForm((old) => ({ ...old, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const phone = normalizePhone(form.phone);
    const found = { ...(/\d/.test(form.number) ? {} : { number: 'Please enter the order number, e.g. AB-1001.' }), ...(phone ? {} : { phone: PHONE_ERROR }) };
    setProblems(found);
    setProblem('');
    if (Object.keys(found).length > 0 || busy) return;
    setBusy(true);
    setOrder(null);
    try { setOrder(await trackOrder(form.number, phone)); } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };

  return (
    <>
      <form className="form" onSubmit={submit} noValidate>
        <fieldset disabled={!ready}>
        <Field label="Order number" placeholder="AB-1001" maxLength={20} autoComplete="off" autoCapitalize="characters" value={form.number} onChange={set('number')} problem={problems.number} />
        <Field label="Mobile number of the order" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" value={form.phone} onChange={set('phone')} problem={problems.phone} />
        <p className="problem" role="alert">{problem}{problem && whatsapp && <> <a href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a></>}</p>
        <button className="main" type="submit" disabled={busy}>{busy ? 'Looking...' : 'Show my order'}</button>
        </fieldset>
      </form>
      <div aria-live="polite">
        {order && (
          <section className="found">
            <h2>Order {order.orderNumber}</h2>
            <Progress order={order} />
            <ul className="short">{order.items.map((item, index) => <li key={index}><span>{item.quantity} x {item.name} <small>{item.size}</small></span></li>)}</ul>
            <dl className="bill">
              {order.deliveryDate && <div><dt>{order.fulfillmentType === 'pickup' ? 'You collect it' : 'Date'}</dt><dd>{longDate(order.deliveryDate)}{order.deliveryTime && `, ${order.deliveryTime}`}</dd></div>}
              <Money order={order} />
            </dl>
            <Advance order={order} accounts={accounts} />
            {order.status === 'quote_sent' && whatsapp && <a className="main" href={`${whatsapp}?text=${encodeURIComponent(`Assalam o Alaikum, about the price for ${order.orderNumber}: `)}`} target="_blank" rel="noopener">Answer on WhatsApp</a>}
          </section>
        )}
      </div>
      <p>With an account you see all your orders without typing. <Link href="/account">Log in</Link></p>
    </>
  );
};
export default TrackForm;
