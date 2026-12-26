// Settings: add cousins to the picks board, reset their passwords, remove them. Admin only.
import { hashPassword } from './access.js';
import { createApi } from './picks-api.js';
import { forgetPicksLogin, savePicksLogin, savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();
const MIN_PASSWORD = 8;

const say = (text) => ($('peopleInfo').textContent = text);

function node(tag, text, className) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
}

async function newSecret(password) {
  const salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { salt, key: await hashPassword(password, salt) };
}

const admin = () => {
  const me = savedPicksLogin();
  return me?.admin ? me : null;
};

async function change(work, done) {
  say('Working\u2026');
  try {
    await work();
    say(done);
    await show();
    return true;
  } catch (error) {
    if (error.status === 401) {
      forgetPicksLogin();
      await show();
    }
    say(error.message);
    return false;
  }
}

async function show() {
  const me = admin();
  $('peopleLogin').hidden = Boolean(me);
  $('peopleMain').hidden = !me;
  let cousins;
  try {
    ({ cousins } = await api.names());
  } catch (error) {
    return say(error.message);
  }
  if (!me) {
    $('peopleSelect').replaceChildren(
      ...cousins.map((c) => {
        const option = new Option(c.name, c.name);
        option.dataset.salt = c.salt;
        return option;
      }),
    );
    return;
  }
  $('peopleList').replaceChildren(
    ...cousins.map((c) => {
      const row = node('p', undefined, 'pick-actions');
      row.append(node('strong', c.name), ' ');
      const reset = node('button', 'Reset password');
      reset.type = 'button';
      reset.onclick = async () => {
        const password = prompt(`New password for ${c.name} (${MIN_PASSWORD} or more characters):`);
        if (password === null) return;
        if (password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
        await change(async () => api.resetCousin(me.token, { name: c.name, ...(await newSecret(password)) }), `${c.name}'s password was reset.`);
      };
      row.append(reset);
      if (c.name.toLowerCase() !== me.name.toLowerCase()) {
        const remove = node('button', 'Remove');
        remove.type = 'button';
        remove.onclick = () => confirm(`Remove ${c.name} and all their picks?`) && change(() => api.removeCousin(me.token, c.name), `${c.name} was removed.`);
        row.append(' ', remove);
      }
      return row;
    }),
  );
}

async function signIn() {
  const option = $('peopleSelect').selectedOptions[0];
  const password = $('peopleLoginPass').value;
  if (!option || !password) return say('Choose your name and type your picks password.');
  say('Signing in\u2026');
  try {
    const { token, name, admin: isAdmin, mustChange } = await api.login(option.value, await hashPassword(password, option.dataset.salt));
    if (mustChange) return say('This is your first password. Sign in once in the Picks tab to choose your own, then come back here.');
    if (!isAdmin) return say('That name is not an admin.');
    $('peopleLoginPass').value = '';
    savePicksLogin({ token, name, admin: isAdmin });
    say('');
    await show();
  } catch (error) {
    say(error.message);
  }
}

export function setupPeople() {
  for (const button of document.querySelectorAll('#settingsTabs [data-spane]')) {
    button.onclick = () => {
      for (const other of document.querySelectorAll('#settingsTabs [data-spane]')) other.setAttribute('aria-selected', String(other === button));
      for (const pane of document.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== button.dataset.spane;
    };
  }
  $('pageVersion').textContent = `Page version: ${new URL(import.meta.url).searchParams.get('v') ?? 'local'}`;
  $('peopleLoginPass').oninput = () => ($('peopleCount').textContent = `${$('peopleLoginPass').value.length} characters typed`);
  $('openSettings').addEventListener('click', () => document.body.dataset.role === 'admin' && show());
  $('peopleSignIn').onclick = signIn;
  $('peopleLoginPass').onkeydown = (event) => event.key === 'Enter' && signIn();
  $('peopleReveal').onchange = () => {
    const type = $('peopleReveal').checked ? 'text' : 'password';
    $('peopleLoginPass').type = type;
  };
  $('peopleAdd').onclick = async () => {
    const me = admin();
    const name = $('peopleName').value.trim();
    const password = $('peoplePass').value;
    if (!name) return say('Type the cousin\u2019s name.');
    if (password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
    if (await change(async () => api.addCousin(me.token, { name, ...(await newSecret(password)) }), `${name} was added.`)) {
      $('peopleName').value = $('peoplePass').value = '';
    }
  };
}
