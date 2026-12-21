// Builds new strategies by mixing two or three methods, and keeps whichever has done best so far.
import { POOL, PICK } from './combinations.js';
import { STRATEGIES, activeStrategies, seeded } from './strategies.js';
import { avoiding, chooseLine, lineKeys } from './shapes.js';

const WARM_UP = 10;

function mixes() {
  const ids = activeStrategies().filter((s) => s.id !== 'random').map((s) => s.id);
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      out.push([ids[i], ids[j]]);
      for (let k = j + 1; k < ids.length; k++) out.push([ids[i], ids[j], ids[k]]);
    }
  }
  return out;
}

const labels = Object.fromEntries(STRATEGIES.map((s) => [s.id, s.label]));
export const mixName = (mix) => mix.map((id) => labels[id]).join(' + ');

// The PICK highest-scoring numbers of a mix; `tie` settles equal scores the same way everywhere.
// Mixes are compared on their plain top lines (cheap); only the line that is shown avoids rare shapes.
function lineFor(mix, scores, tie, avoidRare = false) {
  const total = Array.from({ length: POOL }, (_, i) => mix.reduce((sum, id) => sum + scores[id][i], tie[i] * 1e-6));
  const order = total.map((_, i) => i).sort((a, b) => total[b] - total[a]);
  const numbers = order.map((i) => i + 1);
  return avoidRare ? chooseLine(numbers) : numbers.slice(0, PICK).sort((a, b) => a - b);
}

const tieFor = (date) => {
  const next = seeded(`built:${date}`);
  return Array.from({ length: POOL }, () => next());
};

// `steps` come from replay(); `today` holds the method scores for `date`.
// `history[i]` is the line that would have been shown before steps[from + i].
export function buildStrategy(steps, today, date, from, older = []) {
  const all = mixes();
  const hits = new Array(all.length).fill(0);
  const withData = (scores) => new Set(Object.keys(scores).filter((id) => scores[id].some((v) => v > 0)));
  const best = (scores) => {
    const has = withData(scores);
    let top = -1;
    let found = all[0];
    all.forEach((mix, i) => {
      if (hits[i] > top && mix.every((id) => has.has(id))) {
        top = hits[i];
        found = mix;
      }
    });
    return found;
  };
  const history = [];
  steps.forEach((step, t) => {
    const tie = tieFor(step.draw.date);
    if (t >= from) {
      const mix = best(step.scores);
      history.push({ draw: step.draw, line: lineFor(mix, step.scores, tie, true), detail: mixName(mix) });
    }
    if (t < WARM_UP) return;
    const winning = new Set(step.draw.numbers);
    const has = withData(step.scores);
    all.forEach((mix, i) => {
      if (!mix.every((id) => has.has(id))) return;
      for (const n of lineFor(mix, step.scores, tie)) if (winning.has(n)) hits[i]++;
    });
  });
  const mix = best(today);
  const line = avoiding(lineKeys([...older, ...steps.map((s) => s.draw)]), () => lineFor(mix, today, tieFor(date), true));
  return { history, line, name: mixName(mix), tried: all.length };
}
