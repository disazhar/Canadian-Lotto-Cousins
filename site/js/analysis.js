import { POOL, PICK, TOTAL, rank } from './combinations.js';
import { game } from './game.js';
import { digitSum } from './strategies.js';

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

// Standard normal upper tail.
function upperTail(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p =
    Math.exp((-z * z) / 2) * 0.3989423 * t *
    (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? p : 1 - p;
}

// Wilson-Hilferty approximation of the chi-square p-value.
function chiSquareP(statistic, df) {
  const v = 2 / (9 * df);
  return upperTail((Math.cbrt(statistic / df) - (1 - v)) / Math.sqrt(v));
}

export function correlation(a, b) {
  const ma = mean(a);
  const mb = mean(b);
  let top = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < a.length; i++) {
    top += (a[i] - ma) * (b[i] - mb);
    va += (a[i] - ma) ** 2;
    vb += (b[i] - mb) ** 2;
  }
  return va && vb ? top / Math.sqrt(va * vb) : 0;
}

export function positions(draws) {
  return [...draws]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d, i, all) => {
      const position = rank(d.numbers);
      return { date: d.date, numbers: d.numbers, position, digits: digitSum(position), jump: i ? position - rank(all[i - 1].numbers) : null };
    });
}

export function frequencies(draws) {
  const counts = Array(POOL).fill(0);
  for (const d of draws) for (const n of d.numbers) counts[n - 1]++;
  return counts;
}

// p is the chance that pure randomness looks at least this uneven.
export function tests(draws) {
  const rows = positions(draws);
  const n = rows.length;
  if (n < 10) return [];
  const values = rows.map((r) => r.position);
  const out = [];
  const add = (name, detail, p) => out.push({ name, detail, p, unusual: p < 0.05 });

  const expected = (PICK * n) / POOL;
  const chi = frequencies(draws).reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  add(
    'Do some numbers come up more often?',
    `Chi-square on ${POOL} numbers over ${n} draws.`,
    chiSquareP((chi * (POOL - 1)) / (POOL - PICK), POOL - 1),
  );

  const bins = Array(10).fill(0);
  for (const v of values) bins[Math.min(9, Math.floor(((v - 1) / TOTAL) * 10))]++;
  // Lines starting with low numbers fill far more of the sorted list, evenly by position.
  const binChi = bins.reduce((s, c) => s + (c - n / 10) ** 2 / (n / 10), 0);
  add('Are some regions of the combination list favoured?', 'Chi-square on ten equal blocks.', chiSquareP(binChi, 9));

  const r = correlation(values.slice(0, -1), values.slice(1));
  add(
    'Does one draw position predict the next?',
    `Correlation ${r.toFixed(2)} between successive positions.`,
    2 * upperTail(Math.abs(r) * Math.sqrt(n - 1)),
  );

  const byDay = correlation(rows.map((x) => Number(x.date.slice(8, 10))), values);
  add(
    'Is the position linked to the day of the month?',
    `Correlation ${byDay.toFixed(2)}.`,
    2 * upperTail(Math.abs(byDay) * Math.sqrt(n - 1)),
  );

  const digits = rows.map((x) => x.digits);
  const next = correlation(digits.slice(0, -1), digits.slice(1));
  add(
    'Does the digit sum of one draw predict the next?',
    `Correlation ${next.toFixed(2)} between successive digit sums.`,
    2 * upperTail(Math.abs(next) * Math.sqrt(n - 1)),
  );

  const [first, second] = game.daysText.split(' and ');
  const isSecond = (x) => new Date(`${x.date}T00:00:00Z`).getUTCDay() === game.days[1];
  const late = rows.filter(isSecond).map((x) => x.position);
  const early = rows.filter((x) => !isSecond(x)).map((x) => x.position);
  if (late.length && early.length) {
    const sd = Math.sqrt((TOTAL * TOTAL) / 12);
    const z = Math.abs(mean(late) - mean(early)) / (sd * Math.sqrt(1 / late.length + 1 / early.length));
    add(`Do ${first} and ${second} draws differ?`, 'Average position compared.', 2 * upperTail(z));
  }
  return out;
}

export function closest(draws) {
  const sorted = positions(draws).sort((a, b) => a.position - b.position);
  let best = null;
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i].position - sorted[i - 1].position;
    if (!best || gap < best.gap) best = { gap, a: sorted[i - 1], b: sorted[i] };
  }
  return best;
}
