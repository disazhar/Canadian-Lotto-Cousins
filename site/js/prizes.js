// What a line wins, from OLG's published prize charts (checked 26 December 2026). No DOM code.
// kind: 'jackpot' and 'pool' prizes may be shared between winners, 'pool' sizes are set by OLG each draw,
// 'fixed' always has `cash`, 'free' is a Free Play ticket, 'none' wins nothing.
const none = { id: 'none', label: 'No prize', kind: 'none' };

const TIERS = {
  lottomax: {
    price: 6,
    list: [
      { id: '7', main: 7, bonus: false, label: '7/7 Main jackpot', kind: 'jackpot', odds: '1 in 33,446,140' },
      { id: '6b', main: 6, bonus: true, label: '6/7 + bonus', kind: 'pool', share: '18.50% of the Pools Fund', odds: '1 in 4,778,020' },
      { id: '6', main: 6, bonus: false, label: '6/7', kind: 'pool', share: '18.85% of the Pools Fund', odds: '1 in 108,591' },
      { id: '5b', main: 5, bonus: true, label: '5/7 + bonus', kind: 'pool', share: '12.25% of the Pools Fund', odds: '1 in 36,197' },
      { id: '5', main: 5, bonus: false, label: '5/7', kind: 'pool', share: '27.50% of the Pools Fund', odds: '1 in 1,684' },
      { id: '4b', main: 4, bonus: true, label: '4/7 + bonus', kind: 'pool', share: '22.90% of the Pools Fund', odds: '1 in 1,010' },
      { id: '4', main: 4, bonus: false, label: '4/7', kind: 'fixed', cash: 20, odds: '1 in 72.2' },
      { id: '3b', main: 3, bonus: true, label: '3/7 + bonus', kind: 'fixed', cash: 20, odds: '1 in 72.2' },
      { id: '3', main: 3, bonus: false, label: '3/7', kind: 'free', share: 'Free Play ($6 value)', odds: '1 in 7' },
    ],
  },
  on49: {
    price: 1,
    list: [
      { id: '6', main: 6, bonus: false, label: '6/6', kind: 'jackpot', cash: 2000000, odds: '1 in 13,983,816' },
      { id: '5b', main: 5, bonus: true, label: '5/6 + bonus', kind: 'fixed', cash: 50000, shared: true, odds: '1 in 2,330,636' },
      { id: '5', main: 5, bonus: false, label: '5/6', kind: 'fixed', cash: 500, odds: '1 in 55,492' },
      { id: '4', main: 4, bonus: false, label: '4/6', kind: 'fixed', cash: 50, odds: '1 in 1,033' },
      { id: '3', main: 3, bonus: false, label: '3/6', kind: 'fixed', cash: 10, odds: '1 in 56.7' },
      { id: '2b', main: 2, bonus: true, label: '2/6 + bonus', kind: 'fixed', cash: 3, odds: '1 in 81.2' },
      { id: '2', main: 2, bonus: false, label: '2/6', kind: 'free', share: 'Free Play', odds: '1 in 8.3' },
    ],
  },
};

// Only these seven-number draws pay anything, and only for all seven.
export const EXTRA_PRIZES = { maxmillions: { label: 'MAXMILLIONS 7/7', cash: 1000000 }, maxplus: { label: 'MAXPLUS 7/7', cash: 100000 } };

export const tiersFor = (gameId) => {
  if (!TIERS[gameId]) throw new Error(`Unknown game "${gameId}".`);
  return TIERS[gameId];
};

// The one prize category a line falls in. The bonus counts only for the "+" categories, which are listed first.
export function prizeFor(gameId, line, numbers, bonus) {
  const main = line.filter((n) => numbers.includes(n)).length;
  const hasBonus = line.includes(bonus);
  const tier = tiersFor(gameId).list.find((t) => t.main === main && (!t.bonus || hasBonus));
  return { main, bonus: hasBonus, ...(tier ?? none) };
}

// Money known in advance (fixed prizes and Ontario 49's set jackpot); pool prizes and the Lotto Max jackpot are set by OLG each draw.
export const cashOf = (prize) => prize.cash ?? 0;

const dollars = (n) => `$${n.toLocaleString('en-CA')}`;

// One short sentence for a prize, e.g. "3/6: $10" or "No prize".
export function describePrize(prize) {
  if (prize.kind === 'none') return 'No prize';
  if (prize.cash) return `${prize.label}: ${dollars(prize.cash)}${prize.shared ? ' (shared with other winners)' : ''}`;
  if (prize.kind === 'jackpot') return `${prize.label}: the main jackpot`;
  if (prize.kind === 'pool') return `${prize.label}: ${prize.share}, the amount is set by OLG each draw`;
  return `${prize.label}: ${prize.share}`;
}

// What a set of lines would have won on one draw. Pool prizes and the Lotto Max jackpot have no fixed amount, so they are counted, not added.
export function totalPrizes(gameId, lines, draw) {
  const price = tiersFor(gameId).price;
  const total = { lines: lines.length, cost: lines.length * price, cash: 0, free: 0, other: 0 };
  for (const line of lines) {
    const prize = prizeFor(gameId, line, draw.numbers, draw.bonus);
    if (prize.kind === 'none') continue;
    if (prize.cash) total.cash += prize.cash;
    else if (prize.kind === 'free') total.free += 1;
    else total.other += 1;
  }
  return total;
}

const EXTRA_NAMES = { maxmillions: 'MaxMillions', maxplus: 'MAXPLUS' };

// How a line did against the MaxMillions and MAXPLUS lines saved for a draw. Only 7 of 7 pays.
export function extraChecks(line, draw) {
  return Object.entries(EXTRA_PRIZES).map(([field, info]) => {
    const lines = draw[field] ?? [];
    const name = EXTRA_NAMES[field];
    if (!lines.length) return { field, name, entered: false, best: 0, wins: 0, cash: 0, lines: 0 };
    const counts = lines.map((l) => l.filter((n) => line.includes(n)).length);
    const wins = counts.filter((c) => c === line.length).length;
    return { field, name, entered: true, best: Math.max(...counts), wins, cash: wins * info.cash, lines: lines.length };
  });
}

// Which colour a prize is shown in: none (grey), free (blue), cash (green), big (gold: $100 or more, or a pool prize), jackpot (purple).
export function prizeClass(prize) {
  if (prize.kind === 'none') return 'none';
  if (prize.kind === 'jackpot') return 'jackpot';
  if (prize.kind === 'free') return 'free';
  if (prize.kind === 'pool' || (prize.cash ?? 0) >= 100) return 'big';
  return 'cash';
}
