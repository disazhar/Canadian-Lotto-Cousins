// Each strategy returns one raw score per number (index 0 = number 1).
// `history` holds only draws before `date`, oldest first.
import { POOL, PICK, TOTAL, rank, unrank } from './combinations.js';
import { game } from './game.js';

const numbers = () => Array.from({ length: POOL }, (_, i) => i + 1);
const score = (fn) => numbers().map(fn);
const zeros = () => Array(POOL).fill(0);
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0;
};

export function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function counts(draws, weightOf = () => 1) {
  const c = zeros();
  draws.forEach((draw, i) => {
    const w = weightOf(i);
    for (const n of draw.numbers) c[n - 1] += w;
  });
  return c;
}

const dayOfWeek = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

function hot(history) {
  return counts(history);
}

function cold(history) {
  return counts(history).map((c) => -c);
}

function overdue(history) {
  return score((n) => {
    const last = history.findLastIndex((d) => d.numbers.includes(n));
    return history.length - 1 - last;
  });
}

function recent(history) {
  return counts(history, (i) => Math.pow(0.85, history.length - 1 - i));
}

function pairs(history) {
  const table = numbers().map(zeros);
  for (const { numbers } of history) {
    for (const a of numbers) for (const b of numbers) if (a !== b) table[a - 1][b - 1]++;
  }
  return score((n) => [...table[n - 1]].sort((a, b) => b - a).slice(0, 6).reduce((s, v) => s + v, 0));
}

function triples(history) {
  const seen = new Map();
  for (const { numbers } of history) {
    const s = [...numbers].sort((a, b) => a - b);
    for (let i = 0; i < s.length; i++)
      for (let j = i + 1; j < s.length; j++)
        for (let k = j + 1; k < s.length; k++) {
          const key = `${s[i]},${s[j]},${s[k]}`;
          seen.set(key, (seen.get(key) || 0) + 1);
        }
  }
  const out = zeros();
  for (const [key, times] of seen) {
    if (times > 1) for (const n of key.split(',')) out[n - 1] += times - 1;
  }
  return out;
}

// What tended to follow the numbers of the latest draw.
function markov(history) {
  const out = zeros();
  const last = history.at(-1);
  if (!last) return out;
  for (let t = 0; t < history.length - 1; t++) {
    const shared = history[t].numbers.filter((n) => last.numbers.includes(n)).length;
    if (shared) for (const n of history[t + 1].numbers) out[n - 1] += shared;
  }
  return out;
}

function neighbours(history) {
  const last = history.at(-1)?.numbers ?? [];
  return score((n) => (last.includes(n - 1) || last.includes(n + 1) ? 1 : last.includes(n) ? 0.5 : 0));
}

// Favours numbers that would pull the line's sum back toward its long-run level.
function sumRange(history) {
  if (!history.length) return zeros();
  const sums = history.map((d) => d.numbers.reduce((a, b) => a + b, 0));
  const target = (2 * mean(sums) - sums.at(-1)) / PICK;
  return score((n) => -Math.abs(n - target));
}

function balance(history, inGroup) {
  const last5 = history.slice(-5).flatMap((d) => d.numbers);
  if (!last5.length) return zeros();
  const share = last5.filter(inGroup).length / last5.length;
  return score((n) => (inGroup(n) ? 1 - share : share));
}

function oddEven(history) {
  return balance(history, (n) => n % 2 === 1);
}

function lowHigh(history) {
  return balance(history, (n) => n <= POOL / 2);
}

// Rebuilds a "typical" line from the median gap between sorted numbers.
function delta(history) {
  if (!history.length) return zeros();
  const lines = history.map((d) => [...d.numbers].sort((a, b) => a - b));
  let value = 0;
  const typical = Array.from({ length: PICK }, (_, i) => {
    value += median(lines.map((l) => l[i] - (i ? l[i - 1] : 0)));
    return value;
  });
  return score((n) => -Math.min(...typical.map((v) => Math.abs(n - v))));
}

function lastDigit(history) {
  const digits = Array(10).fill(0);
  for (const d of history) for (const n of d.numbers) digits[n % 10]++;
  const sameEnding = Array(10).fill(0);
  for (const n of numbers()) sameEnding[n % 10]++;
  return score((n) => digits[n % 10] / sameEnding[n % 10]);
}

// 1-52 read as a deck: four suits of thirteen ranks.
function deck(history) {
  const suits = Array(4).fill(0);
  const ranks = Array(13).fill(0);
  history.forEach((d, i) => {
    const w = Math.pow(0.9, history.length - 1 - i);
    for (const n of d.numbers) {
      suits[Math.floor((n - 1) / 13)] += w;
      ranks[(n - 1) % 13] += w;
    }
  });
  return score((n) => suits[Math.floor((n - 1) / 13)] / 13 + ranks[(n - 1) % 13] / 4);
}

function weekday(history, date) {
  return counts(history.filter((d) => dayOfWeek(d.date) === dayOfWeek(date)));
}

function month(history, date) {
  return counts(history.filter((d) => d.date.slice(5, 7) === date.slice(5, 7)));
}

// Numbers linked to the draw date itself: day, month, year and their sums.
function dateLogic(_history, date) {
  const [year, m, d] = date.split('-').map(Number);
  const yy = year % 100;
  const digitSum = [...date.replaceAll('-', '')].reduce((a, c) => a + Number(c), 0);
  const wrap = (v) => ((v - 1) % POOL) + 1;
  const linked = [d, m, yy, digitSum, d + m, d + yy, m + yy, d * m, d + 13, d + 26, d + 39].map(wrap);
  return score((n) => linked.filter((v) => v === n).length);
}

// Predicts the next combination number from the typical jump between past ones.
function position(history) {
  if (history.length < 2) return zeros();
  const ranks = history.slice(-13).map((d) => rank(d.numbers));
  const jumps = ranks.slice(1).map((r, i) => r - ranks[i]);
  const next = (((Math.round(ranks.at(-1) + median(jumps)) - 1) % TOTAL) + TOTAL) % TOTAL;
  const line = unrank(next + 1);
  return score((n) => Math.max(0, 4 - Math.min(...line.map((v) => Math.abs(n - v)))));
}

export const digitSum = (value) => [...String(value)].reduce((sum, c) => sum + Number(c), 0);

// Numbers from past winners whose combination-number digit sum was close to the recent typical one.
function digitSums(history) {
  if (history.length < 10) return zeros();
  const sums = history.map((d) => digitSum(rank(d.numbers)));
  const target = median(sums.slice(-10));
  return counts(history.filter((_, i) => Math.abs(sums[i] - target) <= 3));
}

// Frequency in the MaxMillions and MAXPLUS lines that have been saved.
function extraLines(history) {
  const lines = history.flatMap((d) => [...(d.maxmillions ?? []), ...(d.maxplus ?? [])]);
  return counts(lines.map((numbers) => ({ numbers })));
}

function random(_history, date) {
  const next = seeded(`random:${date}`);
  return score(() => next());
}

export const STRATEGIES = [
  { id: 'hot', group: 'History', label: 'Hot numbers', run: hot },
  { id: 'cold', group: 'History', label: 'Cold numbers', run: cold },
  { id: 'overdue', group: 'History', label: 'Overdue', run: overdue },
  { id: 'recent', group: 'History', label: 'Recent frequency', run: recent },
  { id: 'pairs', group: 'Relations', label: 'Pairs', run: pairs },
  { id: 'triples', group: 'Relations', label: 'Triples', run: triples },
  { id: 'markov', group: 'Relations', label: 'Markov follow-ups', run: markov },
  { id: 'neighbours', group: 'Relations', label: 'Neighbours and repeats', run: neighbours },
  { id: 'sum', group: 'Shape', label: 'Sum range', run: sumRange },
  { id: 'oddEven', group: 'Shape', label: 'Odd / even', run: oddEven },
  { id: 'lowHigh', group: 'Shape', label: 'Low / high', run: lowHigh },
  { id: 'delta', group: 'Shape', label: 'Delta gaps', run: delta },
  { id: 'lastDigit', group: 'Shape', label: 'Last digits', run: lastDigit },
  { id: 'deck', group: 'Deck', label: 'Card deck', run: deck },
  { id: 'weekday', group: 'Calendar', label: 'Weekday', run: weekday },
  { id: 'month', group: 'Calendar', label: 'Month', run: month },
  { id: 'date', group: 'Calendar', label: 'Date numbers', run: dateLogic },
  { id: 'position', group: 'Position', label: 'Combination position', run: position },
  { id: 'digitSum', group: 'Position', label: 'Digit sum', run: digitSums },
  { id: 'extras', group: 'History', label: 'MaxMillions / MAXPLUS lines', run: extraLines },
  { id: 'random', group: 'Baseline', label: 'Random', run: random },
];

// A method with no data in this game would only be a second random pick.
export const activeStrategies = () => STRATEGIES.filter((s) => s.id !== 'extras' || game.extras);
