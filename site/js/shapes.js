// Shapes of a line, and the choice of a line that avoids the rare ones. No DOM code.
import { POOL, PICK } from './combinations.js';

let bounds = { key: 0, lo: 0, hi: 0 };

// The sums that the middle 90% of all lines have, counted exactly.
export function sumBounds() {
  const key = POOL * 100 + PICK;
  if (bounds.key !== key) {
    const max = POOL * PICK;
    const ways = Array.from({ length: PICK + 1 }, () => new Float64Array(max + 1));
    ways[0][0] = 1;
    for (let n = 1; n <= POOL; n++) {
      for (let k = PICK; k >= 1; k--) for (let s = max; s >= n; s--) ways[k][s] += ways[k - 1][s - n];
    }
    const total = ways[PICK].reduce((a, b) => a + b, 0);
    let seen = 0;
    let lo = 0;
    let hi = 0;
    ways[PICK].forEach((count, s) => {
      seen += count;
      if (!lo && seen / total >= 0.05) lo = s;
      if (!hi && seen / total >= 0.95) hi = s;
    });
    bounds = { key, lo, hi };
  }
  return bounds;
}

// `line` is sorted ascending. `f` can be reused to avoid allocating on every call.
export function measure(line, f = {}) {
  f.run = 1;
  f.pairs = 0;
  f.odd = 0;
  f.low = 0;
  f.small = 0;
  f.sum = 0;
  let run = 1;
  for (let i = 0; i < PICK; i++) {
    const n = line[i];
    f.sum += n;
    if (n & 1) f.odd++;
    if (n <= POOL / 2) f.low++;
    if (n <= 31) f.small++;
    if (i && n === line[i - 1] + 1) {
      f.pairs++;
      if (++run > f.run) f.run = run;
    } else run = 1;
  }
  f.bottom = line[0] === 1 && line[1] === 2;
  f.top = line[PICK - 1] === POOL && line[PICK - 2] === POOL - 1;
  return f;
}

// `avoid` shapes are kept out of generated lines; the others are only counted.
export const SHAPES = [
  { id: 'run3', label: 'Three or more in a row', avoid: true, hit: (f) => f.run >= 3 },
  { id: 'run4', label: 'Four or more in a row', hit: (f) => f.run >= 4 },
  { id: 'pair', label: 'At least one pair of neighbours', hit: (f) => f.pairs >= 1 },
  { id: 'odd', label: 'All odd', avoid: true, hit: (f) => f.odd === PICK },
  { id: 'even', label: 'All even', avoid: true, hit: (f) => f.odd === 0 },
  { id: 'low', label: 'All in the lower half', avoid: true, hit: (f) => f.low === PICK },
  { id: 'high', label: 'All in the upper half', avoid: true, hit: (f) => f.low === 0 },
  { id: 'bottom', label: 'Starts 1, 2', avoid: true, hit: (f) => f.bottom },
  { id: 'top', label: 'Ends with the two highest numbers', avoid: true, hit: (f) => f.top },
  { id: 'small', label: 'All 31 or under (birthday numbers)', avoid: true, hit: (f) => f.small === PICK },
  { id: 'sum', label: 'Sum in the outer 10%', avoid: true, hit: (f) => f.sum < sumBounds().lo || f.sum > sumBounds().hi },
];
const AVOIDED = SHAPES.filter((s) => s.avoid);

// Lines that have already won, skipped while the line for the next draw is chosen.
let excluded = null;
const keyOf = (line) => line.join();
export const lineKeys = (draws) => new Set(draws.map((d) => keyOf([...d.numbers].sort((a, b) => a - b))));

export function avoiding(keys, work) {
  excluded = keys;
  try {
    return work();
  } finally {
    excluded = null;
  }
}

export const isTypical = (line, f = {}) => {
  measure(line, f);
  return !AVOIDED.some((s) => s.hit(f)) && !(excluded && excluded.has(keyOf(line)));
};

// Ways to move the chosen numbers further down the ranking, smallest total move first.
// A move is PICK shifts that never decrease; shifts[j] pushes the j-th pick that many places down.
const MAX_MOVE = 24;
const plans = new Map();

function plan() {
  if (!plans.has(PICK)) {
    const found = [];
    for (let total = 0; total <= MAX_MOVE; total++) {
      // Partitions of `total` into at most PICK parts, none bigger than the room below the picks.
      const split = (left, most, parts) => {
        if (!left) return found.push(Array(PICK).fill(0).map((_, j) => parts[PICK - 1 - j] ?? 0));
        if (parts.length === PICK) return;
        for (let p = Math.min(left, most, POOL - PICK); p >= 1; p--) split(left - p, p, [...parts, p]);
      };
      split(total, total, []);
    }
    plans.set(PICK, found);
  }
  return plans.get(PICK);
}

const ascending = (a, b) => a - b;
const BUDGET = 4000;

function search(order) {
  let tried = 0;
  for (const shifts of plan()) {
    const line = shifts.map((s, j) => order[j + s]).sort(ascending);
    if (isTypical(line)) return line;
    if (++tried === BUDGET) break;
  }
  return null;
}

// `order` lists the numbers best first. The best line without an avoided shape is returned,
// or the plain best line if none can be found.
export function chooseLine(order) {
  const found = search(order);
  if (found) return found;
  // The best numbers all sit on one side: alternate between the halves and search again.
  const low = order.filter((n) => n <= POOL / 2);
  const high = order.filter((n) => n > POOL / 2);
  const [first, second] = order[0] <= POOL / 2 ? [low, high] : [high, low];
  const mixed = first.flatMap((n, i) => (second[i] === undefined ? [n] : [n, second[i]]));
  return search([...mixed, ...second.slice(first.length)]) ?? order.slice(0, PICK).sort(ascending);
}

// A fresh random line (not repeatable on purpose) that keeps to typical shapes and skips the given keys.
export function randomLine(skip, random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n) {
  for (let tries = 0; tries < 20000; tries++) {
    const picked = new Set();
    while (picked.size < PICK) picked.add(1 + random(POOL));
    const line = [...picked].sort((a, b) => a - b);
    if (avoiding(skip, () => isTypical(line))) return line;
  }
  return null;
}
