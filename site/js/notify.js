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
    const li = node('li', undefined, c.online ? 'online' : '');
    const text = node('span', undefined, 'who-text');
    text.append(node('span', c.name));
    if (c.role !== 'cousin') text.append(node('small', c.role, `who-tag ${c.role}`));
    li.append(text);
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

const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
const currentSub = async () => (canPush() ? (await navigator.serviceWorker.ready).pushManager.getSubscription() : null);

// Turns on alerts for when the app is closed: the browser gives a private address and the service remembers it.
async function turnOnPush() {
  const me = savedPicksLogin();
  if (!me || !canPush()) return;
  if ((await Notification.requestPermission()) !== 'granted') return;
  const { key } = await api.pushKey(me.token);
  if (!key) throw new Error('Phone alerts are not set up on the service yet.');
  const ready = await navigator.serviceWorker.ready;
  const sub = (await ready.pushManager.getSubscription()) ?? (await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=')), (c) => c.charCodeAt(0)) }));
  const json = sub.toJSON();
  await api.pushSubscribe(me.token, { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
}

// Called at sign-out so a shared phone stops getting someone else's alerts.
export async function pushOff(token) {
  try {
    const sub = await currentSub();
    if (sub) {
      await api.pushUnsubscribe(token, sub.endpoint);
      await sub.unsubscribe();
    }
  } catch {
    // signing out must not fail because of this
  }
}

async function showAlertState() {
  const button = $('activityAlerts');
  const note = $('activityAlertNote');
  if (!canPush()) {
    button.hidden = true;
    $('activityTest').hidden = true;
    note.textContent = 'This browser cannot send alerts while the app is closed. On an iPhone, add the app to the Home Screen first (Share, then Add to Home Screen) and open it from there. The notices inside the app still work.';
    return;
  }
  const on = Notification.permission === 'granted' && Boolean(await currentSub());
  button.hidden = on;
  $('activityTest').hidden = !on;
  note.textContent = on
    ? 'Phone alerts are on: you hear about new lines, votes and bought tickets, and get a reminder at about 10:30 a.m. and 9:30 p.m. India time, even when the app is closed.'
    : Notification.permission === 'denied'
      ? 'Alerts are blocked for this site. Allow them in the browser settings, then come back here.'
      : 'Turn on alerts to hear about new lines, votes and bought tickets, and to get a morning and evening reminder, even when the app is closed.';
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
    try {
      await turnOnPush();
    } catch (error) {
      $('activityAlertNote').textContent = error.message;
      return;
    }
    showAlertState();
  };
  $('activityTest').onclick = async () => {
    const me = savedPicksLogin();
    const result = await api.pushTest(me.token).catch((error) => ({ error: error.message }));
    $('activityAlertNote').textContent = result.sent
      ? 'A test alert was sent to this phone. It should appear at the top of the screen in a moment.'
      : result.error ? `The test failed: ${result.error}` : result.devices ? `The test could not be delivered (reply: ${result.report.join(', ')}). Turn alerts off in the browser settings, then on again here.` : 'No device of yours is registered. Press Turn on alerts first.';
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
