import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword } from '../site/js/access.js';

test('the same password and salt give the same key, others differ', async () => {
  const a = await hashPassword('secret-1', 'salt', 1000);
  assert.equal(a, await hashPassword('secret-1', 'salt', 1000));
  assert.notEqual(a, await hashPassword('secret-2', 'salt', 1000));
  assert.notEqual(a, await hashPassword('secret-1', 'other', 1000));
  assert.match(a, /^[0-9a-f]{64}$/);
});
