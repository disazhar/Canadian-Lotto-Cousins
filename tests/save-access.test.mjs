import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITERATIONS, hashPassword, sealKeys } from '../site/js/access.js';
import { applyChange, checkAccess } from '../scripts/save-access.mjs';

const salt = '00112233445566778899aabbccddeeff';
const good = async () => ({
  salt,
  iterations: ITERATIONS,
  friend: await hashPassword('cousins password', salt, 1000),
  admin: await hashPassword('admin password long', salt, 1000),
  keys: await sealKeys({ github: 'example' }, 'admin password long', ITERATIONS),
});

test('a well-formed access file is accepted and written tidily', async () => {
  const text = checkAccess(JSON.stringify(await good()));
  assert.ok(text.endsWith('}\n'));
  const { keys, ...plain } = await good();
  assert.ok(checkAccess(JSON.stringify(plain)));
});

test('anything else is refused', async () => {
  const access = await good();
  const refused = [
    'not json',
    '[]',
    JSON.stringify({ ...access, extra: 1 }),
    JSON.stringify({ ...access, salt: 'short' }),
    JSON.stringify({ ...access, iterations: 1 }),
    JSON.stringify({ ...access, admin: access.friend }),
    JSON.stringify({ ...access, friend: 'a'.repeat(64).toUpperCase() }),
    JSON.stringify({ ...access, keys: { ...access.keys, extra: 1 } }),
    JSON.stringify({ ...access, keys: { ...access.keys, data: 'zz' } }),
    '',
  ];
  for (const text of refused) assert.throws(() => checkAccess(text), Error, text.slice(0, 40));
});

test('a change is merged into the stored file, so older page copies cannot undo earlier changes', async () => {
  const stored = await good();
  const newFriend = 'c'.repeat(64);
  const merged = JSON.parse(applyChange(JSON.stringify(stored), JSON.stringify({ salt, friend: newFriend, keys: null })));
  assert.equal(merged.friend, newFriend);
  assert.equal(merged.admin, stored.admin);
  assert.equal(merged.keys, undefined);
  const kept = JSON.parse(applyChange(JSON.stringify(stored), JSON.stringify({ salt, friend: newFriend, keys: stored.keys })));
  assert.deepEqual(kept.keys, stored.keys);
  // a second change made from an old copy only touches its own field
  const second = JSON.parse(applyChange(JSON.stringify(merged), JSON.stringify({ salt, admin: 'd'.repeat(64), keys: null })));
  assert.equal(second.friend, newFriend);
  assert.equal(second.admin, 'd'.repeat(64));
});

test('a change is refused when it does not fit the stored file', async () => {
  const stored = JSON.stringify(await good());
  const other = '11223344556677889900aabbccddeeff';
  assert.throws(() => applyChange(stored, JSON.stringify({ salt: other, friend: 'c'.repeat(64) })), /replaced/);
  assert.throws(() => applyChange(stored, 'nope'), /JSON/);
  assert.throws(() => applyChange(stored, JSON.stringify({ salt, admin: 'zz' })), /bad salt/);
  assert.throws(() => applyChange(stored, JSON.stringify({ salt, admin: (JSON.parse(stored)).friend })), /different/);
  assert.throws(() => applyChange(stored, JSON.stringify({ salt, extra: 1 })), /unexpected/);
  assert.throws(() => applyChange('{}', JSON.stringify({ salt, friend: 'c'.repeat(64) })), /bad salt/, 'the first time both passwords are needed');
  const first = JSON.parse(applyChange('{}', JSON.stringify({ salt, friend: 'c'.repeat(64), admin: 'd'.repeat(64) })));
  assert.equal(first.iterations, ITERATIONS);
});

