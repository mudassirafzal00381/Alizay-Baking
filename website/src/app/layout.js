import { Lilita_One, Mulish, Pacifico } from 'next/font/google';
import './globals.css';
import Campaign from '../components/Campaign';
import CountStep from '../components/CountStep';
import Footer from '../components/Footer';
import Header from '../components/Header';
import TestBanner from '../components/TestBanner';
import { whatsappLink } from '../lib/contact';
import { getShop, hasOffers } from '../lib/shop';
import { IN_GOOGLE, SITE_URL } from '../lib/site';

const title = Lilita_One({ subsets: ['latin'], weight: '400', variable: '--title' });
const icing = Pacifico({ subsets: ['latin'], weight: '400', variable: '--icing', preload: false });
const text = Mulish({ subsets: ['latin'], variable: '--text' });

export const dynamic = 'force-dynamic'; // prices and stock are read when the page is opened
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Alizay Baking: home bakery in Muzaffargarh', template: '%s | Alizay Baking' },
  description: 'Order cakes, cupcakes, cookies and custom cakes online. Home delivery or pickup, pay in cash.',
  applicationName: 'Alizay Baking',
  openGraph: { siteName: 'Alizay Baking', locale: 'en_PK', type: 'website', images: ['/share.jpg'] },
  robots: IN_GOOGLE ? { index: true, follow: true, 'max-image-preview': 'large' } : { index: false, follow: false },
  ...(process.env.GOOGLE_VERIFICATION ? { verification: { google: process.env.GOOGLE_VERIFICATION } } : {}),
  formatDetection: { telephone: false },
  // Not visible. tools/launch/check-live.js reads it, so that the real website never uses the test database unnoticed
  other: { 'shop-database': process.env.SHOP_DATABASE || 'unknown' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffc2d4' };

const RootLayout = async ({ children }) => {
  const shop = await getShop();
  const { settings } = shop;
  const offers = hasOffers(shop); // without one, Offers is not in the menus
  return (
    <html lang="en-PK" className={`${title.variable} ${text.variable} ${icing.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to the page</a>
        <TestBanner />
        <Header offers={offers} works={shop.works.length > 0} whatsapp={whatsappLink(settings, 'Assalam o Alaikum, I have a question.')} />
        <main id="main">{children}</main>
        <Footer settings={settings} offers={offers} works={shop.works.length > 0} />
        <Campaign />
        <CountStep step="visit" />
      </body>
    </html>
  );
};
export default RootLayout;
