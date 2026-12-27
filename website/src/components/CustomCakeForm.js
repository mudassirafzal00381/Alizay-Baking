'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { isTooSoon } from '../../../customer-app/src/utils/delivery.js';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { submitOnce } from '../lib/client/server';
import { useSession } from '../lib/client/session';
import { usePhoneCheck } from '../lib/client/usePhoneCheck';
import { useReady } from '../lib/client/useReady';
import { forgetWish, useWish } from '../lib/client/wish';
import { dayChoices } from '../lib/slots';
import CodeField from './CodeField';
import Field from './Field';
import PhotoField from './PhotoField';

const CustomCakeForm = ({ questions, whatsapp, hours }) => {
  const session = useSession();
  const canType = useReady();
  const check = usePhoneCheck('robot-check');
  const [category, setCategory] = useState(questions[0].name);
  const [answers, setAnswers] = useState({});
  const [photo, setPhoto] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', date: '', notes: null });
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);
  const wish = useWish();
  const notes = form.notes ?? wish; // what was put together on the first page, until something is typed
  const working = useRef(false);
  const formRef = useRef(null);

  const set = (field) => (event) => {
    setForm((old) => ({ ...old, [field]: event.target.value }));
    setProblems((old) => ({ ...old, [field]: '' }));
    if (field === 'phone') check.forget();
  };
  // The first day that leaves the bakery enough time, counted like on the server
  const days = dayChoices(365).filter((day) => !isTooSoon(day.value, '23:59', hours));
  const [first, last] = [days[0], days[days.length - 1]];
  const { fields } = questions.find((item) => item.name === category);
  const ready = session.status !== 'loading';
  const phone = normalizePhone(form.phone || session.guestPhone);
  const mustConfirm = !session.profile && session.guestPhone !== phone;

  const submit = async (event) => {
    event.preventDefault();
    if (working.current || !ready) return;
    const found = {
      ...(form.date >= first.value && form.date <= last.value ? {} : { date: `Please choose ${first.label} or later.` }),
      ...(session.profile || form.name.trim() ? {} : { name: 'Please enter your name.' }),
      ...(session.profile || phone ? {} : { phone: PHONE_ERROR }),
    };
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
        if (check.sentTo !== phone) { await check.send(phone); return; }
        user = await check.confirm();
      }
      const chosen = Object.fromEntries(fields.map(({ name }) => [name, String(answers[name] || '').trim()]).filter(([, value]) => value));
      const { orderNumber } = await submitOnce('requestCustomOrder', user.uid, {
        category, dynamicOptions: chosen, specialInstructions: notes.trim(), designImageUrl: photo || '', deliveryDate: form.date, ...(session.profile ? {} : { userName: form.name.trim() }),
      });
      forgetWish();
      setSent({ orderNumber, account: Boolean(session.profile) });
      window.scrollTo(0, 0);
    } catch (error) {
      setProblem(error.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="message" role="status">
        <h2>Thank you, we have your request</h2>
        <p className="number">Your number <b>{sent.orderNumber}</b></p>
        <p>We look at it and send you a price. You can see it here with this number and your mobile number.</p>
        <div className="actions"><Link className="main" href={sent.account ? '/account/orders' : `/track?order=${sent.orderNumber}`}>See my request</Link>{whatsapp && <a className="second" href={whatsapp} target="_blank" rel="noopener">WhatsApp</a>}</div>
      </div>
    );
  }
  return (
    <form className="form checkout" ref={formRef} onSubmit={submit} noValidate>
      <fieldset disabled={!canType}>
        <legend>What would you like?</legend>
        <Field label="Kind" as="select" value={category} onChange={(e) => { setCategory(e.target.value); setAnswers({}); }}>{questions.map(({ name }) => <option key={name}>{name}</option>)}</Field>
        {fields.map(({ name, type, options }) => {
          const choices = options.split(',').map((option) => option.trim()).filter(Boolean);
          const common = { label: name, value: answers[name] || '', onChange: (event) => setAnswers((old) => ({ ...old, [name]: event.target.value })) };
          return type === 'select' && choices.length > 0
            ? <Field key={`${category} ${name}`} as="select" {...common}><option value="">Choose, or leave it to us</option>{choices.map((option) => <option key={option}>{option}</option>)}</Field>
            : <Field key={`${category} ${name}`} maxLength={300} placeholder={choices.length > 0 ? `For example ${choices.slice(0, 3).join(', ')}` : ''} {...common} />;
        })}
        <PhotoField label="Picture of a design you like" value={photo} onChange={setPhoto} />
        <Field label="Anything else (optional)" as="textarea" rows={3} maxLength={3000} value={notes} onChange={set('notes')} />
      </fieldset>
      <fieldset disabled={!canType}>
        <legend>For when and for whom?</legend>
        <Field label="Date" type="date" min={first.value} max={last.value} value={form.date} onChange={set('date')} problem={problems.date} />
        {!session.profile && (
          <>
            <Field label="Name" autoComplete="name" maxLength={100} value={form.name} onChange={set('name')} problem={problems.name} />
            <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" value={form.phone || session.guestPhone || ''} onChange={set('phone')} problem={problems.phone} />
            <p className="help">We send a code to this number. Have an account? <Link href="/account?next=/custom-cake">Log in</Link></p>
          </>
        )}
      </fieldset>
      {mustConfirm && check.sentTo && check.sentTo === phone && <CodeField check={check} onAgain={() => { setProblem(''); check.send(phone).catch((error) => setProblem(error.message)); }} />}
      <p className="problem" role="alert">{problem}{problem && whatsapp && <> <a href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a></>}</p>
      <button className="main wide" type="submit" disabled={busy || !ready}>{busy ? 'One moment...' : mustConfirm && check.sentTo !== phone ? 'Send me a code by SMS' : 'Ask for a price'}</button>
      <div id="robot-check" />
    </form>
  );
};
export default CustomCakeForm;
