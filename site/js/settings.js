// Settings tab (admin): see, replace and forget the saved keys.
import { forgetGeminiKey, forgetToken, saveGeminiKey, saveToken, savedGeminiKey, savedToken } from './store.js';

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
