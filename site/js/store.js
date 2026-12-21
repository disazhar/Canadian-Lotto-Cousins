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

const COUSINS_KEY = 'luckyCousins.cousinsPassword';
export const savedCousinsPassword = () => stored((s) => s.getItem(COUSINS_KEY));
export const saveCousinsPassword = (value) => stored((s) => s.setItem(COUSINS_KEY, value));
export const forgetCousinsPassword = () => stored((s) => s.removeItem(COUSINS_KEY));
