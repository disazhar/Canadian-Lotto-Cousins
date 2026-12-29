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
  const who = Array.from({ length: pool + 1 }, () => new Set());
  for (const l of lines) {
    for (const n of l.numbers) {
      votes[n] += l.weight;
      for (const name of l.names ?? []) who[n].add(name);
    }
  }
  const value = (n) => votes[n] * 1000 + score(n);
  const ranked = Array.from({ length: pool }, (_, i) => i + 1).sort((a, b) => value(b) - value(a) || a - b);

  const chosenOptions = [];
  let work = null;
  for (const width of [pick + 7, pick + 13, pick + 19]) {
    const found = [];
    const top = ranked.slice(0, Math.min(width, pool));
    const stats = { width: top.length, tried: 0, weaker: 0, failed: 0 };
    combinations(top, pick, (chosen) => {
      stats.tried++;
      const total = chosen.reduce((sum, n) => sum + value(n), 0);
      if (found.length >= KEEP && total <= found[found.length - 1].total) return void stats.weaker++;
      const line = [...chosen].sort((a, b) => a - b);
      if (!valid(line)) return void stats.failed++;
      found.push({ line, total });
      found.sort((a, b) => b.total - a.total);
      if (found.length > KEEP) found.pop();
    });
    chosenOptions.length = 0;
    work = { ...stats, numbers: top.map((n) => ({ number: n, count: votes[n], names: [...who[n]] })), kept: found.length };
    for (const [i, option] of found.entries()) {
      if (chosenOptions.every((o) => o.line.filter((n) => option.line.includes(n)).length <= pick - 2)) chosenOptions.push({ ...option, place: i + 1 });
      if (chosenOptions.length === count) break;
    }
    if (chosenOptions.length === count) break;
  }
  if (!chosenOptions.length) return [];

  const ideal = ranked.slice(0, pick).sort((a, b) => a - b).join();
  // Where a number stands among the numbers with the same number of cousins behind it (best logic score first).
  const standing = (n) => {
    const same = ranked.filter((m) => votes[m] === votes[n]).sort((a, b) => score(b) - score(a) || a - b);
    return { rank: same.indexOf(n) + 1, of: same.length };
  };
  const detail = (n) => ({ number: n, count: votes[n], names: [...who[n]], ...standing(n) });
  return chosenOptions.map(({ line, place }) => ({
    line,
    place,
    work,
    people,
    parts: line.map(detail),
    left: ranked.filter((n) => votes[n] > 0 && !line.includes(n)).map(detail),
    adjusted: line.join() !== ideal,
  }));
}

export const tiebreak = (input) => tiebreakOptions({ ...input, count: 1 })[0] ?? null;

// One sentence per number: who chose it and, among equals, how the logics ranked it.
export function explain(result) {
  return result.parts.map((p) => {
    const by = p.names.length ? ` (${p.names.join(', ')})` : '';
    if (p.count === 0) return `${p.number}: nobody chose it; the logics rate it ${p.rank} of ${p.of} unchosen numbers`;
    const all = p.count === result.people && result.people > 1 ? `all ${result.people} cousins` : `${p.count} of ${result.people} cousins`;
    const tie = p.of > 1 ? `; ${p.of} numbers had that many, the logics rate it ${p.rank} of ${p.of}` : '';
    return `${p.number}: chosen by ${all}${by}${tie}`;
  });
}

// Suggested numbers that did not make the line, so a skipped number can be explained.
export const leftOut = (result) => result.left.map((p) => `${p.number} (${p.names.join(', ') || 'nobody'}; rated ${p.rank} of ${p.of} with ${p.count} cousin${p.count === 1 ? '' : 's'})`);

// The working behind a line, in plain steps, for people who want to see how the combinations were handled.
export function working(result) {
  const w = result.work;
  const list = w.numbers.map((p) => `${p.number}${p.count ? ` (${p.count})` : ''}`).join(', ');
  return [
    `1. Every number from the suggested lines is scored: first by how many cousins chose it, then by how well the logics rate it. The best ${w.width} are: ${list}. The number in brackets is how many cousins chose it.`,
    `2. Every way of choosing a line from those ${w.width} numbers was tried: ${w.tried.toLocaleString('en-CA')} combinations.`,
    `3. ${w.failed.toLocaleString('en-CA')} were thrown out for a shape too rare for a draw, being a past winner, being a line the logics make, or having been played before. ${w.weaker.toLocaleString('en-CA')} more could not beat the ${w.kept} best lines already found.`,
    `4. The ${w.kept} best lines that were left were ranked by the total score of their numbers. This line ranked number ${result.place}.`,
    '5. Options are taken from the top of that ranking, skipping any that share more than all but two numbers with an earlier option, so the options really differ.',
  ];
}
