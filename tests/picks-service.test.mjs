import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { handle } from '../worker/src/index.js';
import { cutoff, readToken, signToken } from '../worker/src/logic.js';

// A D1-shaped wrapper over SQLite, so the real SQL runs in the tests.
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(readFileSyncSchema());
  const make = (sql, args = []) => ({
    bind: (...a) => make(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
  });
  return { prepare: (sql) => make(sql) };
}
import { readFileSync } from 'node:fs';
const readFileSyncSchema = () => readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8');

const NOW = Date.parse('2026-12-24T12:00:00Z'); // Thursday morning in Toronto
const ON_DATE = '2026-12-26'; // Saturday: an Ontario 49 draw
const LM_DATE = '2026-12-25'; // Friday: a Lotto Max draw
const key = (n) => n.repeat(32).slice(0, 64);

async function setup() {
  const env = { DB: d1(), TOKEN_SECRET: 'test-secret', ALLOWED_ORIGINS: 'https://example.test' };
  for (const [name, admin] of [['Amina', 1], ['Bilal', 0], ['Chen', 0]]) {
    await env.DB.prepare('INSERT INTO cousins (name, salt, pw_hash, is_admin, is_buyer, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(name, 'ab'.repeat(16), await (await import('../worker/src/logic.js')).sha256Hex(key(name[0].toLowerCase() === 'a' ? 'a' : name[0].toLowerCase() === 'b' ? 'b' : 'c')), admin, admin, NOW).run();
  }
  return env;
}
const call = async (env, method, path, data, token, now = NOW) => {
  const res = await handle(new Request(`https://x.test${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json', Origin: 'https://example.test' }, body: data ? JSON.stringify(data) : undefined }), env, now);
  return { status: res.status, data: await res.json().catch(() => null), headers: res.headers };
};
const signIn = async (env, name, k, now = NOW) => (await call(env, 'POST', '/login', { name, key: key(k) }, null, now)).data;

test('names are listed without sign-in, and sign-in checks the password', async () => {
  const env = await setup();
  assert.deepEqual((await call(env, 'GET', '/names')).data.cousins.map((c) => c.name), ['Amina', 'Bilal', 'Chen']);
  assert.equal((await call(env, 'POST', '/login', { name: 'Amina', key: key('b') })).status, 401);
  const ok = await signIn(env, 'Amina', 'a');
  assert.equal(ok.admin, true);
  assert.equal((await call(env, 'GET', '/board?game=on49&date=' + ON_DATE)).status, 401);
  assert.equal((await call(env, 'GET', '/board?game=on49&date=' + ON_DATE, null, 'forged.token')).status, 401);
});

test('five wrong tries lock the name for a while', async () => {
  const env = await setup();
  for (let i = 0; i < 5; i++) await call(env, 'POST', '/login', { name: 'Bilal', key: key('c') });
  assert.equal((await call(env, 'POST', '/login', { name: 'Bilal', key: key('b') })).status, 429);
  assert.ok((await signIn(env, 'Bilal', 'b', NOW + 16 * 60000)).token);
});

test('a cousin adds, edits and deletes only their own Ontario 49 picks; lines cannot repeat', async () => {
  const env = await setup();
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const chen = (await signIn(env, 'Chen', 'c')).token;
  const add = await call(env, 'POST', '/picks', { game: 'on49', date: ON_DATE, numbers: [40, 3, 9, 12, 21, 33] }, bilal);
  assert.deepEqual(add.data.numbers, [3, 9, 12, 21, 33, 40]);
  const dup = await call(env, 'POST', '/picks', { game: 'on49', date: ON_DATE, numbers: [3, 9, 12, 21, 33, 40] }, chen);
  assert.equal(dup.status, 409);
  assert.equal(dup.data.by, 'Bilal');
  assert.equal((await call(env, 'PUT', `/picks/${add.data.id}`, { numbers: [1, 2, 4, 5, 6, 7] }, chen)).status, 403);
  assert.equal((await call(env, 'PUT', `/picks/${add.data.id}`, { numbers: [1, 2, 4, 5, 6, 7] }, bilal)).status, 200);
  const seen = (await call(env, 'GET', `/board?game=on49&date=${ON_DATE}`, null, chen)).data;
  assert.deepEqual(seen.picks.map((p) => [p.name, p.numbers.join(',')]), [['Bilal', '1,2,4,5,6,7']]);
  assert.equal(seen.locked, false);
  assert.equal((await call(env, 'DELETE', `/picks/${add.data.id}`, null, chen)).status, 403);
  assert.equal((await call(env, 'DELETE', `/picks/${add.data.id}`, null, bilal)).status, 200);
});

test('bad picks are refused: numbers, game day and the 10:30 p.m. cutoff', async () => {
  const env = await setup();
  const t = (await signIn(env, 'Bilal', 'b')).token;
  const post = (data, now) => call(env, 'POST', '/picks', data, t, now);
  assert.equal((await post({ game: 'on49', date: ON_DATE, numbers: [1, 2, 3, 4, 5, 50] })).status, 400);
  assert.equal((await post({ game: 'on49', date: ON_DATE, numbers: [1, 2, 3, 4, 5] })).status, 400);
  assert.equal((await post({ game: 'on49', date: ON_DATE, numbers: [1, 1, 3, 4, 5, 6] })).status, 400);
  assert.equal((await post({ game: 'on49', date: LM_DATE, numbers: [1, 2, 3, 4, 5, 6] })).status, 400); // Friday is not an Ontario 49 day
  assert.equal((await post({ game: 'on49', date: '2027-03-06', numbers: [1, 2, 3, 4, 5, 6] })).status, 400); // too far ahead
  const before = cutoff(ON_DATE) - 1000;
  assert.equal((await post({ game: 'on49', date: ON_DATE, numbers: [1, 2, 3, 4, 5, 6] }, before)).status, 200);
  assert.equal((await post({ game: 'on49', date: ON_DATE, numbers: [1, 2, 3, 4, 5, 7] }, cutoff(ON_DATE))).status, 423);
});

test('Lotto Max: the admin sets one group line, anyone suggests extras, the admin finalizes, and shares are kept', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const group = (data, t) => call(env, 'POST', '/picks', { game: 'lottomax', date: LM_DATE, kind: 'group', ...data }, t);
  assert.equal((await group({ numbers: [1, 2, 3, 4, 5, 6, 7] }, bilal)).status, 403);
  assert.equal((await group({ numbers: [1, 2, 3, 4, 5, 6, 7] }, amina)).status, 200);
  assert.equal((await group({ numbers: [8, 9, 10, 11, 12, 13, 14] }, amina)).status, 409);
  const extra = await call(env, 'POST', '/picks', { game: 'lottomax', date: LM_DATE, numbers: [10, 20, 30, 40, 50, 51, 52], kind: 'group' }, bilal);
  assert.equal(extra.status, 403); // a cousin cannot make a group line by asking for one
  const mine = await call(env, 'POST', '/picks', { game: 'lottomax', date: LM_DATE, numbers: [10, 20, 30, 40, 50, 51, 52] }, bilal);
  assert.equal(mine.status, 200);
  assert.equal(mine.data.kind, 'extra');
  assert.equal((await call(env, 'POST', `/picks/${mine.data.id}/status`, { status: 'bought' }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', `/picks/${mine.data.id}/status`, { status: 'bought' }, amina)).status, 200);
  assert.equal((await call(env, 'POST', `/picks/${mine.data.id}/status`, { status: 'sold' }, amina)).status, 400);
  assert.equal((await call(env, 'POST', '/shares', { date: LM_DATE, names: ['Amina', 'Chen'] }, amina)).status, 200);
  const view = (await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, bilal)).data;
  assert.deepEqual(view.shares, ['Amina', 'Chen']);
  assert.deepEqual(view.picks.map((p) => [p.kind, p.name, p.status]), [['group', 'Bilal', 'bought']]); // buying a suggestion makes it the group line and drops the unbought one
  // A bought line is locked for everyone but the buyer.
  assert.equal((await call(env, 'PUT', `/picks/${mine.data.id}`, { numbers: [11, 20, 30, 40, 50, 51, 52] }, bilal)).status, 409);
  assert.equal((await call(env, 'DELETE', `/picks/${mine.data.id}`, null, bilal)).status, 409);
  assert.equal((await call(env, 'PUT', `/picks/${mine.data.id}`, { numbers: [11, 20, 30, 40, 50, 51, 52] }, amina)).status, 200);
  assert.equal((await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, bilal)).data.picks[0].status, 'open'); // an edit needs finalizing again
  assert.equal((await call(env, 'POST', '/shares', { date: LM_DATE, names: null }, amina)).data.shares, null);
  assert.equal((await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, bilal)).data.shares, null);
});

test('admin adds, resets and removes cousins; anyone changes their own password', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const add = { name: 'Dana', salt: 'cd'.repeat(16), key: key('d') };
  assert.equal((await call(env, 'POST', '/admin/cousins', add, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/admin/cousins', add, amina)).status, 200);
  assert.equal((await call(env, 'POST', '/admin/cousins', add, amina)).status, 409);
  const first = await signIn(env, 'Dana', 'd');
  assert.equal(first.mustChange, true);
  assert.equal((await call(env, 'POST', '/me/password', { oldKey: key('d'), salt: 'ab'.repeat(16), key: key('9') }, first.token)).status, 200);
  assert.equal((await signIn(env, 'Dana', '9')).mustChange, false);
  await call(env, 'POST', '/admin/cousins/reset', { ...add, key: key('d') }, amina);
  assert.equal((await signIn(env, 'Dana', 'd')).mustChange, true);
  assert.equal((await call(env, 'POST', '/admin/cousins/reset', { ...add, key: key('e') }, amina)).status, 200);
  assert.equal((await call(env, 'POST', '/login', { name: 'Dana', key: key('d') })).status, 401);
  assert.equal((await call(env, 'POST', '/me/password', { oldKey: key('1'), salt: 'ef'.repeat(16), key: key('f') }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/me/password', { oldKey: key('b'), salt: 'ef'.repeat(16), key: key('f') }, bilal)).status, 200);
  assert.ok((await signIn(env, 'Bilal', 'f')).token);
  assert.equal((await call(env, 'GET', '/admin/cousins', null, bilal)).status, 403);
  assert.deepEqual((await call(env, 'GET', '/admin/cousins', null, amina)).data.cousins.find((c) => c.name === 'Bilal'), { name: 'Bilal', admin: false, buyer: false });
  assert.equal((await call(env, 'POST', '/admin/cousins/role', { name: 'Bilal', admin: true }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/admin/cousins/role', { name: 'Amina', admin: false }, amina)).status, 400);
  assert.equal((await call(env, 'POST', '/admin/cousins/role', { name: 'Bilal', admin: true }, amina)).status, 200);
  assert.equal((await signIn(env, 'Bilal', 'f')).admin, true);
  assert.equal((await call(env, 'DELETE', '/admin/cousins/Amina', null, amina)).status, 400);
  assert.equal((await call(env, 'DELETE', '/admin/cousins/Dana', null, amina)).status, 200);
});

test('a cousin added without a password claims the name once; Lotto Max allows one suggested line each', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  assert.equal((await call(env, 'POST', '/admin/cousins', { name: 'Zara', admin: true }, amina)).status, 200);
  const listed = (await call(env, 'GET', '/names')).data.cousins.find((c) => c.name === 'Zara');
  assert.equal(listed.fresh, true);
  assert.equal((await call(env, 'POST', '/login', { name: 'Zara', key: key('1') })).status, 401);
  const claimed = await call(env, 'POST', '/claim', { name: 'Zara', salt: 'ab'.repeat(16), key: key('2') });
  assert.equal(claimed.status, 200);
  assert.equal(claimed.data.admin, true);
  assert.equal((await call(env, 'POST', '/claim', { name: 'Zara', salt: 'ab'.repeat(16), key: key('3') })).status, 409);
  assert.equal((await signIn(env, 'Zara', '2')).mustChange, false);
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const one = { game: 'lottomax', date: LM_DATE, numbers: [1, 2, 3, 4, 5, 6, 7] };
  assert.equal((await call(env, 'POST', '/picks', one, bilal)).status, 200);
  const second = await call(env, 'POST', '/picks', { ...one, numbers: [8, 9, 10, 11, 12, 13, 14] }, bilal);
  assert.equal(second.status, 409);
});

test('only the buyer, set by an admin, can mark lines bought, in both games', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const on = await call(env, 'POST', '/picks', { game: 'on49', date: ON_DATE, numbers: [1, 2, 3, 4, 5, 6] }, amina);
  const id = on.data.id;
  assert.equal((await call(env, 'POST', `/picks/${id}/status`, { status: 'bought' }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/admin/cousins/buyer', { name: 'Bilal', buyer: true }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/admin/cousins/buyer', { name: 'Bilal', buyer: true }, amina)).status, 200);
  assert.equal((await call(env, 'GET', '/me', null, bilal)).data.buyer, true);
  assert.equal((await call(env, 'POST', `/picks/${id}/status`, { status: 'bought' }, bilal)).status, 200);
  const lm = await call(env, 'POST', '/picks', { game: 'lottomax', date: LM_DATE, numbers: [1, 2, 3, 4, 5, 6, 7] }, amina);
  const chen = (await signIn(env, 'Chen', 'c')).token;
  assert.equal((await call(env, 'POST', `/picks/${lm.data.id}/status`, { status: 'bought' }, chen)).status, 403);
  assert.equal((await call(env, 'POST', `/picks/${lm.data.id}/status`, { status: 'bought' }, bilal)).status, 200);
  await call(env, 'POST', '/admin/cousins/buyer', { name: 'Amina', buyer: false }, amina);
  assert.equal((await call(env, 'POST', `/picks/${lm.data.id}/status`, { status: 'open' }, amina)).status, 200); // an admin can always buy, tag or not
});

test('suggesting a line someone else suggested adds a vote; one line choice per person', async () => {
  const env = await setup();
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const chen = (await signIn(env, 'Chen', 'c')).token;
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const line = { game: 'lottomax', date: LM_DATE, numbers: [1, 2, 3, 4, 5, 6, 7] };
  const first = await call(env, 'POST', '/picks', line, bilal);
  const again = await call(env, 'POST', '/picks', line, chen);
  assert.equal(again.status, 200);
  assert.equal(again.data.voted, true);
  let board = (await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, amina)).data;
  assert.equal(board.picks.length, 1);
  assert.deepEqual(board.picks[0].voters, ['Chen']);
  assert.equal((await call(env, 'POST', `/picks/${first.data.id}/vote`, null, bilal)).status, 409);
  const other = await call(env, 'POST', '/picks', { ...line, numbers: [8, 9, 10, 11, 12, 13, 14] }, amina);
  assert.equal((await call(env, 'POST', '/picks', { ...line, numbers: [20, 21, 22, 23, 24, 25, 26] }, chen)).status, 409);
  assert.equal((await call(env, 'POST', `/picks/${other.data.id}/vote`, null, chen)).status, 200);
  board = (await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, amina)).data;
  assert.deepEqual(board.picks.map((p) => p.voters), [[], ['Chen']]);
  assert.equal((await call(env, 'POST', `/picks/${other.data.id}/status`, { status: 'bought' }, amina)).status, 200);
  assert.equal((await call(env, 'DELETE', `/picks/${other.data.id}/vote`, null, chen)).status, 409); // bought: votes are frozen too
  assert.equal((await call(env, 'POST', `/picks/${other.data.id}/status`, { status: 'open' }, amina)).status, 200);
  assert.equal((await call(env, 'DELETE', `/picks/${other.data.id}/vote`, null, chen)).status, 200);
  await call(env, 'PUT', `/picks/${first.data.id}`, { numbers: [1, 2, 3, 4, 5, 6, 8] }, bilal);
  assert.deepEqual((await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, amina)).data.picks.map((p) => p.voters), [[], []]);
});

test('every add, vote, change and mark leaves a note the other cousins see as unread; the buyer can set the group line', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const chen = (await signIn(env, 'Chen', 'c')).token;
  const line = { game: 'lottomax', date: LM_DATE, numbers: [1, 2, 3, 4, 5, 6, 7] };
  const added = await call(env, 'POST', '/picks', line, bilal);
  await call(env, 'POST', '/picks', line, chen); // becomes a vote
  await call(env, 'POST', `/picks/${added.data.id}/status`, { status: 'bought' }, amina);
  const feed = (await call(env, 'GET', '/activity', null, chen)).data;
  assert.equal(feed.items.length, 4);
  assert.deepEqual(feed.items.map((i) => i.by), ['Amina', 'Amina', 'Chen', 'Bilal']);
  assert.match(feed.items[3].text, /^Bilal suggested 1 2 3 4 5 6 7\. Vote for it if you want it \(Lotto Max, /);
  assert.match(feed.items[0].text, /made 1 2 3 4 5 6 7 the group line/);
  assert.equal(feed.unread, 3); // Chen's own note is not unread for Chen
  assert.equal((await call(env, 'POST', '/activity/seen', {}, chen)).status, 200);
  assert.equal((await call(env, 'GET', '/activity', null, chen)).data.unread, 0);
  assert.equal((await call(env, 'GET', '/activity', null, bilal)).data.unread, 3);
  assert.equal((await call(env, 'GET', '/activity')).status, 401);
  // a buyer who is not an admin may set the group line
  await call(env, 'POST', '/admin/cousins/buyer', { name: 'Bilal', buyer: true }, amina);
  assert.equal((await call(env, 'POST', '/picks', { ...line, numbers: [8, 9, 10, 11, 12, 13, 14], kind: 'group' }, bilal)).status, 409); // allowed to, but the bought line is already the group line
  assert.equal((await call(env, 'POST', '/picks', { ...line, numbers: [20, 21, 22, 23, 24, 25, 26], kind: 'group' }, chen)).status, 403);
});

test('the buyer offers up to three tiebreaker lines; everyone may vote for them; buying closes suggestions', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token; // admin and buyer in the fixtures
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const chen = (await signIn(env, 'Chen', 'c')).token;
  const at = (n) => ({ game: 'lottomax', date: LM_DATE, numbers: [n, n + 1, n + 2, n + 3, n + 4, n + 5, n + 6] });
  assert.equal((await call(env, 'POST', '/picks', at(1), bilal)).status, 200);
  assert.equal((await call(env, 'POST', '/picks', at(10), chen)).status, 200);
  assert.equal((await call(env, 'POST', '/picks', { ...at(20), kind: 'tiebreak' }, chen)).status, 403);
  const ids = [];
  for (const n of [20, 28, 36]) {
    const made = await call(env, 'POST', '/picks', { ...at(n), kind: 'tiebreak' }, amina);
    assert.equal(made.status, 200);
    ids.push(made.data.id);
  }
  assert.equal((await call(env, 'POST', '/picks', { ...at(44), kind: 'tiebreak' }, amina)).status, 409);
  // Bilal has his own line and can still vote for a tiebreaker line; his own-line choice is untouched
  assert.equal((await call(env, 'POST', `/picks/${ids[0]}/vote`, null, bilal)).status, 200);
  assert.equal((await call(env, 'POST', `/picks/${ids[1]}/vote`, null, bilal)).status, 200);
  const board = (await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, bilal)).data;
  assert.deepEqual(board.picks.filter((p) => p.kind === 'tiebreak').map((p) => p.voters), [['Bilal'], ['Bilal'], []]);
  // once any ticket is bought, nobody can suggest or vote any more
  assert.equal((await call(env, 'POST', `/picks/${ids[2]}/status`, { status: 'bought' }, amina)).status, 200);
  assert.equal((await call(env, 'POST', '/picks', at(40), (await signIn(env, 'Chen', 'c')).token)).status, 409);
  assert.equal((await call(env, 'POST', `/picks/${ids[0]}/vote`, null, chen)).status, 409);
  assert.equal((await call(env, 'POST', '/picks', { ...at(30), kind: 'group' }, amina)).status, 409); // the bought line is already the group line
  assert.equal((await call(env, 'GET', `/board?game=lottomax&date=${LM_DATE}`, null, bilal)).data.picks.find((p) => p.kind === 'group').numbers[0], 36);
  const past = (await call(env, 'GET', '/history?game=lottomax&before=9999-12-31', null, bilal)).data.lines;
  assert.deepEqual(past.map((l) => l.numbers[0]), [36]); // remembered for later draws
  const presence = (await call(env, 'GET', '/presence', null, bilal)).data.cousins;
  assert.ok(presence.find((c) => c.name === 'Bilal').online);
});

test('tokens cannot be forged or used after they expire; only listed websites may call', async () => {
  const secret = 'test-secret';
  const token = await signToken({ sub: 1, exp: NOW + 1000 }, secret);
  assert.equal((await readToken(token, secret, NOW)).sub, 1);
  assert.equal(await readToken(token, secret, NOW + 2000), null);
  assert.equal(await readToken(token, 'other-secret', NOW), null);
  const env = await setup();
  const ok = await call(env, 'GET', '/names');
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://example.test');
  const other = await handle(new Request('https://x.test/names', { headers: { Origin: 'https://evil.test' } }), env, NOW);
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);
});

test('the buyer uses the admin\'s shared keys through the service without ever seeing them', async () => {
  const env = await setup();
  const amina = (await signIn(env, 'Amina', 'a')).token;
  const bilal = (await signIn(env, 'Bilal', 'b')).token;
  const chen = (await signIn(env, 'Chen', 'c')).token;
  await call(env, 'POST', '/admin/cousins/buyer', { name: 'Bilal', buyer: true }, amina);
  const gemini = { url: 'https://generativelanguage.googleapis.com/v1beta/models/x:generateContent', body: '{}' };
  assert.equal((await call(env, 'POST', '/proxy/gemini', gemini, bilal)).status, 409); // nothing shared yet
  assert.equal((await call(env, 'POST', '/admin/keys', { gemini: 'AIza-secret-key-123', github: 'github_pat_secret_456' }, bilal)).status, 403);
  assert.equal((await call(env, 'POST', '/admin/keys', { gemini: 'AIza-secret-key-123', github: 'github_pat_secret_456' }, amina)).status, 200);
  assert.deepEqual((await call(env, 'GET', '/keys/status', null, bilal)).data, { gemini: true, github: true });
  assert.equal((await call(env, 'GET', '/keys/status', null, chen)).status, 403);
  assert.equal((await call(env, 'POST', '/proxy/gemini', gemini, chen)).status, 403);
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => (seen.push({ url, init }), new Response('{"ok":true}', { status: 200 }));
  try {
    const reply = await call(env, 'POST', '/proxy/gemini', gemini, bilal);
    assert.deepEqual(reply.data, { status: 200, body: '{"ok":true}' });
    assert.equal(seen[0].init.headers['x-goog-api-key'], 'AIza-secret-key-123');
    assert.equal((await call(env, 'POST', '/proxy/gemini', { ...gemini, url: 'https://evil.test/' }, bilal)).status, 400);
    const run = { method: 'POST', path: '/repos/disazhar/Canadian-Lotto-Cousins/actions/workflows/update-and-deploy.yml/dispatches', body: '{"ref":"main"}' };
    assert.equal((await call(env, 'POST', '/proxy/github', run, bilal)).data.status, 200);
    assert.equal(seen[1].init.headers.Authorization, 'Bearer github_pat_secret_456');
    assert.equal((await call(env, 'POST', '/proxy/github', { ...run, path: '/user' }, bilal)).status, 400);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(JSON.stringify((await call(env, 'GET', '/keys/status', null, bilal)).data).includes('secret'), false);
});
