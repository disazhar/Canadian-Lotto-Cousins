// Sets the two site passwords and seals the admin's keys from .env: node scripts/set-password.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseEnv } from 'node:util';
import { ITERATIONS, hashPassword, sealKeys } from '../site/js/access.js';

// Only the file counts: a same-named variable from another project must never be published.
const env = parseEnv(
  await readFile(new URL('../.env', import.meta.url), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  }),
);
const keys = { github: env.ADMIN_GITHUB_TOKEN, gemini: env.GEMINI_API_KEY };
const sealing = Boolean(keys.github || keys.gemini);
const adminLength = sealing ? 14 : 8;

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const reader = createInterface({ input: process.stdin, output, terminal: true });

function ask(question) {
  return new Promise((resolve) => {
    reader.question(question, (answer) => {
      hidden = false;
      process.stdout.write('\n');
      resolve(answer);
    });
    hidden = true;
  });
}

const friend = await ask('Shared password for friends (8+ characters, typing is hidden): ');
const admin = await ask(`Admin password (different, ${adminLength}+ characters${sealing ? ', it protects your keys' : ''}): `);
reader.close();

if (friend.length < 8 || admin.length < adminLength || friend === admin) {
  console.error(`Friends need 8 or more characters, admin ${adminLength} or more, and they must differ. Nothing was changed.`);
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const config = {
  salt,
  iterations: ITERATIONS,
  friend: await hashPassword(friend, salt),
  admin: await hashPassword(admin, salt),
};
if (sealing) config.keys = await sealKeys(keys, admin);
await writeFile(new URL('../site/data/access.json', import.meta.url), `${JSON.stringify(config, null, 2)}\n`);
const sealed = [keys.github && 'GitHub token', keys.gemini && 'Gemini key'].filter(Boolean).join(' and ');
console.log(`Saved, ${sealed ? `with the ${sealed} encrypted` : 'with no keys stored'}. Commit and push site/data/access.json to switch the lock on.`);
