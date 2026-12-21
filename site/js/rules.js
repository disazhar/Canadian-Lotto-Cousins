// "This draw from an earlier draw" rules, ranked on past results only.
import { POOL } from './combinations.js';
import { avoiding, isTypical, lineKeys } from './shapes.js';

const MAX_LAG = 10;
const MIN_TRAINING = 10;
export const FIRST_SCORED = MAX_LAG + MIN_TRAINING; // first draw with a ranked rule behind it
export const SHOWN = 5;

const wrap = (v) => (((v - 1) % POOL) + POOL) % POOL + 1;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const times = (n) => (n === 1 ? '1 draw' : `${n} draws`);

function build() {
  const rules = [];
  // `map` turns one earlier number into one new number for the target date.
  const add = (lag, text, map) => rules.push({ lag, name: `${times(lag)} back, ${text}`, map });
  for (let lag = 1; lag <= MAX_LAG; lag++) {
    // Multipliers sharing no factor with the pool size keep the numbers distinct.
    for (let a = 1; a < POOL; a++) {
      if (gcd(a, POOL) !== 1) continue;
      for (let b = 0; b < POOL; b++) add(lag, `×${a} then +${b}`, (n) => wrap(a * n + b));
    }
    for (let k = 1; k < POOL; k++) add(lag, `+${k} × day of month`, (n, day) => wrap(n + k * day));
    // Card moves only make sense when the pool is a full deck.
    for (let rank = 0; POOL % 13 === 0 && rank < 13; rank++) {
      for (let suit = 0; suit < 4; suit++) {
        add(lag, `move ${rank} ranks and ${suit} suits`, (n) =>
          ((Math.floor((n - 1) / 13) + suit) % 4) * 13 + ((((n - 1) % 13) + rank) % 13) + 1);
      }
    }
  }
  return rules;
}

const built = new Map();
export function rulesFor() {
  if (!built.has(POOL)) built.set(POOL, build());
  return built.get(POOL);
}

function apply(rule, draws, t, date) {
  const day = Number(date.slice(8, 10));
  return draws[t - rule.lag].numbers.map((n) => rule.map(n, day)).sort((a, b) => a - b);
}

// Best rules with different lines, judged on `total` hits so far.
function leaders(total, draws, t, date) {
  const rules = rulesFor();
  const order = Array.from(total.keys()).sort((a, b) => total[b] - total[a] || a - b);
  const picked = [];
  const seen = new Set();
  for (const i of order) {
    const line = apply(rules[i], draws, t, date);
    if (seen.has(line.join()) || !isTypical(line)) continue;
    seen.add(line.join());
    picked.push({ name: rules[i].name, line, trained: total[i] / (t - MAX_LAG) });
    if (picked.length === SHOWN) break;
  }
  return picked;
}

// `steps[i]` holds the lines that would have been shown before draw FIRST_SCORED + i.
// `next` holds the lines for `date`. Draws on or after `date` are ignored.
export function findRules(draws, date, older = []) {
  const rules = rulesFor();
  const past = draws.filter((d) => d.date < date).sort((a, b) => a.date.localeCompare(b.date));
  const total = new Uint16Array(rules.length);
  const steps = [];
  for (let t = MAX_LAG; t < past.length; t++) {
    if (t >= FIRST_SCORED) steps.push({ draw: past[t], lines: leaders(total, past, t, past[t].date) });
    const winning = new Set(past[t].numbers);
    const day = Number(past[t].date.slice(8, 10));
    for (let i = 0; i < rules.length; i++) {
      for (const n of past[t - rules[i].lag].numbers) if (winning.has(rules[i].map(n, day))) total[i]++;
    }
  }
  const next = past.length >= FIRST_SCORED ? avoiding(lineKeys([...older, ...past]), () => leaders(total, past, past.length, date)) : [];
  return { steps, next };
}
