import ContactList from '../../components/ContactList';
import DeleteAccountForm from '../../components/DeleteAccountForm';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Delete account', path: '/delete-account', description: 'Delete your Alizay Baking account and your details, here or in the app.' });

const DeleteAccount = async () => (
  <>
    <Words title="Delete your account" parts={[
      ['How it works', 'You can delete your account yourself: here, or in our app under "Account", "Delete My Account". It is the same account in both. It is deleted at once.'],
      ['What is deleted', ['Your login, name, email and mobile number', 'Your saved addresses and favourites', 'Your chat with us and the pictures you sent', 'Your reviews and custom cake requests']],
      ['What stays', 'The bills of your orders, without your name, mobile number, email or address. The tax laws of Pakistan ask us to keep them for six years. An order that is still open keeps your details until it is finished. Safety copies of our database are deleted by themselves after 14 weeks at the latest.'],
    ]} />
    <div className="band narrow"><DeleteAccountForm /></div>
    <div className="band narrow"><h2>Something does not work?</h2><p>Write to us from the email address or mobile number of your account and we will help you.</p><ContactList settings={(await getShop()).settings} /></div>
  </>
);
export default DeleteAccount;
