import { useShop } from '../services/shop';
import { customerLink, mayWrite, riderLink } from '../utils/whatsapp';

const linkStyle = { display: 'inline-block', padding: '6px 12px', borderRadius: '8px', background: '#ccfbf1', color: '#0f766e', fontWeight: 600, fontSize: '0.85rem', textDecoration: 'none' };

// Opens WhatsApp with a ready message. Nothing is sent before somebody presses Send there.
const OrderContact = ({ order }) => {
  const customer = customerLink(order, useShop().data);
  const rider = riderLink(order);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
      {customer && <a href={customer} target="_blank" rel="noopener noreferrer" style={linkStyle}>💬 Message to customer</a>}
      {rider && <a href={rider} target="_blank" rel="noopener noreferrer" style={linkStyle}>🚚 Send to rider</a>}
      {!mayWrite(order) && <span style={{ fontSize: '0.8rem', color: '#64748b' }}>This customer did not ask for WhatsApp messages. Please call instead.</span>}
    </div>
  );
};
export default OrderContact;
