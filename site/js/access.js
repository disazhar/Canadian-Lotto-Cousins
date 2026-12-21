// Screen lock only: the site's files are public, so this keeps casual visitors out, nothing more.
export const ITERATIONS = 310000;

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hashPassword(password, salt, iterations = ITERATIONS) {
  const encode = (text) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations }, key, 256));
}

export const isLocked = (config) => Boolean(config?.salt && config.friend && config.admin);

export async function roleFor(password, config) {
  const hash = await hashPassword(password, config.salt, config.iterations);
  return hash === config.admin ? 'admin' : hash === config.friend ? 'friend' : null;
}

// The admin's service keys travel with the site, encrypted. The file is public, so the
// admin password is the only protection against someone guessing them offline.
const bytes = (text) => Uint8Array.from(text.match(/../g), (h) => parseInt(h, 16));

async function vaultKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const params = { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations };
  return crypto.subtle.deriveKey(params, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function sealKeys(keys, password, iterations = ITERATIONS) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await vaultKey(password, salt, iterations);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(keys)));
  return { salt, iv: hex(iv), iterations, data: hex(data) };
}

export async function openKeys(vault, password) {
  const key = await vaultKey(password, vault.salt, vault.iterations);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(vault.iv) }, key, bytes(vault.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

export const MIN_FRIEND = 8;
export const MIN_ADMIN_WITH_KEYS = 14;

// The new access.json when the passwords change. `keys` are the keys saved on this device and
// `current` is the admin password in use now. Keys already stored are opened with it and merged, so
// a key missing from this device is not lost; everything is sealed again under the admin password.
// Throws a readable error for a weak or equal pair.
export async function buildAccess(config, { friend = '', admin = '', keys = {}, current = '' }) {
  const iterations = config.iterations ?? ITERATIONS;
  const salt = config.salt ?? hex(crypto.getRandomValues(new Uint8Array(16)));
  const stored = config.keys && current ? await openKeys(config.keys, current).catch(() => ({})) : {};
  const all = { ...stored };
  for (const name of ['github', 'gemini']) if (keys[name]) all[name] = keys[name];
  // The cousins password is kept in the vault too, so the admin can look it up in Settings.
  if (friend) all.cousins = friend;
  const hasKeys = Boolean(all.github || all.gemini || all.cousins);
  if (friend && friend.length < MIN_FRIEND) throw new Error(`The cousins password needs ${MIN_FRIEND} or more characters.`);
  const need = hasKeys ? MIN_ADMIN_WITH_KEYS : MIN_FRIEND;
  if (admin && admin.length < need) throw new Error(`The admin password needs ${need} or more characters.`);
  const next = {
    salt,
    iterations,
    friend: friend ? await hashPassword(friend, salt, iterations) : config.friend,
    admin: admin ? await hashPassword(admin, salt, iterations) : config.admin,
  };
  if (!next.friend || !next.admin) throw new Error('Both passwords are needed the first time.');
  if (next.friend === next.admin) throw new Error('The two passwords must be different.');
  const sealWith = admin || current;
  if (hasKeys && sealWith) next.keys = await sealKeys(all, sealWith, iterations);
  else if (!admin && config.keys) next.keys = config.keys;
  return { next, droppedKeys: Boolean(admin && !hasKeys && config.keys) };
}
