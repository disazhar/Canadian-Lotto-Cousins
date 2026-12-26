// Front page: verses, password, Bismillah, then the choice of game.
import { isLocked, openKeys, roleFor } from './access.js';
import { forgetCousinsPassword, forgetGeminiKey, forgetToken, saveCousinsPassword, saveGeminiKey, saveToken, clearOwnNumbers, forgetPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const ROLE_KEY = 'luckyCousins.role';
// Verse 1:1 is the Bismillah, so its recording is the one played on Enter.
const BISMILLAH = 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3';

function session(action) {
  try {
    return action(sessionStorage);
  } catch {
    return null;
  }
}

function show(id) {
  for (const name of ['gate', 'splash', 'games', 'settingsPage', 'app']) $(name).hidden = name !== id;
  window.scrollTo(0, 0);
}

function applyRole(role) {
  document.body.dataset.role = role;
}

// Keys that arrive with the admin sign-in leave again at Lock or a friend sign-in.
function forgetKeys() {
  forgetToken();
  forgetGeminiKey();
  forgetCousinsPassword();
  window.dispatchEvent(new Event('keys-changed'));
}

async function unlockKeys(vault, password) {
  const { github, gemini, cousins } = await openKeys(vault, password);
  if (github) saveToken(github);
  if (gemini) saveGeminiKey(gemini);
  if (cousins) saveCousinsPassword(cousins);
  window.dispatchEvent(new Event('keys-changed'));
}

const getJson = async (url) => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

// The two verses are written out and recited one after the other as soon as the page opens.
// Browsers may refuse sound until the first touch, so the first touch starts it instead.
async function showVerses(player) {
  const verses = await getJson('data/verses.json');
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
      caption.textContent = `Quran ${verse.key}, ${verse.surah}`;
      box.append(arabic, english, caption);
      return box;
    }),
  );
  let index = 0;
  let wanted = true;
  const button = $('sound');
  const label = () => (button.textContent = wanted ? '🔊 Sound on' : '🔈 Sound off');
  const next = () => {
    if (!wanted) return Promise.resolve(false);
    const at = index;
    player.src = verses[at % verses.length].audio;
    // Only a verse that really started counts, so a blocked start is retried from the same verse.
    return player.play().then(() => ((index = at + 1), true), () => false);
  };
  player.onended = () => index < verses.length && next();
  const start = async () => {
    index = 0;
    if (!$('gate').offsetParent || (await next())) return;
    const begin = () => {
      for (const name of ['pointerdown', 'keydown']) document.removeEventListener(name, begin);
      if ($('gate').offsetParent && player.paused) next();
    };
    for (const name of ['pointerdown', 'keydown']) document.addEventListener(name, begin);
  };
  button.onclick = () => {
    wanted = !wanted;
    label();
    if (wanted) start();
    else player.pause();
  };
  label();
  await start();
  return start;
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

  let restart = () => {};
  let checking = false;

  const enter = (role) => {
    player.pause();
    applyRole(role);
    session((s) => s.setItem(ROLE_KEY, role));
    // The Bismillah plays on the splash; it stays up until the recording ends, for at most 7 seconds.
    const bismillah = new Audio(BISMILLAH);
    const heard = bismillah.play().then(
      () => new Promise((done) => (bismillah.onended = done)),
      () => null,
    );
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    show('splash');
    Promise.all([wait(1800), Promise.race([heard, wait(7000)])]).then(() => show('games'));
  };

  $('gateForm').onsubmit = async (event) => {
    event.preventDefault();
    if (checking) return;
    if (!locked) return enter('admin');
    checking = true;
    try {
      $('gateInfo').textContent = 'Checking…';
      const password = $('password').value;
      const role = await roleFor(password, config);
      $('password').value = '';
      $('gateInfo').textContent = role ? '' : 'That password is not right.';
      if (!role) return;
      if (config.keys && role === 'admin') await unlockKeys(config.keys, password).catch(forgetKeys);
      else if (config.keys) forgetKeys();
      enter(role);
    } finally {
      checking = false;
    }
  };

  const open = (id) => {
    show('app');
    openGame(id);
  };
  $('openLotto').onclick = () => open('lottomax');
  $('openOntario').onclick = () => open('on49');
  $('back').onclick = () => show('games');
  $('openSettings').onclick = () => document.body.dataset.role === 'admin' && show('settingsPage');
  $('settingsBack').onclick = () => show('games');
  $('lock').onclick = () => {
    if (config.keys) forgetKeys();
    session((s) => s.removeItem(ROLE_KEY));
    clearOwnNumbers();
    forgetPicksLogin();
    show('gate');
    restart();
  };

  // Loaded last and not awaited, so the form works while the verses are still arriving.
  showVerses(player).then((start) => (restart = start), () => {});

  // A reload keeps you in until the tab is closed.
  const remembered = session((s) => s.getItem(ROLE_KEY));
  if (remembered) {
    applyRole(remembered);
    show('games');
  }
}
