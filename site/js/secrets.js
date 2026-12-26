// Makes the salt and key the picks service stores for a new password. No DOM code.
import { hashPassword } from './access.js';

export const MIN_PASSWORD = 8;

export async function newSecret(password) {
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { salt, key: await hashPassword(password, salt) };
}
