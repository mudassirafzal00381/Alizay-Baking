import { expect, it } from 'vitest';
import { findSecrets } from '../../tools/security/secrets.js';

it('finds secret keys, but not the public Firebase key', () => {
  // Put together here, so that this file is not a finding itself
  const examples = [['-----BEGIN PRIVATE', 'KEY-----'].join(' '), ['sk', 'live', 'a'.repeat(24)].join('_'), `ghp_${'a'.repeat(36)}`, `AKIA${'A'.repeat(16)}`, `GOCSPX-${'a'.repeat(28)}`];
  for (const example of examples) expect(findSecrets(`x = "${example}"`)).toHaveLength(1);
  expect(findSecrets(`apiKey: "AIza${'a'.repeat(35)}"`)).toEqual([]);
});
