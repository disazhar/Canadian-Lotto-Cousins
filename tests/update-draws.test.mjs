import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMissing, merge, parseArchivePage, parseLines, parseResultsPage } from '../scripts/update-draws.mjs';

const draw = { date: '2026-12-15', numbers: [14, 33, 34, 35, 38, 47, 50], bonus: 7 };

test('parses pasted lines however they are separated', () => {
  assert.deepEqual(parseLines('7 6 5 4 3 2 1\n8,9,10,11,12,13,14; 15-16-17-18-19-20-21'), [
    [1, 2, 3, 4, 5, 6, 7],
    [8, 9, 10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19, 20, 21],
  ]);
  assert.throws(() => parseLines('1 2 3'), /exactly 7/);
  assert.throws(() => parseLines('1 2 3 4 5 6; 7 8 9 10 11 12 13 14'), /exactly 7/);
  assert.deepEqual(parseLines(';'), []);
  assert.throws(() => parseLines('$100,000 1 2 3 4 5 6 7'), /Only numbers/);
});

test('rejects bad rows', () => {
  const bad = [
    { ...draw, date: '2026-12-16' },
    { ...draw, date: '2026-02-30' },
    { ...draw, numbers: [1, 1, 2, 3, 4, 5, 6] },
    { ...draw, numbers: [1, 2, 3, 4, 5, 6, 53] },
    { ...draw, bonus: 14 },
    { ...draw, maxplus: [[1, 2, 3]] },
  ];
  for (const row of bad) assert.throws(() => merge([], [row]), Error, JSON.stringify(row));
});

test('adding twice does not duplicate', () => {
  const once = merge([], [draw]);
  assert.deepEqual(merge(once, [draw]), once);
});

test('extra lines can be added later, main numbers cannot silently change', () => {
  const once = merge([], [draw]);
  const withLines = merge(once, [{ date: draw.date, maxmillions: [[1, 2, 3, 4, 5, 6, 7]] }]);
  assert.deepEqual(withLines[0].numbers, draw.numbers);
  assert.equal(withLines[0].maxmillions.length, 1);
  assert.throws(() => merge(once, [{ ...draw, bonus: 8 }]), /already has different/);
  assert.equal(merge(once, [{ ...draw, bonus: 8 }], { replace: true })[0].bonus, 8);
});

test('rejects future dates and keeps earlier batches of extra lines', () => {
  assert.throws(() => merge([], [draw], { today: '2026-12-14' }), /future/);
  const first = merge([], [{ ...draw, maxplus: [[1, 2, 3, 4, 5, 6, 7]] }]);
  const second = merge(first, [{ date: draw.date, maxplus: [[8, 9, 10, 11, 12, 13, 14]] }]);
  assert.equal(second[0].maxplus.length, 2);
  assert.equal(merge(second, [{ date: draw.date, maxplus: [] }])[0].maxplus.length, 2);
  const replaced = merge(second, [{ date: draw.date, maxplus: [[8, 9, 10, 11, 12, 13, 14]] }], { replace: true });
  assert.equal(replaced[0].maxplus.length, 1);
});

test('reads rows from the results page and skips incomplete ones', () => {
  const cell = (n) => `<div class="x">${n}</div>`;
  const row = (date, values) => `<tr><td>${values.map(cell).join('')}</td><td><a href="/en/lottomax/${date}/">View</a></td></tr>`;
  const html = `<table>${row('2026-12-15', ['14', '33', '34', '35', '38', '47', '50', '07'])}${row('2026-12-11', ['11', '14'])}</table>${cell('12')}`;
  assert.deepEqual(parseResultsPage(html), [{ date: '2026-12-15', numbers: [14, 33, 34, 35, 38, 47, 50], bonus: 7 }]);
  const last = `<table>${row('2026-12-08', ['1', '2', '3', '4', '5', '6', '7', '8'])}</table>${cell('9')}`;
  assert.equal(parseResultsPage(last).length, 1);
});

const row = (date, nums) =>
  `<tr><td><a href="/numbers/x">${date}</a></td><td><ul class="balls">${nums.map((n, i) => `<li class="ball ${i === 7 ? 'bonus-ball' : 'ball'}">${n}</li>`).join('')}</ul></td></tr>`;

test('reads the archive page and adds only draws the main source lacks, when the shared ones agree', () => {
  const page = row('December 22 2026', [3, 8, 9, 15, 25, 31, 32, 13]) + row('December 18 2026', [3, 5, 8, 15, 31, 33, 35, 47]);
  const archive = parseArchivePage(page);
  assert.deepEqual(archive[0], { date: '2026-12-22', numbers: [3, 8, 9, 15, 25, 31, 32], bonus: 13 });
  const main = [
    { date: '2026-12-08', numbers: [2, 4, 13, 24, 25, 41, 42], bonus: 18 },
    { date: '2026-12-15', numbers: [14, 33, 34, 35, 38, 47, 50], bonus: 7 },
    { date: '2026-12-18', numbers: [3, 5, 8, 15, 31, 33, 35], bonus: 47 },
  ];
  assert.equal(addMissing(main, archive).length, 3); // too few shared draws to trust
  const shared = [...archive, ...main];
  assert.equal(addMissing(main, shared).length, 4);
  const wrong = [...archive, ...main.map((d, i) => (i ? d : { ...d, bonus: 1 }))];
  assert.equal(addMissing(main, wrong).length, 3); // a disagreement rejects the whole archive
});
