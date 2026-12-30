import { getTimeline, WAITING_STATUS } from '../../../customer-app/src/utils/timeline.js';
import { statusWords } from '../lib/tracking';

const ENDED = {
  cancelled: ['Cancelled', 'This order was cancelled.'],
  rejected: ['Not accepted', 'Sorry, we could not take this order. Please ask us on WhatsApp.'],
};
// While it waits for us, `answer` says when the bakery confirms orders
const OPEN = ['placed', 'pending', 'awaiting_confirmation', 'waiting_for_approval', 'pending_review'];

// The same stages as in the app, with the meaning of the present one
const Progress = ({ order, answer }) => {
  const status = order.status || 'placed';
  if (ENDED[status]) return <div className="ended"><h2>{ENDED[status][0]}</h2><p>{ENDED[status][1]}</p></div>;
  const steps = getTimeline(order).map((step) => ({ ...step, description: statusWords(order, step.key) }));
  const now = Math.max(0, steps.findIndex((step) => step.key === status));
  return (
    <ol className="progress">
      {steps.map((step, index) => {
        const { label, description } = index === now && !order.isCustomRequest && WAITING_STATUS[status] ? WAITING_STATUS[status] : step;
        return <li key={step.key} className={index < now ? 'past' : index === now ? 'now' : ''} aria-current={index === now ? 'step' : undefined}><b>{label}</b>{index === now && description && <span>{description}</span>}{index === now && answer && OPEN.includes(status) && <span>{answer}</span>}</li>;
      })}
    </ol>
  );
};
export default Progress;
