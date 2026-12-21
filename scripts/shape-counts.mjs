// Counts every possible line by shape, for both games: node scripts/shape-counts.mjs
import { writeFile } from 'node:fs/promises';
import { GAMES, useGame } from '../site/js/game.js';
import { PICK, POOL, TOTAL } from '../site/js/combinations.js';
import { SHAPES, isTypical, measure } from '../site/js/shapes.js';

const result = {};
for (const id of Object.keys(GAMES)) {
  useGame(id);
  const counts = Object.fromEntries(SHAPES.map((s) => [s.id, 0]));
  let avoided = 0;
  const f = {};
  const line = new Array(PICK);
  const walk = (start, i) => {
    if (i === PICK) {
      measure(line, f);
      for (const s of SHAPES) if (s.hit(f)) counts[s.id]++;
      if (!isTypical(line, f)) avoided++;
      return;
    }
    for (let n = start; n <= POOL - (PICK - i) + 1; n++) {
      line[i] = n;
      walk(n + 1, i + 1);
    }
  };
  walk(1, 0);
  result[id] = { total: TOTAL, counts, avoided };
  console.log(id, TOTAL, `${((avoided / TOTAL) * 100).toFixed(1)}% avoided`);
}
await writeFile(new URL('../site/data/shapes.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
