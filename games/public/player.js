import { attachSaveHost } from './arcade-saves.js';
import { makeAccountSaveProvider } from './arcade-account.js';

export const player = document.querySelector('#game-player');
const mount = player.querySelector('#player-mount');
const sizeButton = player.querySelector('#player-size');
const shareButton = player.querySelector('#player-share');
const scoresLink = player.querySelector('#player-leaderboard');
const shareField = player.querySelector('#player-share-field');
const feedback = player.querySelector('#player-feedback');
const loader = player.querySelector('#player-loader');
const retry = player.querySelector('#player-retry');
const catalogTitle = document.title;
let playing = null;
let detachSaveHost;

export function gameHash(slug) {
  return '#play/' + slug;
}

function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}

function fullscreenMethod() {
  if (document.fullscreenEnabled) return player.requestFullscreen;
  if (document.webkitFullscreenEnabled) return player.webkitRequestFullscreen;
}

function updateSizeButton() {
  const native = fullscreenElement() === player;
  player.classList.toggle('is-fullscreen', native);
  const expanded = player.classList.contains('is-expanded');
  const enter = fullscreenMethod() ? 'Fullscreen' : 'Expand player';
  const label = native ? 'Exit fullscreen' : expanded ? 'Exit expanded view' : enter;
  sizeButton.querySelector('span').textContent = label;
  sizeButton.title = label;
  sizeButton.setAttribute('aria-pressed', String(native || expanded));
  sizeButton
    .querySelector('use')
    .setAttribute('href', '/brand/arcade-icons.svg#' + (native || expanded ? 'shrink' : 'expand'));
}

// Browsers without element fullscreen can still expand the same, running frame within the tab.
function setExpanded(expanded) {
  player.classList.toggle('is-expanded', expanded);
  document.body.classList.toggle('player-expanded', expanded);
  for (const other of document.querySelectorAll(
    '.masthead, .arcade-sidebar, .footer, .skip-link, .arcade-main > :not(#game-player)',
  )) {
    other.inert = expanded;
  }
  updateSizeButton();
}

async function exitNativeFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    await exit.call(document);
  } catch {
    // The browser may already have exited on Escape or while closing the game.
  }
  updateSizeButton();
}

function escapeExpanded(event) {
  if (event.key === 'Escape' && player.classList.contains('is-expanded')) {
    event.preventDefault();
    event.stopPropagation();
    setExpanded(false);
    sizeButton.focus({ preventScroll: true });
  }
}

sizeButton.addEventListener('click', async () => {
  const game = playing;
  if (!game) return;
  const request = fullscreenMethod();
  if (fullscreenElement() === player) {
    await exitNativeFullscreen();
  } else if (player.classList.contains('is-expanded')) {
    setExpanded(false);
  } else if (request) {
    sizeButton.disabled = true;
    try {
      await request.call(player);
      if (playing !== game && fullscreenElement() === player) await exitNativeFullscreen();
    } catch {
      if (playing === game && !fullscreenElement()) setExpanded(true);
    } finally {
      sizeButton.disabled = false;
    }
  } else {
    setExpanded(true);
  }
  if (playing === game) mount.querySelector('iframe')?.focus({ preventScroll: true });
});
document.addEventListener('fullscreenchange', updateSizeButton);
document.addEventListener('webkitfullscreenchange', updateSizeButton);
document.addEventListener('keydown', escapeExpanded, true);

shareButton.addEventListener('click', async () => {
  const game = playing;
  if (!game) return;
  const link = new URL('/' + gameHash(game.slug), location.origin).href;
  try {
    await navigator.clipboard.writeText(link);
    if (playing !== game) return;
    shareButton.querySelector('span').textContent = 'Link copied';
    document.querySelector('#announcement').textContent = 'Game link copied.';
  } catch {
    if (playing !== game) return;
    shareField.hidden = false;
    const input = player.querySelector('#player-url');
    input.value = link;
    input.focus();
    input.select();
  }
});

function loadGameFrame() {
  detachSaveHost?.();
  const frame = document.createElement('iframe');
  frame.title = 'Play ' + playing.title;
  // Only the arcade toolbar requests fullscreen.
  frame.allow = "fullscreen 'none'";
  frame.src = '/games/' + playing.slug + '/';
  detachSaveHost = attachSaveHost(frame, playing.slug, makeAccountSaveProvider);
  feedback.hidden = false;
  loader.hidden = false;
  retry.hidden = true;
  const message = player.querySelector('#player-message');
  message.textContent = 'Loading ' + playing.title + '…';
  function showError() {
    if (!frame.isConnected) return;
    message.textContent = 'This game couldn’t load.';
    loader.hidden = true;
    feedback.hidden = false;
    retry.hidden = false;
  }
  frame.addEventListener('load', () => {
    if (!frame.isConnected) return;
    const gameDocument = frame.contentDocument;
    const navigation = gameDocument?.defaultView?.performance.getEntriesByType('navigation')[0];
    if (
      !gameDocument ||
      gameDocument.body?.classList.contains('error-page') ||
      navigation?.responseStatus >= 400
    ) {
      showError();
      return;
    }
    feedback.hidden = true;
    gameDocument.addEventListener('keydown', escapeExpanded, true);
  });
  frame.addEventListener('error', showError);
  mount.replaceChildren(frame);
}

retry.addEventListener('click', () => {
  if (playing) {
    loadGameFrame();
    mount.firstElementChild.focus({ preventScroll: true });
  }
});

export function unmountGame() {
  if (!playing) return;
  detachSaveHost?.();
  detachSaveHost = undefined;
  playing = null;
  mount.replaceChildren();
  if (player.classList.contains('is-expanded')) setExpanded(false);
  if (fullscreenElement() === player) void exitNativeFullscreen();
  shareField.hidden = true;
  shareButton.querySelector('span').textContent = 'Copy link';
  player.hidden = true;
  document.title = catalogTitle;
}

export function mountGame(game) {
  if (playing === game) return;
  unmountGame();
  playing = game;
  scoresLink.hidden = !game.leaderboard;
  scoresLink.href = '#leaderboards/' + game.slug;
  player.querySelector('#player-title').textContent = game.title;
  document.title = game.title + ' · Aumora Studios Games';
  player.hidden = false;
  updateSizeButton();
  loadGameFrame();
}
