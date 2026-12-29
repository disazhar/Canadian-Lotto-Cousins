// Activity feed: what the other cousins just did (added, voted, changed, marked bought). A badge shows unread items, and a
// browser alert appears while the app is open in any tab if the person allowed alerts. No DOM beyond the page's own elements.
import { createApi } from './picks-api.js';
import { nextDraw } from './engine.js';
import { GAMES } from './game.js';
import { savedPicksLogin, stored } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();
const POLL_MS = 15000;
const SHOW_MS = 9000;
const SOUND_KEY = 'luckyCousins.sound';
const baseTitle = document.title;

let lastAlerted = null; // highest item id already alerted; null until the first read
let timer = null;

function node(tag, text, className) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
}

const ago = (at) => {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
};

function showBadge(unread) {
  $('activityBadge').hidden = !unread;
  $('activityBadge').textContent = String(unread);
  document.title = unread ? `(${unread}) ${baseTitle}` : baseTitle;
}

function alertFor(items) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !items.length) return;
  const shown = items.slice(0, 3);
  for (const item of shown) new Notification('Lucky Cousins', { body: item.text, tag: `lc-${item.id}` });
  if (items.length > shown.length) new Notification('Lucky Cousins', { body: `${items.length - shown.length} more updates`, tag: 'lc-more' });
}

// A short two-note chime made in the browser; browsers only allow sound after the person has touched the page once.
let audio = null;
const soundOn = () => stored((s) => s.getItem(SOUND_KEY)) !== 'off';
window.addEventListener('pointerdown', () => {
  audio ??= typeof AudioContext === 'undefined' ? null : new AudioContext();
  audio?.resume?.();
}, { passive: true });

function chime() {
  if (!soundOn() || !audio || audio.state !== 'running') return;
  [660, 880].forEach((hz, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + i * 0.18;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
  navigator.vibrate?.([120, 60, 120]);
}

// A notice over the app: it fades after a few seconds, the x dismisses it, and pressing it opens that game's Picks tab.
function toast(item) {
  let box = $('toasts');
  if (!box) {
    box = node('div', undefined, 'toasts');
    box.id = 'toasts';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  const card = node('div', undefined, 'toast');
  const open = node('button', item.text, 'toast-text');
  open.type = 'button';
  const close = node('button', '\u00d7', 'toast-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Dismiss');
  const remove = () => card.remove();
  open.onclick = () => {
    remove();
    window.dispatchEvent(new CustomEvent('activity-go', { detail: { game: item.game } }));
  };
  close.onclick = remove;
  card.append(open, close);
  box.prepend(card);
  while (box.children.length > 4) box.lastChild.remove();
  setTimeout(remove, SHOW_MS);
}

// Twice a day, 10-11 a.m. and 9-10 p.m. India time, an open app reminds the cousin about draws still waiting for them.
const REMIND_KEY = 'luckyCousins.reminded';
const indiaNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
};
const indiaTime = (ms) => new Date(ms).toLocaleString('en-CA', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const longDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });

async function remind(me) {
  const { day, hour } = indiaNow();
  const slot = hour === 10 ? 'morning' : hour === 21 ? 'night' : null;
  if (!slot || stored((s) => s.getItem(REMIND_KEY)) === `${day}-${slot}`) return;
  stored((s) => s.setItem(REMIND_KEY, `${day}-${slot}`));
  const notes = [];
  for (const id of ['lottomax', 'on49']) {
    const date = nextDraw(GAMES[id].days).date;
    const view = await api.board(me.token, id, date).catch(() => null);
    if (!view || view.locked) continue;
    const closes = `closes ${indiaTime(view.cutoff)} India time`;
    if (id === 'lottomax') {
      if (view.picks.some((p) => p.status === 'bought')) continue;
      const chosen = view.picks.some((p) => p.kind === 'extra' && (p.name === me.name || (p.voters ?? []).includes(me.name)));
      if (!chosen) notes.push({ game: id, text: `Lotto Max for ${longDay(date)} ${closes}. ${view.picks.filter((p) => p.kind !== 'group').length} line(s) suggested so far. Please suggest your line or vote for one.` });
    } else if (!view.picks.some((p) => p.name === me.name)) {
      notes.push({ game: id, text: `Ontario 49 for ${longDay(date)} ${closes}. You have not given your pick yet. Please add it.` });
    }
  }
  if (notes.length) {
    notes.forEach(toast);
    chime();
  }
}

// The cousins down both sides of the game chooser; a glowing dot means that cousin has the app open right now.
async function drawWho(token) {
  const { cousins } = await api.presence(token);
  const half = Math.ceil(cousins.length / 2);
  const item = (c) => {
    const li = node('li', c.name, c.online ? 'online' : '');
    li.title = c.online ? 'Online now' : 'Not online';
    return li;
  };
  $('whoLeft').replaceChildren(...cousins.slice(0, half).map(item));
  $('whoRight').replaceChildren(...cousins.slice(half).map(item));
}

async function poll() {
  const me = savedPicksLogin();
  if (!me) return showBadge(0);
  try {
    const { items, unread } = await api.activity(me.token);
    showBadge(unread);
    remind(me).catch(() => {});
    drawWho(me.token).catch(() => {});
    const newest = items[0]?.id ?? 0;
    if (lastAlerted !== null) {
      const fresh = items.filter((i) => i.id > lastAlerted && !i.mine).reverse();
      if (fresh.length) {
        fresh.slice(-3).forEach(toast);
        chime();
      }
      if (document.visibilityState !== 'visible') alertFor(fresh);
    }
    lastAlerted = Math.max(lastAlerted ?? 0, newest);
    if (!$('activityPage').hidden) drawList(items);
  } catch {
    // the next poll tries again
  }
}

function drawList(items) {
  $('activityList').replaceChildren(
    ...(items.length ? items.map((i) => {
      const row = node('div', undefined, `pick-card${i.mine ? ' mine' : ''}`);
      row.append(node('p', i.text), node('p', ago(i.at), 'small'));
      return row;
    }) : [node('p', 'Nothing has happened yet.', 'small')]),
  );
}

function showAlertState() {
  const button = $('activityAlerts');
  if (typeof Notification === 'undefined') {
    button.hidden = true;
    $('activityAlertNote').textContent = 'This browser cannot show alerts. The badge still counts new activity.';
    return;
  }
  const state = Notification.permission;
  button.hidden = state === 'granted';
  $('activityAlertNote').textContent =
    state === 'granted'
      ? 'Alerts are on: a notice appears when someone else adds, votes or marks a line, while this app is open in a tab or window.'
      : state === 'denied'
        ? 'Alerts are blocked for this site. Allow them in the browser settings to turn them on.'
        : 'Turn on alerts to get a notice when someone else adds, votes or marks a line. They show while the app is open; closed apps are not reached.';
}

async function openFeed() {
  const me = savedPicksLogin();
  if (!me) return;
  showAlertState();
  try {
    const { items } = await api.activity(me.token);
    drawList(items);
    await api.seenActivity(me.token);
    showBadge(0);
  } catch (error) {
    $('activityList').replaceChildren(node('p', error.message, 'warning'));
  }
}

export function setupNotify() {
  window.addEventListener('activity-opened', openFeed);
  $('activitySound').checked = soundOn();
  $('activitySound').onchange = () => stored((s) => s.setItem(SOUND_KEY, $('activitySound').checked ? 'on' : 'off'));
  $('activityAlerts').onclick = async () => {
    await Notification.requestPermission();
    showAlertState();
  };
  const start = () => {
    clearInterval(timer);
    lastAlerted = null;
    poll();
    timer = setInterval(poll, POLL_MS);
  };
  window.addEventListener('games-shown', start);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && savedPicksLogin() && poll());
  if (savedPicksLogin()) start();
}
