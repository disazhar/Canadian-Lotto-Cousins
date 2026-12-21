// The two games, and which one the engine is currently working on.
import { setSize } from './combinations.js';

export const GAMES = {
  lottomax: {
    id: 'lottomax',
    name: 'Lotto Max',
    pool: 52,
    pick: 7,
    days: [2, 5],
    daysText: 'Tuesday and Friday',
    start: '2026-04-14', // the pool became 1-52
    file: 'draws.json',
    logo: 'img/lotto-max.webp',
    extras: true,
  },
  on49: {
    id: 'on49',
    name: 'Ontario 49',
    pool: 49,
    pick: 6,
    days: [3, 6],
    daysText: 'Wednesday and Saturday',
    start: '1997-10-01', // the first draw on the results site
    file: 'ontario49.json',
    logo: 'img/ontario-49.png',
    extras: false,
  },
};

export let game = GAMES.lottomax;

export function useGame(id) {
  if (!GAMES[id]) throw new Error(`Unknown game "${id}".`);
  game = GAMES[id];
  setSize(game.pool, game.pick);
}
