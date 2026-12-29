// Admin panel: read MaxMillions / MAXPLUS screenshots, check them, and save them for everyone.
import { readLines } from './gemini.js';
import { runWorkflow } from './github.js';
import { matches } from './engine.js';
import { game } from './game.js';
import { createApi } from './picks-api.js';
import { saveGeminiKey, saveToken, savedGeminiKey, savedPicksLogin, savedToken } from './store.js';

const $ = (id) => document.getElementById(id);
const say = (text) => ($('extraInfo').textContent = text);

const KINDS = [
  { field: 'maxmillions', name: 'MaxMillions', suffix: 'Maxmillions', files: [] },
  { field: 'maxplus', name: 'MAXPLUS', suffix: 'Maxplus', files: [] },
];
const part = (prefix, kind) => $(prefix + kind.suffix);

const toImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ type: file.type, data: reader.result.split(',')[1] });
    reader.onerror = () => reject(new Error('That file could not be opened.'));
    reader.readAsDataURL(file);
  });

const typedLines = (kind) =>
  part('lines', kind).value.split('\n').map((row) => (row.match(/\d+/g) ?? []).map(Number)).filter((l) => l.length);
const sameLine = (l) => [...l].sort((a, b) => a - b).join(' ');

function checkedLines(kind) {
  const lines = typedLines(kind);
  const bad = lines.findIndex(
    (l) => l.length !== game.pick || new Set(l).size !== game.pick || l.some((n) => n < 1 || n > game.pool),
  );
  if (bad >= 0) throw new Error(`${kind.name} row ${bad + 1} needs ${game.pick} different numbers from 1 to ${game.pool}.`);
  return lines;
}

function drawList(kind) {
  const list = part('list', kind);
  list.replaceChildren(
    ...kind.files.map((file) => {
      const item = document.createElement('li');
      item.append(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB) `);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.onclick = () => {
        kind.files = kind.files.filter((f) => f !== file);
        drawList(kind);
      };
      item.append(remove);
      return item;
    }),
  );
  part('read', kind).textContent = kind.files.length
    ? `Read ${kind.files.length} ${kind.name} screenshot${kind.files.length === 1 ? '' : 's'}`
    : `Read ${kind.name} screenshots`;
}

// `linesFor(date)` gives every line that existed before that draw; `reload` refreshes the page data.
function setupKeyBox() {
  const draw = () => {
    $('xKeyInfo').textContent = `Gemini key: ${savedGeminiKey() ? 'saved' : 'not saved'}. GitHub token: ${savedToken() ? 'saved' : 'not saved'}.`;
  };
  $('xKeySave').onclick = () => {
    const gemini = $('xGemini').value.trim();
    const token = $('xToken').value.trim();
    if (gemini) saveGeminiKey(gemini);
    if (token) saveToken(token);
    $('xGemini').value = $('xToken').value = '';
    draw();
    window.dispatchEvent(new Event('keys-changed'));
  };
  window.addEventListener('keys-changed', draw);
  draw();
}

export function setupExtras({ linesFor, reload }) {
  setupKeyBox();
  const busy = (on) => {
    for (const kind of KINDS) part('read', kind).disabled = on;
    $('saveExtra').disabled = on;
  };

  for (const kind of KINDS) {
    part('shot', kind).onchange = (event) => {
      // Every pick adds to the list, so screenshots can be added in several rounds.
      const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
      for (const file of event.target.files) if (!kind.files.some((f) => same(f, file))) kind.files.push(file);
      event.target.value = '';
      drawList(kind);
    };

    part('read', kind).onclick = async () => {
      const key = savedGeminiKey();
      if (!key) return say('Save your Gemini key under "Keys on this device" first.');
      if (!kind.files.length) return say(`Choose ${kind.name} screenshots first.`);
      const playing = game.id;
      const queue = [...kind.files];
      let rejected = 0;
      let added = 0;
      busy(true);
      try {
        for (const [i, file] of queue.entries()) {
          say(`Reading ${kind.name} screenshot ${i + 1} of ${queue.length}\u2026`);
          const result = await readLines(key, await toImage(file), game);
          if (game.id !== playing) return;
          rejected += result.rejected;
          // Whatever was typed meanwhile is kept: the box is read again after every screenshot.
          const rows = typedLines(kind);
          for (const line of result.lines) {
            if (!rows.some((r) => sameLine(r) === sameLine(line))) {
              rows.push(line);
              added++;
            }
          }
          part('lines', kind).value = rows.map((l) => l.join(' ')).join('\n');
          kind.files = kind.files.filter((f) => f !== file);
          drawList(kind);
        }
        say(`Read ${added} new ${kind.name} lines${rejected ? `; ${rejected} unreadable ones were left out` : ''}. Compare them with your screenshots before saving.`);
      } catch (error) {
        if (game.id === playing) say(`${error.message} ${queue.length - kind.files.length} of ${queue.length} screenshots were read; the rest are still in the list.`);
      } finally {
        busy(false);
      }
    };
  }

  const item = (text) => Object.assign(document.createElement('li'), { textContent: text });
  const verdict = (line, entered) => {
    const wins = entered.filter(({ lines }) => lines.some((l) => matches(line, l).length === game.pick));
    const best = Math.max(0, ...entered.flatMap(({ lines }) => lines.map((l) => matches(line, l).length)));
    return wins.length
      ? `WINNING LINE in ${wins.map((w) => w.kind.name).join(' and ')}, all ${game.pick} match. Confirm with your lottery operator.`
      : `no win, best ${best} of ${game.pick}.`;
  };

  // The lines the logics made, and every cousin's pick saved on the Picks board for that draw.
  const showCheck = async (entered, date) => {
    const rows = linesFor(date).map(({ name, line }) => item(`${name}: ${verdict(line, entered)}`));
    const me = savedPicksLogin();
    if (me) {
      try {
        const { picks } = await createApi().board(me.token, game.id, date);
        rows.push(item(picks.length ? `Picks on the board for this draw (${picks.length}):` : 'Nobody saved a pick on the board for this draw.'));
        for (const pick of picks) rows.push(item(`${pick.name}'s pick ${pick.numbers.join(' ')}: ${verdict(pick.numbers, entered)}`));
      } catch (error) {
        rows.push(item(`The cousins' picks could not be read: ${error.message}`));
      }
    }
    $('extraResult').replaceChildren(...rows);
  };

  $('checkExtra').onclick = async () => {
    try {
      const entered = KINDS.map((kind) => ({ kind, lines: checkedLines(kind) }));
      if (!entered.some((e) => e.lines.length)) throw new Error('There are no lines yet.');
      await showCheck(entered, $('extraDate').value);
      say(`Checked against ${entered.map((e) => `${e.lines.length} ${e.kind.name}`).join(' and ')} lines.`);
    } catch (error) {
      say(error.message);
    }
  };

  $('saveExtra').onclick = async () => {
    const token = savedToken();
    if (!token) return say('Save your GitHub token under "Keys on this device" first.');
    let entered;
    try {
      entered = KINDS.map((kind) => ({ kind, lines: checkedLines(kind) })).filter((e) => e.lines.length);
      if (!entered.length) throw new Error('There are no lines yet.');
    } catch (error) {
      return say(error.message);
    }
    const date = $('extraDate').value;
    const inputs = { game: game.id, date };
    for (const { kind, lines } of entered) inputs[kind.field] = lines.map((l) => l.join(' ')).join(';');
    busy(true);
    say('Saving. This takes about a minute\u2026');
    try {
      await runWorkflow(token, inputs);
      await showCheck(entered, date);
      // Saved lines cannot be removed from the page, so they must not be sent twice.
      // Rows added while saving stay in the box.
      for (const { kind, lines } of entered) {
        const sent = lines.map(sameLine);
        part('lines', kind).value = typedLines(kind).filter((l) => !sent.includes(sameLine(l))).map((l) => l.join(' ')).join('\n');
      }
      await reload();
      say(`Saved ${entered.map((e) => `${e.lines.length} ${e.kind.name}`).join(' and ')} lines for the ${date} draw, for everyone.`);
    } catch (error) {
      say(`Not saved: ${error.message}`);
    }
    busy(false);
  };

  for (const kind of KINDS) drawList(kind);

  return {
    reset() {
      for (const kind of KINDS) {
        kind.files = [];
        part('lines', kind).value = '';
        drawList(kind);
      }
      $('extraResult').replaceChildren();
    },
  };
}
