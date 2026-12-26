import { Lock } from 'lucide-react';
import { useAccess } from '../context/access';

const OwnerOnly = ({ children }) => {
  const { isOwner } = useAccess();
  if (isOwner) return children;
  return (
    <div className="glass" style={{ padding: '3rem', textAlign: 'center', borderRadius: '12px' }}>
      <Lock size={36} color="var(--color-text-muted)" />
      <h1 style={{ fontSize: '1.5rem', marginTop: '1rem' }}>Owner access needed</h1>
      <p style={{ color: 'var(--color-text-muted)', marginTop: '0.5rem' }}>
        Your staff account cannot open this page. Please ask the owner.
      </p>
    </div>
  );
};

export default OwnerOnly;
