import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, scoreBoard } from '../site/js/scoring.js';

const pick = (id, name, numbers, extra = {}) => ({ id, name, numbers, kind: 'own', status: 'open', ...extra });

test('Ontario 49: only lines the buyer marked bought count, each cousin on their own', () => {
  const draw = { numbers: [6, 12, 13, 17, 35, 42], bonus: 22 };
  const view = {
    picks: [
      pick(1, 'Bilal', [6, 12, 13, 17, 35, 1], { status: 'bought' }), // 5/6: $500
      pick(2, 'Bilal', [6, 12, 13, 1, 2, 3], { status: 'bought' }), // 3/6: $10
      pick(3, 'Chen', [6, 12, 4, 1, 2, 3], { status: 'bought' }), // 2/6: Free Play
      pick(4, 'Chen', [9, 10, 11, 14, 15, 16], { status: 'bought' }), // nothing
      pick(5, 'Chen', [6, 12, 13, 17, 35, 42]), // 6/6 but never bought: ignored
    ],
  };
  const { people } = scoreBoard('on49', view, draw);
  const bilal = people.find((p) => p.name === 'Bilal');
  const chen = people.find((p) => p.name === 'Chen');
  assert.deepEqual([bilal.cash, bilal.lines, bilal.wins.length], [510, 2, 2]);
  assert.deepEqual([chen.cash, chen.free, chen.lines, chen.wins.length, chen.notBought], [0, 1, 2, 1, 1]);
});

test('Lotto Max: only bought lines count and cash is split between the sharing cousins', () => {
  const draw = { numbers: [3, 8, 9, 15, 25, 31, 32], bonus: 13 };
  const view = {
    cousins: ['Amina', 'Bilal', 'Chen'],
    shares: ['Amina', 'Chen'],
    picks: [
      pick(1, 'Amina', [3, 8, 9, 15, 40, 41, 42], { kind: 'group', status: 'bought' }), // 4/7: $20
      pick(2, 'Bilal', [3, 8, 9, 13, 40, 41, 42], { kind: 'extra', status: 'bought' }), // 3/7 + bonus: $20
      pick(3, 'Bilal', [3, 8, 9, 15, 25, 31, 40], { kind: 'extra', status: 'open' }), // 6/7, never bought: ignored
      pick(4, 'Chen', [3, 8, 9, 14, 40, 41, 43], { kind: 'extra', status: 'bought' }), // 3/7: Free Play
      pick(5, 'Chen', [3, 8, 9, 15, 25, 40, 41], { kind: 'extra', status: 'bought' }), // 5/7: pool prize
    ],
  };
  const { group } = scoreBoard('lottomax', view, draw);
  assert.equal(group.cash, 40);
  assert.equal(group.perPerson, 20);
  assert.equal(group.free, 1);
  assert.equal(group.bought, 4);
  assert.equal(group.pool.length, 1);
  assert.match(group.pool[0], /5\/7/);
  assert.deepEqual(group.sharers, ['Amina', 'Chen']);
  // everyone shares when no list was set, and an odd amount rounds down to the cent
  const odd = scoreBoard('lottomax', { ...view, shares: null, picks: view.picks.slice(0, 1) }, draw).group;
  assert.deepEqual([odd.sharers.length, odd.perPerson], [3, 6.66]);
});

test('money is written plainly', () => {
  assert.equal(money(20), '$20');
  assert.equal(money(6.66), '$6.66');
  assert.equal(money(2000000), '$2,000,000');
});
