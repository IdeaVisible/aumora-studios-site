import { LocalStorageProvider } from './arcade-saves.js';

const hintKey = 'aumora-arcade:account';
const importKey = 'aumora-arcade:import-from-device';
const emptyRevision = 'uncreated-cloud-save';
const openButton = document.querySelector('#account-open');
const accountLabel = document.querySelector('#account-label');
const dialog = document.querySelector('#account-dialog');
const form = document.querySelector('#account-form');
const emailInput = document.querySelector('#account-email');
const passwordInput = document.querySelector('#account-password');
const submit = document.querySelector('#account-submit');
const toggle = document.querySelector('#account-toggle');
const accountPanel = document.querySelector('#account-signed-in');
const accountEmail = document.querySelector('#account-address');
const close = document.querySelector('#account-close');
const signOut = document.querySelector('#account-sign-out');
const importSaves = document.querySelector('#account-import');
const message = document.querySelector('#account-message');
let creating = false;
let busy = false;
let signedInAs = preference(hintKey);
let importFor = preference(importKey);

function preference(key, value) {
  try {
    if (value === undefined) return window.localStorage.getItem(key);
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Accounts work with cookies even when browser storage is unavailable.
  }
  return null;
}

export async function arcadeRequest(
  action,
  { method = 'GET', game, player, body, timeout = 10000 } = {},
) {
  const url = new URL('/api/arcade/', location.origin);
  url.searchParams.set('op', action);
  if (game) url.searchParams.set('game', game);
  const headers = { accept: 'application/json' };
  if (player) headers['x-arcade-player'] = player;
  if (body) headers['content-type'] = 'application/json';
  const response = await fetch(url, {
    method,
    headers,
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeout),
    cache: 'no-store',
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Aumora accounts are unavailable. You can play as a guest.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Aumora accounts are unavailable.');
  return data;
}

function setAccount(user) {
  const previous = signedInAs;
  signedInAs = user?.id ?? null;
  preference(hintKey, signedInAs);
  accountLabel.textContent = user ? 'My account' : 'Sign in';
  openButton.dataset.signedIn = String(!!user);
  if (previous !== signedInAs) document.dispatchEvent(new Event('arcade-account-change'));
}

async function loadAccount(timeout = 3000) {
  const response = await arcadeRequest('session', { timeout });
  setAccount(response.user);
  return response;
}

const restoring = signedInAs ? loadAccount(1000).catch(() => undefined) : Promise.resolve();

export async function currentPlayer() {
  await restoring;
  return signedInAs;
}

export function makeAccountSaveProvider(active) {
  const local = new LocalStorageProvider(() => {
    if (!active()) throw new Error('The game frame has closed.');
    return window.localStorage;
  });
  // Capture the active account when the game connects, including after a page reload.
  const provider = restoring.then(() => {
    const player = signedInAs;
    if (!player) return local;
    const importing = importFor === player;
    const cloud = (game, options) => {
      if (!active()) throw new Error('The game frame has closed.');
      return arcadeRequest('save', { ...options, game, player, timeout: 3500 });
    };
    const read = async (game) => {
      const current = await cloud(game);
      if (current.revision !== null) return current;
      if (importing) {
        let device;
        try {
          device = await local.read(game);
        } catch {
          // A private/cloud save can still be created without browser storage.
        }
        if (device?.progress && !device.issue) {
          return { ...current, progress: device.progress, legacy: true };
        }
        if (!device?.issue && !device?.revision) return current;
      }
      // Suppress title-specific legacy discovery unless the player opted in.
      return { ...current, revision: emptyRevision };
    };
    return {
      read,
      async exists(game) {
        return (await read(game)).progress !== null;
      },
      write(game, expected, progress) {
        const revision = expected === emptyRevision ? null : expected;
        return cloud(game, { method: 'POST', body: { revision, progress } });
      },
    };
  });
  return {
    async read(game) {
      return (await provider).read(game);
    },
    async exists(game) {
      return (await provider).exists(game);
    },
    async write(game, expected, progress) {
      return (await provider).write(game, expected, progress);
    },
  };
}

function showMode(isCreating) {
  creating = isCreating;
  submit.textContent = creating ? 'Create account' : 'Sign in';
  toggle.textContent = creating ? 'Sign in instead' : 'Create an account';
  passwordInput.autocomplete = creating ? 'new-password' : 'current-password';
  passwordInput.minLength = creating ? 12 : 1;
  document.querySelector('#account-password-help').hidden = !creating;
  passwordInput.value = '';
  message.textContent = '';
}

function showAccount(user) {
  form.hidden = !!user;
  accountPanel.hidden = !user;
  if (user) {
    accountEmail.textContent = user.email;
    importSaves.checked = importFor === user.id;
  }
}

function setBusy(next) {
  busy = next;
  for (const control of [emailInput, passwordInput, submit, toggle, signOut, close, importSaves]) {
    control.disabled = next;
  }
}

openButton.addEventListener('click', async () => {
  document.querySelector('#account-reopen').hidden = document.querySelector('#game-player').hidden;
  showMode(false);
  showAccount(null);
  form.hidden = true;
  message.textContent = 'Checking account…';
  dialog.showModal();
  try {
    await restoring;
    const response = await loadAccount();
    if (!dialog.open) return;
    if (response.available) {
      showAccount(response.user);
      message.textContent = '';
      if (!response.user) emailInput.focus();
    } else {
      message.textContent = 'Accounts are unavailable here. Guest play is available.';
    }
  } catch (error) {
    if (dialog.open) message.textContent = error.message;
  }
});

toggle.addEventListener('click', () => showMode(!creating));
close.addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (event) => {
  if (busy) event.preventDefault();
});
dialog.addEventListener('close', () => form.reset());

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = { email: emailInput.value, password: passwordInput.value };
  message.textContent = creating ? 'Creating account…' : 'Signing in…';
  setBusy(true);
  try {
    const { user } = await arcadeRequest(creating ? 'sign-up' : 'sign-in', {
      method: 'POST',
      body,
    });
    setAccount(user);
    showAccount(user);
    message.textContent = creating ? 'Account created.' : 'Signed in.';
  } catch (error) {
    message.textContent = error.message;
  } finally {
    passwordInput.value = '';
    setBusy(false);
    (accountPanel.hidden ? passwordInput : close).focus();
  }
});

importSaves.addEventListener('change', () => {
  importFor = importSaves.checked ? signedInAs : null;
  preference(importKey, importFor);
});

signOut.addEventListener('click', async () => {
  setBusy(true);
  try {
    await arcadeRequest('sign-out', { method: 'POST' });
    setAccount(null);
    showMode(false);
    showAccount(null);
    message.textContent = 'Signed out. Guest play is available.';
  } catch (error) {
    message.textContent = error.message;
  } finally {
    setBusy(false);
    (accountPanel.hidden ? emailInput : signOut).focus();
  }
});
