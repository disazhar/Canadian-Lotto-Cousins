import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explain, tiebreak, tiebreakOptions, working } from '../site/js/tiebreak.js';

const base = { pick: 7, pool: 52, score: (n) => (60 - n) / 60, valid: () => true };

test('numbers chosen by more cousins come first, then the logics fill the rest', () => {
  const lines = [
    { numbers: [1, 2, 3, 4, 5, 6, 7], weight: 1 },
    { numbers: [1, 2, 3, 10, 11, 12, 13], weight: 1 },
    { numbers: [1, 2, 20, 21, 22, 23, 24], weight: 1 },
  ];
  const result = tiebreak({ ...base, lines });
  assert.equal(result.people, 3);
  assert.deepEqual(result.line.slice(0, 3), [1, 2, 3]); // in all three, then in two
  assert.equal(result.parts.find((p) => p.number === 1).count, 3);
  assert.equal(result.parts.find((p) => p.number === 3).count, 2);
  assert.equal(result.line.length, 7);
  assert.ok(explain(result)[0].includes('all 3'));
});

test('votes count as extra cousins behind a line', () => {
  const lines = [
    { numbers: [1, 2, 3, 4, 5, 6, 7], weight: 3 },
    { numbers: [40, 41, 42, 43, 44, 45, 46], weight: 1 },
  ];
  assert.deepEqual(tiebreak({ ...base, lines }).line, [1, 2, 3, 4, 5, 6, 7]);
});

test('a line that fails the shape or past-winner check is adjusted but still led by shared numbers', () => {
  const lines = [
    { numbers: [1, 2, 3, 4, 5, 6, 7], weight: 1 },
    { numbers: [1, 2, 3, 4, 5, 6, 8], weight: 1 },
  ];
  const valid = (line) => line.join() !== '1,2,3,4,5,6,7' && line.join() !== '1,2,3,4,5,6,8' && !line.every((n, i) => i === 0 || n === line[i - 1] + 1);
  const result = tiebreak({ ...base, lines, valid });
  assert.ok(valid(result.line));
  assert.equal(result.adjusted, true);
  assert.ok([1, 2, 3, 4, 5, 6].filter((n) => result.line.includes(n)).length >= 5);
});

test('no line is returned when nothing passes the check', () => {
  assert.equal(tiebreak({ ...base, lines: [{ numbers: [1, 2, 3, 4, 5, 6, 7], weight: 1 }], valid: () => false }), null);
});

test('up to three different options are offered, each led by the shared numbers', () => {
  const lines = [
    { numbers: [1, 2, 3, 4, 5, 6, 7], weight: 1 },
    { numbers: [1, 2, 3, 10, 11, 12, 13], weight: 1 },
    { numbers: [1, 2, 20, 21, 22, 23, 24], weight: 1 },
  ];
  const options = tiebreakOptions({ ...base, lines, count: 3 });
  assert.equal(options.length, 3);
  for (const o of options) assert.ok(o.line.includes(1) && o.line.includes(2));
  assert.equal(new Set(options.map((o) => o.line.join())).size, 3);
  for (let i = 1; i < options.length; i++) assert.ok(options[i].line.filter((n) => options[0].line.includes(n)).length <= 5);
});

test('each number says who chose it and how it ranked among equals', () => {
  const lines = [
    { numbers: [1, 2, 3], weight: 1, names: ['Amina'] },
    { numbers: [1, 2, 4], weight: 1, names: ['Bilal'] },
    { numbers: [1, 5, 6], weight: 1, names: ['Chen'] },
  ];
  const [best] = tiebreakOptions({ lines, score: (n) => 1 / n, valid: () => true, pick: 3, pool: 10, count: 1 });
  const one = best.parts.find((p) => p.number === 1);
  assert.deepEqual(one.names.sort(), ['Amina', 'Bilal', 'Chen']);
  assert.match(explain(best)[0], /^1: chosen by all 3 cousins \(Amina, Bilal, Chen\)/);
  const two = best.parts.find((p) => p.number === 2);
  assert.equal(two.count, 2);
  assert.ok(best.left.every((p) => p.rank >= 1 && p.rank <= p.of));
});

test('the working shows how many combinations were tried and where the line ranked', () => {
  const lines = [{ numbers: [1, 2, 3, 4, 5, 6, 7], weight: 1, names: ['Amina'] }, { numbers: [1, 2, 3, 8, 9, 10, 11], weight: 1, names: ['Bilal'] }];
  const [best] = tiebreakOptions({ ...base, lines, count: 1 });
  const steps = working(best);
  assert.equal(steps.length, 5);
  assert.match(steps[1], /^2\. Every way of choosing a line from those 14 numbers was tried: 3,432 combinations\./);
  assert.equal(best.place, 1);
});
