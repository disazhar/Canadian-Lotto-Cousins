// Turns several suggested lines into one. Numbers that more cousins chose come first (all of them, then most of them,
// and so on); the rest are filled in by the logics' score. The line must also pass `valid` (typical shape, not a past
// winner, not a line the logics make). No DOM code.

const combinations = (items, size, visit, start = 0, chosen = []) => {
  if (chosen.length === size) return visit(chosen);
  for (let i = start; i <= items.length - (size - chosen.length); i++) {
    chosen.push(items[i]);
    combinations(items, size, visit, i + 1, chosen);
    chosen.pop();
  }
};

// lines: [{ numbers, weight }] where weight is how many cousins want that line (the suggester and the voters).
// score: (n) => how well the logics rate number n, bigger is better.
export function tiebreak({ lines, score, valid, pick, pool }) {
  const people = lines.reduce((sum, l) => sum + l.weight, 0);
  const count = Array(pool + 1).fill(0);
  for (const l of lines) for (const n of l.numbers) count[n] += l.weight;
  const value = (n) => count[n] * 1000 + score(n);
  const ranked = Array.from({ length: pool }, (_, i) => i + 1).sort((a, b) => value(b) - value(a) || a - b);

  let best = null;
  for (const width of [pick + 7, pick + 13, pick + 19]) {
    const top = ranked.slice(0, Math.min(width, pool));
    combinations(top, pick, (chosen) => {
      const total = chosen.reduce((sum, n) => sum + value(n), 0);
      if (best && total <= best.total) return;
      const line = [...chosen].sort((a, b) => a - b);
      if (valid(line)) best = { line, total };
    });
    if (best) break;
  }
  if (!best) return null;

  const ideal = ranked.slice(0, pick).sort((a, b) => a - b);
  const parts = best.line.map((n) => ({ number: n, count: count[n], fromCousins: count[n] > 0 }));
  return {
    line: best.line,
    people,
    parts,
    adjusted: ideal.join() !== best.line.join(),
  };
}

// One short sentence per number, for the screen.
export function explain(result) {
  return result.parts.map((p) => {
    if (p.count === result.people && result.people > 1) return `${p.number}: chosen by all ${result.people} cousins`;
    if (p.count > 0) return `${p.number}: chosen by ${p.count} of ${result.people} cousins`;
    return `${p.number}: nobody chose it; added because the logics rate it well`;
  });
}
