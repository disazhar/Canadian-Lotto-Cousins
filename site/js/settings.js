// Settings tab (admin): see, replace and forget the saved keys.
import { createApi } from './picks-api.js';
import { savedPicksLogin } from './store.js';
import { forgetGeminiKey, forgetToken, saveGeminiKey, saveToken, savedGeminiKey, savedToken } from './store.js';

const $ = (id) => document.getElementById(id);

const KEYS = [
  { id: 'token', get: savedToken, save: saveToken, forget: forgetToken },
  { id: 'gemini', get: savedGeminiKey, save: saveGeminiKey, forget: forgetGeminiKey },
];

const mask = (value) => (value.length > 12 ? `${value.slice(0, 6)}\u2026${value.slice(-4)}` : '\u2022'.repeat(value.length));

const api = createApi();

async function share() {
  const me = savedPicksLogin();
  const info = $('shareKeysInfo');
  if (!me) return;
  const keys = {};
  if (savedGeminiKey()) keys.gemini = savedGeminiKey();
  if (savedToken()) keys.github = savedToken();
  try {
    if (Object.keys(keys).length) await api.shareKeys(me.token, keys);
    const { gemini, github } = await api.keysStatus(me.token);
    info.textContent = `Shared with the buyer: Gemini key ${gemini ? 'yes' : 'no'}, GitHub token ${github ? 'yes' : 'no'}.`;
  } catch (error) {
    info.textContent = error.message;
  }
}

export function setupSettings() {
  $('shareKeys').onclick = share;
  $('openSettings').addEventListener('click', () => setTimeout(share, 0));
  for (const key of KEYS) {
    let shown = false;
    const draw = () => {
      const value = key.get();
      $(`${key.id}Value`).textContent = value ? (shown ? value : mask(value)) : 'none';
      $(`${key.id}Info`).textContent = value
        ? 'Saved on this device.'
        : 'Not saved on this device.';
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
      if (value) {
        key.save(value);
        share();
      }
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
