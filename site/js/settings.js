// Settings tab (admin): see, replace and forget the saved keys.
import { buildAccess, isLocked, roleFor } from './access.js';
import { runWorkflow } from './github.js';
import { forgetGeminiKey, forgetToken, saveGeminiKey, saveToken, saveCousinsPassword, savedCousinsPassword, savedGeminiKey, savedToken } from './store.js';

const $ = (id) => document.getElementById(id);

const KEYS = [
  { id: 'token', get: savedToken, save: saveToken, forget: forgetToken },
  { id: 'gemini', get: savedGeminiKey, save: saveGeminiKey, forget: forgetGeminiKey },
];

const mask = (value) => (value.length > 12 ? `${value.slice(0, 6)}\u2026${value.slice(-4)}` : '\u2022'.repeat(value.length));

export function setupSettings() {
  for (const key of KEYS) {
    let shown = false;
    const draw = () => {
      const value = key.get();
      $(`${key.id}Value`).textContent = value ? (shown ? value : mask(value)) : 'none';
      $(`${key.id}Info`).textContent = value
        ? 'Saved on this device.'
        : 'Not saved on this device. Signing in with the admin password adds it.';
      $(`${key.id}Show`).textContent = shown ? 'Hide' : 'Show';
      $(`${key.id}Show`).disabled = !value;
      $(`${key.id}Forget`).disabled = !value;
    };
    $(`${key.id}Show`).onclick = () => {
      shown = !shown;
      draw();
    };
    $(`${key.id}Save`).onclick = () => {
      const value = $(`${key.id}Input`).value.trim();
      if (value) key.save(value);
      $(`${key.id}Input`).value = '';
      shown = false;
      draw();
    };
    $(`${key.id}Forget`).onclick = () => {
      key.forget();
      shown = false;
      draw();
    };
    window.addEventListener('keys-changed', () => {
      shown = false;
      draw();
    });
    draw();
  }
}

// Changes the cousins and admin passwords: the page builds the new access file, GitHub saves it.
// The stored file, read through the GitHub API so it is never an old cached copy; the page's own copy is the fallback.
async function currentAccess() {
  const fresh = await fetch('https://api.github.com/repos/disazhar/Canadian-Lotto-Cousins/contents/site/data/access.json', {
    headers: { Accept: 'application/vnd.github.raw+json' },
    cache: 'no-store',
  }).catch(() => null);
  const response = fresh?.ok ? fresh : await fetch('data/access.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('The current passwords could not be read. Try again.');
  return response.json();
}

export function setupPasswords() {
  const say = (text) => ($('pwInfo').textContent = text);
  let shown = false;
  const drawCousins = () => {
    const value = savedCousinsPassword();
    $('cousinsValue').textContent = value ? (shown ? value : '\u2022'.repeat(value.length)) : 'not stored yet';
    $('cousinsShow').textContent = shown ? 'Hide' : 'Show';
    $('cousinsShow').disabled = !value;
    $('cousinsInfo').textContent = value
      ? 'Stored encrypted with the admin password. Only the admin can open it.'
      : 'It cannot be read back from the lock. Type it once in "New cousins password" below and save, then it shows here.';
  };
  $('cousinsShow').onclick = () => {
    shown = !shown;
    drawCousins();
  };
  window.addEventListener('keys-changed', () => {
    shown = false;
    drawCousins();
  });
  drawCousins();
  $('pwReveal').onchange = () => {
    for (const id of ['pwCurrent', 'pwFriend', 'pwAdmin']) $(id).type = $('pwReveal').checked ? 'text' : 'password';
  };
  $('pwSave').onclick = async () => {
    const friend = $('pwFriend').value;
    const admin = $('pwAdmin').value;
    const token = savedToken();
    if (!token) return say('Add your GitHub token above first.');
    if (!friend && !admin) return say('Type a new password first.');
    $('pwSave').disabled = true;
    say('Checking\u2026');
    try {
      const config = await currentAccess();
      const current = $('pwCurrent').value;
      if (isLocked(config) && (await roleFor(current, config)) !== 'admin') {
        throw new Error('The current admin password is not right.');
      }
      const { next, droppedKeys } = await buildAccess(isLocked(config) ? config : {}, {
        friend,
        admin,
        current,
        keys: { github: savedToken(), gemini: savedGeminiKey() },
      });
      // Only what changed is sent; GitHub merges it into the file as it is stored now.
      const change = { salt: next.salt, keys: next.keys ?? null };
      if (friend) change.friend = next.friend;
      if (admin) change.admin = next.admin;
      say('Saving. This takes about a minute\u2026');
      await runWorkflow(token, { access: JSON.stringify(change) });
      if (friend) saveCousinsPassword(friend);
      drawCousins();
      for (const id of ['pwCurrent', 'pwFriend', 'pwAdmin']) $(id).value = '';
      say(
        'Saved. The new passwords work once the site has updated, in a minute or two.' +
          (droppedKeys ? ' Your keys were not saved on this device, so they are no longer stored with the admin password.' : ''),
      );
    } catch (error) {
      // A slow run may still finish, so retrying straight away could clash with it.
      say(
        error.message.startsWith('GitHub is taking longer')
          ? 'GitHub is slow. The change may still go through: wait a few minutes and check before trying again.'
          : `Not changed: ${error.message}`,
      );
    }
    $('pwSave').disabled = false;
  };
}
