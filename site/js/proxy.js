// A fetch that goes through the picks service, so the buyer can read screenshots and save results with the admin's shared keys.
import { createApi } from './picks-api.js';

const api = createApi();
const GITHUB = 'https://api.github.com';

export function proxyFetch(token, kind) {
  return async (url, init = {}) => {
    const reply = kind === 'gemini'
      ? await api.proxyGemini(token, { url, body: init.body })
      : await api.proxyGithub(token, { method: init.method ?? 'GET', path: String(url).slice(GITHUB.length), body: init.body });
    return new Response(reply.status === 204 || !reply.body ? null : reply.body, { status: reply.status });
  };
}
