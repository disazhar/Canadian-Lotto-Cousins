import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hashPassword, isLocked, openKeys, roleFor, sealKeys } from '../site/js/access.js';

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
