import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the login page has the two verses, each with Arabic, English and audio', async () => {
  const verses = JSON.parse(await readFile(new URL('../site/data/verses.json', import.meta.url), 'utf8'));
  assert.deepEqual(verses.map((v) => v.key), ['1:1', '65:3']);
  for (const v of verses) assert.ok(/[\u0600-\u06FF]/.test(v.arabic) && v.english && v.audio.startsWith('https://'), v.key);
});
