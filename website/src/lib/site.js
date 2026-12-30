// The website's own address, for Google and for pictures in WhatsApp and Facebook
const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3200');
export const SITE_URL = host.replace(/\/+$/, '');

// Only the finished website with the real menu may appear in Google; tests and previews never
export const IN_GOOGLE = process.env.SHOP_DATABASE === 'production' && process.env.SHOW_IN_GOOGLE === 'yes';

export const pageInfo = ({ title, description, path, image, index = true }) => ({
  title,
  description,
  alternates: { canonical: path },
  ...(index ? {} : { robots: { index: false, follow: false } }),
  openGraph: { title: `${title} | Alizay Baking`, description, url: path, siteName: 'Alizay Baking', locale: 'en_PK', type: 'website', images: [image || '/share.jpg'] },
  twitter: { card: 'summary_large_image', title: `${title} | Alizay Baking`, description, images: [image || '/share.jpg'] },
});
