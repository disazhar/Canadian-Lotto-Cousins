import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FIRST_SCORED, SHOWN, findRules, rulesFor } from '../site/js/rules.js';
import { compare } from '../site/js/compare.js';

const draws = JSON.parse(await readFile(new URL('../site/data/draws.json', import.meta.url), 'utf8'));
const valid = (line) => line.length === 7 && new Set(line).size === 7 && line.every((n) => n >= 1 && n <= 52);

test('every rule turns a line into 7 different numbers', () => {
  for (const rule of rulesFor()) {
    for (const day of [1, 13, 26, 31]) assert.ok(valid(draws[0].numbers.map((n) => rule.map(n, day))), rule.name);
  }
});

test('rule lines are valid and distinct', () => {
  const { next, steps } = findRules(draws, '2027-01-01');
  assert.equal(steps.length, draws.length - FIRST_SCORED);
  for (const set of [next, ...steps.map((s) => s.lines)]) {
    assert.equal(set.length, SHOWN);
    assert.equal(new Set(set.map((r) => r.line.join())).size, SHOWN);
    for (const r of set) assert.ok(valid(r.line));
  }
});

test('past rule lines ignore that draw and later ones', () => {
  const at = 40;
  const changed = draws.map((d, i) => (i >= at ? { ...d, numbers: [1, 2, 3, 4, 5, 6, 7] } : d));
  const step = (list) => findRules(list, '2027-01-01').steps[at - FIRST_SCORED].lines;
  assert.deepEqual(step(changed), step(draws));
  assert.deepEqual(findRules(draws, draws[at].date).next, step(draws));
});

test('too little history gives no rules instead of failing', () => {
  assert.deepEqual(findRules(draws.slice(0, 12), '2027-01-01'), { steps: [], next: [] });
});

test('comparison picks the eligible logic with the best full record', () => {
  const { logics, top, scoredDraws } = compare(draws, '2027-01-01');
  assert.equal(scoredDraws, draws.length - FIRST_SCORED);
  assert.ok(logics.every((l) => valid(l.line) && l.history.length === scoredDraws));
  assert.equal(top.average, Math.max(...logics.filter((l) => l.eligible && l.history.length === scoredDraws).map((l) => l.average)));
});
