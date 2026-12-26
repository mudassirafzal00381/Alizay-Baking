import AccountView from '../../components/AccountView';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Account', path: '/account', description: 'Log in with the same account as in the app.', index: false });

const Account = async ({ searchParams }) => {
  const next = String([(await searchParams).next].flat()[0] || '');
  // Only pages of this website: a link must not lead to another one after the login
  return <div className="band narrow"><AccountView next={['/checkout', '/custom-cake', '/account/orders', '/delete-account'].includes(next) ? next : ''} /></div>;
};
export default Account;
