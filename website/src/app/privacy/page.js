import { POLICY_DATE } from '../../../../customer-app/src/utils/shopFacts.js';
import ContactList from '../../components/ContactList';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Privacy', path: '/privacy', description: 'Which details we keep, why, and how to have them deleted.' });

const Privacy = async () => (
  <>
    <Words title="Privacy" from={POLICY_DATE} parts={[
      ['What we keep', ['Your name, mobile number and, for delivery, your address, landmark and the place on the map if you give it', 'Your email, if you have an account', 'What you ordered, with your message, notes and the picture you sent', 'What you paid: the amount, the way and the transaction ID, never a card number, OTP or PIN', 'Your reviews, and your messages in the chat of our app', 'The advert or post that brought you here, if the link says so']],
      ['Why', 'To bake and deliver your order, to answer you, and to see which orders came from the website or the app. When you order without a login we call you or write on WhatsApp, so that nobody orders in your name.'],
      ['Where', 'In Firebase, a service of Google. Google also sends the code by SMS when you delete your details as a guest. Against robots we count for one day how many orders come from a mobile number, and for one hour from an internet address, only as a fingerprint. Our bakery team sees your orders. We do not sell your details or give them to advertisers.'],
      ['On your phone or computer', 'This website keeps your cart, your last order and your login in your browser. There are no advertising cookies.'],
      ['Counting visits', 'We count how often the website is opened, how often a product, the cart and the checkout are looked at, and which kind of link brought the visitor, for example Instagram. These are only numbers per day, without your name, number, address or device. If your browser asks not to be followed, you are not counted.'],
      ['Contact form', 'The form on our Contact page opens WhatsApp or your email program with your message. This website does not save it. We have it only when you send it there.'],
      ['WhatsApp', 'We write to you about an order on WhatsApp only if you tick or choose it at the checkout or write to us there first, and send offers only if you switch them on under "Account". You can switch offers off again there, or simply tell us to stop.'],
      ['Your rights', 'You can see and change your details under "Account". You can ask us for a copy.'],
      ['Deleting your account', 'You can delete your account yourself, on the page "Delete account" or in the app. This removes your login, name, email, mobile number, addresses, favourites, chat, pictures, reviews and custom cake requests. We keep the bills of your orders, with what was paid for them, for six years, because the tax laws of Pakistan ask for it, but without your name, mobile number, email and address. An order that is still open keeps your details until it is finished. Safety copies of our database are deleted by themselves after 14 weeks at the latest.'],
      ['In our app', 'If you allow notifications, we save an address of your phone (a push token) to tell you about your order. Offers are sent only if you switch them on, and you can switch them off again. When the app has an error, it sends us the kind of error, the place in the app, the phone system and the app version, and nothing about you.'],
    ]} />
    <div className="band narrow"><h2>Ask us about privacy</h2><ContactList settings={(await getShop()).settings} /></div>
  </>
);
export default Privacy;
