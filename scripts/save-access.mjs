// Saves the access file sent by the admin page after checking its shape: node scripts/save-access.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { ITERATIONS } from '../site/js/access.js';

const hex = (text, length) => typeof text === 'string' && new RegExp(`^[0-9a-f]{${length}}$`).test(text);
const only = (object, names, what) => {
  const extra = Object.keys(object).filter((name) => !names.includes(name));
  if (extra.length) throw new Error(`${what} has unexpected field "${extra[0]}".`);
};

// Returns the file text, or throws. Nothing but the expected fields gets through.
export function checkAccess(text) {
  let access;
  try {
    access = JSON.parse(text);
  } catch {
    throw new Error('The access file is not valid JSON.');
  }
  if (!access || typeof access !== 'object' || Array.isArray(access)) throw new Error('The access file must be an object.');
  only(access, ['salt', 'iterations', 'friend', 'admin', 'keys'], 'The access file');
  if (!hex(access.salt, 32) || access.iterations !== ITERATIONS || !hex(access.friend, 64) || !hex(access.admin, 64)) {
    throw new Error('The access file has a bad salt, iteration count or password hash.');
  }
  if (access.friend === access.admin) throw new Error('The two passwords must be different.');
  if (access.keys !== undefined) {
    const { keys } = access;
    only(keys, ['salt', 'iv', 'iterations', 'data'], 'The sealed keys');
    const data = /^(?:[0-9a-f]{2}){16,4096}$/;
    if (!hex(keys.salt, 32) || !hex(keys.iv, 24) || keys.iterations !== ITERATIONS || !data.test(keys.data ?? '')) {
      throw new Error('The sealed keys are malformed.');
    }
  }
  return `${JSON.stringify(access, null, 2)}\n`;
}

// The page sends only what changed: { salt, friend?, admin?, keys? } (keys null removes them).
// It is merged into the file as committed now, so a page working from an older copy cannot undo earlier changes.
export function applyChange(currentText, changeText) {
  let change;
  try {
    change = JSON.parse(changeText);
  } catch {
    throw new Error('The password change is not valid JSON.');
  }
  if (!change || typeof change !== 'object' || Array.isArray(change)) throw new Error('The password change must be an object.');
  only(change, ['salt', 'friend', 'admin', 'keys'], 'The password change');
  let current = {};
  try {
    current = JSON.parse(currentText);
  } catch {
    // an unreadable current file counts as no passwords yet
  }
  if (current.salt && current.salt !== change.salt) {
    throw new Error('The password file was replaced after this page loaded. Reload the page and try again.');
  }
  const merged = { ...current, salt: change.salt, iterations: ITERATIONS };
  for (const name of ['friend', 'admin']) if (change[name] !== undefined) merged[name] = change[name];
  if (change.keys === null) delete merged.keys;
  else if (change.keys !== undefined) merged.keys = change.keys;
  return checkAccess(JSON.stringify(merged));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const file = new URL('../site/data/access.json', import.meta.url);
    const text = applyChange(await readFile(file, 'utf8').catch(() => '{}'), process.env.INPUT_ACCESS ?? '');
    await writeFile(file, text);
    console.log('Access file saved.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
