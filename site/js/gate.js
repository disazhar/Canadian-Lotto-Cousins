// Front page: verses, sign-in with name and password, Bismillah, then the choice of game.
import { hashPassword } from './access.js';
import { createApi } from './picks-api.js';
import { pushOff } from './notify.js';
import { MIN_PASSWORD, newSecret } from './secrets.js';
import { stored, forgetGeminiKey, forgetToken, clearOwnNumbers, forgetPicksLogin, savePicksLogin, savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
// Verse 1:1 is the Bismillah, so its recording is the one played on Enter.
// The name used last time is selected again, so nobody has to hunt for it in the list.
const LAST_NAME = 'luckyCousins.lastName';
const BISMILLAH = 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3';

function show(id) {
  for (const name of ['gate', 'splash', 'games', 'settingsPage', 'buyPage', 'activityPage', 'app']) $(name).hidden = name !== id;
  window.scrollTo(0, 0);
  if (id === 'games') window.dispatchEvent(new Event('games-shown'));
}

function applyRole(role) {
  document.body.dataset.role = role;
}

// Keys saved in Settings leave again at Lock.
function forgetKeys() {
  forgetToken();
  forgetGeminiKey();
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
  const api = createApi();
  const player = new Audio();
  $('passwordRow').hidden = false;

  let restart = () => {};
  let checking = false;
  let first = null;

  const roleOf = (login) => (login.admin ? 'admin' : login.buyer ? 'buyer' : 'friend');

  const isFresh = () => $('gateName').selectedOptions[0]?.dataset.fresh === '1';
  // A name with no password yet shows the choose-a-password boxes instead of the password box.
  const syncFresh = () => {
    if (first) return;
    const fresh = isFresh();
    $('passwordRow').hidden = fresh;
    $('firstRow').hidden = !fresh;
    $('firstNote').textContent = fresh ? 'The admin has not given you a password. Choose one only you know (8 or more characters). You will use it from now on.' : '';
  };

  const loadNames = async () => {
    try {
      const { cousins } = await api.names();
      $('gateName').replaceChildren(
        ...cousins.map((c) => {
          const option = new Option(c.name, c.name);
          option.dataset.salt = c.salt;
          if (c.fresh) option.dataset.fresh = '1';
          return option;
        }),
      );
      const last = stored((s) => s.getItem(LAST_NAME));
      if (last && cousins.some((c) => c.name === last)) $('gateName').value = last;
      if (!cousins.length) $('gateInfo').textContent = 'No names have been added yet. Ask the admin.';
      syncFresh();
    } catch (error) {
      $('gateInfo').textContent = error.message;
    }
  };

  const enter = (role) => {
    player.pause();
    applyRole(role);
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

  const finish = (login) => {
    savePicksLogin(login);
    $('gateInfo').textContent = '';
    enter(roleOf(login));
  };

  const chooseOwn = async () => {
    const password = $('firstNew').value;
    if (password.length < MIN_PASSWORD) return ($('gateInfo').textContent = `The password needs ${MIN_PASSWORD} or more characters.`);
    if (password !== $('firstAgain').value) return ($('gateInfo').textContent = 'The two passwords are not the same.');
    let login;
    if (first) {
      await api.changePassword(first.token, { oldKey: first.oldKey, ...(await newSecret(password)) });
      login = { token: first.token, name: first.name, admin: first.admin, buyer: first.buyer };
    } else {
      const secret = await newSecret(password);
      const claimed = await api.claim($('gateName').value, secret.salt, secret.key);
      login = { token: claimed.token, name: claimed.name, admin: claimed.admin, buyer: claimed.buyer };
      stored((s) => s.setItem(LAST_NAME, claimed.name));
    }
    first = null;
    $('firstNew').value = $('firstAgain').value = '';
    $('gateName').disabled = false;
    finish(login);
  };

  const signIn = async () => {
    const option = $('gateName').selectedOptions[0];
    const password = $('password').value;
    if (!option || !password) return ($('gateInfo').textContent = 'Choose your name and type your password.');
    const key = await hashPassword(password, option.dataset.salt);
    const { token, name, admin, buyer, mustChange } = await api.login(option.value, key);
    stored((s) => s.setItem(LAST_NAME, name));
    $('password').value = '';
    $('gateCount').textContent = '';
    if (!mustChange) return finish({ token, name, admin, buyer });
    first = { token, name, admin, buyer, oldKey: key };
    $('passwordRow').hidden = true;
    $('firstRow').hidden = false;
    $('firstNote').textContent = 'The admin gave you a first password. Choose one only you know (8 or more characters). You will use it from now on.';
    $('gateName').disabled = true;
    $('gateInfo').textContent = `Welcome, ${name}. Choose your own password to continue.`;
  };

  $('gateForm').onsubmit = async (event) => {
    event.preventDefault();
    if (checking) return;
    checking = true;
    try {
      $('gateInfo').textContent = 'Checking\u2026';
      await (first || isFresh() ? chooseOwn() : signIn());
    } catch (error) {
      $('gateInfo').textContent = error.message;
      if (!first) loadNames();
    } finally {
      checking = false;
    }
  };
  $('gateName').onchange = syncFresh;
  $('gateShow').onchange = () => ($('password').type = $('gateShow').checked ? 'text' : 'password');
  $('password').oninput = () => ($('gateCount').textContent = `${$('password').value.length} characters typed`);
  loadNames();

  const open = (id) => {
    show('app');
    openGame(id);
  };
  $('openLotto').onclick = () => open('lottomax');
  $('openOntario').onclick = () => open('on49');
  $('back').onclick = () => show('games');
  $('openSettings').onclick = () => document.body.dataset.role === 'admin' && show('settingsPage');
  $('settingsBack').onclick = () => show('games');
  const lock = (message = '') => {
    forgetKeys();
    clearOwnNumbers();
    forgetPicksLogin();
    first = null;
    $('gateName').disabled = false;
    show('gate');
    $('gateInfo').textContent = message;
    loadNames();
    restart();
  };
  $('openBuying').onclick = () => {
    show('buyPage');
    window.dispatchEvent(new Event('buy-page-opened'));
  };
  $('buyBack').onclick = () => show('games');
  $('openActivity').onclick = () => {
    show('activityPage');
    window.dispatchEvent(new Event('activity-opened'));
  };
  $('activityBack').onclick = () => show('games');
  window.addEventListener('activity-go', async (e) => {
    show('app');
    await openGame(e.detail.game);
    document.querySelector('#tabs [data-tab="board"]').click();
  });
  $('signOut').onclick = () => {
    const me = savedPicksLogin();
    if (me) {
      pushOff(me.token).then(() => createApi().signOut(me.token)).catch(() => {});
    }
    lock();
  };
  window.addEventListener('session-expired', () => lock('Please sign in again.'));

  // Loaded last and not awaited, so the form works while the verses are still arriving.
  showVerses(player).then((start) => (restart = start), () => {});

  // A reload keeps you in until the tab is closed.
  const remembered = savedPicksLogin();
  if (remembered) {
    applyRole(roleOf(remembered));
    show('games');
  }
}
