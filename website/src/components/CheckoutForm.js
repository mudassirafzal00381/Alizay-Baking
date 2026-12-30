'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { areasOf, earliestText, findArea, hoursNeeded, isCustomLine, readMapLink } from '../../../customer-app/src/utils/delivery.js';
import { advanceFor } from '../../../customer-app/src/utils/pricing.js';
import { ACCOUNT_WORDS, FACTS, whereWords } from '../../../customer-app/src/utils/shopFacts.js';
import { areaPrice, hoursText } from '../../../customer-app/src/utils/shopWords.js';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { addAddress, updateAddress, watchAddresses } from '../lib/client/account';
import { clearCart, priceCart, useCart, useWay } from '../lib/client/cart';
import { lastOrder } from '../lib/client/lastOrder';
import { askServer, submitOnce } from '../lib/client/server';
import { useSession } from '../lib/client/session';
import { longDate, monthName, rupees } from '../lib/format';
import { dayOptions, timeChoices } from '../lib/slots';
import Bill from './Bill';
import { describe } from './CartView';
import ConfirmChoice from './ConfirmChoice';
import CountStep from './CountStep';
import Field from './Field';
import OrderItems, { summaryOf } from './OrderItems';
import PlaceFields, { MAP_PROBLEM } from './PlaceFields';
import WayChoice from './WayChoice';
import Waiting from './Waiting';

const CheckoutForm = ({ menu, rules, areas, address: bakery, whatsapp, advance }) => {
  const router = useRouter();
  const cart = useCart();
  const way = useWay();
  const session = useSession();
  const [form, setForm] = useState({ name: '', phone: '', address: '', city: '', date: '', time: '', note: '', area: '', landmark: '', mapLink: '', updates: false, confirmBy: 'call', trap: '' });
  const [touched, setTouched] = useState({});
  const [saved, setSaved] = useState([]);
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [newTotal, setNewTotal] = useState(null); // the server's total after a price change
  const [busy, setBusy] = useState(false);
  const working = useRef(false); // set at once, so that a fast second click cannot order twice
  const formRef = useRef(null);

  const put = (field) => (value) => {
    setForm((old) => ({ ...old, [field]: value }));
    setTouched((old) => ({ ...old, [field]: true }));
    setProblems((old) => ({ ...old, [field]: '' }));
  };
  // Another address needs another pin and landmark: the old ones would send the rider to the wrong house
  const setAddress = (event) => {
    put('address')(event.target.value);
    ['landmark', 'mapLink'].filter((field) => !touched[field]).forEach((field) => put(field)(''));
  };
  const set = (field) => (event) => {
    setForm((old) => ({ ...old, [field]: event.target.value, ...(field === 'date' ? { time: '' } : {}) }));
    setTouched((old) => ({ ...old, [field]: true }));
    setProblems((old) => ({ ...old, [field]: '' }));
    if (field === 'area') setNewTotal(null);
  };

  const uid = session.profile ? session.user.uid : null;
  useEffect(() => (uid ? watchAddresses(uid, setSaved) : undefined), [uid]);

  // Which time slots have no place left on the chosen day
  const [full, setFull] = useState([]);
  const [asked, setAsked] = useState(0); // raised to ask again
  const [fullDays, setFullDays] = useState([]);
  useEffect(() => {
    if (!rules.limitDays) return undefined;
    let current = true;
    askServer('fullSlots', {}).then((answer) => { if (current) setFullDays(answer.days || []); }).catch(() => {});
    return () => { current = false; };
  }, [rules.limitDays, asked]);
  const hasSlots = timeChoices(rules, { value: form.date || '2026-01-01' })[0]?.slot;
  useEffect(() => {
    if (!hasSlots || !form.date) return undefined;
    let current = true;
    // Without an answer nothing is shown as full; the server says it when ordering
    askServer('fullSlots', { date: form.date }).then((answer) => { if (current) setFull(answer.full); }).catch(() => { if (current) setFull([]); });
    return () => { current = false; };
  }, [hasSlots, form.date, asked]);

  // Until the customer types something, the fields show what the account knows
  const newest = saved[0] || {};
  const known = { name: newest.fullName || session.profile?.name || '', phone: newest.phone || session.profile?.phone || session.guestPhone || '', address: newest.address || '', city: newest.city || FACTS.area, area: findArea(rules, newest.area)?.name || '', landmark: newest.landmark || '', mapLink: newest.mapLink || '' };
  const values = { ...form, type: way, ...Object.fromEntries(Object.entries(known).filter(([field]) => !touched[field])) };

  if (!cart || session.status === 'loading') return <Waiting>Opening the checkout...</Waiting>;
  if (cart.length === 0 && !busy) return <div className="empty tall"><p>Your cart is empty.</p><p><Link className="main" href="/menu">See the menu</Link></p></div>;

  const pickup = way === 'pickup';
  const byRider = way === 'delivery';
  const bill = priceCart(cart, menu, values.type, rules, values.area);
  const total = newTotal ?? bill.total;
  // The server decides it again; a cake with a picture is a custom cake there too
  const wanted = cart.map((line) => ({ product: menu[line.productId], custom: Boolean(line.customization?.designImageUrl) }));
  const first = advanceFor(advance, total, wanted.some(isCustomLine));
  const zones = areasOf(rules);
  // The slowest item in the cart decides for the whole order
  const hours = hoursNeeded(rules, wanted);
  const slowest = new Set(wanted.map((line) => hoursNeeded(rules, [line]))).size > 1 ? wanted.find((line) => hoursNeeded(rules, [line]) === hours)?.product?.name : '';
  const days = dayOptions(rules, wanted, fullDays);
  const months = [...new Set(days.map((day) => day.value.slice(0, 7)))].map((month) => [monthName(month), days.filter((day) => day.value.startsWith(month))]);
  const chosenDay = days.find((day) => day.value === values.date && !day.note);
  const freeDays = days.filter((day) => !day.note);
  // A calendar also lets somebody pick a closed or full day: it says why not
  const why = days.find((day) => day.value === values.date)?.note;
  const wrongDay = values.date && !chosenDay ? `${longDate(values.date)} is not possible${why ? ` (${why})` : ''}. Please choose another day.` : '';
  const times = chosenDay ? timeChoices(rules, chosenDay, hours, full).filter(({ note }) => note !== 'over') : [];
  const pieces = cart.reduce((sum, line) => sum + line.quantity, 0);
  const chosenTime = times.find((time) => time.value === values.time && !time.note);
  const sameDay = chosenDay?.today;
  const phone = normalizePhone(values.phone);
  const mustConfirm = !session.profile && session.guestPhone !== phone;

  const findProblems = () => ({
    ...(way ? {} : { type: 'Please choose delivery or pickup.' }),
    ...(values.name.trim() ? {} : { name: 'Please enter your name.' }),
    ...(phone ? {} : { phone: PHONE_ERROR }),
    ...(!byRider || values.address.trim() ? {} : { address: 'Please enter the address.' }),
    ...(!byRider || values.city.trim() ? {} : { city: 'Please enter the city.' }),
    ...(!byRider || !bill.areaMissing ? {} : { area: 'Please choose your area.' }),
    ...(!byRider || !values.mapLink.trim() || readMapLink(values.mapLink) ? {} : { mapLink: MAP_PROBLEM }),
    ...(chosenDay ? {} : { date: wrongDay || 'Please choose a day.' }),
    ...(chosenTime ? {} : { time: 'Please choose a time.' }),
  });

  const order = async () => {
    const pin = readMapLink(values.mapLink);
    const area = zones.length > 0 ? values.area : '';
    const payload = {
      userName: values.name.trim(), userPhone: phone, fulfillmentType: values.type,
      ...(pickup ? {} : { deliveryAddress: values.address.trim(), deliveryCity: values.city.trim(), landmark: values.landmark.trim(), mapLink: pin, ...(area ? { deliveryArea: area } : {}) }),
      deliveryDate: values.date, ...(chosenTime.slot ? { slot: chosenTime.value } : {}), deliveryTime: chosenTime.label, whatsappUpdates: values.updates, specialInstructions: values.note.trim(), paymentMethod: 'cod',
      items: cart.map(({ productId, quantity, customization }) => ({ productId, quantity, customization: customization || {} })),
      expectedTotal: total,
      ...(mustConfirm ? { confirmBy: values.confirmBy, ...(values.trap ? { trap: values.trap } : {}) } : {}),
    };
    const answer = await submitOnce('placeOrder', mustConfirm ? 'guest' : session.user.uid, payload);
    if (uid && !pickup) {
      const place = { fullName: payload.userName, phone, address: payload.deliveryAddress, city: payload.deliveryCity };
      const extras = { area, landmark: payload.landmark, mapLink: pin };
      const same = saved.find((item) => Object.keys(place).every((key) => item[key] === place[key]));
      // Not waited for: the order is already made
      if (!same) addAddress(uid, { ...place, ...extras }).catch(() => {});
      else if (Object.keys(extras).some((key) => (same[key] || '') !== extras[key])) updateAddress(uid, same.id, extras).catch(() => {});
    }
    lastOrder.write({ ...answer, type: values.type, date: values.date, time: chosenTime.label, phone, ...(mustConfirm ? { confirmBy: values.confirmBy } : {}), items: bill.lines.map((line) => ({ ...summaryOf(line), details: describe(line) })) });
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
      await order(); // the button stays off: this order is finished
    } catch (error) {
      setProblem(error.message);
      if (error.details?.reason === 'price-changed') setNewTotal(error.details.totalAmount);
      if (['out-of-stock', 'choose-flavour', 'choose-area', 'choose-slot', 'too-soon', 'closed', 'too-far'].includes(error.details?.reason)) router.refresh();
      if (['choose-slot', 'slot-full', 'too-soon'].includes(error.details?.reason)) {
        put('time')('');
        setAsked((count) => count + 1);
      }
      if (['closed', 'too-far', 'day-full'].includes(error.details?.reason)) {
        setForm((old) => ({ ...old, date: '', time: '' }));
        setAsked((count) => count + 1);
      }
      working.current = false;
      setBusy(false);
    }
  };

  return (
    <form className="form checkout" ref={formRef} onSubmit={submit} noValidate>
      <CountStep step="checkout" />
      {!session.profile && <p className="message">Have an account from our app? <Link href="/account?next=/checkout">Log in</Link>. You can also order without one, as a guest.</p>}

      <div>
        <WayChoice value={way} problem={problems.type} onChange={() => { setProblems((old) => ({ ...old, type: '' })); setNewTotal(null); }} />
        {pickup && bakery && <p className="help">Collect it at: {bakery}</p>}
      </div>

      <fieldset>
        <legend>Your details</legend>
        <Field label="Name" autoComplete="name" maxLength={100} value={values.name} onChange={set('name')} problem={problems.name} />
        <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" value={values.phone} onChange={set('phone')} problem={problems.phone} />
        {byRider && (
          <>
            {saved.length > 1 && (
              <Field label="Saved addresses" as="select" value={saved.find((item) => item.address === values.address && item.phone === values.phone)?.id || ''} onChange={(event) => {
                const item = saved.find((one) => one.id === event.target.value);
                if (!item) return;
                setForm((old) => ({ ...old, name: item.fullName, phone: item.phone, address: item.address, city: item.city, area: findArea(rules, item.area)?.name || '', landmark: item.landmark || '', mapLink: item.mapLink || '' }));
                setNewTotal(null);
                setTouched((old) => ({ ...old, name: true, phone: true, address: true, city: true, area: true, landmark: true, mapLink: true }));
              }}>
                <option value="">Another address</option>
                {saved.map((item) => <option key={item.id} value={item.id}>{item.address}, {item.city}</option>)}
              </Field>
            )}
            <Field label="Address" as="textarea" rows={2} autoComplete="street-address" maxLength={500} placeholder="House, street" value={values.address} onChange={setAddress} problem={problems.address} />
            <Field label="City" autoComplete="address-level2" maxLength={100} value={values.city} onChange={set('city')} problem={problems.city} />
            {zones.length > 0 && (
              <Field label="Area" as="select" value={values.area} onChange={set('area')} problem={problems.area}>
                <option value="">Choose your area</option>
                {zones.map((zone) => <option key={zone.name} value={zone.name}>{zone.name} ({areaPrice(zone)})</option>)}
              </Field>
            )}
            <PlaceFields landmark={values.landmark} mapLink={values.mapLink} onLandmark={put('landmark')} onMapLink={put('mapLink')} problem={problems.mapLink} />
            {zones.length > 0 && <p className="help">Your area is not in the list? <Link href="/contact">Please ask us first.</Link></p>}
            {zones.length === 0 && <p className="help">{whereWords({ deliveryAreas: areas.join(',') })} Somewhere else? <Link href="/contact">Please ask us first.</Link></p>}
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>{pickup ? 'When will you collect it?' : 'When should it arrive?'}</legend>
        {days.length > 31 ? (
          <>
            <Field label="Day" type="date" min={freeDays[0]?.value} max={freeDays[freeDays.length - 1]?.value} value={values.date} onChange={set('date')} problem={problems.date || wrongDay} />
            {freeDays.length > 0 && <p className="help">You can choose a day from {freeDays[0].label} to {freeDays[freeDays.length - 1].label}.</p>}
          </>
        ) : <Field label="Day" as="select" value={values.date} onChange={set('date')} problem={problems.date || wrongDay}>
          <option value="">Choose a day</option>
          {months.map(([month, list]) => <optgroup key={month} label={month}>{list.map((day) => <option key={day.value} value={day.value} disabled={Boolean(day.note)}>{day.label}{day.note && ` (${day.note})`}</option>)}</optgroup>)}
        </Field>}
        <Field label="Time" as="select" value={values.time} onChange={set('time')} problem={problems.time} disabled={!chosenDay}>
          <option value="">{chosenDay ? 'Choose a time' : 'Choose a day first'}</option>
          {times.map(({ value, label, note }) => <option key={value} value={value} disabled={Boolean(note)}>{label}{note && ` (${note})`}</option>)}
        </Field>
        {hours > 0 && <p className="help">{slowest ? `${slowest} needs the longest: ` : 'This order needs '}{hoursText(hours)}. The earliest time is {earliestText(hours)}. You can order up to {days.length - 1} days ahead.</p>}
        {sameDay && <p className="help">For today we first check if we can make it in time, then confirm.</p>}
        <Field label="Note for the bakery (optional)" as="textarea" rows={2} maxLength={2000} value={values.note} onChange={set('note')} />
        <label className="check"><input type="checkbox" checked={values.updates} onChange={(event) => put('updates')(event.target.checked)} />Write to me on WhatsApp about this order (no adverts)</label>
      </fieldset>

      <fieldset>
        <legend>Your order</legend>
        <OrderItems items={bill.lines.map(summaryOf)} />
        <Bill bill={{ ...bill, ...(newTotal === null ? {} : { total: newTotal, subtotal: newTotal - bill.deliveryFee }) }} pickup={pickup} advance={first} when={chosenDay ? `${longDate(values.date)}${chosenTime ? `, ${chosenTime.label}` : ''}` : 'Please choose above'} />
        {bill.forFree > 0 && !pickup && <p className="message">Add {rupees(bill.forFree)} for free delivery.</p>}
        {first > 0 && <p className="help">For this order we ask for {rupees(first)} in advance. {ACCOUNT_WORDS} We start when the money has arrived.</p>}
        <p><Link href="/cart">Change the cart</Link></p>
      </fieldset>

      {mustConfirm && (
        <fieldset>
          <legend>How may we confirm it?</legend>
          <ConfirmChoice value={values.confirmBy} onChange={put('confirmBy')} trap={values.trap} onTrap={put('trap')} />
          <p className="help">You order without a login, so we contact you on your mobile number first. Your order waits as &quot;Awaiting confirmation&quot; until then.</p>
        </fieldset>
      )}
      <p className="help">By ordering you accept our <Link href="/terms">terms</Link> and the <Link href="/refunds">refund and cancellation rules</Link>.</p>
      <div className="end-of-form stay">
      <p className="phone-only">{pieces} {pieces === 1 ? 'item' : 'items'}{chosenDay ? `, ${longDate(values.date)}` : ''}{chosenTime ? `, ${chosenTime.label}` : ''}</p>
      <p className="problem" role="alert">{problem}{problem && whatsapp && <> <a href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a></>}</p>
      {bill.soldOut.length > 0
        ? <p className="problem">{bill.soldOut.map((line) => line.product?.name || line.name).join(', ')}: sold out. Please <Link href="/cart">remove it from the cart</Link>.</p>
        : bill.unclear.length > 0
        ? <p className="problem">{bill.unclear.map((line) => line.product.name).join(', ')}: something has to be chosen again. Please <Link href="/cart">edit it in the cart</Link>.</p>
        : <button className="main wide" type="submit" disabled={busy}>{busy ? 'Sending your order...' : bill.areaMissing || bill.wayMissing ? 'Place order' : first > 0 ? `Place order, ${rupees(first)} in advance` : `Place order, ${rupees(total)} in cash`}</button>}
      </div>
    </form>
  );
};
export default CheckoutForm;
