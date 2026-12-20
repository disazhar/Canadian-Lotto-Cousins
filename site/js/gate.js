// Front page: verses, password, Bismillah, then the choice of game.
import { isLocked, openKeys, roleFor } from './access.js';
import { forgetGeminiKey, forgetToken, saveGeminiKey, saveToken } from './store.js';

const $ = (id) => document.getElementById(id);
const ROLE_KEY = 'luckyCousins.role';

function session(action) {
  try {
    return action(sessionStorage);
  } catch {
    return null;
  }
}

function show(id) {
  for (const name of ['gate', 'splash', 'games', 'app']) $(name).hidden = name !== id;
  window.scrollTo(0, 0);
}

function applyRole(role) {
  document.body.dataset.role = role;
}

// Keys that arrive with the admin sign-in leave again at Lock or a friend sign-in.
function forgetKeys() {
  forgetToken();
  forgetGeminiKey();
  window.dispatchEvent(new Event('keys-changed'));
}

async function unlockKeys(vault, password) {
  const { github, gemini } = await openKeys(vault, password);
  if (github) saveToken(github);
  if (gemini) saveGeminiKey(gemini);
  window.dispatchEvent(new Event('keys-changed'));
}

const getJson = async (url) => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

async function showVerses(player) {
  const verses = await getJson('data/verses.json');
  let playing = null;
  let presses = 0;
  const stop = () => {
    if (playing) playing.textContent = '▶ Listen';
    playing = null;
  };
  player.onended = stop;

  $('verses').replaceChildren(
    ...verses.map((verse) => {
      const box = document.createElement('figure');
      const arabic = document.createElement('p');
      arabic.className = 'arabic';
      arabic.lang = 'ar';
      arabic.dir = 'rtl';
      arabic.textContent = verse.arabic;
      const english = document.createElement('blockquote');
      english.textContent = verse.english;
      const caption = document.createElement('figcaption');
      caption.textContent = `Quran ${verse.key}, ${verse.surah} `;
      const button = document.createElement('button');
      button.textContent = '▶ Listen';
      button.onclick = () => {
        const again = playing === button;
        const press = ++presses;
        player.pause();
        stop();
        if (again) return;
        playing = button;
        button.textContent = '■ Stop';
        player.src = verse.audio;
        // A paused clip rejects late; only the latest press may reset the buttons.
        player.play().catch(() => press === presses && stop());
      };
      caption.append(button);
      box.append(arabic, english, caption);
      return box;
    }),
  );
}

export async function startGate(openGame) {
  let config = {};
  try {
    config = await getJson('data/access.json');
  } catch {
    $('gateInfo').textContent = 'Could not load the page settings. Please reload.';
    return;
  }
  const locked = isLocked(config);
  const player = new Audio();
  $('passwordRow').hidden = !locked;

  const enter = (role) => {
    player.pause();
    applyRole(role);
    session((s) => s.setItem(ROLE_KEY, role));
    show('splash');
    setTimeout(() => show('games'), 1800);
  };

  $('gateForm').onsubmit = async (event) => {
    event.preventDefault();
    if (!locked) return enter('admin');
    $('gateInfo').textContent = 'Checking…';
    const password = $('password').value;
    const role = await roleFor(password, config);
    $('password').value = '';
    $('gateInfo').textContent = role ? '' : 'That password is not right.';
    if (!role) return;
    if (config.keys && role === 'admin') await unlockKeys(config.keys, password).catch(forgetKeys);
    else if (config.keys) forgetKeys();
    enter(role);
  };

  const open = (id) => {
    show('app');
    openGame(id);
  };
  $('openLotto').onclick = () => open('lottomax');
  $('openOntario').onclick = () => open('on49');
  $('back').onclick = () => show('games');
  $('lock').onclick = () => {
    if (config.keys) forgetKeys();
    session((s) => s.removeItem(ROLE_KEY));
    show('gate');
  };

  // Loaded last and not awaited, so the form works while the verses are still arriving.
  showVerses(player).catch(() => {});

  // A reload keeps you in until the tab is closed.
  const remembered = session((s) => s.getItem(ROLE_KEY));
  if (remembered) {
    applyRole(remembered);
    show('games');
  }
}
