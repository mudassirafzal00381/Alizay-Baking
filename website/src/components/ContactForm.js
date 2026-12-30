'use client';
// Writes the message for WhatsApp or email. Nothing is sent to or saved by this website:
// the customer presses Send there.
import { useState } from 'react';
import { useReady } from '../lib/client/useReady';
import Field from './Field';

const TOPICS = ['A question', 'An order I have made', 'A custom, wedding or event cake', 'Something is wrong with my order', 'Privacy'];
export const messageText = ({ name, topic, number, message }) => [
  'Assalam o Alaikum,', message.trim(), '', `About: ${topic}`, number.trim() && `Order number: ${number.trim()}`, `Name: ${name.trim()}`,
].filter((line) => line !== false).filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n');

const ContactForm = ({ whatsapp, email }) => {
  const ready = useReady();
  const [form, setForm] = useState({ name: '', topic: TOPICS[0], number: '', message: '' });
  const [problems, setProblems] = useState({});
  const [opened, setOpened] = useState(false);
  if (!whatsapp && !email) return null;
  const set = (field) => (event) => { setForm((old) => ({ ...old, [field]: event.target.value })); setProblems((old) => ({ ...old, [field]: '' })); };

  const send = (event) => {
    event.preventDefault();
    const byEmail = !whatsapp || event.nativeEvent.submitter?.value === 'email';
    const found = { ...(form.name.trim() ? {} : { name: 'Please enter your name.' }), ...(form.message.trim() ? {} : { message: 'Please write your message.' }) };
    setProblems(found);
    if (Object.keys(found).length > 0) {
      const target = event.currentTarget;
      window.requestAnimationFrame(() => target.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    const text = encodeURIComponent(messageText(form));
    setOpened(true);
    if (byEmail) window.location.href = `mailto:${email}?subject=${encodeURIComponent(form.topic)}&body=${text}`;
    else window.open(`${whatsapp}?text=${text}`, '_blank', 'noopener');
  };

  return (
    <section aria-labelledby="write-to-us">
      <h2 id="write-to-us">Write to us</h2>
      <form className="form" onSubmit={send} noValidate>
        <fieldset disabled={!ready}>
          <Field label="Name" autoComplete="name" maxLength={100} value={form.name} onChange={set('name')} problem={problems.name} />
          <Field label="What is it about?" as="select" value={form.topic} onChange={set('topic')}>{TOPICS.map((topic) => <option key={topic}>{topic}</option>)}</Field>
          <Field label="Order number (optional)" placeholder="AB-1001" maxLength={20} autoComplete="off" value={form.number} onChange={set('number')} />
          <Field label="Message" as="textarea" rows={4} maxLength={1000} value={form.message} onChange={set('message')} problem={problems.message} />
          <p className="help">{whatsapp ? 'WhatsApp' : 'Your email program'} opens with your message. You read it once more and press Send there. This website does not save it.</p>
          <div className="actions">
            {whatsapp && <button className="main" type="submit" value="whatsapp">Send on WhatsApp</button>}
            {email && <button className={whatsapp ? 'second' : 'main'} type="submit" value="email">Send by email</button>}
          </div>
          <p className="help" role="status">{opened ? 'Nothing opened? Use the number or email above.' : ''}</p>
        </fieldset>
      </form>
    </section>
  );
};
export default ContactForm;
