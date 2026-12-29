// Activity feed: what the other cousins just did (added, voted, changed, marked bought). A badge shows unread items, and a
// browser alert appears while the app is open in any tab if the person allowed alerts. No DOM beyond the page's own elements.
import { createApi } from './picks-api.js';
import { savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();
const POLL_MS = 30000;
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

async function poll() {
  const me = savedPicksLogin();
  if (!me) return showBadge(0);
  try {
    const { items, unread } = await api.activity(me.token);
    showBadge(unread);
    const newest = items[0]?.id ?? 0;
    if (lastAlerted !== null) alertFor(items.filter((i) => i.id > lastAlerted && !i.mine).reverse());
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
