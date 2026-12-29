// Turns several suggested lines into a few possible final lines. Numbers that more cousins chose come first (all of them,
// then most of them, and so on); the rest are filled in by the logics' score. Every line must also pass `valid` (typical
// shape, not a past winner, not a line the logics make). No DOM code.

const combinations = (items, size, visit, start = 0, chosen = []) => {
  if (chosen.length === size) return visit(chosen);
  for (let i = start; i <= items.length - (size - chosen.length); i++) {
    chosen.push(items[i]);
    combinations(items, size, visit, i + 1, chosen);
    chosen.pop();
  }
};

const KEEP = 80;

// lines: [{ numbers, weight }] where weight is how many cousins want that line (the suggester and the voters).
// score: (n) => how well the logics rate number n (0 to about 2). Returns up to `count` lines, best first, each
// sharing at most pick - 2 numbers with the lines before it so the options really differ.
export function tiebreakOptions({ lines, score, valid, pick, pool, count = 3 }) {
  const people = lines.reduce((sum, l) => sum + l.weight, 0);
  const votes = Array(pool + 1).fill(0);
  for (const l of lines) for (const n of l.numbers) votes[n] += l.weight;
  const value = (n) => votes[n] * 1000 + score(n);
  const ranked = Array.from({ length: pool }, (_, i) => i + 1).sort((a, b) => value(b) - value(a) || a - b);

  const chosenOptions = [];
  for (const width of [pick + 7, pick + 13, pick + 19]) {
    const found = [];
    combinations(ranked.slice(0, Math.min(width, pool)), pick, (chosen) => {
      const total = chosen.reduce((sum, n) => sum + value(n), 0);
      if (found.length >= KEEP && total <= found[found.length - 1].total) return;
      const line = [...chosen].sort((a, b) => a - b);
      if (!valid(line)) return;
      found.push({ line, total });
      found.sort((a, b) => b.total - a.total);
      if (found.length > KEEP) found.pop();
    });
    chosenOptions.length = 0;
    for (const option of found) {
      if (chosenOptions.every((o) => o.line.filter((n) => option.line.includes(n)).length <= pick - 2)) chosenOptions.push(option);
      if (chosenOptions.length === count) break;
    }
    if (chosenOptions.length === count) break;
  }
  if (!chosenOptions.length) return [];

  const ideal = ranked.slice(0, pick).sort((a, b) => a - b).join();
  return chosenOptions.map(({ line }) => ({
    line,
    people,
    parts: line.map((n) => ({ number: n, count: votes[n] })),
    adjusted: line.join() !== ideal,
  }));
}

export const tiebreak = (input) => tiebreakOptions({ ...input, count: 1 })[0] ?? null;

// One short sentence per number, for the screen.
export function explain(result) {
  return result.parts.map((p) => {
    if (p.count === result.people && result.people > 1) return `${p.number}: chosen by all ${result.people} cousins`;
    if (p.count > 0) return `${p.number}: chosen by ${p.count} of ${result.people} cousins`;
    return `${p.number}: nobody chose it; added because the logics rate it well`;
  });
}
