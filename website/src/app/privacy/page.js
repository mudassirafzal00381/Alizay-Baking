import ContactList from '../../components/ContactList';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Privacy', path: '/privacy', description: 'Which details we keep, why, and how to have them deleted.' });

const Privacy = async () => (
  <>
    <Words title="Privacy" updated="26 December 2026" parts={[
      ['What we keep', ['Your name, mobile number and, for delivery, your address', 'Your email, if you have an account', 'What you ordered, with your message, notes and the picture you sent', 'The advert or post that brought you here, if the link says so']],
      ['Why', 'To bake and deliver your order, to answer you, and to see which orders came from the website or the app. Order numbers and the code by SMS protect you from orders in your name.'],
      ['Where', 'In Firebase, a service of Google. Google also sends the SMS code and helps us to keep robots away. Our bakery team sees your orders. We do not sell your details or give them to advertisers.'],
      ['On your phone or computer', 'This website keeps your cart, your last order and your login in your browser. There are no advertising cookies.'],
      ['Your rights', 'You can see and change your details under "Account". You can ask us for a copy, or ask us to delete them: see "Delete account". We may have to keep the bill of an order for our accounts.'],
    ]} />
    <div className="band narrow"><h2>Ask us about privacy</h2><ContactList settings={(await getShop()).settings} /></div>
  </>
);
export default Privacy;
