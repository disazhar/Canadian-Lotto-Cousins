import { test } from 'node:test';
import assert from 'node:assert/strict';
import { b64u, encryptPayload, pushTo, unb64u } from '../worker/src/push.js';

// The receiving side of RFC 8291, to prove the message can be read by a browser.
async function open(body, mine, auth) {
  const salt = body.slice(0, 16);
  const serverPublic = body.slice(21, 86);
  const sealed = body.slice(86);
  const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', serverPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256));
  const hk = async (s, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const e = new TextEncoder();
  const cat = (...p) => Uint8Array.from(p.flatMap((x) => [...x]));
  const prk = await hk(auth, secret, cat(e.encode('WebPush: info\0'), uaPublic, serverPublic), 32);
  const cek = await hk(salt, prk, e.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hk(salt, prk, e.encode('Content-Encoding: nonce\0'), 12);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), sealed));
  assert.equal(plain.at(-1), 2);
  return new TextDecoder().decode(plain.slice(0, -1));
}

test('a push message is encrypted so the receiving browser can read it', async () => {
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const body = await encryptPayload('hello cousins', b64u(await crypto.subtle.exportKey('raw', mine.publicKey)), b64u(auth));
  assert.equal(await open(body, mine, auth), 'hello cousins');
});

test('sending signs with VAPID and forgets subscriptions that are gone', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const env = {
    VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
    VAPID_PUBLIC: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    DB: { prepare: (sql) => ({ bind: (id) => ({ run: async () => deleted.push(id) }) }) },
  };
  const deleted = [];
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = b64u(await crypto.subtle.exportKey('raw', ua.publicKey));
  const auth = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    return new Response(null, { status: url.includes('gone') ? 410 : 201 });
  };
  try {
    const sent = await pushTo(env, [{ id: 1, endpoint: 'https://push.test/ok', p256dh, auth }, { id: 2, endpoint: 'https://push.test/gone', p256dh, auth }], { body: 'x' }, Date.now());
    assert.equal(sent, 1);
    assert.deepEqual(deleted, [2]);
  } finally {
    globalThis.fetch = realFetch;
  }
  const [head, claims, sig] = seen[0].init.headers.Authorization.match(/t=([^,]+)/)[1].split('.');
  assert.equal(JSON.parse(new TextDecoder().decode(unb64u(claims))).aud, 'https://push.test');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, unb64u(sig), new TextEncoder().encode(`${head}.${claims}`)));
});
