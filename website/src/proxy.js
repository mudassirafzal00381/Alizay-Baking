import { NextResponse } from 'next/server';

// Which programs, pictures and servers a page may use. Even when somebody manages to write a
// script into a page, the browser refuses it: it does not have the secret number of this visit.
const local = process.env.SHOP_DATABASE === 'local';
export const contentPolicy = (nonce, { dev = process.env.NODE_ENV === 'development' } = {}) => [
  "default-src 'self'",
  `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'", // colours and sizes written in the page itself
  "img-src 'self' data: blob: https://www.gstatic.com",
  "font-src 'self'",
  // Firebase, and Google's robot check before an SMS
  `connect-src 'self' https://*.googleapis.com https://*.cloudfunctions.net https://www.google.com/recaptcha/${local ? ' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*' : ''}`,
  "frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/ https://*.firebaseapp.com",
  "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

// One product, two addresses: the old one with --id is sent on (src/app/moved-product)
const OLD_PRODUCT = /^\/product\/([^/]*--[^/]+)$/;
// With an own domain the free address (name.netlify.app) leads to it, so that Google knows one website.
// Previews (deploy-preview-1--name.netlify.app) stay where they are.
export const ownAddress = (host, path, { site = process.env.SITE_URL || '', free = process.env.FREE_HOST || '' } = {}) => (free && host === free && site && new URL(site).host !== free ? `${site.replace(/\/+$/, '')}${path}` : '');

export const proxy = (request) => {
  const { pathname, search } = request.nextUrl;
  const own = ownAddress(request.headers.get('host'), `${pathname}${search}`);
  if (own) return NextResponse.redirect(own, 301);
  const old = OLD_PRODUCT.exec(pathname);
  if (old) return NextResponse.rewrite(new URL(`/moved-product/${old[1]}${search}`, request.url));
  const nonce = btoa(crypto.randomUUID());
  const policy = contentPolicy(nonce);
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy); // Next.js reads the number from here
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
};
export const config = {
  matcher: [{ source: '/((?!_next/static|_next/image|photo/|favicon.ico).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }] }],
};
