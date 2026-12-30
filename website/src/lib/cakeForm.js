// The steps of the custom cake form: what each one needs, and what goes to the bakery
import { finishesOf, MAX_CUSTOM_POUNDS, MAX_GUESTS, planCake } from '../../../customer-app/src/utils/cakePlan.js';
import { lettersIn, MESSAGE_MAX, MIN_POUNDS } from '../../../customer-app/src/utils/cakeChoices.js';
import { areasOf } from '../../../customer-app/src/utils/delivery.js';
import { OCCASIONS, uniqueNames } from '../../../customer-app/src/utils/occasions.js';
import { isCake } from '../../../customer-app/src/utils/pricing.js';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { dayOptions, timeChoices } from './slots.js';
import { hoursNeeded } from '../../../customer-app/src/utils/delivery.js';
import { longDate, rupees } from './format.js';

export const STEPS = ['Occasion and date', 'Guests and size', 'Design and flavour', 'Delivery or pickup', 'Contact', 'Review'];
export const occasionNames = (shown = []) => [...uniqueNames([...OCCASIONS.map(([name]) => name), ...shown]), 'Something else', 'No special occasion'];

// Everything that is not a cake keeps its own name and questions. All cakes are one choice.
export const kindsOf = (questions) => [{ id: 'cake', name: 'Cake' }, ...questions.filter(({ name }) => !isCake(name)).map(({ name }) => ({ id: name, name }))];
const isWedding = (occasion) => /wedding/i.test(occasion);
// The bakery's own category for this cake: the one of the occasion, else the plain one
export const categoryFor = (questions, { kind, occasion }) => {
  if (kind !== 'cake') return kind;
  const cakes = questions.filter(({ name }) => isCake(name)).map(({ name }) => name);
  return (occasion && cakes.find((name) => name.toLowerCase().includes(occasion.toLowerCase()))) || cakes.find((name) => /^(custom )?cakes?$/i.test(name.trim())) || 'Custom Cake';
};
const fieldsOf = (questions, form) => {
  const category = categoryFor(questions, form);
  return (questions.find(({ name }) => name === category) || questions.find(({ name }) => isCake(name)) || { fields: [] }).fields;
};
export const optionsOf = (field) => String(field?.options || '').split(',').map((option) => option.trim()).filter(Boolean);
// What the steps ask themselves. The bakery's other questions (Shape, Theme...) follow in "Design".
const ASKED = /^(sponge )?flavou?rs?$|filling|layer|tier|pound|weight|serving|guest|cream|frosting|colou?r|message|topping|budget|allerg/i;
export const cakeFields = (questions, form) => {
  const fields = fieldsOf(questions, form);
  const find = (pattern) => fields.find(({ name }) => pattern.test(name));
  return { flavour: optionsOf(find(/^(sponge )?flavou?rs?$/i)), finish: optionsOf(find(/cream|frosting/i)), layers: optionsOf(find(/layer/i)), extra: form.kind === 'cake' ? fields.filter(({ name }) => !ASKED.test(name)) : fields };
};

// Weddings need more time, whatever the cake is called; the server counts the same way
export const lineFor = (questions, form) => ({ product: { category: isWedding(form.occasion) ? 'Wedding Cakes' : categoryFor(questions, form) }, custom: true });
export const datesFor = (questions, form, rules, now) => dayOptions(rules, [lineFor(questions, form)], [], now);
export const timesFor = (questions, form, rules, now) => (form.date ? timeChoices(rules, { value: form.date, today: datesFor(questions, form, rules, now)[0]?.value === form.date }, hoursNeeded(rules, [lineFor(questions, form)]), [], now) : []);

// A time slot has a short name for the computer (10:00-13:00); people read 10:00 AM - 1:00 PM
const timeWords = (questions, form, rules) => timesFor(questions, form, rules).find(({ value }) => value === form.time)?.label || form.time;
const number = (text) => (/^\d+(\.\d+)?$/.test(String(text ?? '').trim()) ? Number(text) : NaN);
export const planOf = (rules, form) => planCake(rules, { guests: number(form.guests), pounds: number(form.pounds), tiers: form.tiers });

// What is wrong in one step: { field: text }
export const problemsIn = (step, { form, questions, rules, member, phone }, now) => {
  const found = {};
  const cake = form.kind === 'cake';
  if (step === 0) {
    if (!form.occasion) found.occasion = 'Please choose an occasion.';
    const days = datesFor(questions, form, rules, now);
    const free = days.filter((day) => !day.note);
    const day = days.find(({ value }) => value === form.date);
    if (!day || day.note) found.date = /closed/.test(day?.note) ? 'We are closed on this day. Please choose another one.' : free.length > 0 ? `Please choose a day from ${free[0].label} to ${free[free.length - 1].label}.` : 'There is no free day at the moment. Please ask us on WhatsApp.';
    else if (!timesFor(questions, form, rules, now).some((time) => time.value === form.time && !time.note)) found.time = 'Please choose a time.';
  }
  if (step === 1) {
    const guests = number(form.guests);
    if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) found.guests = `Please enter how many guests you expect, from 1 to ${MAX_GUESTS}.`;
    const pounds = number(form.pounds);
    if (cake && form.pounds !== null && !(pounds >= MIN_POUNDS && pounds <= MAX_CUSTOM_POUNDS)) found.pounds = `Please enter a weight from ${MIN_POUNDS} to ${MAX_CUSTOM_POUNDS} lb.`;
  }
  if (step === 2) {
    if (cake && lettersIn(form.message.trim()) > MESSAGE_MAX) found.message = `At most ${MESSAGE_MAX} letters fit on the cake.`;
    if (form.budget.trim() && !(number(form.budget.replace(/,/g, '')) > 0)) found.budget = 'Please enter an amount in rupees, or leave it empty.';
    if (cake && form.finish && finishesOf(rules).length > 0 && !finishesOf(rules).some(({ name }) => name === form.finish)) found.finish = 'Please choose again.';
  }
  if (step === 3) {
    if (!['delivery', 'pickup'].includes(form.way)) found.way = 'Please choose delivery or pickup.';
    if (form.way === 'delivery') {
      if (areasOf(rules).length > 0 && !areasOf(rules).some(({ name }) => name === form.area)) found.area = 'Please choose your area.';
      if (!form.address.trim()) found.address = 'Please enter the address.';
    }
  }
  if (step === 4 && !member) {
    if (!form.name.trim()) found.name = 'Please enter your name.';
    if (!normalizePhone(phone)) found.phone = PHONE_ERROR;
  }
  return found;
};

const answersOf = (questions, form) => {
  const cake = form.kind === 'cake';
  const own = cakeFields(questions, form).extra.map(({ name }) => [name, form.answers[name]]);
  const budget = number(form.budget.replace(/,/g, ''));
  return [
    ...(cake ? [['Number of Layers', form.layers], ['Flavour', form.flavour], ['Filling', form.filling], ['Colours', form.colours], ['Toppings', form.topping], ['Message on Cake', form.message]] : []),
    ...own, ['Allergies', form.allergies], ['Budget', budget > 0 ? rupees(budget) : ''],
  ].map(([name, value]) => [name, String(value || '').trim()]).filter(([, value]) => value);
};
const WAYS = { call: 'Phone call', whatsapp: 'WhatsApp' };

// What the bakery's server gets. It checks all of it and counts the estimate itself.
export const toRequest = ({ form, questions, rules, photos }) => {
  const cake = form.kind === 'cake';
  const plan = planOf(rules, form);
  const [designImageUrl = '', ...moreImages] = photos;
  return {
    category: categoryFor(questions, form), occasion: form.occasion, deliveryDate: form.date, deliveryTime: timeWords(questions, form, rules),
    guests: Number(form.guests), ...(cake ? { pounds: plan.pounds, tiers: plan.tiers, ...(form.finish ? { finish: form.finish } : {}) } : {}),
    dynamicOptions: { ...Object.fromEntries(answersOf(questions, form)), 'Please answer by': WAYS[form.confirmBy] },
    specialInstructions: form.notes.trim(), designImageUrl, ...(moreImages.length > 0 ? { moreImages } : {}),
    fulfillmentType: form.way,
    ...(form.way === 'delivery' ? { deliveryAddress: form.address.trim(), ...Object.fromEntries([['deliveryArea', areasOf(rules).length > 0 ? form.area : ''], ['venue', form.venue.trim()], ['landmark', form.landmark.trim()]].filter(([, value]) => value)) } : {}),
  };
};

// The same for people: [step, [[name, value]]], for the review and the WhatsApp message
export const summaryOf = ({ form, questions, rules, photos, member, phone, estimate }) => {
  const plan = planOf(rules, form);
  const filled = (rows) => rows.filter(([, value]) => value);
  return [
    [0, filled([['What', form.kind === 'cake' ? 'Custom cake' : form.kind], ['Occasion', form.occasion], ['Date', `${longDate(form.date)}, ${timeWords(questions, form, rules)}`]])],
    [1, filled([['Guests', form.guests], ...(form.kind === 'cake' ? [['Weight', `${plan.pounds} lb`], ['Tiers', String(plan.tiers)]] : [])])],
    [2, filled([...(form.kind === 'cake' ? [['Finish', form.finish]] : []), ...answersOf(questions, form), ['Pictures', photos.length > 0 ? String(photos.length) : ''], ['Note', form.notes.trim()]])],
    [3, filled([['How', form.way === 'pickup' ? 'I collect it' : 'Home delivery'], ...(form.way === 'delivery' ? [['Venue', form.venue.trim()], ['Address', [form.address.trim(), form.landmark.trim(), form.area].filter(Boolean).join(', ')]] : [])])],
    [4, filled([['Name', member?.name || form.name.trim()], ['Mobile number', member?.phone || normalizePhone(phone) || ''], ['Answer by', WAYS[form.confirmBy]]])],
    ...(estimate ? [[5, [['Estimate', estimate]]]] : []),
  ];
};
// Without address, name and number: the bakery has them with the reference number
export const requestMessage = (number, summary) => [`Assalam o Alaikum, my custom cake request ${number}:`,
  ...summary.filter(([step]) => step !== 4).flatMap(([, rows]) => rows).filter(([name]) => !['Address', 'Venue'].includes(name)).map(([name, value]) => `${name}: ${value}`), ''].join('\n');
