// Picks service for the cousins: sign-in, picks, Lotto Max finalizing and shares. Runs on Cloudflare Workers with D1.
import { GAMES } from '../../site/js/game.js';
import { openKey, sealKey } from './keys.js';
import { pushTo } from './push.js';
import { checkDrawDate, cleanName, cleanNumbers, cutoff, readToken, sameText, sha256Hex, signToken, torontoDate } from './logic.js';

const TOKEN_DAYS = 7;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60000;
const MAX_PICKS = 20;
const HEX = /^[0-9a-f]+$/;

class Refusal extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
const refuse = (status, message, extra) => {
  throw new Refusal(status, message, extra);
};

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  return {
    ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  };
}

const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const one = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const all = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const run = (db, sql, ...args) => db.prepare(sql).bind(...args).run();

async function body(request) {
  try {
    const data = await request.json();
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    // falls through to the refusal
  }
  return refuse(400, 'The request body must be a JSON object.');
}

const needHex = (value, min, what) => {
  if (typeof value !== 'string' || value.length < min || value.length > 200 || !HEX.test(value)) refuse(400, `${what} is not valid.`);
  return value;
};

async function who(request, env, now) {
  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const payload = token ? await readToken(token, env.TOKEN_SECRET, now) : null;
  if (!payload) return refuse(401, 'Please sign in again.');
  const me = await one(env.DB, 'SELECT id, name, is_admin, is_buyer, last_seen FROM cousins WHERE id = ?', payload.sub);
  if (!me) return refuse(401, 'Please sign in again.');
  // Any request from a signed-in app counts as "online"; written at most every 20 seconds.
  if (now - me.last_seen > 20000) await run(env.DB, 'UPDATE cousins SET last_seen = ? WHERE id = ?', now, me.id);
  return { id: me.id, name: me.name, admin: Boolean(me.is_admin), buyer: Boolean(me.is_buyer || me.is_admin) };
}

const needAdmin = (me) => {
  if (!me.admin) refuse(403, 'Only the admin can do that.');
};

async function login(env, request, now) {
  const { name, key } = await body(request);
  needHex(key, 32, 'The password');
  const row = await one(env.DB, 'SELECT * FROM cousins WHERE name = ?', String(name ?? ''));
  if (!row) return refuse(401, 'That name or password is not right.');
  if (row.locked_until > now) return refuse(429, 'Too many wrong tries. Wait a few minutes.');
  if (!sameText(await sha256Hex(key), row.pw_hash)) {
    const fails = row.fails + 1;
    await run(env.DB, 'UPDATE cousins SET fails = ?, locked_until = ? WHERE id = ?', fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? now + LOCK_MS : 0, row.id);
    return refuse(401, 'That name or password is not right.');
  }
  await run(env.DB, 'UPDATE cousins SET fails = 0, locked_until = 0 WHERE id = ?', row.id);
  const token = await signToken({ sub: row.id, exp: now + TOKEN_DAYS * 86400000 }, env.TOKEN_SECRET);
  return { token, name: row.name, admin: Boolean(row.is_admin), buyer: Boolean(row.is_buyer || row.is_admin), mustChange: Boolean(row.must_change) };
}

async function claim(env, request, now) {
  const data = await body(request);
  const salt = needHex(data.salt, 32, 'The salt');
  const key = needHex(data.key, 32, 'The password');
  const row = await one(env.DB, "SELECT id, name, is_admin, is_buyer FROM cousins WHERE name = ? AND pw_hash = ''", String(data.name ?? ''));
  if (!row) return refuse(409, 'That name already has a password. Sign in with it, or ask the admin to reset it.');
  await run(env.DB, 'UPDATE cousins SET salt = ?, pw_hash = ?, must_change = 0, fails = 0, locked_until = 0 WHERE id = ?', salt, await sha256Hex(key), row.id);
  const token = await signToken({ sub: row.id, exp: now + TOKEN_DAYS * 86400000 }, env.TOKEN_SECRET);
  return { token, name: row.name, admin: Boolean(row.is_admin), buyer: Boolean(row.is_buyer || row.is_admin) };
}

async function saveCousin(env, data, now, { create, own = false }) {
  const name = cleanName(data.name);
  const fresh = !own && !data.key && !data.salt;
  const salt = fresh ? '' : needHex(data.salt, 32, 'The salt');
  const hash = fresh ? '' : await sha256Hex(needHex(data.key, 32, 'The password'));
  if (create) {
    if (await one(env.DB, 'SELECT id FROM cousins WHERE name = ?', name)) refuse(409, `${name} already exists.`);
    await run(env.DB, 'INSERT INTO cousins (name, salt, pw_hash, is_admin, must_change, created_at) VALUES (?, ?, ?, ?, 1, ?)', name, salt, hash, data.admin ? 1 : 0, now);
  } else {
    const done = await run(env.DB, 'UPDATE cousins SET salt = ?, pw_hash = ?, fails = 0, locked_until = 0, must_change = ? WHERE name = ?', salt, hash, own ? 0 : 1, name);
    if (!done.meta.changes) refuse(404, `${name} was not found.`);
  }
  return { ok: true };
}

const parseLine = (text) => text.split(',').map(Number);

function showPick(row, voters = []) {
  return { id: row.id, name: row.name, numbers: parseLine(row.numbers), kind: row.kind, status: row.status, voters, updated: row.updated_at };
}

function gameAndDate(game, date, now) {
  const problem = checkDrawDate(game, date, now);
  if (problem) refuse(400, problem);
}

const locked = (date, now) => now >= cutoff(date);

async function board(env, url, now) {
  const game = url.searchParams.get('game');
  const date = url.searchParams.get('date');
  if (!GAMES[game] || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) refuse(400, 'Give a game and a draw date.');
  const rows = await all(
    env.DB,
    'SELECT p.*, c.name FROM picks p JOIN cousins c ON c.id = p.cousin_id WHERE p.game = ? AND p.draw_date = ? ORDER BY p.id',
    game,
    date,
  );
  const voteRows = await all(env.DB, 'SELECT v.pick_id, c.name FROM votes v JOIN cousins c ON c.id = v.cousin_id JOIN picks p ON p.id = v.pick_id WHERE p.game = ? AND p.draw_date = ? ORDER BY c.name', game, date);
  const votersOf = (id) => voteRows.filter((v) => v.pick_id === id).map((v) => v.name);
  const set = await one(env.DB, 'SELECT 1 AS x FROM share_set WHERE draw_date = ?', date);
  const shares = set ? (await all(env.DB, 'SELECT c.name FROM shares s JOIN cousins c ON c.id = s.cousin_id WHERE s.draw_date = ? ORDER BY c.name', date)).map((r) => r.name) : null;
  const cousins = (await all(env.DB, 'SELECT name FROM cousins ORDER BY name')).map((r) => r.name);
  return { game, date, locked: locked(date, now), cutoff: cutoff(date), picks: rows.map((r) => showPick(r, votersOf(r.id))), shares, cousins };
}

async function addPick(env, me, data, now) {
  const { game, date } = data;
  gameAndDate(game, date, now);
  if (locked(date, now)) refuse(423, 'Picks for that draw are closed (10:30 p.m. Toronto time).');
  let numbers;
  try {
    numbers = cleanNumbers(game, data.numbers);
  } catch (error) {
    return refuse(400, error.message);
  }
  const kind = game === 'on49' ? 'own' : data.kind === 'group' ? 'group' : data.kind === 'tiebreak' ? 'tiebreak' : 'extra';
  if (game === 'lottomax' && kind !== 'group' && (await anyBought(env, game, date))) {
    refuse(409, 'A ticket is already bought for this draw, so no more lines can be suggested.');
  }
  if (kind === 'tiebreak') {
    if (!me.admin && !me.buyer) refuse(403, 'Only an admin or the buyer can add tiebreaker lines.');
    const have = await one(env.DB, "SELECT COUNT(*) AS n FROM picks WHERE game = ? AND draw_date = ? AND kind = 'tiebreak'", game, date);
    if (have.n >= 3) refuse(409, 'There are already 3 tiebreaker lines. Remove one first.');
  }
  if (kind === 'group') {
    if (!me.admin && !me.buyer) refuse(403, 'Only an admin or the buyer can set the group line.');
    if (await one(env.DB, "SELECT id FROM picks WHERE game = ? AND draw_date = ? AND kind = 'group'", game, date)) refuse(409, 'The group line is already set. Edit it instead.');
  }
  if (game === 'lottomax' && kind === 'extra' && (await one(env.DB, "SELECT id FROM picks WHERE game = ? AND draw_date = ? AND cousin_id = ? AND kind = 'extra'", game, date, me.id))) {
    refuse(409, 'You already have a line for this draw. Only one per person: edit or delete it to choose another.');
  }
  if (game === 'lottomax' && kind === 'extra' && (await myVote(env, me, game, date))) {
    refuse(409, 'You already voted for a line in this draw. Take your vote back first to suggest your own.');
  }
  const mine = await one(env.DB, 'SELECT COUNT(*) AS n FROM picks WHERE game = ? AND draw_date = ? AND cousin_id = ?', game, date, me.id);
  if (mine.n >= MAX_PICKS) refuse(409, `You already have ${MAX_PICKS} picks for this draw.`);
  const text = numbers.join(',');
  const clash = await one(env.DB, 'SELECT p.id, p.kind, c.name FROM picks p JOIN cousins c ON c.id = p.cousin_id WHERE p.game = ? AND p.draw_date = ? AND p.numbers = ?', game, date, text);
  if (clash && game === 'lottomax' && kind === 'extra' && (clash.kind === 'extra' || clash.kind === 'tiebreak')) return castVote(env, me, clash.id, now);
  if (clash) refuse(409, `${clash.name} already has that line.`, { by: clash.name });
  const done = await run(env.DB, 'INSERT INTO picks (game, draw_date, cousin_id, numbers, kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', game, date, me.id, text, kind, now, now);
  await note(env, me, game, date, kind === 'group' ? `set the group line ${text.split(',').join(' ')}` : kind === 'tiebreak' ? `offered the tiebreaker line ${text.split(',').join(' ')}. Please vote for it` : game === 'lottomax' ? `suggested ${text.split(',').join(' ')}. Vote for it if you want it` : `added ${text.split(',').join(' ')}`, now);
  return { id: done.meta.last_row_id, numbers, kind };
}

const pushSubs = (env, sql, ...args) => all(env.DB, `SELECT id, endpoint, p256dh, auth FROM push_subs ${sql}`, ...args);

const shortDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });

// A line in the activity feed that every other cousin can read; entries older than 14 days are dropped.
async function note(env, me, game, date, text, now) {
  await run(env.DB, 'INSERT INTO activity (at, actor_id, actor_name, game, draw_date, text) VALUES (?, ?, ?, ?, ?, ?)', now, me.id, me.name, game, date, `${me.name} ${text} (${GAMES[game].name}, ${shortDate(date)})`);
  await run(env.DB, 'DELETE FROM activity WHERE at < ?', now - 14 * 86400000);
  // Phones that have turned on alerts hear about it even when the app is closed.
  if (env.VAPID_PRIVATE_JWK) {
    const body = `${me.name} ${text} (${GAMES[game].name}, ${shortDate(date)})`;
    await pushTo(env, await pushSubs(env, 'WHERE cousin_id != ?', me.id), { title: 'Lucky Cousins', body, game }, now);
  }
}

// The admin's saved keys used on the buyer's behalf: only Google's Gemini models and this repository's workflow runs are reachable.
async function proxy(env, me, kind, data) {
  if (!me.admin && !me.buyer) refuse(403, 'Only the admin or the buyer can do that.');
  const row = await one(env.DB, 'SELECT value FROM app_keys WHERE name = ?', kind);
  if (!row) refuse(409, `The admin has not shared the ${kind === 'gemini' ? 'Gemini key' : 'GitHub token'} yet. Ask them to press "Share my saved keys with the buyer" in Settings.`);
  const key = await openKey(env.TOKEN_SECRET, row.value);
  let reply;
  if (kind === 'gemini') {
    const url = String(data.url ?? '');
    if (!url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/')) refuse(400, 'That address is not allowed.');
    reply = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: String(data.body ?? '') });
  } else {
    const method = data.method === 'POST' ? 'POST' : 'GET';
    const path = String(data.path ?? '');
    if (!/^\/repos\/disazhar\/Canadian-Lotto-Cousins\/actions\/[A-Za-z0-9_.\/?=&-]*$/.test(path)) refuse(400, 'That address is not allowed.');
    reply = await fetch(`https://api.github.com${path}`, {
      method,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${key}`, 'User-Agent': 'lucky-cousins-picks', 'Content-Type': 'application/json' },
      ...(method === 'POST' ? { body: String(data.body ?? '{}') } : {}),
    });
  }
  return { status: reply.status, body: await reply.text() };
}

const nextDate = (game, now) => {
  for (let i = 0; i < 10; i++) {
    const date = torontoDate(now + i * 86400000);
    if (GAMES[game].days.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && cutoff(date) > now) return date;
  }
  return null;
};

// Run by the twice-daily timer: a phone alert for each cousin with something still to do.
export async function remindAll(env, now) {
  if (!env.VAPID_PRIVATE_JWK) return 0;
  const cousins = await all(env.DB, 'SELECT DISTINCT c.id, c.name FROM push_subs s JOIN cousins c ON c.id = s.cousin_id');
  const state = {};
  for (const game of Object.keys(GAMES)) {
    const date = nextDate(game, now);
    if (!date) continue;
    const picks = await all(env.DB, 'SELECT id, kind, status, cousin_id FROM picks WHERE game = ? AND draw_date = ?', game, date);
    const voted = await all(env.DB, "SELECT v.cousin_id FROM votes v JOIN picks p ON p.id = v.pick_id WHERE p.game = ? AND p.draw_date = ? AND p.kind = 'extra'", game, date);
    state[game] = { date, picks, voted: new Set(voted.map((v) => v.cousin_id)) };
  }
  let sent = 0;
  for (const me of cousins) {
    const lines = [];
    const lotto = state.lottomax;
    if (lotto && !lotto.picks.some((p) => p.status === 'bought') && !lotto.voted.has(me.id) && !lotto.picks.some((p) => p.kind === 'extra' && p.cousin_id === me.id)) {
      lines.push(`Lotto Max ${shortDate(lotto.date)}: ${lotto.picks.filter((p) => p.kind !== 'group').length} line(s) suggested. Please suggest yours or vote for one.`);
    }
    const ontario = state.on49;
    if (ontario && !ontario.picks.some((p) => p.cousin_id === me.id)) lines.push(`Ontario 49 ${shortDate(ontario.date)}: you have not given your pick yet.`);
    if (lines.length) sent += await pushTo(env, await pushSubs(env, 'WHERE cousin_id = ?', me.id), { title: 'Lucky Cousins reminder', body: lines.join(' '), game: lotto && lines[0].startsWith('Lotto') ? 'lottomax' : 'on49' }, now);
  }
  return sent;
}

const anyBought = (env, game, date) => one(env.DB, "SELECT id FROM picks WHERE game = ? AND draw_date = ? AND status = 'bought'", game, date);

// Votes on a cousin's own-line choice; votes on the buyer's tiebreaker lines are extra and do not count here.
const myVote = (env, me, game, date) =>
  one(env.DB, "SELECT v.pick_id FROM votes v JOIN picks p ON p.id = v.pick_id WHERE v.cousin_id = ? AND p.game = ? AND p.draw_date = ? AND p.kind = 'extra'", me.id, game, date);

// A vote says "I want this line too". Each cousin has one line choice per Lotto Max draw: their own suggestion, or one vote.
async function castVote(env, me, id, now) {
  const row = await one(env.DB, 'SELECT * FROM picks WHERE id = ?', id);
  if (!row || row.game !== 'lottomax' || !['extra', 'tiebreak'].includes(row.kind)) return refuse(404, 'That suggested line was not found.');
  if (locked(row.draw_date, now)) refuse(423, 'Picks for that draw are closed (10:30 p.m. Toronto time).');
  if (row.status === 'bought') refuse(409, 'This line is already bought, so votes can no longer change.');
  if (await anyBought(env, row.game, row.draw_date)) refuse(409, 'A ticket is already bought for this draw, so votes are closed.');
  if (row.cousin_id === me.id) refuse(409, 'That is your own line.');
  // A cousin has one choice among the suggested lines; the buyer's tiebreaker lines can be voted for on top of it.
  if (row.kind === 'extra') {
    if (await one(env.DB, "SELECT id FROM picks WHERE game = 'lottomax' AND draw_date = ? AND cousin_id = ? AND kind = 'extra'", row.draw_date, me.id)) {
      refuse(409, 'You already have your own line for this draw. Delete it first to vote for another.');
    }
    const earlier = await myVote(env, me, row.game, row.draw_date);
    if (earlier) await run(env.DB, 'DELETE FROM votes WHERE pick_id = ? AND cousin_id = ?', earlier.pick_id, me.id);
  }
  await run(env.DB, 'INSERT OR IGNORE INTO votes (pick_id, cousin_id) VALUES (?, ?)', id, me.id);
  await note(env, me, row.game, row.draw_date, `voted for ${row.numbers.split(',').join(' ')}`, now);
  return { id, voted: true };
}

async function takeVoteBack(env, me, id, now) {
  const row = await one(env.DB, 'SELECT draw_date, status FROM picks WHERE id = ?', id);
  if (!row) return refuse(404, 'That pick was not found.');
  if (row.status === 'bought') refuse(409, 'This line is already bought, so votes can no longer change.');
  if (await anyBought(env, 'lottomax', row.draw_date)) refuse(409, 'A ticket is already bought for this draw, so votes are closed.');
  if (locked(row.draw_date, now)) refuse(423, 'Picks for that draw are closed (10:30 p.m. Toronto time).');
  await run(env.DB, 'DELETE FROM votes WHERE pick_id = ? AND cousin_id = ?', id, me.id);
  await note(env, me, 'lottomax', row.draw_date, 'took back a vote', now);
  return { id, voted: false };
}

async function ownPick(env, me, id, now) {
  const row = await one(env.DB, 'SELECT * FROM picks WHERE id = ?', id);
  if (!row) return refuse(404, 'That pick was not found.');
  if (row.cousin_id !== me.id && !me.admin && !(me.buyer && row.kind === 'group')) refuse(403, 'That pick belongs to someone else.');
  if (row.status === 'bought' && !me.buyer) refuse(409, 'This line is already bought, so it cannot be changed or deleted.');
  if (locked(row.draw_date, now)) refuse(423, 'Picks for that draw are closed (10:30 p.m. Toronto time).');
  return row;
}

async function editPick(env, me, id, data, now) {
  const row = await ownPick(env, me, id, now);
  let numbers;
  try {
    numbers = cleanNumbers(row.game, data.numbers);
  } catch (error) {
    return refuse(400, error.message);
  }
  const text = numbers.join(',');
  const clash = await one(env.DB, 'SELECT c.name FROM picks p JOIN cousins c ON c.id = p.cousin_id WHERE p.game = ? AND p.draw_date = ? AND p.numbers = ? AND p.id != ?', row.game, row.draw_date, text, id);
  if (clash) refuse(409, `${clash.name} already has that line.`, { by: clash.name });
  await run(env.DB, "UPDATE picks SET numbers = ?, status = 'open', updated_at = ? WHERE id = ?", text, now, id);
  await run(env.DB, 'DELETE FROM votes WHERE pick_id = ?', id);
  await note(env, me, row.game, row.draw_date, `changed ${row.numbers.split(',').join(' ')} to ${text.split(',').join(' ')}`, now);
  return { id, numbers };
}

async function setStatus(env, me, id, data, now) {
  const row = await one(env.DB, 'SELECT * FROM picks WHERE id = ?', id);
  if (!row) return refuse(404, 'That pick was not found.');
  if (!me.buyer) refuse(403, 'Only the buyer can mark lines bought.');
  if (locked(row.draw_date, now)) refuse(423, 'That draw is closed, so its lines can no longer be marked.');
  if (!['open', 'bought', 'not_bought'].includes(data.status)) refuse(400, 'The status must be open, bought or not_bought.');
  await run(env.DB, 'UPDATE picks SET status = ?, updated_at = ? WHERE id = ?', data.status, now, id);
  await note(env, me, row.game, row.draw_date, `marked ${row.numbers.split(',').join(' ')} as ${{ open: 'waiting', bought: 'bought', not_bought: 'not bought' }[data.status]}`, now);
  // A bought Lotto Max suggestion or tiebreaker line becomes the group line (unless the group line is itself already bought).
  let group = false;
  if (data.status === 'bought' && row.game === 'lottomax' && ['extra', 'tiebreak'].includes(row.kind)) {
    const old = await one(env.DB, "SELECT id, status FROM picks WHERE game = ? AND draw_date = ? AND kind = 'group'", row.game, row.draw_date);
    if (!old || old.status !== 'bought') {
      if (old) await run(env.DB, 'DELETE FROM picks WHERE id = ?', old.id);
      await run(env.DB, "UPDATE picks SET kind = 'group' WHERE id = ?", id);
      await note(env, me, row.game, row.draw_date, `made ${row.numbers.split(',').join(' ')} the group line`, now);
      group = true;
    }
  }
  return { id, status: data.status, group };
}

async function setShares(env, me, data, now) {
  needAdmin(me);
  const { date } = data;
  gameAndDate('lottomax', date, now);
  const names = data.names === null ? null : Array.isArray(data.names) ? data.names : refuse(400, 'Give a list of names, or null for everyone.');
  await run(env.DB, 'DELETE FROM shares WHERE draw_date = ?', date);
  await run(env.DB, 'DELETE FROM share_set WHERE draw_date = ?', date);
  if (names === null) return { shares: null };
  const ids = [];
  for (const name of names) {
    const row = await one(env.DB, 'SELECT id FROM cousins WHERE name = ?', String(name));
    if (!row) refuse(404, `${name} was not found.`);
    ids.push(row.id);
  }
  await run(env.DB, 'INSERT INTO share_set (draw_date) VALUES (?)', date);
  for (const id of new Set(ids)) await run(env.DB, 'INSERT INTO shares (draw_date, cousin_id) VALUES (?, ?)', date, id);
  return { shares: names };
}

async function route(request, env, now) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;

  if (method === 'GET' && path === '/names') {
    return { cousins: (await all(env.DB, 'SELECT name, salt, pw_hash FROM cousins ORDER BY name')).map((r) => ({ name: r.name, salt: r.salt, fresh: r.pw_hash === '' })) };
  }
  if (method === 'POST' && path === '/login') return login(env, request, now);
  if (method === 'POST' && path === '/claim') return claim(env, request, now);

  const me = await who(request, env, now);
  if (method === 'GET' && path === '/board') return board(env, url, now);
  if (method === 'GET' && path === '/dates') {
    const game = url.searchParams.get('game');
    if (!GAMES[game]) refuse(400, 'Unknown game.');
    return { dates: (await all(env.DB, 'SELECT DISTINCT draw_date FROM picks WHERE game = ? ORDER BY draw_date DESC LIMIT 60', game)).map((r) => r.draw_date) };
  }
  if (method === 'POST' && path === '/picks') return addPick(env, me, await body(request), now);

  const pick = path.match(/^\/picks\/(\d+)(\/status|\/vote)?$/);
  if (pick) {
    const id = Number(pick[1]);
    if (method === 'PUT' && !pick[2]) return editPick(env, me, id, await body(request), now);
    if (method === 'DELETE' && !pick[2]) {
      const gone = await ownPick(env, me, id, now);
      await run(env.DB, 'DELETE FROM picks WHERE id = ?', id);
      await note(env, me, gone.game, gone.draw_date, `deleted ${gone.numbers.split(',').join(' ')}`, now);
      return { ok: true };
    }
    if (method === 'POST' && pick[2] === '/status') return setStatus(env, me, id, await body(request), now);
    if (method === 'POST' && pick[2] === '/vote') return castVote(env, me, id, now);
    if (method === 'DELETE' && pick[2] === '/vote') return takeVoteBack(env, me, id, now);
  }

  if (method === 'POST' && path === '/shares') return setShares(env, me, await body(request), now);
  if (method === 'POST' && path === '/me/password') {
    const data = await body(request);
    const row = await one(env.DB, 'SELECT pw_hash FROM cousins WHERE id = ?', me.id);
    if (!sameText(await sha256Hex(needHex(data.oldKey, 32, 'The current password')), row.pw_hash)) refuse(403, 'The current password is not right.');
    return saveCousin(env, { name: me.name, salt: data.salt, key: data.key }, now, { create: false, own: true });
  }
  if (method === 'POST' && path === '/admin/cousins') {
    needAdmin(me);
    return saveCousin(env, await body(request), now, { create: true });
  }
  if (method === 'POST' && path === '/admin/cousins/reset') {
    needAdmin(me);
    return saveCousin(env, await body(request), now, { create: false });
  }
  if (method === 'GET' && path === '/activity') {
    const items = await all(env.DB, 'SELECT id, at, actor_id, actor_name, game, draw_date, text FROM activity ORDER BY id DESC LIMIT 40');
    const seen = (await one(env.DB, 'SELECT seen_activity FROM cousins WHERE id = ?', me.id)).seen_activity;
    return {
      items: items.map((i) => ({ id: i.id, at: i.at, by: i.actor_name, game: i.game, date: i.draw_date, text: i.text, mine: i.actor_id === me.id })),
      unread: items.filter((i) => i.id > seen && i.actor_id !== me.id).length,
    };
  }
  if (method === 'POST' && path === '/activity/seen') {
    const latest = await one(env.DB, 'SELECT MAX(id) AS id FROM activity');
    await run(env.DB, 'UPDATE cousins SET seen_activity = ? WHERE id = ?', latest?.id ?? 0, me.id);
    return { ok: true };
  }
  if (method === 'GET' && path === '/history') {
    const game = url.searchParams.get('game');
    const before = url.searchParams.get('before') ?? '9999-12-31';
    if (!GAMES[game] || !/^\d{4}-\d{2}-\d{2}$/.test(before)) refuse(400, 'Give a game and a date.');
    const rows = await all(env.DB, "SELECT draw_date, numbers FROM picks WHERE game = ? AND draw_date < ? AND (status = 'bought' OR kind = 'group') ORDER BY draw_date DESC LIMIT 400", game, before);
    const seen = new Set();
    return { lines: rows.filter((r) => !seen.has(r.numbers) && seen.add(r.numbers)).map((r) => ({ date: r.draw_date, numbers: parseLine(r.numbers) })) };
  }
  if (method === 'POST' && path === '/admin/keys') {
    needAdmin(me);
    const data = await body(request);
    for (const [field, name] of [['gemini', 'gemini'], ['github', 'github']]) {
      if (data[field] === undefined) continue;
      const value = String(data[field]).trim();
      if (value.length < 10 || value.length > 400 || /\s/.test(value)) refuse(400, `That ${name} key does not look right.`);
      await run(env.DB, 'INSERT INTO app_keys (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value', name, await sealKey(env.TOKEN_SECRET, value));
    }
    return { ok: true };
  }
  if (method === 'GET' && path === '/keys/status') {
    if (!me.admin && !me.buyer) refuse(403, 'Only the admin or the buyer can do that.');
    const have = (await all(env.DB, 'SELECT name FROM app_keys')).map((r) => r.name);
    return { gemini: have.includes('gemini'), github: have.includes('github') };
  }
  if (method === 'POST' && (path === '/proxy/gemini' || path === '/proxy/github')) return proxy(env, me, path.slice(7), await body(request));
  if (method === 'GET' && path === '/push/key') return { key: env.VAPID_PUBLIC ?? null };
  if (method === 'POST' && path === '/push/subscribe') {
    const data = await body(request);
    const ok = (v) => typeof v === 'string' && v.length > 8 && v.length < 600;
    if (!ok(data.endpoint) || !data.endpoint.startsWith('https://') || !ok(data.p256dh) || !ok(data.auth)) refuse(400, 'That alert subscription is not valid.');
    await run(env.DB, 'INSERT INTO push_subs (cousin_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET cousin_id = excluded.cousin_id, p256dh = excluded.p256dh, auth = excluded.auth', me.id, data.endpoint, data.p256dh, data.auth, now);
    return { ok: true };
  }
  if (method === 'POST' && path === '/push/unsubscribe') {
    const data = await body(request);
    await run(env.DB, 'DELETE FROM push_subs WHERE endpoint = ? AND cousin_id = ?', String(data.endpoint ?? ''), me.id);
    return { ok: true };
  }
  if (method === 'POST' && path === '/push/test') {
    const report = [];
    const subs = await pushSubs(env, 'WHERE cousin_id = ?', me.id);
    const sent = await pushTo(env, subs, { title: 'Lucky Cousins', body: 'Phone alerts are working.', game: 'lottomax', force: true }, now, report);
    return { sent, devices: subs.length, report };
  }
  if (method === 'GET' && path === '/presence') {
    const rows = await all(env.DB, 'SELECT name, last_seen, is_admin, is_buyer FROM cousins ORDER BY name');
    return { cousins: rows.map((r) => ({ name: r.name, online: now - r.last_seen < 45000, role: r.is_admin ? 'admin' : r.is_buyer ? 'buyer' : 'cousin' })) };
  }
  if (method === 'POST' && path === '/signout') {
    await run(env.DB, 'UPDATE cousins SET last_seen = 0 WHERE id = ?', me.id);
    return { ok: true };
  }
  if (method === 'GET' && path === '/me') return { name: me.name, admin: me.admin, buyer: me.buyer };
  if (method === 'POST' && path === '/admin/cousins/buyer') {
    needAdmin(me);
    const data = await body(request);
    const name = cleanName(data.name);
    const done = await run(env.DB, 'UPDATE cousins SET is_buyer = ? WHERE name = ?', data.buyer ? 1 : 0, name);
    if (!done.meta.changes) refuse(404, `${name} was not found.`);
    return { ok: true };
  }
  if (method === 'GET' && path === '/admin/cousins') {
    needAdmin(me);
    return { cousins: (await all(env.DB, 'SELECT name, is_admin, is_buyer FROM cousins ORDER BY name')).map((r) => ({ name: r.name, admin: Boolean(r.is_admin), buyer: Boolean(r.is_buyer) })) };
  }
  if (method === 'POST' && path === '/admin/cousins/role') {
    needAdmin(me);
    const data = await body(request);
    const name = cleanName(data.name);
    if (name.toLowerCase() === me.name.toLowerCase()) refuse(400, 'You cannot change your own admin rights.');
    const done = await run(env.DB, 'UPDATE cousins SET is_admin = ? WHERE name = ?', data.admin ? 1 : 0, name);
    if (!done.meta.changes) refuse(404, `${name} was not found.`);
    return { ok: true };
  }
  const gone = path.match(/^\/admin\/cousins\/(.+)$/);
  if (method === 'DELETE' && gone) {
    needAdmin(me);
    const name = decodeURIComponent(gone[1]);
    if (name.toLowerCase() === me.name.toLowerCase()) refuse(400, 'You cannot remove yourself.');
    const done = await run(env.DB, 'DELETE FROM cousins WHERE name = ?', name);
    if (!done.meta.changes) refuse(404, `${name} was not found.`);
    return { ok: true };
  }
  return refuse(404, 'Not found.');
}

export async function handle(request, env, now = Date.now()) {
  const cors = corsHeaders(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  try {
    if (!env.TOKEN_SECRET) refuse(500, 'The service is not set up.');
    return json(await route(request, env, now), 200, cors);
  } catch (error) {
    if (error instanceof Refusal) return json({ error: error.message, ...error.extra }, error.status, cors);
    return json({ error: 'Something went wrong.' }, 500, cors);
  }
}

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (event, env, ctx) => ctx.waitUntil(remindAll(env, Date.now())),
};
