// Talks to the picks service. No DOM code.
export const PICKS_URL = 'https://lucky-cousins-picks.remedyhomoeopathy-clinic.workers.dev';

export function createApi(base = PICKS_URL, fetchImpl = (...args) => fetch(...args)) {
  async function call(method, path, { token, body } = {}) {
    let response;
    try {
      response = await fetchImpl(base + path, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw Object.assign(new Error('Could not reach the picks service. Check your connection.'), { status: 0 });
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error ?? `The picks service returned ${response.status}.`), { status: response.status, by: data.by });
    return data;
  }
  return {
    names: () => call('GET', '/names'),
    claim: (name, salt, key) => call('POST', '/claim', { body: { name, salt, key } }),
    login: (name, key) => call('POST', '/login', { body: { name, key } }),
    board: (token, game, date) => call('GET', `/board?game=${encodeURIComponent(game)}&date=${encodeURIComponent(date)}`, { token }),
    add: (token, body) => call('POST', '/picks', { token, body }),
    edit: (token, id, numbers) => call('PUT', `/picks/${id}`, { token, body: { numbers } }),
    remove: (token, id) => call('DELETE', `/picks/${id}`, { token }),
    dates: (token, game) => call('GET', `/dates?game=${encodeURIComponent(game)}`, { token }),
    setStatus: (token, id, status) => call('POST', `/picks/${id}/status`, { token, body: { status } }),
    me: (token) => call('GET', '/me', { token }),
    setBuyer: (token, name, buyer) => call('POST', '/admin/cousins/buyer', { token, body: { name, buyer } }),
    cousins: (token) => call('GET', '/admin/cousins', { token }),
    setRole: (token, name, admin) => call('POST', '/admin/cousins/role', { token, body: { name, admin } }),
    addCousin: (token, body) => call('POST', '/admin/cousins', { token, body }),
    resetCousin: (token, body) => call('POST', '/admin/cousins/reset', { token, body }),
    removeCousin: (token, name) => call('DELETE', `/admin/cousins/${encodeURIComponent(name)}`, { token }),
    changePassword: (token, body) => call('POST', '/me/password', { token, body }),
    vote: (token, id) => call('POST', `/picks/${id}/vote`, { token }),
    unvote: (token, id) => call('DELETE', `/picks/${id}/vote`, { token }),
    pushKey: (token) => call('GET', '/push/key', { token }),
    pushSubscribe: (token, sub) => call('POST', '/push/subscribe', { token, body: sub }),
    pushUnsubscribe: (token, endpoint) => call('POST', '/push/unsubscribe', { token, body: { endpoint } }),
    pushTest: (token) => call('POST', '/push/test', { token, body: {} }),
    shareKeys: (token, keys) => call('POST', '/admin/keys', { token, body: keys }),
    keysStatus: (token) => call('GET', '/keys/status', { token }),
    proxyGemini: (token, body) => call('POST', '/proxy/gemini', { token, body }),
    proxyGithub: (token, body) => call('POST', '/proxy/github', { token, body }),
    presence: (token) => call('GET', '/presence', { token }),
    signOut: (token) => call('POST', '/signout', { token, body: {} }),
    activity: (token) => call('GET', '/activity', { token }),
    seenActivity: (token) => call('POST', '/activity/seen', { token }),
    history: (token, game, before) => call('GET', `/history?game=${encodeURIComponent(game)}&before=${encodeURIComponent(before)}`, { token }),
    setShares: (token, date, names) => call('POST', '/shares', { token, body: { date, names } }),
  };
}
