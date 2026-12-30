// What every status means for the customer, and when we answer. The names and their order are the
// ones of the app (timeline.js); times come from Settings, and nothing else is promised.
import { FACTS, replyTimes } from '../../../customer-app/src/utils/shopFacts.js';
import { clock } from '../../../customer-app/src/utils/delivery.js';
import { getTimeline, WAITING_STATUS } from '../../../customer-app/src/utils/timeline.js';

const ORDER = {
  placed: 'We have your order. We have not confirmed it yet, and baking has not started.',
  confirmed: 'We make your cake. From now on the order is final; you can still ask for a change in time.',
  baking: 'The cake is in the oven or cooling down.',
  decorating: 'We put on cream or fondant, the colours and your words.',
  out_for_delivery: 'Our rider is on the way to you. Please keep your phone near you.',
  delivered: `You have your order. If something is not right, tell us within ${FACTS.problemHours} hours.`,
};
const CUSTOM = {
  pending_review: 'We have your request and look at the design, the date and the size.',
  under_discussion: 'We have a question, or talk with you about the details.',
  quote_sent: 'You have our price. Nothing is baked before you say yes.',
  confirmed: 'You have agreed to the price. Your request is now a normal order.',
};
const READY = 'Your order is ready. Please come at the time you chose, with your order number.';

export const statusWords = (order, key) => (order.isCustomRequest ? CUSTOM[key] : key === 'out_for_delivery' && order.fulfillmentType === 'pickup' ? READY : ORDER[key]) || '';
const list = (order) => getTimeline(order).map(({ key, label }) => [label, statusWords(order, key)]);

// Two short lists: [title, [[status, meaning]]]
export const statusGuide = () => {
  const [placed, ...rest] = list({});
  return [
    ['Orders from the menu', [placed, [WAITING_STATUS.awaiting_confirmation.label, 'You ordered without an account. We call you or write on WhatsApp first, and start only after that.'], [WAITING_STATUS.waiting_for_approval.label, 'You asked for today. We check if we can make it in time.'],
      ...rest.map(([label, words]) => (label === 'Out for Delivery' ? [`${label}, or Ready for Pickup`, `${words} If you collect it: it is ready.`] : [label, words]))]],
    ['Custom cakes', list({ isCustomRequest: true })],
  ];
};

// When to expect our answer. Hours are only named when the owner has promised them in Settings.
export const answerWords = (settings) => {
  const within = Number(settings?.replyWithin);
  const from = /^\d\d:\d\d$/.test(settings?.replyFrom || '') ? settings.replyFrom : FACTS.replyFrom;
  return `We confirm orders from ${replyTimes(settings)}.${within > 0 ? ` In this time you hear from us within ${within} ${within === 1 ? 'hour' : 'hours'}.` : ''} What comes in at night we look at after ${clock(from)}.`;
};
