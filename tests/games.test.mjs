import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOTAL, rank, unrank } from '../site/js/combinations.js';
import { GAMES, useGame } from '../site/js/game.js';
import { compare } from '../site/js/compare.js';
import { readLines, validLines } from '../site/js/gemini.js';
import { merge, parseResultsPage } from '../scripts/update-draws.mjs';

after(() => useGame('lottomax'));

test('Ontario 49 has its own size, days, results and lines', async () => {
  useGame('on49');
  assert.equal(TOTAL, 13983816);
  assert.deepEqual(unrank(TOTAL), [44, 45, 46, 47, 48, 49]);
  assert.equal(rank([1, 2, 3, 4, 5, 6]), 1);
  const draw = { date: '2026-12-19', numbers: [1, 2, 3, 4, 5, 6], bonus: 7 };
  assert.equal(merge([], [draw], { today: '2026-12-20' }).length, 1);
  assert.throws(() => merge([], [{ ...draw, date: '2026-12-18' }], { today: '2026-12-20' }), /Wednesday or Saturday/);
  assert.throws(() => merge([], [{ ...draw, numbers: [1, 2, 3, 4, 5, 50] }], { today: '2026-12-20' }));
  const html = '<tr><div>01</div><div>02</div><div>03</div><div>04</div><div>05</div><div>06</div><div>07</div><a href="/en/ontario49/2026-12-19/">';
  assert.equal(parseResultsPage(html)[0].bonus, 7);

  const draws = JSON.parse(await readFile(new URL('../site/data/ontario49.json', import.meta.url), 'utf8'));
  const { logics } = compare(draws, '2027-01-02');
  assert.ok(!logics.some((l) => l.id === 'extras'));
  for (const l of logics) assert.ok(l.line.length === 6 && new Set(l.line).size === 6 && l.line.every((n) => n >= 1 && n <= 49), l.name);
});

test('the built strategy only uses earlier draws', async () => {
  useGame('lottomax');
  const draws = JSON.parse(await readFile(new URL('../site/data/draws.json', import.meta.url), 'utf8'));
  const at = draws[40].date;
  const changed = draws.map((d) => (d.date >= at ? { ...d, numbers: [1, 2, 3, 4, 5, 6, 7] } : d));
  const past = (list) => compare(list, '2027-01-01').logics.find((l) => l.id === 'built').history.find((h) => h.draw.date === at);
  assert.deepEqual(past(changed).line, past(draws).line);
});

test('screenshot lines are validated', async () => {
  const size = GAMES.lottomax;
  assert.deepEqual(validLines([[7, 6, 5, 4, 3, 2, 1], [1, 2, 3], [1, 1, 2, 3, 4, 5, 6]], 52, 7), {
    lines: [[1, 2, 3, 4, 5, 6, 7]],
    rejected: 2,
  });
  const reply = { status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"lines":[[1,2,3,4,5,6,7]]}' }] } }] }) };
  const result = await readLines('k', { type: 'image/png', data: 'x' }, size, async () => reply);
  assert.equal(result.lines.length, 1);
  await assert.rejects(readLines('k', { type: 'image/png', data: 'x' }, size, async () => ({ status: 403, ok: false })), /Gemini key/);
});

test('a method with no data picks nothing and is not listed', async () => {
  useGame('lottomax');
  const draws = JSON.parse(await readFile(new URL('../site/data/draws.json', import.meta.url), 'utf8'));
  const bare = draws.map(({ date, numbers, bonus }) => ({ date, numbers, bonus }));
  const { logics } = compare(bare, '2027-01-01');
  assert.ok(!logics.some((l) => l.id === 'extras'));
  assert.ok(!logics.find((l) => l.id === 'built').detail.includes('MaxMillions'));
});
