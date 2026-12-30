import { DELIVERY_CHARGES } from '../../customer-app/src/constants/orderConstants.js';
import { MAX_DAYS, MAX_LEAD, USUAL } from '../../customer-app/src/utils/delivery.js';
import Rows from './Rows';
import { inputStyle, labelStyle, rowStyle } from './rowStyles';

const NUMBERS = [
  ['defaultLeadHours', 'Preparation Time of Products (hours)', USUAL.lead, 0, MAX_LEAD],
  ['weddingLeadHours', 'Preparation Time of Wedding Cakes (hours)', USUAL.weddingLead, 0, MAX_LEAD],
  ['customLeadHours', 'Preparation Time of Custom Cakes (hours)', USUAL.customLead, USUAL.customLead, MAX_LEAD],
  ['orderDays', 'Normal Orders: Days Ahead', USUAL.orderDays, 1, MAX_DAYS],
  ['eventDays', 'Custom, Wedding and Event Cakes: Days Ahead', USUAL.eventDays, 1, MAX_DAYS],
  ['maxOrdersPerDay', 'Most Orders per Day', 'no limit', 0, 1000],
];

// Areas with their own fee, time slots with a limit, closed days, and how early and how far ahead customers can order
const DeliverySettings = ({ settings, setSettings }) => (
  <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
    <Rows
      title="Delivery Areas and Charges" addLabel="Add Area" rows={settings.deliveryZones} empty={{ name: '', fee: '', freeAbove: '' }}
      hint="Customers choose one of these areas and pay its charges. Without a list, the one charge below counts everywhere."
      fields={[['name', 'Area', 'text', 'e.g. Saddar'], ['fee', 'Charges (PKR)', 'number', 'e.g. 300'], ['freeAbove', 'Free From (PKR)', 'number', 'Empty: never free']]}
      onChange={(deliveryZones) => setSettings({ ...settings, deliveryZones })}
    />
    {settings.deliveryZones.length === 0 && (
      <div style={{ ...rowStyle, marginBottom: '1.75rem' }}>
        {[['deliveryFee', 'Delivery Charge (PKR)', DELIVERY_CHARGES.base], ['deliveryFreeAbove', 'Free Delivery From (PKR)', DELIVERY_CHARGES.freeAbove || 'never free']].map(([key, label, usual]) => (
          <label key={key} style={labelStyle}>{label}
            <input type="number" min={0} className="glass" style={inputStyle} value={settings[key] ?? ''} placeholder={`Empty: ${usual}`} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
          </label>
        ))}
      </div>
    )}
    <Rows
      title="Time Slots" addLabel="Add Slot" rows={settings.deliverySlots} empty={{ from: '', to: '', limit: '' }}
      hint="Customers choose one of these times for delivery and pickup. A slot closes by itself when it has the most orders for a day. Without a list, customers type a time."
      fields={[['from', 'From', 'time'], ['to', 'To', 'time'], ['limit', 'Most Orders', 'number', 'Empty: no limit']]}
      onChange={(deliverySlots) => setSettings({ ...settings, deliverySlots })}
    />
    <Rows
      title="Closed Days" addLabel="Add Closed Day" rows={settings.closedDates} empty={{ date: '', reason: '' }}
      hint="Customers cannot choose these days. They see the reason."
      fields={[['date', 'Date', 'date'], ['reason', 'Reason', 'text', 'e.g. Eid']]}
      onChange={(closedDates) => setSettings({ ...settings, closedDates })}
    />
    <h3 style={{ margin: '0 0 0.75rem' }}>When Customers Can Order</h3>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'end' }}>
      {NUMBERS.map(([key, label, usual, min, max]) => (
        <label key={key} style={labelStyle}>{label}
          <input type="number" min={min} max={max} className="glass" style={inputStyle} value={settings[key] ?? ''} placeholder={`Empty: ${usual}`} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
        </label>
      ))}
    </div>
    <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>The slowest item in the cart decides the preparation time. A product can have its own time on the Products page. A cake with an occasion counts as an event cake. Cancelled orders do not count for the most orders per day.</p>
  </div>
);
export default DeliverySettings;
