// The Picks tab: sign in as a cousin, see everyone's numbers for the next draw, add, edit and delete your own.
import { hashPassword } from './access.js';
import { nextDraw } from './engine.js';
import { game } from './game.js';
import { createBoxes } from './numberboxes.js';
import { createApi } from './picks-api.js';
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

function chips(numbers) {
  const row = node('span', undefined, 'chips');
  row.append(...numbers.map((n) => node('span', String(n), 'chip')));
  return row;
}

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

export function setupPicks() {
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
  clearInterval(timer);
  timer = setInterval(() => {
    if ($('board').hidden || !savedPicksLogin()) return clearInterval(timer);
    if (!boxes.line().length && !editing) load();
  }, REFRESH_MS);
}

export function resetPicks() {
  clearInterval(timer);
  editing = null;
}
