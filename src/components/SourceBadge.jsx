import { getSourceKey, sourceLabel, SOURCES } from '../utils/orderSource';

// Where an order came from: always an icon and a word, never only a colour
const SourceBadge = ({ order }) => {
  const { emoji, color, background } = SOURCES[getSourceKey(order)];
  return (
    <span className="badge" style={{ background, color, whiteSpace: 'nowrap', textTransform: 'none' }}>
      <span aria-hidden="true" style={{ marginRight: '4px' }}>{emoji}</span>{sourceLabel(order)}
    </span>
  );
};

export const NewBadge = () => (
  <span className="badge" style={{ background: '#dc2626', color: 'white', whiteSpace: 'nowrap' }}>New</span>
);

export default SourceBadge;
