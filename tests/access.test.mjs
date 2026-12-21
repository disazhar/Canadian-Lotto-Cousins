import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildAccess, hashPassword, isLocked, openKeys, roleFor, sealKeys } from '../site/js/access.js';

test('each password gives its own role and others are refused', async () => {
  const config = { salt: 's', iterations: 1000 };
  config.friend = await hashPassword('friend-pass', 's', 1000);
  config.admin = await hashPassword('admin-pass', 's', 1000);
  assert.ok(isLocked(config));
  assert.equal(await roleFor('friend-pass', config), 'friend');
  assert.equal(await roleFor('admin-pass', config), 'admin');
  assert.equal(await roleFor('wrong', config), null);
  assert.ok(!isLocked({}));
});

test('the login page has the two verses, each with Arabic, English and audio', async () => {
  const verses = JSON.parse(await readFile(new URL('../site/data/verses.json', import.meta.url), 'utf8'));
  assert.deepEqual(verses.map((v) => v.key), ['1:1', '65:3']);
  for (const v of verses) assert.ok(/[\u0600-\u06FF]/.test(v.arabic) && v.english && v.audio.startsWith('https://'), v.key);
});
test('sealed keys open only with the admin password and are not readable in the file', async () => {
  const vault = await sealKeys({ github: 'example-token', gemini: 'example-key' }, 'a long admin phrase', 1000);
  assert.ok(!JSON.stringify(vault).includes('example'));
  assert.deepEqual(await openKeys(vault, 'a long admin phrase'), { github: 'example-token', gemini: 'example-key' });
  await assert.rejects(openKeys(vault, 'friend-pass'));
});

test('changing passwords keeps what is not changed and re-seals the keys', async () => {
  const salt = '00112233445566778899aabbccddeeff';
  const keys = { github: 'example-token', gemini: 'example-key' };
  const config = { salt, iterations: 1000, friend: await hashPassword('old cousins', salt, 1000), admin: await hashPassword('old admin phrase', salt, 1000) };
  config.keys = await sealKeys(keys, 'old admin phrase', 1000);

  const cousins = await buildAccess(config, { friend: 'new cousins', keys, current: 'old admin phrase' });
  assert.equal(await roleFor('new cousins', cousins.next), 'friend');
  assert.equal(await roleFor('old admin phrase', cousins.next), 'admin');
  assert.deepEqual(await openKeys(cousins.next.keys, 'old admin phrase'), { ...keys, cousins: 'new cousins' });

  const admin = await buildAccess(config, { admin: 'a brand new admin phrase', keys });
  assert.equal(await roleFor('a brand new admin phrase', admin.next), 'admin');
  assert.equal(await roleFor('old cousins', admin.next), 'friend');
  assert.deepEqual(await openKeys(admin.next.keys, 'a brand new admin phrase'), keys);
  await assert.rejects(openKeys(admin.next.keys, 'old admin phrase'));

  assert.equal((await buildAccess(config, { admin: 'another admin phrase' })).droppedKeys, true);
  await assert.rejects(buildAccess(config, { friend: 'short' }), /8 or more/);
  await assert.rejects(buildAccess(config, { admin: 'short admin', keys }), /14 or more/);
  await assert.rejects(buildAccess(config, { friend: 'old admin phrase' }), /different/);
  await assert.rejects(buildAccess({}, { friend: 'only cousins' }), /Both passwords/);
});

test('keys already stored are merged with the ones on this device and sealed again', async () => {
  const salt = '00112233445566778899aabbccddeeff';
  const config = { salt, iterations: 1000, friend: await hashPassword('old cousins', salt, 1000), admin: await hashPassword('old admin phrase', salt, 1000) };
  config.keys = await sealKeys({ github: 'old-token', gemini: 'old-key' }, 'old admin phrase', 1000);
  const { next } = await buildAccess(config, { friend: 'new cousins', keys: { github: 'new-token' }, current: 'old admin phrase' });
  assert.deepEqual(await openKeys(next.keys, 'old admin phrase'), { github: 'new-token', gemini: 'old-key', cousins: 'new cousins' });
  const moved = await buildAccess(config, { admin: 'a brand new admin phrase', keys: { github: 'new-token' }, current: 'old admin phrase' });
  assert.deepEqual(await openKeys(moved.next.keys, 'a brand new admin phrase'), { github: 'new-token', gemini: 'old-key' });
});

