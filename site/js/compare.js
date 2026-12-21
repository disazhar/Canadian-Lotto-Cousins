// Puts every logic side by side on the same past draws.
import { activeStrategies } from './strategies.js';
import { baselineLine, chanceHits, chanceSpread, matches, predict, replay } from './engine.js';
import { FIRST_SCORED, findRules } from './rules.js';
import { buildStrategy } from './builder.js';

const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

export function compare(draws, date, older = []) {
  const past = draws.filter((d) => d.date < date);
  const { steps } = replay(past);
  const found = findRules(past, date, older);
  const today = predict(past, date, older);

  const logic = (id, name, line, history, shown) => {
    const made = history.filter((h) => h.line.length);
    const hits = made.map((h) => matches(h.line, h.draw.numbers).length);
    return {
      id,
      name,
      line,
      shown,
      // The random method and the comparison line are the yardstick, never the pick.
      eligible: id !== 'random' && id !== 'chance',
      history: made,
      // How far above or below chance, in standard errors.
      z: hits.length ? ((average(hits) - chanceHits()) / chanceSpread()) * Math.sqrt(hits.length) : 0,
      average: average(hits),
      recent: average(hits.slice(-10)),
      best: Math.max(0, ...hits),
    };
  };
  const scored = steps.slice(FIRST_SCORED);
  const built = buildStrategy(steps, today.scores, date, FIRST_SCORED, older);
  const all = [
    logic('engine', 'Blended engine', today.line, scored.map((s) => ({ draw: s.draw, line: s.line })), true),
    ...found.next.map((rule, k) =>
      logic(
        `rule${k + 1}`,
        `Rule ${k + 1}`,
        rule.line,
        found.steps.map((s) => ({ draw: s.draw, line: s.lines[k].line, detail: s.lines[k].name })),
        true,
      ),
    ),
    logic('built', 'Built strategy', built.line, built.history, true),
    ...activeStrategies().map((s) =>
      logic(s.id, s.label, today.picks[s.id], scored.map((x) => ({ draw: x.draw, line: x.picks[s.id] })), false),
    ),
    logic('chance', 'Random comparison', baselineLine(date), scored.map((s) => ({ draw: s.draw, line: baselineLine(s.draw.date) })), false),
  ];
  found.next.forEach((rule, k) => (all[k + 1].detail = rule.name));
  all.find((l) => l.id === 'built').detail = built.name;
  const logics = all.filter((l) => l.line.length);

  // The highlight goes to the line with the best record; ties keep list order.
  // Only a logic with a line for every scored draw can be the pick; a shorter record is not comparable.
  const full = logics.filter((l) => l.eligible && l.history.length === scored.length);
  const top = (full.length ? full : logics.filter((l) => l.eligible)).reduce((a, b) => (b.average > a.average ? b : a));
  return { logics, top, scoredDraws: scored.length };
}
