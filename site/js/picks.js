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
  $('boardFormTitle').textContent = 'Add my pick';
  $('boardSave').textContent = 'Save pick';
  $('boardCancel').hidden = true;
}

function draw(view, me) {
  $('boardTitle').textContent = `${game.name}: ${dayText.format(new Date(`${view.date}T12:00:00Z`))}`;
  $('boardCutoff').textContent = view.locked
    ? 'Picks for this draw are closed.'
    : `Picks close ${when.format(new Date(view.cutoff))} at 10:30 p.m. Toronto time.`;
  $('boardForm').hidden = view.locked;
  const head = node('tr');
  head.append(...['Cousin', 'Numbers', ''].map((t) => node('th', t)));
  const rows = view.picks.map((pick) => {
    const tr = node('tr', undefined, pick.name === me.name ? 'mine' : '');
    const actions = node('td');
    if (!view.locked && (pick.name === me.name || me.admin)) {
      const edit = node('button', 'Edit');
      edit.type = 'button';
      edit.onclick = () => {
        editing = pick.id;
        boxes.set(pick.numbers);
        $('boardFormTitle').textContent = 'Change this pick';
        $('boardSave').textContent = 'Save changes';
        $('boardCancel').hidden = false;
        boxes.focus();
      };
      const remove = node('button', 'Delete');
      remove.type = 'button';
      remove.onclick = () => act(() => api.remove(me.token, pick.id), 'Deleted.');
      actions.append(edit, ' ', remove);
    }
    const numbers = node('td');
    numbers.append(chips(pick.numbers));
    tr.append(node('td', pick.name), numbers, actions);
    return tr;
  });
  if (!rows.length) {
    const empty = node('tr');
    const cell = node('td', 'Nobody has picked yet.');
    cell.colSpan = 3;
    empty.append(cell);
    rows.push(empty);
  }
  $('boardTable').replaceChildren(head, ...rows);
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
    : await act(() => api.add(me.token, { game: game.id, date, numbers }), 'Pick saved.');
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
