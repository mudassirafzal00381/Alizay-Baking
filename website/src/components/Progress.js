import { getTimeline, WAITING_STATUS } from '../../../customer-app/src/utils/timeline.js';

const ENDED = {
  cancelled: ['Cancelled', 'This order was cancelled.'],
  rejected: ['Not accepted', 'Sorry, we could not take this order. Please ask us on WhatsApp.'],
};
// Texts that only fit the app
const HERE = { under_discussion: 'We are talking with you about the details', quote_sent: 'We have a price for you', confirmed: '' };

// The same stages as in the app
const Progress = ({ order }) => {
  const status = order.status || 'placed';
  if (ENDED[status]) return <div className="ended"><h2>{ENDED[status][0]}</h2><p>{ENDED[status][1]}</p></div>;
  const steps = getTimeline(order).map((step) => (order.isCustomRequest && step.key in HERE ? { ...step, description: HERE[step.key] } : step));
  const now = Math.max(0, steps.findIndex((step) => step.key === status));
  return (
    <ol className="progress">
      {steps.map((step, index) => {
        const { label, description } = index === now && !order.isCustomRequest && WAITING_STATUS[status] ? WAITING_STATUS[status] : step;
        return <li key={step.key} className={index < now ? 'past' : index === now ? 'now' : ''} aria-current={index === now ? 'step' : undefined}><b>{label}</b>{index === now && description && <span>{description}</span>}</li>;
      })}
    </ol>
  );
};
export default Progress;
