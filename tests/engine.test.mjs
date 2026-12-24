import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { rank, unrank, TOTAL } from '../site/js/combinations.js';
import { predict, replay, upcoming } from '../site/js/engine.js';
import { tests } from '../site/js/analysis.js';

const draws = JSON.parse(await readFile(new URL('../site/data/draws.json', import.meta.url), 'utf8'));

const valid = (line) =>
  line.length === 7 && new Set(line).size === 7 && line.every((n) => n >= 1 && n <= 52);

test('combination numbers convert both ways', () => {
  assert.equal(TOTAL, 133784560);
  assert.deepEqual(unrank(1), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(unrank(TOTAL), [46, 47, 48, 49, 50, 51, 52]);
  assert.equal(rank([1, 2, 3, 4, 5, 6, 8]), 2);
  for (const position of [2, 956, 2000034, 66892280, TOTAL - 1]) assert.equal(rank(unrank(position)), position);
  for (const { numbers } of draws) assert.deepEqual(unrank(rank(numbers)), numbers);
  assert.throws(() => unrank(0), RangeError);
});

test('prediction is valid and repeatable, even with no history', () => {
  for (const history of [[], draws.slice(0, 1), draws]) {
    const a = predict(history, '2027-01-01');
    assert.ok(valid(a.line));
    assert.deepEqual(predict(history, '2027-01-01').line, a.line);
  }
});

test('prediction ignores the draw itself and later draws', () => {
  const target = draws[40].date;
  const changed = draws.map((d) => (d.date >= target ? { ...d, numbers: [1, 2, 3, 4, 5, 6, 7] } : d));
  assert.deepEqual(predict(changed, target).line, predict(draws, target).line);
  assert.deepEqual(predict(draws, target).line, replay(draws).steps[40].line);
});

test('weights stay finite and above the floor', () => {
  const { weights, steps } = replay(draws);
  assert.equal(steps.length, draws.length);
  for (const w of Object.values(weights)) assert.ok(Number.isFinite(w) && w >= 0.1);
});

test('upcoming picks the next draw day and lists missing results', () => {
  const upTo = [{ date: '2026-12-15' }];
  assert.deepEqual(upcoming(upTo, '2026-12-18'), { date: '2026-12-18', missing: [] });
  assert.deepEqual(upcoming(upTo, '2026-12-19'), { date: '2026-12-22', missing: ['2026-12-18'] });
  const gap = [{ date: '2026-12-11' }, { date: '2026-12-18' }];
  assert.deepEqual(upcoming(gap, '2026-12-19'), { date: '2026-12-22', missing: ['2026-12-15'] });
});

test('pattern tests return probabilities', () => {
  const results = tests(draws);
  assert.equal(results.length, 6);
  for (const r of results) assert.ok(r.p >= 0 && r.p <= 1, r.name);
  assert.deepEqual(tests(draws.slice(0, 3)), []);
});

test('Toronto draw time is found in winter and summer, and the countdown splits into parts', async () => {
  const { torontoInstant, nextDraw, countdown } = await import('../site/js/engine.js');
  assert.equal(new Date(torontoInstant('2026-12-25')).toISOString(), '2026-12-26T03:30:00.000Z');
  assert.equal(new Date(torontoInstant('2026-07-03')).toISOString(), '2026-07-04T02:30:00.000Z');
  const after = nextDraw([2, 5], new Date('2026-12-26T04:00:00Z')); // Friday 11 p.m. Toronto: that draw is over
  assert.equal(after.date, '2026-12-29');
  assert.equal(nextDraw([2, 5], new Date('2026-12-24T07:07:00Z')).date, '2026-12-25');
  assert.deepEqual(countdown(((1 * 24 + 2) * 3600 + 3 * 60 + 4) * 1000), { days: 1, hours: 2, minutes: 3, seconds: 4 });
});
