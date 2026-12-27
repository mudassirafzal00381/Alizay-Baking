// What browsers are told about the website and the admin panel
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { contentPolicy } from '../../website/src/proxy.js';
import website from '../../website/next.config.mjs';

const admin = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map(({ key, value }) => [key, value]));
const rule = (policy, name) => policy.split('; ').find((part) => part.startsWith(`${name} `));

describe.each([['website', contentPolicy('N1', { dev: false })], ['admin panel', admin['Content-Security-Policy']]])('%s', (_name, policy) => {
  it('runs no foreign or written-in script and cannot be put into another page', () => {
    expect(rule(policy, 'script-src')).not.toMatch(/unsafe|\*|http/);
    for (const part of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"]) expect(policy.split('; ')).toContain(part);
    expect(rule(policy, 'connect-src')).not.toMatch(/ \*| https:( |$)/);
  });
});
it('gives every visit of the website its own number', () => expect(rule(contentPolicy('N1', { dev: false }), 'script-src')).toContain("'nonce-N1'"));
it('sends the other headers', async () => {
  vi.stubEnv('DATABASE', 'local');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const list = (await website('test').headers()).flatMap(({ headers }) => headers);
  const web = Object.fromEntries(list.map(({ key, value }) => [key, value]));
  for (const headers of [web, admin]) {
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=\d{8}/);
    expect(headers['Permissions-Policy']).toContain('camera=()');
  }
});
