'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { advanceFor } from '../../../customer-app/src/utils/pricing.js';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { addAddress, watchAddresses } from '../lib/client/account';
import { clearCart, priceCart, useCart } from '../lib/client/cart';
import { lastOrder } from '../lib/client/lastOrder';
import { submitOnce } from '../lib/client/server';
import { useSession } from '../lib/client/session';
import { usePhoneCheck } from '../lib/client/usePhoneCheck';
import { rupees } from '../lib/format';
import { dayChoices, hourChoices } from '../lib/slots';
import Bill from './Bill';
import { describe } from './CartView';
import CodeField from './CodeField';
import Field from './Field';

const CheckoutForm = ({ menu, hours, areas, address: bakery, whatsapp, advance }) => {
  const router = useRouter();
  const cart = useCart();
  const session = useSession();
  const check = usePhoneCheck('robot-check');
  const [form, setForm] = useState({ type: 'delivery', name: '', phone: '', address: '', city: '', date: '', time: '', note: '' });
  const [touched, setTouched] = useState({});
  const [saved, setSaved] = useState([]);
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [newTotal, setNewTotal] = useState(null); // the server's total after a price change
  const [busy, setBusy] = useState(false);
  const working = useRef(false); // set at once, so that a fast second click cannot order twice
  const formRef = useRef(null);

  const set = (field) => (event) => {
    setForm((old) => ({ ...old, [field]: event.target.value, ...(field === 'date' ? { time: '' } : {}) }));
    setTouched((old) => ({ ...old, [field]: true }));
    setProblems((old) => ({ ...old, [field]: '' }));
    if (field === 'phone') check.forget();
    if (field === 'type') setNewTotal(null);
  };

  const uid = session.profile ? session.user.uid : null;
  useEffect(() => (uid ? watchAddresses(uid, setSaved) : undefined), [uid]);

  // Until the customer types something, the fields show what the account knows
  const newest = saved[0] || {};
  const known = { name: newest.fullName || session.profile?.name || '', phone: newest.phone || session.profile?.phone || session.guestPhone || '', address: newest.address || '', city: newest.city || '' };
  const values = { ...form, ...Object.fromEntries(Object.entries(known).filter(([field]) => !touched[field])) };

  if (!cart || session.status === 'loading') return <p className="waiting" role="status">Opening the checkout...</p>;
  if (cart.length === 0 && !busy) return <div className="empty"><p>Your cart is empty.</p><p><Link className="main" href="/menu">See the menu</Link></p></div>;

  const pickup = values.type === 'pickup';
  const bill = priceCart(cart, menu, values.type);
  const total = newTotal ?? bill.total;
  // The server decides it again; a cake with a picture is a custom cake there too
  const first = advanceFor(advance, total, cart.some((line) => Boolean(line.customization?.designImageUrl)));
  const days = dayChoices().filter((day) => !day.today || hourChoices(hours, true).length > 0);
  const times = values.date ? hourChoices(hours, days.find((day) => day.value === values.date)?.today) : [];
  const sameDay = days.find((day) => day.value === values.date)?.today;
  const phone = normalizePhone(values.phone);
  const mustConfirm = !session.profile && session.guestPhone !== phone;

  const findProblems = () => ({
    ...(values.name.trim() ? {} : { name: 'Please enter your name.' }),
    ...(phone ? {} : { phone: PHONE_ERROR }),
    ...(pickup || values.address.trim() ? {} : { address: 'Please enter the address.' }),
    ...(pickup || values.city.trim() ? {} : { city: 'Please enter the city.' }),
    ...(values.date ? {} : { date: 'Please choose a day.' }),
    ...(values.time ? {} : { time: 'Please choose a time.' }),
  });

  const order = async (user) => {
    const payload = {
      userName: values.name.trim(), userPhone: phone, fulfillmentType: values.type,
      ...(pickup ? {} : { deliveryAddress: values.address.trim(), deliveryCity: values.city.trim() }),
      deliveryDate: values.date, deliveryTime: values.time, specialInstructions: values.note.trim(), paymentMethod: 'cod',
      items: cart.map(({ productId, quantity, customization }) => ({ productId, quantity, customization: customization || {} })),
      expectedTotal: total,
    };
    const answer = await submitOnce('placeOrder', user.uid, payload);
    if (uid && !pickup) {
      const place = { fullName: payload.userName, phone, address: payload.deliveryAddress, city: payload.deliveryCity };
      // Not waited for: the order is already made
      if (!saved.some((item) => Object.keys(place).every((key) => item[key] === place[key]))) addAddress(uid, place).catch(() => {});
    }
    lastOrder.write({ ...answer, type: values.type, date: values.date, time: values.time, phone, items: bill.lines.map((line) => ({ name: line.product?.name || line.name, quantity: line.quantity, sum: line.sum, details: describe(line) })) });
    router.push('/order-confirmation');
    clearCart();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (working.current) return;
    const found = findProblems();
    setProblems(found);
    setProblem('');
    if (Object.keys(found).length > 0) {
      window.requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    working.current = true;
    setBusy(true);
    try {
      let { user } = session;
      if (mustConfirm) {
        if (check.sentTo !== phone) {
          await check.send(phone);
          working.current = false;
          setBusy(false);
          return;
        }
        user = await check.confirm();
      }
      await order(user); // the button stays off: this order is finished
    } catch (error) {
      setProblem(error.message);
      if (error.details?.reason === 'price-changed') setNewTotal(error.details.totalAmount);
      if (error.details?.reason === 'out-of-stock') router.refresh();
      working.current = false;
      setBusy(false);
    }
  };
  const sendAgain = async () => {
    setProblem('');
    try { await check.send(phone); } catch (error) { setProblem(error.message); }
  };

  return (
    <form className="form checkout" ref={formRef} onSubmit={submit} noValidate>
      {!session.profile && <p className="message">Have an account from our app? <Link href="/account?next=/checkout">Log in</Link>. You can also order without one: we send a code to your mobile.</p>}

      <fieldset>
        <legend>How would you like to get it?</legend>
        <div className="choices">
          {[['delivery', 'Home delivery'], ['pickup', 'I collect it']].map(([value, label]) => <label key={value}><input type="radio" name="type" value={value} checked={values.type === value} onChange={set('type')} />{label}</label>)}
        </div>
        {pickup && bakery && <p className="help">Collect it at: {bakery}</p>}
      </fieldset>

      <fieldset>
        <legend>Your details</legend>
        <Field label="Name" autoComplete="name" maxLength={100} value={values.name} onChange={set('name')} problem={problems.name} />
        <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" value={values.phone} onChange={set('phone')} problem={problems.phone} />
        {!pickup && (
          <>
            {saved.length > 1 && (
              <Field label="Saved addresses" as="select" value={saved.find((item) => item.address === values.address && item.phone === values.phone)?.id || ''} onChange={(event) => {
                const item = saved.find((one) => one.id === event.target.value);
                if (!item) return;
                setForm((old) => ({ ...old, name: item.fullName, phone: item.phone, address: item.address, city: item.city }));
                setTouched((old) => ({ ...old, name: true, phone: true, address: true, city: true }));
              }}>
                <option value="">Another address</option>
                {saved.map((item) => <option key={item.id} value={item.id}>{item.address}, {item.city}</option>)}
              </Field>
            )}
            <Field label="Address" as="textarea" rows={2} autoComplete="street-address" maxLength={500} placeholder="House, street, area, a landmark nearby" value={values.address} onChange={set('address')} problem={problems.address} />
            <Field label="City" autoComplete="address-level2" maxLength={100} value={values.city} onChange={set('city')} problem={problems.city} />
            {areas.length > 0 && <p className="help">We deliver to: {areas.join(', ')}. <Link href="/delivery">Delivery charges</Link></p>}
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>{pickup ? 'When will you collect it?' : 'When should it arrive?'}</legend>
        <Field label="Day" as="select" value={values.date} onChange={set('date')} problem={problems.date}>
          <option value="">Choose a day</option>
          {days.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
        </Field>
        <Field label="Time" as="select" value={values.time} onChange={set('time')} problem={problems.time} disabled={!values.date}>
          <option value="">{values.date ? 'Choose a time' : 'Choose a day first'}</option>
          {times.map((time) => <option key={time}>{time}</option>)}
        </Field>
        {sameDay && <p className="help">For today we first check if we can make it in time, then confirm.</p>}
        <Field label="Note for the bakery (optional)" as="textarea" rows={2} maxLength={2000} value={values.note} onChange={set('note')} />
      </fieldset>

      <fieldset>
        <legend>Your order</legend>
        <ul className="short">{bill.lines.map((line) => <li key={line.lineId}><span>{line.quantity} x {line.product?.name || line.name} <small>{describe(line)}</small></span><b>{line.available ? rupees(line.sum) : 'Sold out'}</b></li>)}</ul>
        <Bill bill={{ ...bill, ...(newTotal === null ? {} : { total: newTotal, subtotal: newTotal - bill.deliveryFee }) }} pickup={pickup} advance={first} />
        {first > 0 && <p className="help">For this order we ask for {rupees(first)} in advance. You see our payment accounts right after ordering, and we start when it has arrived.</p>}
        <p><Link href="/cart">Change the cart</Link></p>
      </fieldset>

      {mustConfirm && check.sentTo && check.sentTo === phone && <CodeField check={check} onAgain={sendAgain} />}
      <p className="problem" role="alert">{problem}{problem && whatsapp && <> <a href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a></>}</p>
      {bill.soldOut.length > 0
        ? <p className="problem">{bill.soldOut.map((line) => line.product?.name || line.name).join(', ')}: sold out. Please <Link href="/cart">remove it from the cart</Link>.</p>
        : <button className="main wide" type="submit" disabled={busy}>{busy ? 'One moment...' : mustConfirm && check.sentTo !== phone ? 'Send me a code by SMS' : first > 0 ? `Place order, ${rupees(first)} in advance` : `Place order, ${rupees(total)} in cash`}</button>}
      <p className="help">By ordering you accept our <Link href="/terms">terms</Link> and the <Link href="/refunds">refund and cancellation rules</Link>.</p>
      <div id="robot-check" />
    </form>
  );
};
export default CheckoutForm;
