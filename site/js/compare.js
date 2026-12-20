// Puts every logic side by side on the same past draws.
import { activeStrategies } from './strategies.js';
import { baselineLine, matches, predict, replay } from './engine.js';
import { FIRST_SCORED, findRules } from './rules.js';
import { buildStrategy } from './builder.js';

const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

export function compare(draws, date) {
  const past = draws.filter((d) => d.date < date);
  const { steps } = replay(past);
  const found = findRules(past, date);
  const today = predict(past, date);

  const logic = (id, name, line, history, shown) => {
    const made = history.filter((h) => h.line.length);
    const hits = made.map((h) => matches(h.line, h.draw.numbers).length);
    return {
      id,
      name,
      line,
      shown,
      history: made,
      average: average(hits),
      recent: average(hits.slice(-10)),
      best: Math.max(0, ...hits),
    };
  };
  const scored = steps.slice(FIRST_SCORED);
  const built = buildStrategy(steps, today.scores, date, FIRST_SCORED);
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

  // The highlight goes to the shown line with the best record; ties keep list order.
  const top = logics.filter((l) => l.shown).reduce((a, b) => (b.average > a.average ? b : a));
  return { logics, top, scoredDraws: scored.length };
}
