import ContactList from '../../components/ContactList';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Delete account', path: '/delete-account', description: 'How to have your Alizay Baking account and details deleted.' });

const DeleteAccount = async () => (
  <>
    <Words title="Delete your account" parts={[
      ['How to ask', 'Write to us from the email address or mobile number of your account and say "Please delete my account". We ask one question to be sure that it is you, and tell you when it is done.'],
      ['What is deleted', ['Your login, name, email and mobile number', 'Your saved addresses and favourites', 'Your chat with us and the pictures you sent']],
      ['What stays', 'The bills of finished orders, as far as we need them for our accounts.'],
    ]} />
    <div className="band narrow"><h2>Write to us</h2><ContactList settings={(await getShop()).settings} /></div>
  </>
);
export default DeleteAccount;
