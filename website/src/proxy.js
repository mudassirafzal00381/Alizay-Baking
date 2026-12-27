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

export const proxy = (request) => {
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
