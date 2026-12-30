// Reminds the developer that this is the test database on this computer.
// Not on the online sample (staging): the owner asked for it without this line on 28 Dec 2026.
const TestBanner = ({ database = process.env.SHOP_DATABASE }) => (database !== 'local' ? null : (
  <aside className="test-banner" aria-label="Test">Test database ({database})</aside>
));
export default TestBanner;
