import { useQuery } from '@tanstack/react-query';
import { collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { PLACES } from '../../customer-app/src/utils/places.js';
import { db } from '../firebase/config';
import { getVisitReport, VISIT_COLUMNS } from '../utils/metrics';
import { SOURCES } from '../utils/orderSource';

// Daily numbers without names, written by functions/visits.js
const fetchCounts = async (from, to) => {
  const snapshot = await getDocs(query(collection(db, 'visitCounts'), where(documentId(), '>=', from), where(documentId(), '<=', to)));
  return snapshot.docs.map((day) => day.data());
};

const cell = { padding: '8px 10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', whiteSpace: 'nowrap' };
const Table = ({ title, rows, nameOf }) => (
  <div style={{ overflowX: 'auto', marginTop: '1rem' }}>
    <table aria-label={title} style={{ width: '100%', borderCollapse: 'collapse', background: 'white', borderRadius: '10px', fontSize: '0.9rem' }}>
      <thead><tr><th scope="col" style={{ ...cell, textAlign: 'left' }}>{title}</th>{VISIT_COLUMNS.map(([key, label]) => <th key={key} scope="col" style={cell}>{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row.key}><th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{nameOf(row.key)}</th>{VISIT_COLUMNS.map(([key]) => <td key={key} style={cell}>{row[key] === null ? '–' : row[key].toLocaleString()}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

// From a visit to an order, for the period chosen above it
const VisitReport = ({ orders, from, to }) => {
  const { data: days = [], isLoading, isError } = useQuery({ queryKey: ['visit_counts', from, to], queryFn: () => fetchCounts(from, to) });
  if (isLoading) return <p>Loading the visits...</p>;
  if (isError) return <p role="alert" style={{ color: '#ef4444' }}>The visits could not be loaded.</p>;
  const { sources, places } = getVisitReport(orders, days, from, to);
  return (
    <div style={{ marginTop: '1.5rem' }}>
      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>From Visit to Order</h3>
      <Table title="Source" rows={sources} nameOf={(key) => `${SOURCES[key].emoji} ${SOURCES[key].label}`} />
      <Table title="Came From" rows={places} nameOf={(key) => PLACES[key]} />
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', marginTop: '0.75rem' }}>
        Visits are counted without names, once each time somebody opens the website or the app. Repeat: the customer had ordered before. Numbers help you compare; they are not exact.
      </p>
    </div>
  );
};
export default VisitReport;
