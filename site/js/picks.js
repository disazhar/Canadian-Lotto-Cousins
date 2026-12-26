// The Picks tab: sign in as a cousin, see everyone's numbers for the next draw, add, edit and delete your own.
import { hashPassword } from './access.js';
import { nextDraw } from './engine.js';
import { game } from './game.js';
import { createBoxes } from './numberboxes.js';
import { createApi } from './picks-api.js';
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

const say = (text) => ($('boardInfo').textContent = text);
const when = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric' });
const dayText = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

function chips(numbers, hits = []) {
  const row = node('span', undefined, 'chips');
  row.append(...numbers.map((n) => node('span', String(n), `chip${hits.includes(n) ? ' hit' : ''}`)));
  return row;
}

let draws = [];
export const setPicksDraws = (list) => (draws = list);

function showLogin(message = '') {
  $('boardMain').hidden = true;
  $('boardLogin').hidden = false;
  say(message);
  api.names().then(
    ({ cousins }) => {
      $('boardName').replaceChildren(
        ...cousins.map((c) => {
          const option = new Option(c.name, c.name);
          option.dataset.salt = c.salt;
          return option;
        }),
      );
      if (!cousins.length) say('No cousins have been added yet. Ask the admin.');
    },
    (error) => say(error.message),
  );
}

async function signIn() {
  const option = $('boardName').selectedOptions[0];
  const password = $('boardPassword').value;
  if (!option || !password) return say('Choose your name and type your password.');
  $('boardSignIn').disabled = true;
  say('Signing in\u2026');
  try {
    const key = await hashPassword(password, option.dataset.salt);
    const { token, name, admin } = await api.login(option.value, key);
    $('boardPassword').value = '';
    savePicksLogin({ token, name, admin });
    say('');
    await openPicks();
  } catch (error) {
    say(error.message);
  }
  $('boardSignIn').disabled = false;
}

function resetForm() {
  editing = null;
  boxes?.clear();
  $('boardSave').textContent = 'Save pick';
  $('boardCancel').hidden = true;
}

const STATUS = { open: 'Open', bought: 'Bought', not_bought: 'Not bought' };

function pickRow(pick, view, me, lotto) {
  const card = node('div', undefined, `pick-card${pick.name === me.name ? ' mine' : ''}`);
  const title = lotto ? (pick.kind === 'group' ? `Group line (${pick.name})` : `Suggested by ${pick.name}`) : pick.name;
  const head = node('p', undefined, 'pick-head');
  head.append(node('strong', title));
  if (lotto) head.append(' ', node('span', STATUS[pick.status], `status ${pick.status}`));
  const actions = node('p', undefined, 'pick-actions');
  if (!view.locked && (pick.name === me.name || me.admin)) {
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
  if (lotto && me.admin) {
    for (const [value, label] of [['bought', 'Bought'], ['not_bought', 'Not bought']]) {
      if (pick.status === value) continue;
      const button = node('button', `Mark ${label.toLowerCase()}`);
      button.type = 'button';
      button.onclick = () => act(() => api.setStatus(me.token, pick.id, value), `Marked ${label.toLowerCase()}.`);
      actions.append(' ', button);
    }
  }
  card.append(head, chips(pick.numbers));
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

function draw(view, me) {
  const lotto = game.id === 'lottomax';
  $('boardTitle').textContent = `${game.name}: ${dayText.format(new Date(`${view.date}T12:00:00Z`))}`;
  $('boardCutoff').textContent = view.locked
    ? 'Picks for this draw are closed.'
    : `Picks close ${when.format(new Date(view.cutoff))} at 10:30 p.m. Toronto time.`;
  $('boardForm').hidden = view.locked;
  const hasGroup = view.picks.some((p) => p.kind === 'group');
  $('boardGroupLabel').hidden = !(lotto && me.admin && !hasGroup && !editing);
  if ($('boardGroupLabel').hidden) $('boardGroup').checked = false;
  if (!editing) $('boardFormTitle').textContent = lotto ? (me.admin ? 'Add a line' : 'Suggest a line') : 'Add my pick';
  const rows = view.picks.map((pick) => pickRow(pick, view, me, lotto));
  if (!rows.length) rows.push(node('p', lotto ? 'No group line or suggestions yet.' : 'Nobody has picked yet.', 'small'));
  $('boardList').replaceChildren(...rows);
  $('boardLottoNote').hidden = !lotto;
  drawShares(view, me);
  drawDates(me);
}

const prizeText = (prize) => {
  if (prize.kind === 'none') return 'No prize';
  if (prize.kind === 'free') return `${prize.label}: ${prize.share ?? 'Free Play'}`;
  if (prize.kind === 'pool') return `${prize.label}: ${prize.share}, amount set by OLG`;
  if (prize.kind === 'jackpot') return `${prize.label}: jackpot${prize.cash ? ` ${money(prize.cash)}` : ''}, shared with any other winners`;
  return `${prize.label}: ${money(prize.cash)}${prize.shared ? ' (shared with any other winners)' : ''}`;
};

async function showResult(me, day) {
  const box = $('boardResult');
  box.replaceChildren(node('p', 'Working\u2026', 'small'));
  try {
    const draw = draws.find((d) => d.date === day);
    const view = await api.board(me.token, game.id, day);
    if (!draw) return box.replaceChildren(node('h3', dayText.format(new Date(`${day}T12:00:00Z`))), node('p', 'The result for this draw is not in yet.', 'small'));
    const score = scoreBoard(game.id, view, draw);
    const win = node('p');
    win.append(node('strong', 'Winning numbers '), chips(draw.numbers), ` Bonus ${draw.bonus}`);
    const cards = score.entries.map((e) => {
      const card = node('div', undefined, `pick-card${e.prize.kind !== 'none' && e.counted ? ' mine' : ''}`);
      const title = game.id === 'lottomax' ? (e.kind === 'group' ? `Group line (${e.name})` : `Suggested by ${e.name}`) : e.name;
      const line = node('p', undefined, 'pick-head');
      line.append(node('strong', title), ' ', chips(e.numbers, draw.numbers));
      const result = node('p', e.counted ? `Matched ${e.prize.main} of ${game.pick}${e.prize.bonus ? ' plus the bonus' : ''}. ${prizeText(e.prize)}` : 'Not on the ticket: it was not marked bought, so it does not count.', 'small');
      card.append(line, result);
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

// Earlier draws that had picks; pressing one shows how everybody did.
async function drawDates(me) {
  try {
    const { dates } = await api.dates(me.token, game.id);
    const past = dates.filter((d) => d !== date);
    $('boardPast').hidden = !past.length;
    $('boardDates').replaceChildren(
      ...past.map((d) => {
        const button = node('button', d);
        button.type = 'button';
        button.onclick = () => showResult(me, d);
        return button;
      }),
    );
  } catch {
    $('boardPast').hidden = true;
  }
}

async function load() {
  const me = savedPicksLogin();
  if (!me) return showLogin();
  try {
    draw(await api.board(me.token, game.id, date), me);
  } catch (error) {
    if (error.status === 401) {
      forgetPicksLogin();
      return showLogin('Please sign in again.');
    }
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
    if (error.status === 401) {
      forgetPicksLogin();
      showLogin('Please sign in again.');
    } else say(error.by ? `${error.message} Pick a different line.` : error.message);
    return false;
  }
}

async function save() {
  const me = savedPicksLogin();
  const numbers = boxes.line();
  const worked = editing
    ? await act(() => api.edit(me.token, editing, numbers), 'Pick changed.')
    : await act(() => api.add(me.token, { game: game.id, date, numbers, ...($('boardGroup').checked ? { kind: 'group' } : {}) }), 'Pick saved.');
  if (worked) resetForm();
}

const randomSalt = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const MIN_PASSWORD = 8;

async function newSecret(password) {
  const salt = randomSalt();
  return { salt, key: await hashPassword(password, salt) };
}

async function renderPeople(me) {
  $('boardPeople').hidden = !me.admin;
  if (!me.admin) return;
  const { cousins } = await api.names();
  const list = $('peopleList');
  list.replaceChildren(
    ...cousins.map((c) => {
      const row = node('p', undefined, 'pick-actions');
      row.append(node('strong', c.name), ' ');
      const reset = node('button', 'Reset password');
      reset.type = 'button';
      reset.onclick = async () => {
        const password = prompt(`New password for ${c.name} (${MIN_PASSWORD} or more characters):`);
        if (password === null) return;
        if (password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
        await act(async () => api.resetCousin(me.token, { name: c.name, ...(await newSecret(password)) }), `${c.name}'s password was reset.`);
      };
      row.append(reset);
      if (c.name.toLowerCase() !== me.name.toLowerCase()) {
        const remove = node('button', 'Remove');
        remove.type = 'button';
        remove.onclick = () => confirm(`Remove ${c.name} and all their picks?`) && act(() => api.removeCousin(me.token, c.name), `${c.name} was removed.`).then(() => renderPeople(me));
        row.append(' ', remove);
      }
      return row;
    }),
  );
}

export function setupPicks() {
  $('boardShow').onchange = () => ($('boardPassword').type = $('boardShow').checked ? 'text' : 'password');
  $('peopleAdd').onclick = async () => {
    const me = savedPicksLogin();
    const name = $('peopleName').value.trim();
    const password = $('peoplePass').value;
    if (!name) return say('Type the cousin\u2019s name.');
    if (password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
    const worked = await act(async () => api.addCousin(me.token, { name, ...(await newSecret(password)) }), `${name} was added.`);
    if (worked) {
      $('peopleName').value = $('peoplePass').value = '';
      renderPeople(me);
    }
  };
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
  $('boardSignIn').onclick = signIn;
  $('boardPassword').onkeydown = (event) => event.key === 'Enter' && signIn();
  $('boardSignOut').onclick = () => {
    forgetPicksLogin();
    showLogin();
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
  const me = savedPicksLogin();
  $('boardIntro').textContent = `Everyone signed in can see everyone's numbers. Each cousin has their own password.`;
  if (!me) return showLogin();
  $('boardLogin').hidden = true;
  $('boardMain').hidden = false;
  $('boardWho').textContent = me.name + (me.admin ? ' (admin)' : '');
  say('');
  await load();
  renderPeople(me).catch((error) => say(error.message));
  clearInterval(timer);
  timer = setInterval(() => {
    if ($('board').hidden || !savedPicksLogin()) return clearInterval(timer);
    if (!boxes.line().length && !editing) load();
  }, REFRESH_MS);
}

export function resetPicks() {
  clearInterval(timer);
  editing = null;
  $('boardResult')?.replaceChildren();
}
