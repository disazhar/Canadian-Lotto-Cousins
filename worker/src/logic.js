// Pure helpers for the picks service: tokens, checks on a pick, the sales cutoff.
import { GAMES } from '../../site/js/game.js';

const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function sha256Hex(text) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const hmacKey = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function signToken(payload, secret) {
  const body = b64(enc.encode(JSON.stringify(payload)));
  return `${body}.${b64(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)))}`;
}

// The payload, or null when the token is forged, malformed or expired.
export async function readToken(token, secret, now) {
  try {
    const [body, sig] = token.split('.');
    if (!body || !sig || !(await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64(sig), enc.encode(body)))) return null;
    const payload = JSON.parse(new TextDecoder().decode(unb64(body)));
    return payload.exp > now ? payload : null;
  } catch {
    return null;
  }
}

const parts = (instant) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'longOffset' }).formatToParts(new Date(instant));
  const [, sign, h, m] = f.find((p) => p.type === 'timeZoneName').value.match(/GMT([+-])(\d\d):(\d\d)/) ?? [0, '+', '00', '00'];
  return (sign === '-' ? -1 : 1) * (Number(h) * 60 + Number(m)) * 60000;
};

// Sales close at 10:30 p.m. Toronto time on the draw date.
export function cutoff(date) {
  const [y, m, d] = date.split('-').map(Number);
  const local = Date.UTC(y, m - 1, d, 22, 30);
  return local - parts(local - parts(local));
}

export const torontoDate = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date(now));
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();

// A readable error, or '' when the draw date is a real draw day that can still take picks.
export function checkDrawDate(gameId, date, now) {
  const game = GAMES[gameId];
  if (!game) return 'Unknown game.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || Number.isNaN(Date.parse(date))) return 'The draw date is not valid.';
  if (!game.days.includes(weekday(date))) return `${game.name} is drawn on ${game.daysText}.`;
  if (date > torontoDate(now + 21 * 86400000)) return 'That draw is too far ahead.';
  return '';
}

// Sorted numbers, or throws a readable error.
export function cleanNumbers(gameId, numbers) {
  const { pick, pool } = GAMES[gameId];
  if (!Array.isArray(numbers) || numbers.length !== pick || numbers.some((n) => !Number.isInteger(n) || n < 1 || n > pool)) {
    throw new Error(`Give ${pick} whole numbers from 1 to ${pool}.`);
  }
  if (new Set(numbers).size !== pick) throw new Error('The numbers must all be different.');
  return [...numbers].sort((a, b) => a - b);
}

export const cleanName = (name) => {
  const text = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (text.length < 2 || text.length > 30 || /[<>"&]/.test(text)) throw new Error('A name is 2 to 30 characters, without < > " &.');
  return text;
};
