// Turns a board and a draw result into prizes per line, per cousin (Ontario 49) or for the shared group (Lotto Max). No DOM code.
import { cashOf, prizeFor } from './prizes.js';

const cents = (n) => Math.round(n * 100) / 100;
export const money = (n) => `$${n.toLocaleString('en-CA', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

// `view` is the board from the service: { picks, shares, cousins }. `draw` is { numbers, bonus }.
export function scoreBoard(gameId, view, draw) {
  const entries = view.picks.map((pick) => {
    // Only lines marked bought count: by the admin for Lotto Max, by the buyer for Ontario 49.
    const counted = pick.status === 'bought';
    return { ...pick, counted, prize: prizeFor(gameId, pick.numbers, draw.numbers, draw.bonus) };
  });
  const winning = entries.filter((e) => e.counted && e.prize.kind !== 'none');

  if (gameId === 'on49') {
    const byName = new Map();
    for (const e of entries) {
      const person = byName.get(e.name) ?? { name: e.name, lines: 0, notBought: 0, cash: 0, free: 0, wins: [] };
      if (e.counted) person.lines += 1;
      else person.notBought += 1;
      byName.set(e.name, person);
    }
    for (const e of winning) {
      const person = byName.get(e.name);
      person.cash = cents(person.cash + cashOf(e.prize));
      if (e.prize.kind === 'free') person.free += 1;
      person.wins.push(e.prize.label);
    }
    return { entries, people: [...byName.values()], group: null };
  }

  const sharers = view.shares ?? view.cousins;
  const cash = cents(winning.reduce((sum, e) => sum + cashOf(e.prize), 0));
  const group = {
    cash,
    free: winning.filter((e) => e.prize.kind === 'free').length,
    pool: winning.filter((e) => e.prize.kind === 'pool').map((e) => `${e.prize.label} (${e.prize.share})`),
    jackpot: winning.some((e) => e.prize.kind === 'jackpot'),
    sharers,
    perPerson: sharers.length ? Math.floor((cash * 100) / sharers.length) / 100 : 0,
    bought: entries.filter((e) => e.counted).length,
  };
  return { entries, people: null, group };
}
