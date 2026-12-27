import { Mulish, Yeseva_One } from 'next/font/google';
import './globals.css';
import BottomBar from '../components/BottomBar';
import Campaign from '../components/Campaign';
import CountStep from '../components/CountStep';
import Footer from '../components/Footer';
import Header from '../components/Header';
import TestBanner from '../components/TestBanner';
import { whatsappLink } from '../lib/contact';
import { getShop } from '../lib/shop';
import { IN_GOOGLE, SITE_URL } from '../lib/site';

const title = Yeseva_One({ subsets: ['latin'], weight: '400', variable: '--title' });
const text = Mulish({ subsets: ['latin'], variable: '--text' });

export const dynamic = 'force-dynamic'; // prices and stock are read when the page is opened
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Alizay Baking: cakes and custom orders', template: '%s | Alizay Baking' },
  description: 'Order cakes, cupcakes, cookies and custom cakes online. Home delivery or pickup, pay in cash.',
  applicationName: 'Alizay Baking',
  openGraph: { siteName: 'Alizay Baking', locale: 'en_PK', type: 'website', images: ['/share.jpg'] },
  robots: IN_GOOGLE ? {} : { index: false, follow: false },
  formatDetection: { telephone: false },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#8c3553' };

const RootLayout = async ({ children }) => {
  const { settings } = await getShop();
  return (
    <html lang="en-PK" className={`${title.variable} ${text.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to the page</a>
        <TestBanner />
        <Header />
        <main id="main">{children}</main>
        <Footer settings={settings} />
        <BottomBar whatsapp={whatsappLink(settings, 'Assalam o Alaikum, I have a question about an order.')} />
        <Campaign />
        <CountStep step="visit" />
      </body>
    </html>
  );
};
export default RootLayout;
