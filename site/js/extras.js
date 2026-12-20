// Admin panel: read a MaxMillions / MAXPLUS screenshot, check it, and save it for everyone.
import { readLines } from './gemini.js';
import { runWorkflow } from './github.js';
import { matches } from './engine.js';
import { game } from './game.js';
import { savedToken, stored } from './store.js';

const KEY = 'luckyCousins.geminiKey';
const $ = (id) => document.getElementById(id);
const say = (text) => ($('extraInfo').textContent = text);

const toImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ type: file.type, data: reader.result.split(',')[1] });
    reader.onerror = () => reject(new Error('That file could not be opened.'));
    reader.readAsDataURL(file);
  });

const typedLines = () =>
  $('extraLines').value.split('\n').map((row) => (row.match(/\d+/g) ?? []).map(Number)).filter((l) => l.length);

function checkedLines() {
  const lines = typedLines();
  const bad = lines.findIndex(
    (l) => l.length !== game.pick || new Set(l).size !== game.pick || l.some((n) => n < 1 || n > game.pool),
  );
  if (!lines.length) throw new Error('There are no lines yet.');
  if (bad >= 0) throw new Error(`Row ${bad + 1} needs ${game.pick} different numbers from 1 to ${game.pool}.`);
  return lines;
}

// `linesFor(date)` gives every line that existed before that draw; `reload` refreshes the page data.
export function setupExtras({ linesFor, reload }) {
  const keyState = () => {
    $('keyInfo').textContent = stored((s) => s.getItem(KEY)) ? 'A Gemini key is saved on this device.' : 'No Gemini key saved.';
  };
  $('saveKey').onclick = () => {
    const value = $('geminiKey').value.trim();
    if (value) stored((s) => s.setItem(KEY, value));
    $('geminiKey').value = '';
    keyState();
  };
  $('forgetKey').onclick = () => {
    stored((s) => s.removeItem(KEY));
    keyState();
  };
  keyState();

  $('readShot').onclick = async () => {
    const key = stored((s) => s.getItem(KEY));
    const files = [...$('shot').files];
    if (!key) return say('Save your Gemini key first.');
    if (!files.length) return say('Choose a screenshot first.');
    $('readShot').disabled = true;
    say('Reading…');
    try {
      let rejected = 0;
      const found = [];
      for (const file of files) {
        const result = await readLines(key, await toImage(file), game);
        found.push(...result.lines);
        rejected += result.rejected;
      }
      $('extraLines').value = found.map((l) => l.join(' ')).join('\n');
      say(`Read ${found.length} lines${rejected ? `; ${rejected} unreadable ones were left out` : ''}. Compare them with your screenshot before saving.`);
    } catch (error) {
      say(error.message);
    }
    $('readShot').disabled = false;
  };

  $('checkExtra').onclick = () => {
    try {
      const lines = checkedLines();
      const rows = linesFor($('extraDate').value).map(({ name, line }) => {
        const counts = lines.map((l) => matches(line, l).length);
        const wins = counts.filter((n) => n === game.pick).length;
        const item = document.createElement('li');
        item.textContent = wins
          ? `${name}: WINNING LINE, all ${game.pick} match. Confirm with your lottery operator.`
          : `${name}: no win, best ${Math.max(...counts)} of ${game.pick}.`;
        return item;
      });
      $('extraResult').replaceChildren(...rows);
      say(`Checked against ${lines.length} lines.`);
    } catch (error) {
      say(error.message);
    }
  };

  $('saveExtra').onclick = async () => {
    const token = savedToken();
    if (!token) return say('Save your GitHub token first (above).');
    let lines;
    try {
      lines = checkedLines();
    } catch (error) {
      return say(error.message);
    }
    $('saveExtra').disabled = true;
    say('Saving. This takes about a minute…');
    const date = $('extraDate').value;
    const kind = $('extraKind').value;
    try {
      await runWorkflow(token, { game: game.id, date, [kind]: lines.map((l) => l.join(' ')).join(';') });
      // Saved lines cannot be removed from the page, so they must not be sent twice.
      $('extraLines').value = '';
      $('extraResult').replaceChildren();
      await reload();
      say(`Saved ${lines.length} ${kind === 'maxplus' ? 'MAXPLUS' : 'MaxMillions'} lines for the ${date} draw, for everyone.`);
    } catch (error) {
      say(`Not saved: ${error.message}`);
    }
    $('saveExtra').disabled = false;
  };
}
