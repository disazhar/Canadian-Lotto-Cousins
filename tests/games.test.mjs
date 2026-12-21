import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOTAL, rank, unrank } from '../site/js/combinations.js';
import { GAMES, useGame } from '../site/js/game.js';
import { compare } from '../site/js/compare.js';
import { readLines, validLines } from '../site/js/gemini.js';
import { isTypical, lineKeys, randomLine } from '../site/js/shapes.js';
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
  const { logics } = compare(draws.slice(-150), '2027-01-02');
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

test('rare shapes are recognised and generated lines avoid them', async () => {
  const { SHAPES, chooseLine, isTypical, sumBounds } = await import('../site/js/shapes.js');
  useGame('lottomax');
  assert.deepEqual([sumBounds().lo, sumBounds().hi], [124, 247]);
  for (const line of [[1, 2, 3, 20, 30, 40, 50], [2, 4, 6, 8, 10, 12, 14], [1, 2, 20, 30, 40, 45, 50], [20, 22, 24, 26, 28, 30, 50]]) {
    assert.ok(!isTypical(line), line.join());
  }
  assert.ok(isTypical([3, 9, 17, 22, 31, 44, 52]));
  assert.ok(!isTypical([3, 9, 17, 22, 28, 30, 31]), 'birthday numbers only');
  assert.ok(SHAPES.length > 5);
  const order = Array.from({ length: 52 }, (_, i) => ((i * 17) % 52) + 1);
  const line = chooseLine(order);
  assert.ok(isTypical(line) && line.length === 7, line.join());
  assert.deepEqual(chooseLine(order), line);
  useGame('on49');
  assert.deepEqual([sumBounds().lo, sumBounds().hi], [96, 204]);
  assert.ok(isTypical(chooseLine(Array.from({ length: 49 }, (_, i) => ((i * 18) % 49) + 1))));
  const shapes = JSON.parse(await readFile(new URL('../site/data/shapes.json', import.meta.url), 'utf8'));
  assert.equal(shapes.on49.total, TOTAL);
  assert.equal(shapes.on49.counts.run3, 666974);
});

test('every line a logic gives is a valid typical line', async () => {
  const { isTypical } = await import('../site/js/shapes.js');
  for (const [id, file] of [['lottomax', 'draws.json'], ['on49', 'ontario49.json']]) {
    useGame(id);
    const draws = JSON.parse(await readFile(new URL(`../site/data/${file}`, import.meta.url), 'utf8'));
    const { logics } = compare(draws.slice(-150), '2027-01-02');
    for (const l of logics.filter((x) => x.id !== 'chance')) {
      assert.ok(isTypical(l.line), `${id} ${l.name} ${l.line.join(' ')}`);
      for (const h of l.history) assert.ok(isTypical(h.line), `${id} ${l.name} ${h.line.join(' ')}`);
    }
  }
});

test('a line that already won is skipped for the next draw only', async () => {
  const { avoiding, chooseLine, isTypical, lineKeys } = await import('../site/js/shapes.js');
  useGame('lottomax');
  const order = Array.from({ length: 52 }, (_, i) => ((i * 17) % 52) + 1);
  const best = chooseLine(order);
  assert.ok(isTypical(best));
  const other = avoiding(lineKeys([{ numbers: best }]), () => chooseLine(order));
  assert.notDeepEqual(other, best);
  assert.ok(isTypical(best), 'the exclusion ends with the call');
});

test('a random own line is valid, typical, new each time and skips the lines given', () => {
  for (const id of ['lottomax', 'on49']) {
    useGame(id);
    const first = randomLine(new Set());
    const skip = lineKeys([{ numbers: first }]);
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
      const line = randomLine(skip);
      assert.deepEqual(line, [...line].sort((a, b) => a - b));
      assert.equal(new Set(line).size, line.length);
      assert.ok(isTypical(line));
      assert.notDeepEqual(line, first);
      seen.add(line.join());
    }
    assert.ok(seen.size > 40);
  }
});
