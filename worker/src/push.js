// Web Push (RFC 8030 + VAPID RFC 8292 + message encryption RFC 8291) with only the Workers/WebCrypto standard library.
const enc = new TextEncoder();
const subtle = crypto.subtle;

export const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
};

async function hkdf(salt, ikm, info, bytes) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

// Encrypts `text` for one browser subscription ({ p256dh, auth } as base64url); returns the request body.
export async function encryptPayload(text, p256dh, auth) {
  const uaPublic = unb64u(p256dh);
  const mine = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const myPublic = new Uint8Array(await subtle.exportKey('raw', mine.publicKey));
  const theirKey = await subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: theirKey }, mine.privateKey, 256));
  const prk = await hkdf(unb64u(auth), secret, join(enc.encode('WebPush: info\0'), uaPublic, myPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), myPublic, sealed);
}

const SUBJECT = 'https://disazhar.github.io/Canadian-Lotto-Cousins/';

async function vapid(endpoint, env, now) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const key = await subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SUBJECT })));
  const signature = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${claims}`)));
  return `vapid t=${head}.${claims}.${b64u(signature)}, k=${env.VAPID_PUBLIC}`;
}

// Sends one message to the stored subscriptions; subscriptions the push service says are gone are deleted.
export async function pushTo(env, subs, message, now, report = []) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC || !subs.length) return 0;
  const text = JSON.stringify(message);
  let sent = 0;
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        const response = await fetch(sub.endpoint, {
          method: 'POST',
          headers: { Authorization: await vapid(sub.endpoint, env, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
          body: await encryptPayload(text, sub.p256dh, sub.auth),
        });
        report.push(response.status);
        if (response.ok) sent++;
        else if (response.status === 404 || response.status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE id = ?').bind(sub.id).run();
      } catch (error) {
        report.push(String(error.message ?? error).slice(0, 80));
        // one unreachable device must not stop the others
      }
    }),
  );
  return sent;
}
