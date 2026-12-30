// The website's own address, for Google and for pictures in WhatsApp and Facebook
const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3200');
export const SITE_URL = host.replace(/\/+$/, '');

// Only where the owner has said yes (netlify.toml, or the settings of the host). Never the test
// database of this computer, and never an address that only this computer knows.
export const mayShow = ({ SHOP_DATABASE, SHOW_IN_GOOGLE } = process.env, site = SITE_URL) => SHOW_IN_GOOGLE === 'yes' && SHOP_DATABASE !== 'local' && !/\/\/localhost/.test(site);
export const IN_GOOGLE = mayShow({ SHOP_DATABASE: process.env.SHOP_DATABASE, SHOW_IN_GOOGLE: process.env.SHOW_IN_GOOGLE });

export const pageInfo = ({ title, description, path, image, index = true }) => ({
  title: path === '/' ? { absolute: `${title} | Alizay Baking` } : title, // the first page does not get the name from the layout
  description,
  alternates: { canonical: path },
  ...(index ? {} : { robots: { index: false, follow: false } }),
  openGraph: { title: `${title} | Alizay Baking`, description, url: path, siteName: 'Alizay Baking', locale: 'en_PK', type: 'website', images: [image || '/share.jpg'] },
  twitter: { card: 'summary_large_image', title: `${title} | Alizay Baking`, description, images: [image || '/share.jpg'] },
});
