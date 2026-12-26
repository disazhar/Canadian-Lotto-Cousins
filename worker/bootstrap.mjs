// Creates the first admin for the picks service: node worker/bootstrap.mjs
// Reads PICKS_ADMIN_NAME, PICKS_ADMIN_PASSWORD (14+ characters), CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from .env.
import { randomBytes, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { hashPassword } from '../site/js/access.js';

const DATABASE = 'lucky-cousins';

export function parseEnv(text) {
  return Object.fromEntries(
    text.split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
  );
}

async function cloudflare(env, path, options = {}) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
  });
  const data = await response.json();
  if (!data.success) throw new Error(`Cloudflare: ${data.errors?.[0]?.message ?? response.status}`);
  return data.result;
}

async function main() {
  const env = { ...parseEnv(await readFile(new URL('../.env', import.meta.url), 'utf8')), ...process.env };
  const name = (env.PICKS_ADMIN_NAME ?? '').trim();
  const password = env.PICKS_ADMIN_PASSWORD ?? '';
  if (name.length < 2 || password.length < 14) throw new Error('Put PICKS_ADMIN_NAME and a PICKS_ADMIN_PASSWORD of 14+ characters in .env first.');
  const databases = await cloudflare(env, '/d1/database?name=' + DATABASE);
  const id = databases.find((d) => d.name === DATABASE)?.uuid;
  if (!id) throw new Error(`The ${DATABASE} database was not found.`);
  const salt = randomBytes(16).toString('hex');
  const key = await hashPassword(password, salt);
  const hash = createHash('sha256').update(key).digest('hex');
  await cloudflare(env, `/d1/database/${id}/query`, {
    method: 'POST',
    body: JSON.stringify({ sql: 'INSERT INTO cousins (name, salt, pw_hash, is_admin, created_at) VALUES (?, ?, ?, 1, ?)', params: [name, salt, hash, Date.now()] }),
  });
  console.log(`Admin "${name}" created. Remove PICKS_ADMIN_PASSWORD from .env if you like; the service never stores it.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
