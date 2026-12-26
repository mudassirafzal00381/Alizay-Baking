import { database } from '../firebase/config';

// Reminds everyone that this is not the real bakery
const TestBanner = () => (database === 'production' ? null : (
  <div style={{ position: 'fixed', bottom: 8, left: 8, zIndex: 9999, pointerEvents: 'none', padding: '4px 10px', borderRadius: 6, background: '#7a4b00', color: '#fff', fontSize: 12, fontWeight: 600 }}>
    Test database ({database})
  </div>
));

export default TestBanner;
