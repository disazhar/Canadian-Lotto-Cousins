// Adds results to site/data/draws.json.
//   node scripts/update-draws.mjs fetch
//   node scripts/update-draws.mjs add --date 2026-12-18 --numbers "1 2 3 4 5 6 7" --bonus 8
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { POOL, PICK } from '../site/js/combinations.js';
import { GAMES, game, useGame } from '../site/js/game.js';
import { isDrawDay, torontoToday } from '../site/js/engine.js';

const fileFor = () => fileURLToPath(new URL(`../site/data/${game.file}`, import.meta.url));

export function parseLines(text) {
  if (!/^[\d\s,;|+-]*$/.test(text)) throw new Error('Only numbers and separators are allowed.');
  return text
    .split(/[;|\n]/)
    .map((piece) => (piece.match(/\d+/g) ?? []).map(Number))
    .filter((line) => line.length)
    .map((line, i) => {
      if (line.length !== PICK) {
        throw new Error(`Line ${i + 1} has ${line.length} numbers; each line needs exactly ${PICK}, separated by ";".`);
      }
      return line.sort((a, b) => a - b);
    });
}

const inPool = (n) => Number.isInteger(n) && n >= 1 && n <= POOL;

function checkLine(line, what) {
  if (!Array.isArray(line) || line.length !== PICK || !line.every(inPool) || new Set(line).size !== PICK) {
    throw new Error(`${what} must be ${PICK} different numbers from 1 to ${POOL}.`);
  }
}

export function validate(draw) {
  const { date, numbers, bonus, maxmillions = [], maxplus = [] } = draw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || Number.isNaN(Date.parse(date)) || !isDrawDay(date)) {
    throw new Error(`"${date}" is not a ${game.daysText.replace(' and ', ' or ')} date (YYYY-MM-DD).`);
  }
  if (new Date(date).toISOString().slice(0, 10) !== date) throw new Error(`"${date}" does not exist.`);
  checkLine(numbers, `${date} winning numbers`);
  if (!inPool(bonus) || numbers.includes(bonus)) throw new Error(`${date} bonus must be 1-${POOL} and not a winning number.`);
  maxmillions.forEach((l, i) => checkLine(l, `${date} MaxMillions line ${i + 1}`));
  maxplus.forEach((l, i) => checkLine(l, `${date} MAXPLUS line ${i + 1}`));
}

// Returns a new list. Existing results are never overwritten unless `replace` is set.
export function merge(draws, incoming, { replace = false, today = torontoToday() } = {}) {
  const byDate = new Map(draws.map((d) => [d.date, d]));
  for (const draw of incoming) {
    const old = byDate.get(draw.date);
    const next = { ...old, ...draw };
    if (next.date > today) throw new Error(`${next.date} is in the future.`);
    for (const field of ['maxmillions', 'maxplus']) {
      // Extra lines can be pasted in batches; only `replace` overwrites them.
      if (!draw[field]?.length) {
        if (old?.[field]) next[field] = old[field];
        else delete next[field];
      } else if (old?.[field] && !replace) {
        const all = [...old[field], ...draw[field]];
        next[field] = [...new Map(all.map((line) => [line.join(), line])).values()];
      }
    }
    next.numbers = [...(next.numbers ?? [])].sort((a, b) => a - b);
    validate(next);
    if (old && !replace && (old.numbers.join() !== next.numbers.join() || old.bonus !== next.bonus)) {
      throw new Error(`${draw.date} already has different winning numbers. Use --replace to correct them.`);
    }
    byDate.set(draw.date, next);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function format(draws) {
  return `[\n${draws.map((d) => `  ${JSON.stringify(d)}`).join(',\n')}\n]\n`;
}

const SOURCES = { lottomax: 'lottomax', on49: 'ontario49' };

// Reads the results table: each row links to its date and holds 7 numbers then the bonus.
export function parseResultsPage(html) {
  return html.split('<tr').flatMap((chunk) => {
    const row = chunk.split('</tr>')[0];
    const date = row.match(new RegExp(`href="/en/${SOURCES[game.id]}/(\\d{4}-\\d{2}-\\d{2})/"`))?.[1];
    const values = [...row.matchAll(/>(\d{1,2})<\/div>/g)].map((m) => Number(m[1]));
    return date && values.length === PICK + 1 ? [{ date, numbers: values.slice(0, PICK), bonus: values[PICK] }] : [];
  });
}

async function fetchPage(page) {
  const url = `https://lotteryexplorer.com/en/${SOURCES[game.id]}/winning-numbers/${page > 1 ? `?page=${page}` : ''}`;
  const response = await fetch(url, { headers: { 'User-Agent': 'lotto-results-bot' } });
  if (!response.ok) throw new Error(`Results page returned ${response.status}.`);
  const found = parseResultsPage(await response.text());
  if (!found.length) throw new Error('No results found on the page; its layout may have changed.');
  return found;
}

// An empty history is filled back to the game's start date; later runs read one page.
async function fetchFromPage(backfill) {
  const found = [];
  for (let page = 1; page <= 10; page++) {
    found.push(...(await fetchPage(page)));
    if (!backfill || found.at(-1).date <= game.start) break;
  }
  return found;
}

// A second public archive (Lotto Max only). The first source can be a few days late, so rows it lacks are taken from here.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function parseArchivePage(html) {
  return html.split('<tr').flatMap((chunk) => {
    const row = chunk.split('</tr>')[0];
    const when = row.match(/>(\w+) (\d{1,2}) (\d{4})<\/a>/);
    const month = when ? MONTHS.indexOf(when[1]) + 1 : 0;
    const values = [...row.matchAll(/<li class="ball[^"]*">(\d{1,2})<\/li>/g)].map((m) => Number(m[1]));
    if (!month || values.length !== PICK + 1) return [];
    const date = `${when[3]}-${String(month).padStart(2, '0')}-${String(when[2]).padStart(2, '0')}`;
    return [{ date, numbers: values.slice(0, PICK), bonus: values[PICK] }];
  });
}

// Extra rows are trusted only when every draw both sources list agrees, so a wrong source cannot slip in.
export function addMissing(primary, archive) {
  const same = (a, b) => a.numbers.join() === b.numbers.join() && a.bonus === b.bonus;
  const known = new Map(primary.map((d) => [d.date, d]));
  const shared = archive.filter((d) => known.has(d.date));
  if (shared.length < 3 || shared.some((d) => !same(d, known.get(d.date)))) return primary;
  return [...primary, ...archive.filter((d) => !known.has(d.date))];
}

async function fetchArchive() {
  const response = await fetch('https://www.lottomaxnumbers.com/past-numbers', { headers: { 'User-Agent': 'lotto-results-bot' } });
  if (!response.ok) throw new Error(`Archive page returned ${response.status}.`);
  return parseArchivePage(await response.text());
}

// Uses the Lottizen API when a key is set, otherwise the public results page.
async function fetchDraws(backfill) {
  const key = process.env.RAPIDAPI_KEY;
  let found;
  if (!key || game.id !== 'lottomax') found = await fetchFromPage(backfill);
  else {
    const base = process.env.LOTTIZEN_API_URL || 'https://lottizen.com/api/v1';
    const headers = { 'X-RapidAPI-Key': key };
    if (process.env.RAPIDAPI_HOST) headers['X-RapidAPI-Host'] = process.env.RAPIDAPI_HOST;
    const response = await fetch(`${base}/games/lotto-max/draws?from=${game.start}&limit=500`, { headers });
    if (!response.ok) throw new Error(`Results API returned ${response.status}.`);
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error('Results API response has no data list.');
    found = data.map(({ date, numbers, bonus }) => ({ date, numbers, bonus }));
  }
  if (game.id !== 'lottomax') return found;
  const archive = await fetchArchive().catch((error) => {
    console.error(`Second source unavailable: ${error.message}`);
    return [];
  });
  const merged = addMissing(found, archive);
  console.log(`Second source: ${archive.length} draws read.`);
  return merged;
}

function manualDraw(args, existing) {
  const date = args.date?.trim();
  const draw = { date };
  if (args.numbers?.trim()) {
    const lines = parseLines(args.numbers);
    if (lines.length !== 1) throw new Error(`Winning numbers must be a single line of ${PICK}.`);
    draw.numbers = lines[0];
  } else if (!existing.some((d) => d.date === date)) {
    throw new Error('A new draw needs its winning numbers and bonus.');
  }
  if (args.bonus?.trim()) draw.bonus = Number(args.bonus);
  for (const field of ['maxmillions', 'maxplus']) {
    if (args[field]?.trim()) draw[field] = parseLines(args[field]);
  }
  return draw;
}

async function save(args, incoming) {
  const draws = JSON.parse(await readFile(fileFor(), 'utf8'));
  const next = format(merge(draws, incoming(draws), { replace: args.replace }));
  if (next === format(draws)) return console.log(`${game.name}: no changes.`);
  await writeFile(fileFor(), next);
  console.log(`${game.name}: saved.`);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      game: { type: 'string', default: process.env.INPUT_GAME || 'lottomax' },
      date: { type: 'string', default: process.env.INPUT_DATE },
      numbers: { type: 'string', default: process.env.INPUT_NUMBERS },
      bonus: { type: 'string', default: process.env.INPUT_BONUS },
      maxmillions: { type: 'string', default: process.env.INPUT_MAXMILLIONS },
      maxplus: { type: 'string', default: process.env.INPUT_MAXPLUS },
      replace: { type: 'boolean', default: process.env.INPUT_REPLACE === 'true' },
    },
  });
  if (positionals[0] === 'add') {
    useGame(values.game);
    return save(values, (draws) => [manualDraw(values, draws)]);
  }
  if (positionals[0] !== 'fetch') throw new Error('Use "fetch" or "add".');
  // Every game is fetched; one failing source must not stop the other.
  for (const id of Object.keys(GAMES)) {
    useGame(id);
    try {
      const have = JSON.parse(await readFile(fileFor(), 'utf8'));
      const known = new Set(have.map((d) => d.date));
      const found = await fetchDraws(!have.length);
      await save(values, () => found.filter((d) => d.date >= game.start && !known.has(d.date)));
    } catch (error) {
      console.error(`${game.name}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
