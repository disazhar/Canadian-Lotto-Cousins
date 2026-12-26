import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA_PRIZES, cashOf, prizeFor, tiersFor } from '../site/js/prizes.js';

const LM = [3, 8, 9, 15, 25, 31, 32]; // winning numbers, bonus 13
const id = (game, line, win, bonus) => prizeFor(game, line, win, bonus).id;

test('Lotto Max: each match count and the bonus land in OLG\'s category', () => {
  assert.equal(id('lottomax', [3, 8, 9, 15, 25, 31, 32], LM, 13), '7');
  assert.equal(id('lottomax', [3, 8, 9, 15, 25, 31, 13], LM, 13), '6b');
  assert.equal(id('lottomax', [3, 8, 9, 15, 25, 31, 40], LM, 13), '6');
  assert.equal(id('lottomax', [3, 8, 9, 15, 25, 13, 40], LM, 13), '5b');
  assert.equal(id('lottomax', [3, 8, 9, 15, 25, 41, 40], LM, 13), '5');
  assert.equal(id('lottomax', [3, 8, 9, 15, 13, 41, 40], LM, 13), '4b');
  assert.equal(id('lottomax', [3, 8, 9, 15, 42, 41, 40], LM, 13), '4');
  assert.equal(id('lottomax', [3, 8, 9, 13, 42, 41, 40], LM, 13), '3b');
  assert.equal(id('lottomax', [3, 8, 9, 14, 42, 41, 40], LM, 13), '3');
  assert.equal(id('lottomax', [3, 8, 10, 14, 42, 41, 40], LM, 13), 'none');
  assert.equal(cashOf(prizeFor('lottomax', [3, 8, 9, 15, 42, 41, 40], LM, 13)), 20);
  assert.equal(cashOf(prizeFor('lottomax', [3, 8, 9, 15, 25, 41, 40], LM, 13)), 0); // pool prize: set by OLG
});

const ON = [6, 12, 13, 17, 35, 42]; // bonus 22

test('Ontario 49: categories, with the bonus counting only where OLG says', () => {
  assert.equal(id('on49', [6, 12, 13, 17, 35, 42], ON, 22), '6');
  assert.equal(id('on49', [6, 12, 13, 17, 35, 22], ON, 22), '5b');
  assert.equal(id('on49', [6, 12, 13, 17, 35, 1], ON, 22), '5');
  assert.equal(id('on49', [6, 12, 13, 17, 22, 1], ON, 22), '4'); // no 4/6 + bonus category
  assert.equal(id('on49', [6, 12, 13, 1, 2, 3], ON, 22), '3');
  assert.equal(id('on49', [6, 12, 22, 1, 2, 3], ON, 22), '2b');
  assert.equal(id('on49', [6, 12, 4, 1, 2, 3], ON, 22), '2');
  assert.equal(id('on49', [6, 4, 5, 1, 2, 3], ON, 22), 'none');
  assert.equal(cashOf(prizeFor('on49', [6, 12, 13, 17, 35, 1], ON, 22)), 500);
  assert.equal(cashOf(prizeFor('on49', [6, 12, 4, 1, 2, 3], ON, 22)), 0); // a Free Play, not cash
});

test('every category is listed once, highest first, and the extra draws pay only for all seven', () => {
  for (const game of ['lottomax', 'on49']) {
    const list = tiersFor(game).list;
    assert.equal(new Set(list.map((t) => t.id)).size, list.length);
    assert.deepEqual(list.map((t) => t.main), [...list.map((t) => t.main)].sort((a, b) => b - a));
  }
  assert.equal(EXTRA_PRIZES.maxmillions.cash, 1000000);
  assert.equal(EXTRA_PRIZES.maxplus.cash, 100000);
  assert.throws(() => tiersFor('nope'), /Unknown game/);
});

import { describePrize, totalPrizes } from '../site/js/prizes.js';

test('describing and totalling prizes on one draw', () => {
  const draw = { numbers: [1, 2, 3, 4, 5, 6], bonus: 7 };
  const lines = [[1, 2, 3, 10, 11, 12], [1, 2, 20, 21, 22, 23], [30, 31, 32, 33, 34, 35]];
  assert.equal(describePrize(prizeFor('on49', lines[0], draw.numbers, draw.bonus)), '3/6: $10');
  assert.equal(describePrize(prizeFor('on49', lines[2], draw.numbers, draw.bonus)), 'No prize');
  assert.deepEqual(totalPrizes('on49', lines, draw), { lines: 3, cost: 3, cash: 10, free: 1, other: 0 });
});

import { extraChecks } from '../site/js/prizes.js';

test('a line is checked against MaxMillions and MAXPLUS lines; only 7 of 7 pays', () => {
  const draw = { maxmillions: [[1, 2, 3, 4, 5, 6, 7], [10, 11, 12, 13, 14, 15, 16]], maxplus: [] };
  const [mm, plus] = extraChecks([1, 2, 3, 4, 5, 6, 7], draw);
  assert.deepEqual([mm.entered, mm.wins, mm.cash, mm.best, mm.lines], [true, 1, 1000000, 7, 2]);
  assert.equal(plus.entered, false);
  assert.equal(extraChecks([1, 2, 3, 4, 5, 6, 40], draw)[0].wins, 0);
});
