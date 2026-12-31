// The Picks tab: sign in as a cousin, see everyone's numbers for the next draw, add, edit and delete your own.
import { hashPassword } from './access.js';
import { MIN_PASSWORD, newSecret } from './secrets.js';
import { nextDraw } from './engine.js';
import { game } from './game.js';
import { createBoxes } from './numberboxes.js';
import { createApi } from './picks-api.js';
import { extraChecks, prizeClass } from './prizes.js';
import { rank, TOTAL } from './combinations.js';
import { explain, leftOut, tiebreakOptions, working } from './tiebreak.js';
import { money, scoreBoard } from './scoring.js';
import { forgetPicksLogin, savePicksLogin, savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();
const REFRESH_MS = 20000;

let boxes = null;
let editing = null;
let date = '';
let timer = null;

function node(tag, text, className) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
}

const expire = () => {
  forgetPicksLogin();
  window.dispatchEvent(new Event('session-expired'));
};
const say = (text) => ($('boardInfo').textContent = text);
const when = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric' });
const dayText = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

function chips(numbers, hits = []) {
  const row = node('span', undefined, 'chips');
  row.append(...numbers.map((n) => node('span', String(n), `chip${hits.includes(n) ? ' hit' : ''}`)));
  return row;
}

// Lines bought or used as the group line in earlier draws: "numbers" -> date.
let used = new Map();
const fmt = (n) => n.toLocaleString('en-CA');
const shortDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
// "Combination 12,345 of 133,784,560", plus a warning when this exact line was played before.
export function comboNote(numbers) {
  const before = used.get([...numbers].sort((a, b) => a - b).join(','));
  const note = node('p', `Combination ${fmt(rank(numbers))} of ${fmt(TOTAL)}.${before ? ` Already played on ${shortDay(before)}.` : ''}`, before ? 'warning' : 'small');
  return note;
}

let draws = [];
export const setPicksDraws = (list) => (draws = list);

function resetForm() {
  editing = null;
  boxes?.clear();
  $('boardSave').textContent = 'Save pick';
  $('boardCancel').hidden = true;
}

const STATUS = { open: 'Open', bought: 'Bought', not_bought: 'Not bought' };

function pickRow(pick, view, me, lotto) {
  const card = node('div', undefined, `pick-card${pick.name === me.name ? ' mine' : ''}`);
  const title = lotto ? (pick.kind === 'group' ? `Group line (${pick.name})` : pick.kind === 'tiebreak' ? `Tiebreaker option ${view.picks.filter((p) => p.kind === 'tiebreak').findIndex((p) => p.id === pick.id) + 1} (${pick.name})` : `Suggested by ${pick.name}`) : pick.name;
  const head = node('p', undefined, 'pick-head');
  head.append(node('strong', title));
  head.append(' ', node('span', STATUS[pick.status], `status ${pick.status}`));
  const actions = node('p', undefined, 'pick-actions');
  const frozen = pick.status === 'bought' && !me.buyer;
  if (frozen && (pick.name === me.name || me.admin)) actions.append(node('span', 'Bought, so it is locked.', 'small'));
  if (!view.locked && !frozen && (pick.name === me.name || me.admin)) {
    const edit = node('button', 'Edit');
    edit.type = 'button';
    edit.onclick = () => {
      editing = pick.id;
      boxes.set(pick.numbers);
      $('boardFormTitle').textContent = 'Change this pick';
      $('boardSave').textContent = 'Save changes';
      $('boardCancel').hidden = false;
      $('boardGroupLabel').hidden = true;
      boxes.focus();
    };
    const remove = node('button', 'Delete');
    remove.type = 'button';
    remove.onclick = () => act(() => api.remove(me.token, pick.id), 'Deleted.');
    actions.append(edit, ' ', remove);
  }
  if (lotto && (pick.kind === 'extra' || pick.kind === 'tiebreak')) {
    const voters = pick.voters ?? [];
    const total = 1 + voters.length;
    const [badge, detail] = voteControls(pick);
    head.append(' ', badge);
    card.append(detail);
    const ownLine = pick.kind === 'extra' && view.picks.some((p) => p.kind === 'extra' && p.name === me.name);
    const closed = view.picks.some((p) => p.status === 'bought');
    if (!view.locked && !closed && pick.status !== 'bought' && pick.name !== me.name) {
      if (voters.includes(me.name)) {
        const back = node('button', 'Take my vote back');
        back.type = 'button';
        back.onclick = () => act(() => api.unvote(me.token, pick.id), 'Your vote was taken back.');
        actions.append(' ', back);
      } else if (!ownLine) {
        const vote = node('button', 'I want this line too');
        vote.type = 'button';
        vote.onclick = () => act(() => api.vote(me.token, pick.id), 'Your vote was counted.');
        actions.append(' ', vote);
      }
    }
  }
  if (me.buyer) {
    for (const [value, label] of [['bought', 'Bought'], ['not_bought', 'Not bought']]) {
      if (pick.status === value) continue;
      const button = node('button', `Mark ${label.toLowerCase()}`);
      button.type = 'button';
      button.onclick = () => act(() => api.setStatus(me.token, pick.id, value), `Marked ${label.toLowerCase()}.`);
      actions.append(' ', button);
    }
  }
  card.prepend(head, chips(pick.numbers), comboNote(pick.numbers));
  if (actions.childNodes.length) card.append(actions);
  return card;
}

function drawShares(view, me) {
  const box = $('boardShares');
  box.hidden = game.id !== 'lottomax';
  if (box.hidden) return;
  const names = view.shares ?? view.cousins;
  $('boardSharesText').textContent = `${view.shares ? '' : 'Everyone: '}${names.join(', ') || 'nobody yet'}. Winnings on the bought lines are split equally between these cousins.`;
  $('boardSharesEdit').hidden = !me.admin;
  if (!me.admin) return;
  const list = $('boardSharesList');
  list.replaceChildren(
    ...view.cousins.map((name) => {
      const label = node('label', undefined, 'inline');
      const input = node('input');
      input.type = 'checkbox';
      input.value = name;
      input.checked = names.includes(name);
      label.append(input, ` ${name}`);
      return label;
    }),
  );
  $('boardSharesSave').onclick = () => {
    const picked = [...list.querySelectorAll('input:checked')].map((i) => i.value);
    act(() => api.setShares(me.token, view.date, picked), 'Shares saved.');
  };
  $('boardSharesAll').onclick = () => act(() => api.setShares(me.token, view.date, null), 'Everyone shares.');
}

// Supplied by the page: how the logics rate each number and whether a line passes the shape and past-winner checks.
let tieTools = () => null;
export const setTiebreakTools = (fn) => (tieTools = fn);

// The tiebreaker is for the buyer and admins, when more than one different line was suggested. It offers up to three
// possible lines; the buyer can publish them as tiebreaker lines (everyone can vote for those) or set one as the group line.
function drawTie(view, me) {
  const extras = view.picks.filter((p) => p.kind === 'extra');
  const published = view.picks.filter((p) => p.kind === 'tiebreak');
  const bought = view.picks.some((p) => p.status === 'bought');
  const show = game.id === 'lottomax' && (me.admin || me.buyer) && !view.locked && !bought && extras.length > 1;
  $('boardTie').hidden = !show;
  const sig = JSON.stringify(extras.map((p) => [p.numbers, p.voters]));
  // Results stay on screen between refreshes; if the suggestions changed meanwhile, say so instead of wiping them.
  if (!show) $('tieOut').replaceChildren();
  else if ($('tieOut').dataset.sig && $('tieOut').dataset.sig !== sig && !$('tieOut').querySelector('.stale')) {
    $('tieOut').prepend(node('p', 'The suggestions changed after these options were made. Press the tiebreaker button again for fresh options.', 'warning stale'));
  }
  $('tieRun').onclick = () => {
    $('tieOut').replaceChildren(node('p', 'Working\u2026', 'small'));
    $('tieOut').dataset.sig = sig;
    setTimeout(() => {
      const tools = tieTools();
      if (!tools) return $('tieOut').replaceChildren(node('p', 'The results are not loaded yet. Try again in a moment.', 'warning'));
      const lines = extras.map((p) => ({ numbers: p.numbers, weight: 1 + (p.voters?.length ?? 0), names: [p.name, ...(p.voters ?? [])] }));
      const fresh = (line) => !used.has(line.join(','));
      const options = tiebreakOptions({ lines, score: tools.score, valid: (line) => fresh(line) && tools.valid(line), pick: game.pick, pool: game.pool, count: 3 });
      if (!options.length) return $('tieOut').replaceChildren(node('p', 'No line passed all the checks. Try again after the next result.', 'warning'));
      const group = view.picks.find((p) => p.kind === 'group');
      const boxes = options.map((result, i) => {
        const box = node('div', undefined, 'pick-card mine');
        box.append(node('strong', `Option ${i + 1}`), ' ', chips(result.line), node('ul', undefined, 'small'));
        box.lastChild.append(...explain(result).map((text) => node('li', text)));
        box.insertBefore(comboNote(result.line), box.lastChild);
        const how = node('details', undefined, 'how');
        how.open = true;
        how.append(node('summary', 'How was this line worked out?'), node('ol', undefined, 'small'));
        how.lastChild.append(...working(result).map((text) => node('li', text)));
        box.append(how);
        const skipped = leftOut(result);
        if (skipped.length) box.append(node('p', `Suggested but not used: ${skipped.join('; ')}.`, 'small'));
        box.append(node('p', 'Lines already bought in earlier draws are never offered again.', 'small'));
        if (result.adjusted) box.append(node('p', 'Some of the most popular numbers were swapped to keep a typical shape that is not a past winner, and not a line already played.', 'small'));
        const publish = node('button', 'Offer as a tiebreaker line');
        publish.type = 'button';
        publish.onclick = () => act(() => api.add(me.token, { game: game.id, date, numbers: result.line, kind: 'tiebreak' }), 'Tiebreaker line offered. Everyone can vote for it.');
        const set = node('button', group ? 'Replace the group line with this' : 'Use as the group line');
        set.type = 'button';
        set.onclick = () => act(() => (group ? api.edit(me.token, group.id, result.line) : api.add(me.token, { game: game.id, date, numbers: result.line, kind: 'group' })), 'The group line is set. Mark it bought when you have bought it.');
        const actions = node('p', undefined, 'pick-actions');
        actions.append(publish, ' ', set);
        box.append(actions);
        return box;
      });
      const extra = [];
      if (published.length) {
        const clear = node('button', `Remove the ${published.length} offered tiebreaker line${published.length === 1 ? '' : 's'}`);
        clear.type = 'button';
        clear.onclick = () => act(async () => { for (const p of published) await api.remove(me.token, p.id); }, 'The offered tiebreaker lines were removed.');
        extra.push(node('p', 'New suggestions can change the result: remove the old tiebreaker lines before offering new ones (3 at most).', 'small'), clear);
      }
      $('tieOut').replaceChildren(...boxes, ...extra);
    }, 30);
  };
}

function draw(view, me) {
  const lotto = game.id === 'lottomax';
  $('boardTitle').textContent = `${game.name}: ${dayText.format(new Date(`${view.date}T12:00:00Z`))}`;
  $('boardCutoff').textContent = view.locked
    ? 'Picks for this draw are closed.'
    : `Picks close ${when.format(new Date(view.cutoff))} at 10:30 p.m. Toronto time.`;
  const ticketBought = lotto && view.picks.some((p) => p.status === 'bought');
  $('boardForm').hidden = view.locked || (ticketBought && !(me.admin || me.buyer));
  if (ticketBought && !view.locked) $('boardCutoff').textContent += ' A ticket is already bought for this draw, so no more lines can be suggested or voted for.';
  const hasGroup = view.picks.some((p) => p.kind === 'group');
  $('boardGroupLabel').hidden = !(lotto && me.admin && !hasGroup && !editing);
  if ($('boardGroupLabel').hidden) $('boardGroup').checked = false;
  if (!editing) $('boardFormTitle').textContent = lotto ? (me.admin ? 'Add a line' : 'Suggest a line') : 'Add my pick';
  const rows = view.picks.map((pick) => pickRow(pick, view, me, lotto));
  if (!rows.length) rows.push(node('p', lotto ? 'No group line or suggestions yet.' : 'Nobody has picked yet.', 'small'));
  $('boardList').replaceChildren(...rows);
  $('boardLottoNote').hidden = !lotto;
  drawShares(view, me);
  drawTie(view, me);
  drawDates(me);
}

const prizeText = (prize) => {
  if (prize.kind === 'none') return 'No prize';
  if (prize.kind === 'free') return `${prize.label}: ${prize.share ?? 'Free Play'}`;
  if (prize.kind === 'pool') return `${prize.label}: ${prize.share}, amount set by OLG`;
  if (prize.kind === 'jackpot') return `${prize.label}: jackpot${prize.cash ? ` ${money(prize.cash)}` : ''}, shared with any other winners`;
  return `${prize.label}: ${money(prize.cash)}${prize.shared ? ' (shared with any other winners)' : ''}`;
};

export async function showResult(me, day, box = $('boardResult')) {
  box.replaceChildren(node('p', 'Working\u2026', 'small'));
  try {
    const draw = draws.find((d) => d.date === day);
    const view = await api.board(me.token, game.id, day);
    if (!draw) return box.replaceChildren(node('h3', dayText.format(new Date(`${day}T12:00:00Z`))), node('p', 'The result for this draw is not in yet.', 'small'));
    const score = scoreBoard(game.id, view, draw);
    const win = node('p');
    win.append(node('strong', 'Winning numbers '), chips(draw.numbers), ` Bonus ${draw.bonus}`);
    const cards = score.entries.map((e, i) => {
      const card = node('div', undefined, `pick-card${e.prize.kind !== 'none' && e.counted ? ' mine' : ''}`);
      const title = game.id === 'lottomax' ? (e.kind === 'group' ? `Group line (${e.name})` : e.kind === 'tiebreak' ? `Tiebreaker option ${score.entries.slice(0, i + 1).filter((x) => x.kind === 'tiebreak').length} (${e.name})` : `Suggested by ${e.name}`) : e.name;
      const line = node('p', undefined, 'pick-head');
      line.append(node('strong', title), ' ', chips(e.numbers, draw.numbers));
      const result = node('p', e.counted ? `Matched ${e.prize.main} of ${game.pick}${e.prize.bonus ? ' plus the bonus' : ''}. ` : 'Not on the ticket: it was not marked bought, so it does not count. ', 'small');
      result.append(node('span', `${e.counted ? '' : 'Would have won: '}${prizeText(e.prize)}`, `win ${prizeClass(e.prize)}`));
      card.append(line, node('p', `Combination ${fmt(rank(e.numbers))} of ${fmt(TOTAL)}.`, 'small'), result);
      if (game.id === 'lottomax') {
        for (const x of extraChecks(e.numbers, draw)) {
          if (!x.entered) card.append(node('p', `${x.name}: lines not entered for this draw yet.`, 'small'));
          else if (x.wins) card.append(node('p', `${x.name}: all ${game.pick} match! ${money(x.cash)}. Confirm with OLG.`, 'warning'));
          else card.append(node('p', `${x.name}: no win, best ${x.best} of ${game.pick} across ${x.lines} lines.`, 'small'));
        }
      }
      return card;
    });
    const summary = node('div', undefined, 'pick-card');
    if (score.people) {
      summary.append(node('h4', 'Each cousin'));
      for (const p of score.people) {
        summary.append(node('p', `${p.name}: ${p.lines} line${p.lines === 1 ? '' : 's'}, ${p.wins.length ? `${money(p.cash)} in prizes${p.free ? `, ${p.free} Free Play${p.free === 1 ? '' : 's'}` : ''}` : 'no prize'}.`));
      }
    } else {
      const g = score.group;
      summary.append(
        node('h4', 'The group'),
        node('p', `${g.bought} bought line${g.bought === 1 ? '' : 's'}. Known cash prizes: ${money(g.cash)}, split between ${g.sharers.join(', ') || 'nobody'}: ${money(g.perPerson)} each.`),
        ...(g.free ? [node('p', `${g.free} Free Play ticket${g.free === 1 ? '' : 's'} to share.`)] : []),
        ...g.pool.map((text) => node('p', `Pool prize: ${text}. OLG sets the amount; split it the same way.`)),
        ...(g.jackpot ? [node('p', 'JACKPOT! Confirm with OLG, then split it the same way.', 'warning')] : []),
      );
    }
    box.replaceChildren(node('h3', dayText.format(new Date(`${day}T12:00:00Z`))), win, summary, ...cards);
    box.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    box.replaceChildren(node('p', error.message, 'warning'));
  }
}

// A dropdown of the earlier draws that had picks; choosing one shows how everybody did.
export function datePicker(dates, onPick) {
  const label = node('label', 'Draw date ');
  const select = node('select');
  select.append(node('option', 'Choose a draw date\u2026'));
  select.firstChild.value = '';
  for (const d of [...dates].sort().reverse()) {
    const option = node('option', dayText.format(new Date(`${d}T12:00:00Z`)));
    option.value = d;
    select.append(option);
  }
  select.onchange = () => select.value && onPick(select.value);
  label.append(select);
  return label;
}

// Earlier draws that had picks.
async function drawDates(me) {
  try {
    const { dates } = await api.dates(me.token, game.id);
    const past = dates.filter((d) => d !== date);
    $('boardPast').hidden = !past.length;
    $('boardDates').replaceChildren(datePicker(past, (d) => showResult(me, d)));
  } catch {
    $('boardPast').hidden = true;
  }
}

async function load() {
  const me = savedPicksLogin();
  if (!me) return expire();
  try {
    const [view, past] = await Promise.all([api.board(me.token, game.id, date), api.history(me.token, game.id, date).catch(() => ({ lines: [] }))]);
    used = new Map(past.lines.map((l) => [l.numbers.join(','), l.date]));
    draw(view, me);
  } catch (error) {
    if (error.status === 401) return expire();
    say(error.message);
  }
}

// Runs one change and reloads the board; true when it worked.
async function act(work, done) {
  say('Working\u2026');
  try {
    await work();
    say(done);
    await load();
    return true;
  } catch (error) {
    if (error.status === 401) expire();
     else say(error.by ? `${error.message} Pick a different line.` : error.message);
    return false;
  }
}

// Pressing the vote count shows who wants the line.
export function voteControls(pick) {
  const voters = pick.voters ?? [];
  const total = 1 + voters.length;
  const button = node('button', `\u{1F44D} ${total}`, 'votes');
  button.type = 'button';
  const detail = node('p', `Wanted by ${[pick.name, ...voters].join(', ')}.`, 'small');
  detail.hidden = true;
  button.setAttribute('aria-expanded', 'false');
  button.onclick = () => {
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
  };
  return [button, detail];
}

// Ontario 49: someone who already has a line for this draw is asked before another ticket is added.
export async function decideAdd(me, gameId, day) {
  if (gameId !== 'on49') return { action: 'add' };
  const mine = (await api.board(me.token, gameId, day)).picks.filter((p) => p.name === me.name);
  if (!mine.length) return { action: 'add' };
  const bought = mine.filter((p) => p.status === 'bought').length;
  const waiting = mine.length - bought;
  const have = [bought ? `${bought} bought` : '', waiting ? `${waiting} waiting` : ''].filter(Boolean).join(' and ');
  if (confirm(`You already have ${mine.length} line${mine.length === 1 ? '' : 's'} for this draw (${have}). Do you want to buy one more ticket?`)) return { action: 'add' };
  const open = mine.find((p) => p.status !== 'bought');
  if (open && confirm('Replace your waiting line with this one instead?')) return { action: 'replace', id: open.id };
  return { action: 'cancel' };
}

async function save() {
  const me = savedPicksLogin();
  const numbers = boxes.line();
  let worked;
  if (editing) worked = await act(() => api.edit(me.token, editing, numbers), 'Pick changed.');
  else {
    const choice = await decideAdd(me, game.id, date).catch(() => ({ action: 'add' }));
    if (choice.action === 'cancel') return say('Not saved.');
    worked = choice.action === 'replace'
      ? await act(() => api.edit(me.token, choice.id, numbers), 'Your waiting line was replaced.')
      : await act(() => api.add(me.token, { game: game.id, date, numbers, ...($('boardGroup').checked ? { kind: 'group' } : {}) }), 'Pick saved.');
  }
  if (worked) resetForm();
}

export function setupPicks() {
  $('accSave').onclick = async () => {
    const me = savedPicksLogin();
    const oldPassword = $('accOld').value;
    const password = $('accNew').value;
    if (!oldPassword || password.length < MIN_PASSWORD) return say(`Type your current password and a new one of ${MIN_PASSWORD} or more characters.`);
    const { cousins } = await api.names();
    const mine = cousins.find((c) => c.name === me.name);
    const worked = await act(async () => api.changePassword(me.token, { oldKey: await hashPassword(oldPassword, mine.salt), ...(await newSecret(password)) }), 'Your password was changed.');
    if (worked) $('accOld').value = $('accNew').value = '';
  };
  $('boardSave').onclick = save;
  $('boardCancel').onclick = resetForm;
}

// Called when the Picks tab opens, and again on a timer while it stays open.
export async function openPicks() {
  const next = nextDraw(game.days);
  date = next.date;
  boxes = createBoxes($('boardBoxes'), game.pick, game.pool);
  resetForm();
  let me = savedPicksLogin();
  if (me) {
    try {
      const fresh = await api.me(me.token);
      me = { ...me, admin: fresh.admin, buyer: fresh.buyer };
      savePicksLogin(me);
    } catch (error) {
      if (error.status === 401) return expire();
    }
  }
  $('boardIntro').textContent = `Everyone signed in can see everyone's numbers. Each cousin has their own password.`;
  if (!me) return expire();
  $('boardMain').hidden = false;
  $('boardWho').textContent = me.name + (me.admin ? ' (admin)' : '');
  say('');
  await load();
  clearInterval(timer);
  timer = setInterval(() => {
    if ($('board').hidden || !savedPicksLogin()) return clearInterval(timer);
    if (!boxes.line().length && !editing && !$('tieOut').childElementCount) load();
  }, REFRESH_MS);
}

export function resetPicks() {
  clearInterval(timer);
  editing = null;
  $('boardResult')?.replaceChildren();
}
