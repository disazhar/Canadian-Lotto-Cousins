// Sets the two site passwords: node scripts/set-password.mjs
import { writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { ITERATIONS, hashPassword } from '../site/js/access.js';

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
const admin = await ask('Admin password (different, 8+ characters): ');
reader.close();

if (friend.length < 8 || admin.length < 8 || friend === admin) {
  console.error('Both need 8 or more characters and must differ. Nothing was changed.');
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const config = {
  salt,
  iterations: ITERATIONS,
  friend: await hashPassword(friend, salt),
  admin: await hashPassword(admin, salt),
};
await writeFile(new URL('../site/data/access.json', import.meta.url), `${JSON.stringify(config, null, 2)}\n`);
console.log('Saved. Commit and push site/data/access.json to switch the lock on.');
