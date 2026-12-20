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
