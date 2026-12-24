import { POOL, PICK } from './combinations.js';
import { game } from './game.js';
import { activeStrategies, seeded } from './strategies.js';
import { avoiding, chooseLine, lineKeys } from './shapes.js';

// Average matches by pure chance: about 0.94 for Lotto Max.
export const chanceHits = () => (PICK * PICK) / POOL;
// Spread of the matches in one draw when the line is chosen without any knowledge.
export const chanceSpread = () => Math.sqrt(PICK * (PICK / POOL) * (1 - PICK / POOL) * ((POOL - PICK) / (POOL - 1)));
const LEARNING_RATE = 0.15;
const MIN_WEIGHT = 0.1;

function normalise(raw) {
  const min = Math.min(...raw);
  const span = Math.max(...raw) - min;
  return raw.map((v) => (span ? (v - min) / span : 0));
}

// Best first; with `avoidRare` the line skips shapes that almost never turn up (see shapes.js).
function topNumbers(scores, seed, avoidRare = true) {
  const next = seeded(seed);
  const order = scores
    .map((value, i) => ({ n: i + 1, value, tie: next() }))
    .sort((a, b) => b.value - a.value || a.tie - b.tie)
    .map((x) => x.n);
  return avoidRare ? chooseLine(order) : order.slice(0, PICK).sort((a, b) => a - b);
}

export function matches(line, numbers) {
  return line.filter((n) => numbers.includes(n));
}

function evaluate(history, date, weights) {
  const each = activeStrategies().map((s) => {
    const scores = normalise(s.run(history, date));
    // A method with nothing to go on picks nothing, rather than random numbers under its name.
    const picks = scores.some((v) => v > 0) ? topNumbers(scores, `${s.id}:${date}`) : [];
    return { id: s.id, scores, picks };
  });
  const total = scores52(each, weights);
  const line = topNumbers(total, `line:${date}`);
  const picks = Object.fromEntries(each.map((e) => [e.id, e.picks]));
  const reasons = Object.fromEntries(
    line.map((n) => [n, each.filter((e) => e.picks.includes(n)).map((e) => e.id)]),
  );
  const scores = Object.fromEntries(each.map((e) => [e.id, e.scores]));
  return { line, reasons, each, picks, scores };
}

function scores52(each, weights) {
  return Array.from({ length: POOL }, (_, i) => each.reduce((sum, e) => sum + weights[e.id] * e.scores[i], 0));
}

function learn(weights, each, numbers) {
  const next = {};
  for (const e of each) {
    const hits = matches(e.picks, numbers).length;
    next[e.id] = e.picks.length ? weights[e.id] * Math.exp(LEARNING_RATE * (hits - chanceHits())) : weights[e.id];
  }
  const average = Object.values(next).reduce((a, b) => a + b, 0) / each.length;
  for (const id in next) next[id] = Math.max(MIN_WEIGHT, next[id] / average);
  return next;
}

export function baselineLine(date) {
  return topNumbers(Array(POOL).fill(0), `baseline:${date}`, false);
}

// Walks the draws oldest first; every step is predicted from earlier draws only.
export function replay(draws) {
  const sorted = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  let weights = Object.fromEntries(activeStrategies().map((s) => [s.id, 1]));
  const steps = sorted.map((draw, i) => {
    const { line, reasons, each, picks, scores } = evaluate(sorted.slice(0, i), draw.date, weights);
    const before = weights;
    weights = learn(weights, each, draw.numbers);
    return {
      draw,
      line,
      picks,
      scores,
      reasons,
      matched: matches(line, draw.numbers),
      baseline: matches(baselineLine(draw.date), draw.numbers),
      before,
      after: weights,
    };
  });
  return { steps, weights };
}

// `older` are earlier winners outside `draws`; they are only skipped, never learned from.
export function predict(draws, date, older = []) {
  const earlier = draws.filter((d) => d.date < date).sort((a, b) => a.date.localeCompare(b.date));
  const { weights } = replay(earlier);
  const { line, reasons, picks, scores } = avoiding(lineKeys([...older, ...earlier]), () => evaluate(earlier, date, weights));
  return { date, line, picks, scores, reasons, weights, usedDraws: earlier.length };
}

const addDays = (date, days) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

export const isDrawDay = (date) => game.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay());

export function torontoToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(now);
}

// The next draw day to play, and past draw dates with no result yet.
export function upcoming(draws, today) {
  const known = new Set(draws.map((d) => d.date));
  const sorted = [...known].sort();
  const missing = [];
  // Only recent gaps matter: older ones are holes in the source and cannot be filled.
  for (let day = [sorted[0] ?? today, addDays(today, -30)].sort().at(-1); day < today; day = addDays(day, 1)) {
    if (isDrawDay(day) && !known.has(day)) missing.push(day);
  }
  let date = today;
  while (!isDrawDay(date) || known.has(date)) date = addDays(date, 1);
  return { date, missing };
}

// Draws happen about 10:30 p.m. Toronto time.
export const DRAW_HOUR = 22;
export const DRAW_MINUTE = 30;

const torontoOffset = (instant) => {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'longOffset' })
    .formatToParts(new Date(instant))
    .find((p) => p.type === 'timeZoneName').value;
  const [, sign, hours, minutes] = name.match(/GMT([+-])(\d\d):(\d\d)/) ?? [0, '+', '00', '00'];
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60000;
};

// The moment (ms since 1970) it is `hour:minute` on `date` in Toronto, winter and summer time included.
export function torontoInstant(date, hour = DRAW_HOUR, minute = DRAW_MINUTE) {
  const [y, m, d] = date.split('-').map(Number);
  const local = Date.UTC(y, m - 1, d, hour, minute);
  return local - torontoOffset(local - torontoOffset(local));
}

// The next draw that has not happened yet, for draws on the given weekdays (0 = Sunday).
export function nextDraw(days, now = new Date()) {
  let date = torontoToday(now);
  for (let i = 0; i < 10; i++, date = addDays(date, 1)) {
    const time = torontoInstant(date);
    if (days.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && time > now.getTime()) return { date, time };
  }
  return null;
}

export function countdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(total / 86400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
}
