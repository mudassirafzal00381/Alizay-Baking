import { IN_GOOGLE, SITE_URL } from '../lib/site';

const robots = () => (IN_GOOGLE
  ? { rules: { userAgent: '*', allow: '/', disallow: ['/cart', '/checkout', '/account', '/order-confirmation'] }, sitemap: `${SITE_URL}/sitemap.xml` }
  : { rules: { userAgent: '*', disallow: '/' } });
export default robots;
