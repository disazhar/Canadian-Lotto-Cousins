// Buying tab: the buyer sees everyone's lines for the next draw, marks them bought or not bought, and reads the history with who won what.
import { nextDraw } from './engine.js';
import { game } from './game.js';
import { createApi } from './picks-api.js';
import { tiersFor } from './prizes.js';
import { showResult } from './picks.js';
import { forgetPicksLogin, savePicksLogin, savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();
const dayText = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric' });
const STATUS = { open: 'Waiting', bought: 'Bought', not_bought: 'Not bought' };

function node(tag, text, className) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
}

const say = (text) => ($('buyInfo').textContent = text);

// The tab shows only for the buyer. The service decides who that is.
export async function refreshBuyTab() {
  const tab = $('buyTab');
  tab.hidden = true;
  const me = savedPicksLogin();
  if (!me) return;
  try {
    const fresh = await api.me(me.token);
    savePicksLogin({ ...me, admin: fresh.admin, buyer: fresh.buyer });
    tab.hidden = !fresh.buyer;
  } catch (error) {
    if (error.status === 401) {
      forgetPicksLogin();
      window.dispatchEvent(new Event('session-expired'));
    }
  }
}

async function mark(me, ids, status, done) {
  say('Working\u2026');
  try {
    for (const id of ids) await api.setStatus(me.token, id, status);
    say(done);
  } catch (error) {
    say(error.message);
  }
  await openBuying();
}

export async function openBuying() {
  const me = savedPicksLogin();
  if (!me) return;
  const date = nextDraw(game.days).date;
  let view;
  try {
    view = await api.board(me.token, game.id, date);
  } catch (error) {
    return say(error.message);
  }
  $('buyTitle').textContent = `${game.name}: ${dayText.format(new Date(`${date}T12:00:00Z`))}`;
  $('buyCutoff').textContent = view.locked ? 'This draw is closed: lines can no longer be marked.' : 'Buy these lines before 10:30 p.m. Toronto time, then mark them here.';
  const counts = { open: 0, bought: 0, not_bought: 0 };
  for (const p of view.picks) counts[p.status] += 1;
  const toBuy = counts.open * tiersFor(game.id).price;
  $('buySummary').textContent =
    `${view.picks.length} line${view.picks.length === 1 ? '' : 's'} from ${new Set(view.picks.map((p) => p.name)).size} cousin(s). ` +
    `Waiting ${counts.open}, bought ${counts.bought}, not bought ${counts.not_bought}. Cost of the lines still to buy: $${toBuy.toLocaleString('en-CA')}.`;

  const people = new Map();
  for (const pick of view.picks) people.set(pick.name, [...(people.get(pick.name) ?? []), pick]);
  const cards = [...people].map(([name, picks]) => {
    const card = node('div', undefined, 'pick-card');
    const head = node('p', undefined, 'pick-head');
    head.append(node('strong', name));
    card.append(head);
    for (const pick of picks) {
      const row = node('p', undefined, 'pick-head');
      const chips = node('span', undefined, 'chips');
      chips.append(...pick.numbers.map((n) => node('span', String(n), 'chip')));
      row.append(chips, ' ', node('span', STATUS[pick.status], `status ${pick.status}`));
      if (game.id === 'lottomax') {
        const total = 1 + (pick.voters?.length ?? 0);
        row.append(' ', node('span', pick.kind === 'group' ? 'Group line' : `\u{1F44D} ${total}`, 'votes'));
      }
      card.append(row);
      if (!view.locked) {
        const actions = node('p', undefined, 'pick-actions');
        for (const [value, label] of [['bought', 'Bought'], ['not_bought', 'Not bought']]) {
          if (pick.status === value) continue;
          const button = node('button', label);
          button.type = 'button';
          button.onclick = () => mark(me, [pick.id], value, `Marked ${label.toLowerCase()}.`);
          actions.append(button, ' ');
        }
        card.append(actions);
      }
    }
    return card;
  });
  if (!cards.length) cards.push(node('p', 'Nobody has saved a pick for this draw yet.', 'small'));
  $('buyList').replaceChildren(...cards);

  const waiting = view.picks.filter((p) => p.status === 'open').map((p) => p.id);
  $('buyAll').hidden = view.locked || !waiting.length;
  $('buyAll').onclick = () => confirm(`Mark all ${waiting.length} waiting lines as bought?`) && mark(me, waiting, 'bought', 'All waiting lines are marked bought.');

  try {
    const { dates } = await api.dates(me.token, game.id);
    const past = dates.filter((d) => d !== date);
    $('buyPast').hidden = !past.length;
    $('buyDates').replaceChildren(
      ...past.map((d) => {
        const button = node('button', d);
        button.type = 'button';
        button.onclick = () => showResult(me, d, $('buyResult'));
        return button;
      }),
    );
  } catch {
    $('buyPast').hidden = true;
  }
}

export function resetBuying() {
  $('buyResult')?.replaceChildren();
  $('buyInfo').textContent = '';
}
