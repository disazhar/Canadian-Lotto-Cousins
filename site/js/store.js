// Browser storage that never breaks the page: some browsers throw on any access.
const TOKEN_KEY = 'luckyCousins.githubToken';

export function stored(action, fallback = null) {
  try {
    return action(localStorage);
  } catch {
    return fallback;
  }
}

export const savedToken = () => stored((s) => s.getItem(TOKEN_KEY));
export const saveToken = (value) => stored((s) => s.setItem(TOKEN_KEY, value));
export const forgetToken = () => stored((s) => s.removeItem(TOKEN_KEY));

const GEMINI_KEY = 'luckyCousins.geminiKey';
export const savedGeminiKey = () => stored((s) => s.getItem(GEMINI_KEY));
export const saveGeminiKey = (value) => stored((s) => s.setItem(GEMINI_KEY, value));
export const forgetGeminiKey = () => stored((s) => s.removeItem(GEMINI_KEY));

// Numbers made with the auto button; they last only until Lock or the tab closes.
const OWN_KEY = 'luckyCousins.ownNumbers.';
export function ownNumbers(gameId) {
  try {
    return JSON.parse(sessionStorage.getItem(OWN_KEY + gameId)) ?? [];
  } catch {
    return [];
  }
}
export function addOwnNumber(gameId, entry) {
  try {
    sessionStorage.setItem(OWN_KEY + gameId, JSON.stringify([entry, ...ownNumbers(gameId)].slice(0, 100)));
  } catch {
    // history is a convenience; the number is still shown
  }
}
export function clearOwnNumbers() {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(OWN_KEY)) sessionStorage.removeItem(key);
  } catch {
    // nothing to clear
  }
}

// The cousin signed in to the picks board, for this tab only.
const PICKS_KEY = 'luckyCousins.picksLogin';
export function savedPicksLogin() {
  try {
    return JSON.parse(sessionStorage.getItem(PICKS_KEY));
  } catch {
    return null;
  }
}
export function savePicksLogin(login) {
  try {
    sessionStorage.setItem(PICKS_KEY, JSON.stringify(login));
  } catch {
    // the board will just ask again
  }
}
export function forgetPicksLogin() {
  try {
    sessionStorage.removeItem(PICKS_KEY);
  } catch {
    // nothing to forget
  }
}

const COUSINS_KEY = 'luckyCousins.cousinsPassword';
export const savedCousinsPassword = () => stored((s) => s.getItem(COUSINS_KEY));
export const saveCousinsPassword = (value) => stored((s) => s.setItem(COUSINS_KEY, value));
export const forgetCousinsPassword = () => stored((s) => s.removeItem(COUSINS_KEY));
