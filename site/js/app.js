import { POOL, PICK, TOTAL, rank } from './combinations.js';
import { game, useGame } from './game.js';
import { STRATEGIES, activeStrategies } from './strategies.js';
import { chanceHits, matches, predict, replay, torontoToday, upcoming } from './engine.js';
import { SHAPES, avoiding, isTypical, lineKeys, measure, randomLine } from './shapes.js';
import { closest, frequencies, positions, tests } from './analysis.js';
import { compare } from './compare.js';
import { createCalendar } from './calendar.js';
import { createBoxes } from './numberboxes.js';
import { decideAdd, openPicks, resetPicks, setPicksDraws, setTiebreakTools, setupPicks } from './picks.js';
import { setupNotify } from './notify.js';
import { openBuyPage, setupBuying } from './buying.js';
import { startClock } from './clock.js';
import { FIRST_SCORED } from './rules.js';
import { runWorkflow } from './github.js';
import { proxyFetch } from './proxy.js';
import { startGate } from './gate.js';
import { setupExtras } from './extras.js';
import { setupPeople } from './people.js';
import { setupSettings } from './settings.js';
import { createApi } from './picks-api.js';
import { describePrize, prizeClass, prizeFor, totalPrizes } from './prizes.js';
import { addOwnNumber, ownNumbers, savedPicksLogin, savedToken } from './store.js';

const $ = (id) => document.getElementById(id);
const labels = Object.fromEntries(STRATEGIES.map((s) => [s.id, s.label]));
let shapeData = null;
// The engine replays every draw it learns from, so it works on the latest ones; statistics use them all.
const WINDOW = 150;
let recent = [];
// Winners before the engine's window: not learned from, but still skipped for the next draw.
const olderDraws = () => current.slice(0, Math.max(0, current.length - recent.length));
const fmt = (n) => n.toLocaleString('en-CA');
const longDate = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function card(n, index, hit) {
  const suit = Math.floor((n - 1) / 13);
  const rankName = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][(n - 1) % 13];
  const node = el('div', undefined, `card${suit === 1 || suit === 2 ? ' red' : ''}${hit ? ' hit' : ''}`);
  node.style.animationDelay = `${index * 0.08}s`;
  node.append(el('b', String(n)), el('span', `${rankName}${'♠♥♦♣'[suit]}`));
  return node;
}

function hand(numbers, winning = [], compact = false) {
  const node = el('div', undefined, `hand${compact ? ' compact' : ''}`);
  node.append(...numbers.map((n, i) => card(n, i, winning.includes(n))));
  return node;
}

function row(cells, tag = 'td') {
  const tr = el('tr');
  tr.append(...cells.map((c) => el(tag, String(c))));
  return tr;
}

// Shared by Generate and Rule finder; ranking is slow enough to do only once per data set.
let comparison = null;
function compareFor(draws) {
  comparison ??= compare(draws, upcoming(draws, torontoToday()).date, olderDraws());
  return comparison;
}

// The record behind a line, in the numbers the best pick is judged on.
const record = (l) => {
  const hits = l.history.map((h) => matches(h.line, h.draw.numbers).length);
  return `averaged ${l.average.toFixed(2)} matches over ${hits.length} draws, 3 or more in ${hits.filter((n) => n >= 3).length} of them, best ${l.best} of ${PICK}.`;
};

const signed = (z) => `${z < 0 ? '\u2212' : '+'}${Math.abs(z).toFixed(1)}`;

// About how high the best of `n` logics reaches above chance when none of them knows anything.
const bestByLuck = (n) => {
  if (n < 3) return 0;
  const root = Math.sqrt(2 * Math.log(n));
  return root - (Math.log(Math.log(n)) + Math.log(4 * Math.PI)) / (2 * root);
};

const note = (l, tried) =>
  `${l.detail ? `Now: ${l.detail}. Whatever held this place at each past draw ${record(l)}` : `This logic ${record(l)}`} ` +
  `That is ${signed(l.z)} standard errors from chance; the best of ${tried} logics reaches about ${signed(bestByLuck(tried))} by luck alone.`;

// Every logic, the best record first. The first few are open, the rest are folded away.
function pickBoxes(date, { logics, top }) {
  const eligible = logics.filter((l) => l.eligible);
  const box = (l) => lineBox(l === top ? `\u2605 Best pick: ${l.name}` : l.name, note(l, eligible.length), l.line, [], l === top, date);
  const rest = eligible.filter((l) => l !== top).sort((a, b) => b.average - a.average);
  const folded = el('details');
  folded.append(el('summary', `Show the other ${rest.length - 4} logics`), ...rest.slice(4).map(box));
  return [box(top), ...rest.slice(0, 4).map(box), ...(rest.length > 4 ? [folded] : [])];
}

function setupGenerate(draws) {
  const { date, missing } = upcoming(draws, torontoToday());
  $('nextTitle').textContent = `Next draw: ${longDate(date)}`;
  $('stale').hidden = !missing.length;
  $('stale').textContent = `Results are missing for ${missing.join(', ')}. The lines may change once they are added.`;
  $('picks').replaceChildren();
  $('dealInfo').hidden = true;
  const show = () => {
    const result = predict(draws, date, olderDraws());
    const found = compareFor(draws);
    if (found.scoredDraws) {
      $('picks').replaceChildren(
        el('p', 'The best pick is the line whose logic has the highest average so far, not the highest single draw. Every line still has the same chance of winning.', 'small'),
        ...pickBoxes(date, found),
      );
    } else {
      $('picks').replaceChildren(lineBox('Blended engine', 'More results are needed before rules can be ranked.', result.line, [], false, date));
    }
    $('comboInfo').textContent =
      `Combination #${fmt(rank(result.line))} of ${fmt(TOTAL)}. Learned from ${result.usedDraws} draws.`;
    $('reasons').replaceChildren(
      ...result.line.map((n) => {
        const why = result.reasons[n].map((id) => labels[id]).join(', ');
        return el('li', `${n}: ${why || 'combined score across methods'}`);
      }),
    );
    $('dealInfo').hidden = false;
  };
  $('ownOut').replaceChildren();
  drawOwnHistory();
  $('own').onclick = () => {
    $('ownOut').replaceChildren(el('p', 'Working\u2026'));
    setTimeout(() => {
      try {
        // Past winners, every line the logics make for this draw, and the rare shapes are all left out.
        const logicLines = compareFor(draws).logics.map((l) => ({ numbers: l.line }));
        const skip = new Set([...lineKeys(current), ...lineKeys(logicLines)]);
        const line = randomLine(skip);
        if (!line) throw new Error('no line could be made');
        addOwnNumber(game.id, { line, date });
        drawOwnHistory();
        $('ownOut').replaceChildren(
          lineBox('My own number', 'A new random line each time. It skips the logic lines, past winners and rare shapes, and has the same chance as any other line.', line, [], false, date),
        );
      } catch (error) {
        $('ownOut').replaceChildren(el('p', `Could not generate: ${error.message}`, 'warning'));
      }
    }, 30);
  };
  $('deal').onclick = () => {
    $('picks').replaceChildren(el('p', 'Working…'));
    setTimeout(() => {
      try {
        show();
      } catch (error) {
        $('picks').replaceChildren(el('p', `Could not generate: ${error.message}`, 'warning'));
      }
    }, 30);
  };
}

function setupResults(draws) {
  const sorted = [...draws].sort((a, b) => b.date.localeCompare(a.date));
  const last = sorted[0];
  if (!last) return;
  $('latest').replaceChildren(
    el('h3', `Latest: ${longDate(last.date)}`),
    el('p', `Bonus number ${last.bonus}`),
    hand(last.numbers, [], true),
  );
  $('resultsTable').replaceChildren(
    row(['Date', 'Winning numbers', 'Bonus'], 'th'),
    ...sorted.map((d) => row([d.date, d.numbers.join(' '), d.bonus])),
  );
}

function setupReplay(steps) {
  let index = 0;
  let total = 0;
  const show = () => {
    const step = steps[index++];
    total += step.matched.length;
    const moves = activeStrategies()
      .filter((s) => step.picks[s.id].length)
      .map((s) => ({ label: s.label, change: step.after[s.id] - step.before[s.id] }))
      .sort((a, b) => b.change - a.change);
    const up = moves.slice(0, 3).filter((m) => m.change > 0).map((m) => m.label).join(', ');
    const down = moves.slice(-3).filter((m) => m.change < 0).map((m) => m.label).join(', ');
    $('replayOut').replaceChildren(
      el('h3', `Draw ${index} of ${steps.length}: ${longDate(step.draw.date)}`),
      el('p', 'Engine line'),
      hand(step.line, step.draw.numbers, true),
      el('p', `Winning numbers (bonus ${step.draw.bonus})`),
      hand(step.draw.numbers, step.line, true),
      wonLine('Would have won:', step.line, step.draw),
      el('p', `Matched ${step.matched.length} of ${PICK}. Average so far: ${(total / index).toFixed(2)} (chance is ${chanceHits().toFixed(2)}).`),
      el('p', `Winning combination #${fmt(rank(step.draw.numbers))}.`),
      el('p', `Weight went up: ${up || 'none'}. Went down: ${down || 'none'}.`, 'small'),
    );
    $('step').disabled = index >= steps.length;
  };
  $('step').onclick = show;
  $('restart').onclick = () => {
    index = 0;
    total = 0;
    $('replayOut').replaceChildren();
    $('step').disabled = !steps.length;
  };
  $('step').disabled = !steps.length;
  $('replayOut').replaceChildren();
}

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attributes, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function tip(node, text) {
  const box = $('tooltip');
  node.addEventListener('pointermove', (e) => {
    box.textContent = text;
    box.hidden = false;
    box.style.left = `${Math.min(e.clientX + 12, window.innerWidth - box.offsetWidth - 8)}px`;
    box.style.top = `${e.clientY + 12}px`;
  });
  node.addEventListener('pointerleave', () => (box.hidden = true));
}

// One-series chart on a single y axis; `draw` adds the marks.
function chart(label, max, tickLabel, draw) {
  const size = { width: 720, height: 240, left: 48, right: 8, top: 8, bottom: 22 };
  const root = svg('svg', { viewBox: `0 0 ${size.width} ${size.height}`, role: 'img', 'aria-label': label });
  const y = (v) => size.top + (1 - v / max) * (size.height - size.top - size.bottom);
  for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
    const v = max * fraction;
    root.append(
      svg('line', { x1: size.left, x2: size.width - size.right, y1: y(v), y2: y(v) }),
      svg('text', { x: size.left - 6, y: y(v) + 4, 'text-anchor': 'end' }, tickLabel(v)),
    );
  }
  draw(root, y, size);
  return root;
}

function positionChart(rows) {
  return chart('Combination position of each winning line, oldest to newest', TOTAL, (v) => `${Math.round(v / 1e6)}M`, (root, y, size) => {
    const step = (size.width - size.left - size.right) / rows.length;
    rows.forEach((r, i) => {
      const x = size.left + step * (i + 0.5);
      const group = svg('g', {});
      group.append(
        svg('rect', { class: 'hit-area', x: x - step / 2, y: y(r.position) - 10, width: step, height: 20 }),
        svg('circle', { class: 'mark', cx: x, cy: y(r.position), r: 4 }),
      );
      tip(group, `${r.date}: #${fmt(r.position)} (${r.numbers.join(' ')})`);
      root.append(group);
    });
    root.append(
      svg('text', { x: size.left, y: size.height - 4 }, rows[0].date),
      svg('text', { x: size.width - size.right, y: size.height - 4, 'text-anchor': 'end' }, rows.at(-1).date),
    );
  });
}

function frequencyChart(counts) {
  const max = Math.max(4, Math.ceil(Math.max(...counts) / 4) * 4);
  return chart(`Times each number from 1 to ${POOL} was drawn`, max, String, (root, y, size) => {
    const step = (size.width - size.left - size.right) / POOL;
    counts.forEach((count, i) => {
      const x = size.left + step * i;
      const height = y(0) - y(count);
      const radius = Math.min(4, height);
      const width = step - 2;
      const group = svg('g', {});
      group.append(
        svg('rect', { class: 'hit-area', x, y: size.top, width: step, height: y(0) - size.top }),
        svg('path', {
          class: 'mark',
          d: `M${x + 1},${y(0)}v${radius - height}q0,${-radius} ${radius},${-radius}h${width - 2 * radius}q${radius},0 ${radius},${radius}v${height - radius}z`,
        }),
      );
      tip(group, `Number ${i + 1}: drawn ${count} times`);
      root.append(group);
      if (i === 0 || (i + 1) % 13 === 0) {
        root.append(svg('text', { x: x + step / 2, y: size.height - 4, 'text-anchor': 'middle' }, String(i + 1)));
      }
    });
  });
}

function setupPatterns(draws) {
  if (!draws.length) return;
  const rows = positions(draws);
  $('positionChart').replaceChildren(positionChart(rows));
  $('frequencyChart').replaceChildren(frequencyChart(frequencies(draws)));
  $('testTable').replaceChildren(
    row(['Question', 'Test', 'Answer'], 'th'),
    ...tests(draws).map((t) =>
      row([t.name, `${t.detail} p = ${t.p.toFixed(2)}`, t.unusual ? 'Unusual: worth watching' : 'No: looks like chance']),
    ),
  );
  const near = closest(draws);
  if (near) {
    $('closest').textContent =
      `Closest two winning lines so far: ${near.a.date} and ${near.b.date}, ${fmt(near.gap)} positions apart.`;
  }
  $('positionTable').replaceChildren(
    row(['Date', 'Numbers', 'Position', 'Digit sum', 'Jump from previous'], 'th'),
    ...[...rows].reverse().map((r) =>
      row([r.date, r.numbers.join(' '), fmt(r.position), r.digits, r.jump === null ? '' : fmt(r.jump)]),
    ),
  );
}

// How common each shape is among all lines, and how often it turned up in the real draws.
function setupShapes(draws) {
  const counted = shapeData?.[game.id];
  if (!counted || !draws.length) return;
  const share = (n) => `${((n / counted.total) * 100).toFixed(2)}%`;
  const seen = Object.fromEntries(SHAPES.map((s) => [s.id, 0]));
  let avoided = 0;
  for (const { numbers } of draws) {
    const f = measure([...numbers].sort((a, b) => a - b));
    for (const s of SHAPES) if (s.hit(f)) seen[s.id]++;
    if (!isTypical([...numbers].sort((a, b) => a - b))) avoided++;
  }
  const expected = (n) => ((n / counted.total) * draws.length).toFixed(1);
  $('shapeIntro').textContent =
    `All ${fmt(counted.total)} possible lines were counted. None of these shapes is impossible: each has the same chance as any other line. ` +
    `"In real draws" is how many of the ${draws.length} draws so far had the shape, "Expected" is what chance alone gives.`;
  $('shapeTable').replaceChildren(
    row(['Shape', 'Generator', 'Lines', 'Share', 'In real draws', 'Expected'], 'th'),
    ...SHAPES.map((s) =>
      row([s.label, s.avoid ? 'avoids' : 'counts only', fmt(counted.counts[s.id]), share(counted.counts[s.id]), seen[s.id], expected(counted.counts[s.id])]),
    ),
    row(['Any shape the generator avoids', '', fmt(counted.avoided), share(counted.avoided), avoided, expected(counted.avoided)]),
  );
  $('shapeNote').textContent =
    `Lines skip shapes that rarely turn up: three in a row, all odd or all even, all in one half, starting 1, 2, ending with the two highest numbers, only numbers 31 or under, or a sum in the outer 10%. ` +
    `That leaves out ${share(counted.avoided)} of all ${fmt(counted.total)} lines. Every line still has the same chance of winning, so this does not improve your odds.`;
}

// How many lines the generator really chooses from, and whether winning lines ever repeat.
function setupAbout(draws) {
  const counted = shapeData?.[game.id];
  if (!counted || !draws.length) return;
  const percent = (n) => `${((n / counted.total) * 100).toFixed(2)}%`;
  const winners = lineKeys(draws);
  // Winners that a shape rule already skips are not counted twice.
  const openWinners = [...winners].filter((key) => isTypical(key.split(',').map(Number))).length;
  const left = counted.total - counted.avoided - openWinners;
  $('skipIntro').textContent =
    `Lines are chosen from ${fmt(left)} of the ${fmt(counted.total)} possible lines. ` +
    `${percent(counted.total - left)} are skipped. This does not change anyone's chance of winning: it only narrows the choice.`;
  $('skipTable').replaceChildren(
    row(['', 'Lines', 'Share'], 'th'),
    row(['All possible lines', fmt(counted.total), '100%']),
    row(['Skipped for their shape', fmt(counted.avoided), percent(counted.avoided)]),
    row([`Skipped because they already won (${winners.size} different winning lines so far)`, fmt(openWinners), percent(openWinners)]),
    row(['Lines left to choose from', fmt(left), percent(left)]),
  );
  $('skipShapes').replaceChildren(
    row(['Shape that is skipped', 'Lines', 'Share'], 'th'),
    ...SHAPES.filter((s) => s.avoid).map((s) => row([s.label, fmt(counted.counts[s.id]), percent(counted.counts[s.id])])),
  );
  $('researchNote').textContent =
    game.id === 'on49' && draws.length > 2000
      ? 'Checked on 21 December 2026 over all 2,998 scored Ontario 49 draws since 1997: the best of 26 logics (Neighbours and repeats) was +1.7 standard errors from chance, which is what luck alone gives for the best of that many. The blended engine was +0.1, and the logic that looked best over the last 180 draws (Combination position, +3.3) was +0.7 over the whole history. Nothing beat chance.'
      : '';
  $('oldNewNote').textContent =
    game.id === 'on49' && draws.length > 2000
      ? 'Old against new, checked on 21 December 2026: each logic was scored on the 1,885 draws from 1997 to 2015, then on the 1,113 draws from 2016 on. The five best on the old draws averaged +0.60 standard errors from chance, and the same five averaged +0.20 on the newer draws, so their lead faded back toward zero, as luck would do. Plain random picking scored +1.63 on the newer draws, so a positive score there is not evidence of a method. Splitting at May 2019, when the draw moved to a certified random number generator, gave no consistent winner either.'
      : '';
  const repeats = draws.length - winners.size;
  const expected = (draws.length * (draws.length - 1)) / 2 / counted.total;
  $('repeatInfo').textContent =
    `${draws.length} winning lines so far: ${winners.size} different, ${repeats ? `so ${repeats} came up again` : 'none came up again'}. ` +
    `By chance alone, ${expected < 0.01 ? 'essentially no repeated pairs' : `about ${expected.toFixed(2)} repeated ${expected >= 1.5 ? 'pairs' : 'pair'}`} would be expected among that many draws` +
    `${expected < 0.05 ? ', so there are far too few draws to say anything' : ''}. ` +
    `Each draw is independent, so a line that already won is exactly as likely next time as any other. Skipping the ${fmt(openWinners)} winners removes only ${percent(openWinners)} of the lines.`;
}

function extraPrizes(draw, line) {
  if (!game.extras) return [];
  return [['maxmillions', 'MaxMillions'], ['maxplus', 'MAXPLUS']].map(([field, name]) => {
    const lines = draw[field];
    if (!lines?.length) return `${name}: not entered for this draw.`;
    const best = Math.max(...lines.map((l) => matches(line, l).length));
    const wins = lines.filter((l) => matches(line, l).length === PICK).length;
    return wins
      ? `${name}: all ${PICK} match ${wins} line(s)! Confirm with your lottery operator.`
      : `${name}: no win. Best was ${best} of ${PICK} across ${lines.length} lines (only ${PICK} of ${PICK} pays).`;
  });
}

const wonText = (line, draw) => describePrize(prizeFor(game.id, line, draw.numbers, draw.bonus));

// The prize as a coloured pill, so a win stands out at a glance.
function wonNode(line, draw) {
  const prize = prizeFor(game.id, line, draw.numbers, draw.bonus);
  return el('span', describePrize(prize), `win ${prizeClass(prize)}`);
}

function wonLine(prefix, line, draw) {
  const p = el('p', `${prefix} `);
  p.append(wonNode(line, draw));
  return p;
}

function totalText(lines, draw) {
  const t = totalPrizes(game.id, lines, draw);
  const parts = [];
  if (t.cash) parts.push(`$${t.cash.toLocaleString('en-CA')} in set prizes`);
  if (t.free) parts.push(`${t.free} Free Play`);
  if (t.other) parts.push(`${t.other} prize(s) whose amount OLG sets each draw`);
  return `If all ${t.lines} lines had been bought ($${t.cost.toLocaleString('en-CA')}): ${parts.join(', ') || 'no prize'}. This only looks back; it does not mean any logic wins.`;
}

const validLine = (line) => line.length === PICK && new Set(line).size === PICK && line.every((n) => n >= 1 && n <= POOL);

// Lines made before an older draw, from the 150 draws that preceded it. Kept because ranking takes a moment.
const earlier = new Map();
function linesBefore(date) {
  if (!earlier.has(date)) {
    const prior = current.filter((d) => d.date < date);
    const window = prior.slice(-WINDOW);
    earlier.set(
      date,
      prior.length < FIRST_SCORED
        ? []
        : compare(window, date, prior.slice(0, prior.length - window.length)).logics
            .filter((l) => l.shown)
            .map((l) => ({ name: l.name, past: { line: l.line, detail: l.detail } })),
    );
  }
  return earlier.get(date);
}

let checkBoxes = null;
const ownLine = () => checkBoxes?.line() ?? [];
const buildBoxes = () => (checkBoxes = createBoxes($('checkLine'), PICK, POOL));

function setupCheck(draws) {
  if (!draws.length) return;
  earlier.clear();
  const showDate = (date) => {
    $('checkDate').value = date;
    $('checkChosen').textContent = longDate(date);
  };
  showDate(draws[draws.length - 1].date);
  const toggle = (open) => {
    $('checkPicker').hidden = !open;
    $('checkOpen').setAttribute('aria-expanded', String(open));
    $('checkOpen').textContent = open ? 'Close calendar' : 'Pick another date';
  };
  toggle(false);
  $('checkOpen').onclick = () => toggle($('checkPicker').hidden);
  createCalendar($('checkPicker'), draws.map((d) => d.date), (date) => {
    toggle(false);
    showDate(date);
    $('checkOut').replaceChildren();
    $('checkLines').replaceChildren(el('p', 'Working\u2026'));
    setTimeout(() => {
      try {
        renderCheck();
      } catch (error) {
        $('checkLines').replaceChildren(el('p', `Could not check: ${error.message}`, 'warning'));
      }
    }, 30);
  });
  buildBoxes();
  $('checkLines').replaceChildren();
  $('checkOut').replaceChildren();
  $('runCheck').onclick = () => {
    const line = ownLine();
    if (!validLine(line)) {
      $('checkOut').replaceChildren(el('p', `Enter ${PICK} different numbers from 1 to ${POOL}.`, 'warning'));
      return;
    }
    const draw = draws.find((d) => d.date === $('checkDate').value);
    $('checkOut').replaceChildren(
      el('h3', `Your line: ${matches(line, draw.numbers).length} of ${PICK}${line.includes(draw.bonus) ? ' plus the bonus' : ''}`),
      hand(line, draw.numbers, true),
      wonLine('It would have won:', line, draw),
      ...extraPrizes(draw, line).map((text) => el('p', text)),
    );
  };
}

// The winning numbers for the chosen draw, then every line that existed before it.
function renderCheck() {
  if (!recent.length) {
    $('ruleWindow').textContent = 'There are no results yet.';
    return;
  }
  const found = compareFor(recent);
  const chosen = $('checkDate').value;
  const draw = current.find((d) => d.date === chosen);
  const inWindow = recent.some((d) => d.date === chosen);
  const then = inWindow
    ? found.logics
        .filter((l) => l.shown)
        .map((l) => ({ name: l.name, past: l.history.find((h) => h.draw.date === chosen) }))
        .filter((l) => l.past)
    : linesBefore(chosen);
  // Draws too early to rank rules still have an engine line.
  if (!then.length && inWindow) then.push({ name: 'Blended engine', past: replay(recent).steps.find((s) => s.draw.date === chosen) });

  $('checkLines').replaceChildren(
    lineBox('Winning numbers', `Bonus ${draw.bonus}`, draw.numbers),
    ...(then.length ? [el('p', totalText(then.map((l) => l.past.line), draw), 'small')] : []),
    ...then.map(({ name, past }) => {
      const count = matches(past.line, draw.numbers).length;
      const wins = extraPrizes(draw, past.line).filter((text) => text.includes(`all ${PICK} match`));
      const detail = past.detail ? `${past.detail}. ` : '';
      return lineBox(name, `${detail}Matched ${count} of ${PICK}. ${wins.join(' ')}`, past.line, draw.numbers, false, '', wonNode(past.line, draw));
    }),
    ...(then.length <= 1 ? [el('p', 'Rule lines start once there are 20 earlier draws.', 'small')] : []),
  );
  renderLogicTable(found);
}

function renderLogicTable({ logics, scoredDraws }) {
  if (!scoredDraws) {
    $('ruleWindow').textContent = 'Logics are ranked once there are 20 earlier draws.';
    return;
  }
  const tried = logics.filter((l) => l.eligible).length;
  $('ruleWindow').textContent =
    `The last ${scoredDraws} draws, each predicted from earlier draws only. Chance averages ${chanceHits().toFixed(2)}. ` +
    'Rule 1 means whichever rule ranked first at the time. ' +
    `"Standard errors" says how far a logic is from chance: with ${tried} logics tried, the best one reaches about ${signed(bestByLuck(tried))} by luck alone, so only a lot more than that would mean something. ` +
    'The last column is not stored in advance: each logic works out its line for the next draw from all results so far.';
  $('logicTable').replaceChildren(
    row(['Logic', 'Average', 'Last 10', 'Best', 'Standard errors', 'Line for the next draw'], 'th'),
    ...[...logics]
      .sort((a, b) => b.average - a.average)
      .map((l) => row([l.name, l.average.toFixed(2), l.recent.toFixed(2), `${l.best} of ${PICK}`, signed(l.z), l.line.join(' ')])),
  );
}

function setupScore(steps, weights) {
  const stat = (label, value) => {
    const node = el('div', undefined, 'stat');
    node.append(el('span', label), el('strong', value));
    return node;
  };
  const summary = (name, counts) => {
    const average = counts.reduce((a, b) => a + b, 0) / (counts.length || 1);
    return [
      stat(`${name}: average matches`, average.toFixed(2)),
      stat(`${name}: best draw`, `${Math.max(0, ...counts)} of ${PICK}`),
    ];
  };
  const engine = el('div', undefined, 'stats');
  engine.append(...summary('Engine', steps.map((s) => s.matched.length)));
  const random = el('div', undefined, 'stats');
  random.append(...summary('Random', steps.map((s) => s.baseline.length)));
  $('scoreOut').replaceChildren(
    engine,
    random,
    el('p', `Over ${steps.length} draws. Pure chance averages ${chanceHits().toFixed(2)} matches.`),
  );
  $('weightTable').replaceChildren(
    row(['Method', 'Weight'], 'th'),
    ...activeStrategies()
      .sort((a, b) => weights[b.id] - weights[a.id])
      .map((s) => row([s.label, steps.some((x) => x.picks[s.id].length) ? weights[s.id].toFixed(2) : 'no data yet'])),
  );
}

function shareButton(numbers, date) {
  const share = el('button', 'Share on WhatsApp');
  share.type = 'button';
  share.onclick = () => {
    const text = `My numbers for ${game.name} on ${longDate(date)}: ${numbers.join(', ')}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  return share;
}

const picksApi = createApi();

// Puts the line on the Picks board as the signed-in person's own pick for that draw.
function saveButton(numbers, date) {
  const wrap = el('span', undefined, 'save-pick');
  const save = el('button', game.id === 'lottomax' ? 'Save as my line for the group' : 'Save as my pick');
  save.type = 'button';
  const info = el('span', '', 'small');
  info.setAttribute('role', 'status');
  save.onclick = async () => {
    const me = savedPicksLogin();
    if (!me) return (info.textContent = 'Please sign in again.');
    save.disabled = true;
    info.textContent = 'Saving\u2026';
    try {
      const choice = await decideAdd(me, game.id, date);
      if (choice.action === 'cancel') {
        info.textContent = 'Not saved.';
        save.disabled = false;
        return;
      }
      if (choice.action === 'replace') {
        await picksApi.edit(me.token, choice.id, numbers);
        info.textContent = 'Replaced your waiting line. See it in the Picks tab.';
      } else {
        const result = await picksApi.add(me.token, { game: game.id, date, numbers });
        info.textContent = result.voted ? 'Someone suggested this line already: your vote was counted.' : 'Saved. See and delete it in the Picks tab.';
      }
    } catch (error) {
      info.textContent = error.by ? `${error.message} Pick a different line.` : error.message;
      save.disabled = false;
    }
  };
  wrap.append(save, ' ', info);
  return wrap;
}

// Every number made with the auto button since sign-in, newest first.
function drawOwnHistory() {
  const list = ownNumbers(game.id);
  if (!list.length) return $('ownHistory').replaceChildren();
  $('ownHistory').replaceChildren(
    el('h3', `My numbers this session (${list.length})`),
    el('p', 'They stay until you press Lock. Share any of them again.', 'small'),
    ...list.map((entry) => {
      const row = el('div', undefined, 'own-row');
      row.append(el('strong', entry.line.join(' \u00b7 ')), el('span', `for ${longDate(entry.date)}`, 'small'), shareButton(entry.line, entry.date), saveButton(entry.line, entry.date));
      return row;
    }),
  );
}

function lineBox(title, note, numbers, winning = [], top = false, shareDate = '', badge = null) {
  const box = el('div', undefined, `line-box${top ? ' top' : ''}`);
  box.append(el('strong', title), el('span', note, 'small'), ...(badge ? [badge] : []), hand(numbers, winning, true));
  if (shareDate) {
    box.append(shareButton(numbers, shareDate), ' ', saveButton(numbers, shareDate));
  }
  return box;
}

// Ranking thousands of rules takes a moment, so it waits until the Check tab is opened.
let current = null;
let checkDrawn = false;
function openCheck() {
  if (checkDrawn || !current) return;
  checkDrawn = true;
  $('checkLines').replaceChildren(el('p', 'Working\u2026'));
  $('ruleWindow').textContent = 'Working\u2026';
  setTimeout(() => {
    try {
      renderCheck();
    } catch (error) {
      $('checkLines').replaceChildren(el('p', `Could not check: ${error.message}`, 'warning'));
      $('ruleWindow').textContent = `Could not check: ${error.message}`;
    }
  }, 30);
}

function render(draws) {
  current = draws;
  setPicksDraws(draws);
  recent = draws.slice(-WINDOW);
  comparison = null;
  checkDrawn = false;
  const { steps, weights } = replay(recent);
  $('since').textContent = draws.length
    ? `${draws.length} draws since ${longDate(draws[0].date)}${draws.length > WINDOW ? `; the engine learns from the latest ${WINDOW}` : ''}.`
    : '';
  setupResults(draws);
  setupGenerate(recent);
  setupReplay(steps);
  setupPatterns(draws);
  setupCheck(draws);
  setupScore(steps, weights);
  setupShapes(draws);
  setupAbout(draws);
  const chosen = $('extraDate').value;
  $('extraDate').replaceChildren(...[...recent].reverse().map((d) => new Option(d.date, d.date)));
  if (recent.some((d) => d.date === chosen)) $('extraDate').value = chosen;
  if (!$('check').hidden || !$('about').hidden) openCheck();
}

// The repository copy changes as soon as a result is saved, before the site is republished.
const sources = (file) => [
  `data/${file}`,
  `https://raw.githubusercontent.com/disazhar/Canadian-Lotto-Cousins/main/site/data/${file}`,
];

async function loadDraws(file = game.file) {
  const lists = await Promise.allSettled(
    sources(file).map(async (url) => {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }),
  );
  const good = lists.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!good.length) throw lists[0].reason;
  const latest = (list) => list.at(-1)?.date ?? '';
  return good.reduce((a, b) => (latest(b) > latest(a) || (latest(b) === latest(a) && JSON.stringify(b).length > JSON.stringify(a).length) ? b : a));
}

$('update').onclick = async () => {
  $('update').disabled = true;
  $('updateInfo').textContent = 'Checking…';
  try {
    const login = savedPicksLogin();
    const token = savedToken() || (login && (login.admin || login.buyer) ? 'shared' : '');
    let failure = '';
    if (token) {
      $('updateInfo').textContent = 'Fetching new results. This takes about a minute…';
      // Even if the run fails, reload: the result may already be saved.
      await runWorkflow(token, {}, token === 'shared' ? { fetchImpl: proxyFetch(login.token, 'github') } : {}).catch((error) => (failure = error.message));
    }
    const playing = game.id;
    const draws = await loadDraws();
    if (game.id !== playing) return;
    const known = new Set((current ?? []).map((d) => d.date));
    const added = draws.filter((d) => !known.has(d.date)).map((d) => d.date);
    if (JSON.stringify(draws) !== JSON.stringify(current)) render(draws);
    if (added.length) {
      $('updateInfo').textContent = `New result added: ${added.join(', ')}. Every tab is updated.`;
    } else if (failure) {
      $('updateInfo').textContent = `Could not fetch: ${failure}`;
    } else if (token) {
      $('updateInfo').textContent = 'Checked the results page just now: there is no newer result yet.';
    } else {
      const link = el('a', 'run the results check on GitHub');
      link.href = 'https://github.com/disazhar/Canadian-Lotto-Cousins/actions/workflows/update-and-deploy.yml';
      $('updateInfo').replaceChildren(
        'No newer result yet. They are collected automatically after each draw. If one is late, the page owner can ',
        link,
        ' (leave the boxes empty).',
      );
    }
  } catch (error) {
    $('updateInfo').textContent = `Could not check: ${error.message}`;
  }
  $('update').disabled = false;
};

$('tabs').addEventListener('click', (event) => {
  const tab = event.target.dataset.tab;
  if (!tab) return;
  for (const button of $('tabs').children) button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  for (const section of document.querySelectorAll('main section')) section.hidden = section.id !== tab;
  $('tooltip').hidden = true;
  if (tab === 'check' || tab === 'about') openCheck();
  if (tab === 'board') openPicks();
});

function describeGame() {
  $('gameLogo').src = game.logo;
  $('gameName').textContent = game.name;
  $('gameIntro').textContent = `Lucky Cousins picks for every ${game.daysText} draw. An unofficial fan page, not connected with any lottery operator.`;
  $('notice').textContent = `For fun only. ${game.name} draws are random: nothing here can predict them or improve the 1 in ${fmt(TOTAL)} chance of matching all ${PICK}. Play only what you can afford to lose.`;
  $('positionIntro').textContent = `Every ${PICK}-number line has a position from 1 to ${fmt(TOTAL)} in sorted order.`;
  $('yourLabel').textContent = `Your ${PICK} numbers`;
  $('since').textContent = `Draw data from ${longDate(game.start)}.`;
  $('sourceLink').href = `https://lotteryexplorer.com/en/${game.id === 'on49' ? 'ontario49' : 'lottomax'}/winning-numbers/`;
  $('extras').hidden = !game.extras;
  resetPicks();
}

// Every line that existed before a draw, for checking a screenshot against it.
function linesFor(date) {
  const lines = compareFor(recent).logics
    .filter((l) => l.eligible)
    .map((l) => ({ name: l.name, line: l.history.find((h) => h.draw.date === date)?.line }))
    .filter((l) => l.line);
  const own = ownLine();
  if (validLine(own)) lines.push({ name: 'Your own line', line: own });
  if (!lines.length) lines.push({ name: 'Blended engine', line: replay(recent).steps.find((s) => s.draw.date === date).line });
  return lines;
}

async function openGame(id) {
  useGame(id);
  current = null;
  describeGame();
  $('tabs').querySelector('[data-tab="generate"]').click();
  for (const field of ['updateInfo', 'extraInfo']) $(field).textContent = '';
  extrasPanel.reset();
  $('app').classList.add('loading');
  $('status').hidden = false;
  $('status').textContent = 'Loading results\u2026';
  try {
    const draws = await loadDraws();
    shapeData ??= await fetch('data/shapes.json').then((r) => r.json()).catch(() => null);
    if (game.id !== id) return; // the visitor switched games while this was loading
    render(draws);
    $('status').hidden = true;
    $('app').classList.remove('loading');
  } catch (error) {
    if (game.id !== id) return;
    $('status').textContent = `Could not load results: ${error.message}`;
  }
}

async function reload() {
  const playing = game.id;
  const draws = await loadDraws();
  if (game.id === playing) render(draws);
}

const extrasPanel = setupExtras({ linesFor, reload });
setupSettings();
setupPeople();
setupBuying({ loadDraws });
setupNotify();

// What the tiebreaker needs: the logics' rating of each number, and the checks a line must pass.
setTiebreakTools(() => {
  if (!current || !recent.length) return null;
  const date = upcoming(current, torontoToday()).date;
  const result = predict(recent, date, olderDraws());
  const blend = Array.from({ length: POOL }, (_, i) => Object.keys(result.scores).reduce((sum, id) => sum + (result.weights[id] ?? 1) * result.scores[id][i], 0));
  const low = Math.min(...blend);
  const span = Math.max(...blend) - low;
  const logicLines = compareFor(recent).logics.map((l) => ({ numbers: l.line }));
  const share = (n) => logicLines.filter((l) => l.numbers.includes(n)).length / (logicLines.length || 1);
  const skip = new Set([...lineKeys(current), ...lineKeys(logicLines)]);
  return {
    score: (n) => (span ? (blend[n - 1] - low) / span : 0) + share(n),
    valid: (line) => avoiding(skip, () => isTypical(line)),
  };
});
startGate(openGame);
startClock();
setupPicks();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
