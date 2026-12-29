// Settings: add cousins, reset their passwords, remove them, give or take away admin rights. Admin only.
import { createApi } from './picks-api.js';
import { MIN_PASSWORD, newSecret } from './secrets.js';
import { forgetPicksLogin, savedPicksLogin } from './store.js';

const $ = (id) => document.getElementById(id);
const api = createApi();

const say = (text) => ($('peopleInfo').textContent = text);

function node(tag, text, className) {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
}

function button(text, onclick) {
  const made = node('button', text);
  made.type = 'button';
  made.onclick = onclick;
  return made;
}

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
      window.dispatchEvent(new Event('session-expired'));
    }
    say(error.message);
    return false;
  }
}

async function show() {
  const me = savedPicksLogin();
  if (!me?.admin) return say('Only an admin can manage cousins.');
  let cousins;
  try {
    ({ cousins } = await api.cousins(me.token));
  } catch (error) {
    if (error.status === 401) {
      forgetPicksLogin();
      window.dispatchEvent(new Event('session-expired'));
    }
    return say(error.message);
  }
  $('peopleList').replaceChildren(
    ...cousins.map((c) => {
      const self = c.name.toLowerCase() === me.name.toLowerCase();
      const row = node('p', undefined, 'pick-actions');
      row.append(node('strong', c.name), ' ', node('span', c.admin ? 'Admin' : 'Cousin', `status ${c.admin ? 'admin' : 'cousin'}`), ' ');
      if (c.buyer && !c.admin) row.append(node('span', 'Buyer', 'status buyer'), ' ');
      row.append(
        button('Reset password', async () => {
          const password = prompt(`New first password for ${c.name} (${MIN_PASSWORD} or more characters). Leave it empty to let them choose at their next sign-in:`);
          if (password === null) return;
          if (password && password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
          await change(async () => api.resetCousin(me.token, { name: c.name, ...(password ? await newSecret(password) : {}) }), `${c.name}'s password was reset. They will choose a new one at their next sign-in.`);
        }),
      );
      if (!c.admin) row.append(button(c.buyer ? 'Stop being the buyer' : 'Make buyer', () => change(() => api.setBuyer(me.token, c.name, !c.buyer), c.buyer ? `${c.name} is no longer the buyer.` : `${c.name} is now the buyer and can mark lines bought.`)), ' ');
      if (!self) {
        row.append(' ', button(c.admin ? 'Remove admin rights' : 'Make admin', () => change(() => api.setRole(me.token, c.name, !c.admin), c.admin ? `${c.name} is no longer an admin.` : `${c.name} is now an admin.`)));
        row.append(' ', button('Remove', () => confirm(`Remove ${c.name} and all their picks?`) && change(() => api.removeCousin(me.token, c.name), `${c.name} was removed.`)));
      }
      return row;
    }),
  );
}

export function setupPeople() {
  $('pageVersion').textContent = `Page version: ${new URL(import.meta.url).searchParams.get('v') ?? 'local'}`;
  for (const tab of document.querySelectorAll('#settingsTabs [data-spane]')) {
    tab.onclick = () => {
      for (const other of document.querySelectorAll('#settingsTabs [data-spane]')) other.setAttribute('aria-selected', String(other === tab));
      for (const pane of document.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== tab.dataset.spane;
    };
  }
  $('openSettings').addEventListener('click', () => document.body.dataset.role === 'admin' && show());
  $('peopleBlank').onchange = () => ($('peoplePassRow').hidden = $('peopleBlank').checked);
  $('peopleAdd').onclick = async () => {
    const me = savedPicksLogin();
    const name = $('peopleName').value.trim();
    const blank = $('peopleBlank').checked;
    const password = $('peoplePass').value;
    const admin = $('peopleAdmin').checked;
    if (!name) return say('Type the cousin\u2019s name.');
    if (!blank && password.length < MIN_PASSWORD) return say(`The password needs ${MIN_PASSWORD} or more characters.`);
    const done = `${name} was added${admin ? ' as an admin' : ''}. They choose their own password at first sign-in.`;
    if (await change(async () => api.addCousin(me.token, { name, admin, ...(blank ? {} : await newSecret(password)) }), done)) {
      $('peopleName').value = $('peoplePass').value = '';
      $('peopleAdmin').checked = false;
    }
  };
}
