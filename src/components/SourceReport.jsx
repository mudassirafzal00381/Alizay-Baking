import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { todayString } from '../utils/format';
import { getSourceReport } from '../utils/metrics';
import { SOURCES } from '../utils/orderSource';
import VisitReport from './VisitReport';

const PERIODS = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['custom', 'Choose dates']];
const MEASURES = [['orders', 'Orders'], ['sales', 'Sales (PKR)'], ['cancelled', 'Cancelled'], ['average', 'Average order (PKR)']];
const selectStyle = { padding: '0.5rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', background: 'white', fontFamily: 'Outfit' };
const daysAgo = (days) => { const now = new Date(); return todayString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)); };

// Which orders came from the website, the app, WhatsApp... in a chosen period
const SourceReport = ({ orders }) => {
  const [period, setPeriod] = useState('7');
  const [measure, setMeasure] = useState('orders');
  const [dates, setDates] = useState({ from: daysAgo(29), to: todayString() });
  const range = period === 'custom' ? dates : { from: daysAgo(Number(period) - 1), to: todayString() };
  const { sources, total } = getSourceReport(orders, range.from, range.to);

  return (
    <section className="glass" aria-label="Orders by source" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Orders by Source</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <select aria-label="Period" style={selectStyle} value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {period === 'custom' && <>
            <input type="date" aria-label="From" style={selectStyle} value={dates.from} max={dates.to} onChange={(e) => setDates({ ...dates, from: e.target.value })} />
            <input type="date" aria-label="To" style={selectStyle} value={dates.to} min={dates.from} onChange={(e) => setDates({ ...dates, to: e.target.value })} />
          </>}
        </div>
      </div>
      {total.orders === 0 ? <p style={{ color: 'var(--color-text-muted)' }}>No orders in this period.</p> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
          {[...sources, total].map(({ key, orders: count, sales, cancelled, average }) => (
            <div key={key} data-testid={`source-${key}`} style={{ background: 'white', borderRadius: '10px', padding: '1rem', borderTop: `4px solid ${SOURCES[key]?.color || 'var(--color-primary)'}` }}>
              <div style={{ fontWeight: '600', color: SOURCES[key]?.color }}>{SOURCES[key] ? `${SOURCES[key].emoji} ${SOURCES[key].label}` : 'All sources'}</div>
              <div style={{ fontSize: '1.4rem', fontWeight: '700' }}>{count} {count === 1 ? 'order' : 'orders'}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                <div>Sales: PKR {sales.toLocaleString()}</div>
                <div>Average order: PKR {average.toLocaleString()}</div>
                <div>Cancelled: {cancelled}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '1.25rem 0 0.5rem' }}>
          <select aria-label="Show in the chart" style={selectStyle} value={measure} onChange={(e) => setMeasure(e.target.value)}>
            {MEASURES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 200 }}>
            <BarChart data={sources.map(source => ({ ...source, name: SOURCES[source.key].label }))} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.08)" />
              <XAxis dataKey="name" stroke="var(--color-text-muted)" fontSize={12} tickLine={false} />
              <YAxis stroke="var(--color-text-muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} contentStyle={{ fontFamily: 'Outfit', borderRadius: '8px' }} />
              <Bar dataKey={measure} name={MEASURES.find(([value]) => value === measure)[1]} radius={[4, 4, 0, 0]} maxBarSize={56}>
                {sources.map(({ key }) => <Cell key={key} fill={SOURCES[key].color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </>}
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', marginTop: '0.75rem' }}>
        Sales count delivered orders, like Total Revenue. Cancelled includes rejected orders; they are left out of the average.
      </p>
      <VisitReport orders={orders} from={range.from} to={range.to} />
    </section>
  );
};

export default SourceReport;
