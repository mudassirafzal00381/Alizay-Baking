// Reminds everyone that this is not the real bakery, like in the app and the admin panel
const TestBanner = ({ database = process.env.SHOP_DATABASE }) => (database === 'production' ? null : <p className="test-banner">Test database ({database})</p>);
export default TestBanner;
