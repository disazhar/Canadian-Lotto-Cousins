// The admin's Gemini key and GitHub token, kept encrypted so the buyer can use them through the service without seeing them.
const enc = new TextEncoder();

async function cryptoKey(secret) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`${secret}:app-keys`));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function sealKey(secret, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cryptoKey(secret), enc.encode(text)));
  return `${toB64(iv)}.${toB64(sealed)}`;
}

export async function openKey(secret, stored) {
  const [iv, sealed] = stored.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await cryptoKey(secret), fromB64(sealed)));
}
