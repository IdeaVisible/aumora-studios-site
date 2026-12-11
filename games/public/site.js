import { gameHash, mountGame, player, unmountGame } from './player.js';
import { setupLeaderboards, showLeaderboard } from './leaderboards.js';

const $ = (selector) => document.querySelector(selector);
const search = $('#search');
const spotlight = $('#spotlight');
const gameList = $('#game-list');
const details = $('#game-details');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const sprite = '/brand/arcade-icons.svg#';
const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const coverPattern = /^\/(?:brand|covers)\/[a-z0-9-]+\.(?:png|webp|svg)$/;
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const genres = [
  { value: 'First-person action', label: 'Action', icon: 'action', game: 'morticulture' },
  { value: 'Action platformer', label: 'Platformers', icon: 'platform', game: 'ninjury' },
  { value: 'Tower defense', label: 'Tower defense', icon: 'shield', game: 'clankers-incoming' },
  { value: 'Driving', label: 'Racing', icon: 'flag', game: 'vroompew' },
  { value: 'Space shooter', label: 'Space', icon: 'orbit', game: 'scrap-astra' },
  { value: 'Physics puzzle', label: 'Puzzles', icon: 'puzzle', game: 'temple-topple' },
  { value: 'Autobattler', label: 'Strategy', icon: 'spark', game: 'xeno-bellum-auto' },
];
const games = new Map();
const memory = { saved: [], recent: [] };
let storageAvailable = true;
let catalogReady = false;
let selectedGenre = '';
let playerOrigin = null;
let detailsOrigin = null;
let announcementTimeout;

let quickPicks = [];
let catalogOrder = [];
let promotion = null;
let continueKey = '';
const spotlights = [];
let featured = 0;
let rotationEnabled = !motion.matches;
let rotationTimeout;
let pointerInSpotlight = false;

function node(tag, className = '', text) {
  const item = document.createElement(tag);
  item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', sprite + name);
  svg.append(use);
  return svg;
}

function announce(text, visible = false) {
  const status = $('#announcement');
  clearTimeout(announcementTimeout);
  status.textContent = text;
  status.classList.toggle('is-visible', visible);
  if (visible) {
    announcementTimeout = setTimeout(() => status.classList.remove('is-visible'), 2600);
  }
}

function gameCount(count) {
  return count + (count === 1 ? ' game' : ' games');
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function readShelf(name) {
  if (storageAvailable) {
    try {
      const stored = JSON.parse(localStorage.getItem('aumora-arcade:' + name) || '[]');
      if (Array.isArray(stored)) {
        memory[name] = [...new Set(stored.filter((slug) => typeof slug === 'string' && slugPattern.test(slug)))];
      }
    } catch {
      // The current session can still keep a list when storage is unavailable.
    }
  }
  return memory[name];
}

function writeShelf(name, slugs) {
  memory[name] = slugs;
  try {
    localStorage.setItem('aumora-arcade:' + name, JSON.stringify(slugs));
  } catch {
    storageAvailable = false;
  }
}

function rememberPlay(slug) {
  writeShelf('recent', [slug, ...readShelf('recent').filter((item) => item !== slug)].slice(0, 12));
}

function linkGame(link, game) {
  link.href = '/' + gameHash(game.slug);
  link.dataset.game = game.slug;
  link.setAttribute('aria-label', 'Play ' + game.title);
}

function detailsButton(button, game) {
  button.dataset.details = game.slug;
  button.setAttribute('aria-label', 'Details for ' + game.title);
  button.setAttribute('aria-haspopup', 'dialog');
}

function updateSaveButton(button, game, saved) {
  button.dataset.save = game.slug;
  button.setAttribute('aria-pressed', String(saved));
  const label = saved ? 'Remove ' + game.title + ' from saved games' : 'Save ' + game.title;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.querySelector('use')?.setAttribute('href', sprite + (saved ? 'check' : 'plus'));
  const caption = button.querySelector('span');
  if (caption) caption.textContent = saved ? 'Saved' : 'Save game';
}

function placeholder() {
  const holder = node('div', 'fallback-art');
  holder.append(icon('joystick'));
  return holder;
}

function artImage(sources, className = '', eager = false) {
  const urls = [...new Set(sources.filter((src) => typeof src === 'string' && coverPattern.test(src)))];
  if (!urls.length) return placeholder();
  const img = node('img', className);
  img.alt = '';
  img.decoding = 'async';
  img.loading = eager ? 'eager' : 'lazy';
  img.draggable = false;
  img.src = urls.shift();
  img.addEventListener('error', () => {
    if (urls.length) img.src = urls.shift();
    else img.replaceWith(placeholder());
  });
  return img;
}

function cardArt(game, landscape) {
  if (landscape) return artImage([game.landscape, game.cover, game.poster]);
  const scene = game.artwork;
  const prefix = '/games/' + game.slug + '/art/';
  if (
    !coverPattern.test(game.poster) &&
    scene &&
    ['background', 'foreground', 'logo'].every(
      (key) =>
        typeof scene[key] === 'string' &&
        scene[key].startsWith(prefix) &&
        /^[a-z0-9-]+\.webp$/.test(scene[key].slice(prefix.length)),
    )
  ) {
    const layers = document.createDocumentFragment();
    for (const key of ['background', 'foreground', 'logo']) {
      const img = node('img', 'scene-' + key);
      img.alt = '';
      img.loading = 'lazy';
      img.src = scene[key];
      layers.append(img);
    }
    return layers;
  }
  return artImage([game.poster, game.cover]);
}

function gameCard(game, saved, landscape) {
  const card = $('#card-template').content.firstElementChild.cloneNode(true);
  card.dataset.slug = game.slug;
  card.classList.toggle('landscape-card', landscape);
  card.querySelector('.card-art').append(cardArt(game, landscape));
  card.querySelector('.game-genre').textContent = game.genre;
  card.querySelector('.game-title').textContent = game.title;
  detailsButton(card.querySelector('.card-link'), game);
  linkGame(card.querySelector('.card-play'), game);
  updateSaveButton(card.querySelector('.card-save'), game, saved);
  return card;
}

function renderCards(container, entries, landscape = false) {
  const saved = new Set(readShelf('saved'));
  container.replaceChildren(...entries.map((game) => gameCard(game, saved.has(game.slug), landscape)));
}

function paintFeature(entry, game) {
  const art = $('#spotlight-art');
  const image = artImage([entry.image, game.landscape, game.cover, game.poster], 'hero-image', true);
  if (image instanceof HTMLImageElement) image.fetchPriority = art.childElementCount ? 'auto' : 'high';
  for (const stale of art.querySelectorAll(':scope > :not(.is-current)')) stale.remove();
  art.append(image);
  const reveal = () => {
    if (image !== art.lastElementChild) return;
    const previous = art.querySelector('.is-current');
    previous?.classList.remove('is-current');
    image.classList.add('is-current');
    if (previous) setTimeout(() => previous.remove(), 600);
  };
  if (image instanceof HTMLImageElement) {
    image.decode().then(reveal, () => {
      if (image !== art.lastElementChild) return;
      image.classList.add('is-current');
      for (const sibling of art.children) {
        if (sibling !== image) setTimeout(() => sibling.remove(), 600);
      }
    });
  } else {
    reveal();
  }
}

function setFeature(index) {
  featured = (index + spotlights.length) % spotlights.length;
  const entry = spotlights[featured];
  const game = games.get(entry.slug);
  spotlight.dataset.slug = game.slug;
  paintFeature(entry, game);
  const title = $('#feature-title');
  if (Array.isArray(entry.lines) && entry.lines.length === 2 && entry.lines.join(' ') === game.title) {
    title.replaceChildren(node('span', '', entry.lines[0]), ' ', node('span', 'accent', entry.lines[1]));
  } else {
    title.textContent = game.title;
  }
  $('#feature-genre').textContent = game.genre;
  $('#feature-description').textContent = entry.summary || game.description;
  linkGame($('#feature-play'), game);
  detailsButton($('#feature-details'), game);
  $('#feature-share').dataset.share = game.slug;
  updateSaveButton($('#feature-save'), game, readShelf('saved').includes(game.slug));
  for (const [i, pick] of [...$('#feature-picks').children].entries()) {
    pick.setAttribute('aria-pressed', String(i === featured));
  }
}

function scheduleFeature() {
  clearTimeout(rotationTimeout);
  if (
    !rotationEnabled || spotlights.length < 2 || spotlight.hidden || document.hidden ||
    pointerInSpotlight || spotlight.contains(document.activeElement) || document.querySelector('dialog[open]')
  ) return;
  rotationTimeout = setTimeout(() => {
    setFeature(featured + 1);
    scheduleFeature();
  }, 11000);
}

function selectFeature(index) {
  if (!spotlights.length) return;
  setFeature(index);
  announce('Featured game: ' + games.get(spotlights[featured].slug).title);
  scheduleFeature();
}

function setRotation(enabled) {
  rotationEnabled = enabled;
  const button = $('#feature-rotation');
  const label = enabled ? 'Pause featured games' : 'Rotate featured games';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.querySelector('use').setAttribute('href', sprite + (enabled ? 'pause' : 'play'));
  scheduleFeature();
}

function setupSpotlight(entries) {
  const seen = new Set();
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (entry && games.has(entry.slug) && !seen.has(entry.slug)) {
      spotlights.push(entry);
      seen.add(entry.slug);
    }
  }
  if (!spotlights.length) spotlights.push({ slug: games.keys().next().value });
  const picks = $('#feature-picks');
  spotlights.forEach((entry, index) => {
    const pick = node('button');
    pick.type = 'button';
    const label = 'Feature ' + games.get(entry.slug).title;
    pick.setAttribute('aria-label', label);
    pick.title = label;
    pick.addEventListener('click', () => selectFeature(index));
    picks.append(pick);
  });
  $('#feature-switcher').hidden = spotlights.length < 2;
  $('#feature-arrows').hidden = spotlights.length < 2;
  setFeature(0);
  setRotation(!motion.matches);
}

function genreHash(genre) {
  return '#genre/' + encodeURIComponent(genre);
}

function setupGenres() {
  const available = [...new Set([...games.values()].map((game) => game.genre))];
  const known = genres.filter((genre) => available.includes(genre.value));
  for (const value of available) {
    if (!known.some((genre) => genre.value === value)) known.push({ value, label: value, icon: 'joystick' });
  }
  $('#genre-filters').replaceChildren(
    ...known.map(({ value, label, icon: glyph, game: slug }) => {
      const game = games.get(slug) || [...games.values()].find((entry) => entry.genre === value);
      const link = node('a', 'genre-card');
      link.href = genreHash(value);
      link.dataset.genre = value;
      link.append(
        artImage([game.landscape, game.cover, game.poster]),
        icon(glyph),
        node('span', '', label),
      );
      return link;
    }),
  );
}

function setupPromotion(entry) {
  promotion = games.get(entry?.slug);
  if (!promotion) return;
  $('#promo-title').textContent = promotion.title;
  const kicker = $('#promo-kicker');
  kicker.textContent = entry.tagline || '';
  kicker.hidden = !kicker.textContent;
  $('#promo-genre').textContent = promotion.genre;
  $('#promo-description').textContent = entry.summary || promotion.description;
  $('#promo-art').append(artImage([entry.image, promotion.landscape, promotion.cover]));
  const poster = $('#promo-poster');
  poster.dataset.slug = promotion.slug;
  poster.append(cardArt(promotion, false), node('strong', '', promotion.title));
  linkGame($('#promo-play'), promotion);
  detailsButton($('#promo-details'), promotion);
  updateSaveButton($('#promo-save'), promotion, readShelf('saved').includes(promotion.slug));
}

function updateRailArrows() {
  const arrowGroup = $('#catalog-arrows');
  if (arrowGroup.hidden || gameList.closest('[hidden]')) return;
  const maxScroll = gameList.scrollWidth - gameList.clientWidth;
  $('#catalog-prev').disabled = gameList.scrollLeft <= 2;
  $('#catalog-next').disabled = gameList.scrollLeft >= maxScroll - 2;
}

function scrollRail(direction) {
  const cardWidth = gameList.firstElementChild?.offsetWidth || 150;
  const gap = parseFloat(getComputedStyle(gameList).columnGap) || 0;
  const distance = Math.max(1, Math.floor(gameList.clientWidth / (cardWidth + gap))) * (cardWidth + gap);
  gameList.scrollBy({ left: distance * direction, behavior: motion.matches ? 'instant' : 'smooth' });
}

function renderFloor(home, notify) {
  const query = search.value.trim().toLocaleLowerCase();
  const entries = catalogOrder.filter(
    (game) =>
      (!selectedGenre || game.genre === selectedGenre) &&
      (!query || (game.title + ' ' + game.genre).toLocaleLowerCase().includes(query)),
  );
  $('#floor-title').textContent = home ? 'Find your next obsession' : query ? 'Search results' : selectedGenre || 'All games';
  $('#floor-count').textContent = gameCount(entries.length);
  $('#floor-count').hidden = home;
  $('#all-games').hidden = !home && !selectedGenre;
  $('#shuffle').hidden = home || !entries.length;
  $('#catalog-arrows').hidden = !home;
  gameList.classList.toggle('poster-rail', home);
  renderCards(gameList, entries);
  $('#no-results').hidden = entries.length > 0;
  requestAnimationFrame(updateRailArrows);
  if (notify) announce(gameCount(entries.length) + ' found.');
}

function renderLibrary() {
  for (const name of ['saved', 'recent']) {
    const entries = readShelf(name).map((slug) => games.get(slug)).filter(Boolean);
    renderCards($('#' + name + '-list'), entries, name === 'recent');
    $('#' + name + '-count').textContent = gameCount(entries.length);
    $('#' + name + '-empty').hidden = entries.length > 0;
  }
}

function renderContinue() {
  const history = readShelf('recent').map((slug) => games.get(slug)).filter(Boolean).slice(0, 4);
  const picks = history.length ? history : quickPicks;
  const key = picks.map((game) => game.slug).join('/');
  $('#continue-title').textContent = history.length ? 'Continue playing' : 'Jump into a game';
  if (key !== continueKey) {
    renderCards($('#continue-list'), picks, true);
    continueKey = key;
  }
  $('#continue-playing').hidden = !picks.length;
}

function renderView(notify = false) {
  const playing = !player.hidden;
  document.body.classList.toggle('is-playing', playing);
  if (!catalogReady) return;
  const hash = location.hash;
  const searching = Boolean(search.value.trim());
  const personal = !playing && !searching && hash === '#my-arcade';
  const board = !playing && !searching && /^#leaderboards(?:\/|$)/.test(hash);
  const newArrivals = !playing && !searching && hash === '#new-arrivals';
  const home = !playing && !searching && !personal && !board && !newArrivals && !selectedGenre && hash !== '#games';
  document.body.classList.toggle('has-spotlight', home);
  $('#my-arcade').hidden = !personal;
  $('#leaderboards').hidden = !board;
  showLeaderboard(board ? hash.split('/')[1] : undefined);
  $('#new-arrivals').hidden = !newArrivals;
  spotlight.hidden = !home;
  $('#games').hidden = playing || personal || board || newArrivals;
  $('#games').classList.toggle('browse-page', !home);
  $('#genres').hidden = !home;
  $('#game-promo').hidden = !home || !promotion;
  if (home) renderContinue();
  else $('#continue-playing').hidden = true;
  const nav = playing || searching ? '' : board ? 'scores' : personal ? 'library'
    : newArrivals ? 'new' : hash === '#genres' || selectedGenre ? 'genres' : 'discover';
  for (const link of document.querySelectorAll('[data-nav]')) {
    if (link.dataset.nav === nav) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (personal) renderLibrary();
  if (!$('#games').hidden) renderFloor(home, notify);
  scheduleFeature();
}

function scrollToRoute() {
  if (location.hash === '#genres' && !$('#genres').hidden) $('#genres').scrollIntoView();
  else window.scrollTo(0, 0);
}

function resetFilters() {
  search.value = '';
  selectedGenre = [...games.values()].find((game) => genreHash(game.genre) === location.hash)?.genre ?? '';
  setSearch(false);
}

function setSearch(open) {
  $('#search-form').hidden = !open;
  $('#search-open').setAttribute('aria-expanded', String(open));
}

function openSearch() {
  if (!catalogReady) return;
  if (!player.hidden) {
    history.pushState(null, '', '#games');
    syncRoute();
  }
  setMenu(false);
  setSearch(true);
  search.focus();
}

function closeSearch() {
  resetFilters();
  renderView();
  $('#search-open').focus();
}

function setMenu(open) {
  $('#mobile-nav').hidden = !open;
  $('#menu-open').setAttribute('aria-expanded', String(open));
}

function openDetails(game, trigger) {
  if (!game) return;
  detailsOrigin = trigger;
  $('#details-art').replaceChildren(artImage([game.landscape, game.cover, game.poster], '', true));
  $('#details-title').textContent = game.title;
  $('#details-genre').textContent = game.genre;
  $('#details-description').textContent = game.description;
  $('#details-description').hidden = !game.description;
  const date = $('#details-date');
  date.hidden = !validDate(game.addedOn);
  if (!date.hidden) date.textContent = 'Added ' + dateFormat.format(new Date(game.addedOn + 'T00:00:00Z'));
  const scores = $('#details-scores');
  scores.href = '#leaderboards/' + game.slug;
  scores.hidden = !game.leaderboard;
  linkGame($('#details-play'), game);
  $('#details-share').dataset.share = game.slug;
  updateSaveButton($('#details-save'), game, readShelf('saved').includes(game.slug));
  details.showModal();
  scheduleFeature();
}

async function shareGame(game, button) {
  const url = new URL('/' + gameHash(game.slug), location.origin).href;
  try {
    await navigator.clipboard.writeText(url);
    const original = 'Copy game link';
    button.title = 'Link copied';
    button.setAttribute('aria-label', 'Link copied');
    announce(game.title + ' link copied.', true);
    setTimeout(() => {
      button.title = original;
      button.setAttribute('aria-label', original);
    }, 2400);
  } catch {
    const share = $('#share-dialog');
    const input = $('#share-url');
    input.value = url;
    if (!share.open) share.showModal();
    input.focus();
    input.select();
  }
}

function launchGame(game, trigger) {
  const hash = gameHash(game.slug);
  if (details.open) details.close();
  if (player.hidden) {
    const origin = {
      hash: location.hash,
      y: window.scrollY,
      query: search.value,
      genre: selectedGenre,
      control: trigger?.id,
      shelf: trigger?.closest('.game-grid, #catalog-error')?.id,
      slug: game.slug,
      key: window.navigation?.currentEntry?.key,
    };
    history.pushState({ arcadeOrigin: origin }, '', hash);
  } else if (location.hash !== hash) {
    history.replaceState(history.state, '', hash);
  }
  setSearch(false);
  setMenu(false);
  syncRoute(true);
}

function syncRoute(focusGame = false) {
  if (!games.size) return;
  const isPlayLink = location.hash.startsWith('#play/');
  const game = isPlayLink && games.get(location.hash.slice('#play/'.length));
  $('#unavailable-game').hidden = !isPlayLink || Boolean(game);
  if (game) {
    if (details.open) details.close();
    playerOrigin = history.state?.arcadeOrigin || null;
    mountGame(game);
    updateSaveButton($('#player-save'), game, readShelf('saved').includes(game.slug));
    rememberPlay(game.slug);
    renderView();
    window.scrollTo(0, 0);
    if (focusGame) player.querySelector('iframe').focus({ preventScroll: true });
    return;
  }
  const wasPlaying = !player.hidden;
  const origin = playerOrigin;
  playerOrigin = null;
  unmountGame();
  if (isPlayLink) {
    history.replaceState(null, '', '#games');
    announce('This game is unavailable. Try another game below.');
  }
  if (wasPlaying && origin && origin.hash === location.hash) {
    search.value = origin.query;
    selectedGenre = origin.genre;
    setSearch(Boolean(origin.query));
    renderView();
    const shelf = origin.shelf && document.getElementById(origin.shelf);
    const control = origin.control && document.getElementById(origin.control);
    const trigger = control || shelf?.querySelector('[data-details="' + origin.slug + '"]');
    (trigger || $('#games')).focus({ preventScroll: true });
    window.scrollTo(0, origin.y);
  } else {
    resetFilters();
    renderView();
    scrollToRoute();
    if (wasPlaying) {
      const destination = document.getElementById(location.hash.slice(1)) || $('#games');
      if (!destination.hidden) destination.focus({ preventScroll: true });
    }
  }
}

$('#player-close').addEventListener('click', () => {
  const origin = playerOrigin;
  const exitToShelf = () => {
    if (player.hidden || playerOrigin !== origin) return;
    history.replaceState(null, '', location.pathname + location.search + (origin?.hash ?? '#games'));
    syncRoute();
  };
  // Return to the arcade entry even if the embedded game changed its own history.
  if (origin?.key && window.navigation?.entries().some((entry) => entry.key === origin.key)) {
    window.navigation.traverseTo(origin.key).finished.catch(exitToShelf);
  } else {
    exitToShelf();
  }
});

$('#feature-prev').addEventListener('click', () => selectFeature(featured - 1));
$('#feature-next').addEventListener('click', () => selectFeature(featured + 1));
$('#feature-rotation').addEventListener('click', () => setRotation(!rotationEnabled));
spotlight.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'touch') return;
  pointerInSpotlight = true;
  scheduleFeature();
});
spotlight.addEventListener('pointerleave', () => {
  pointerInSpotlight = false;
  scheduleFeature();
});
spotlight.addEventListener('focusin', scheduleFeature);
spotlight.addEventListener('focusout', () => requestAnimationFrame(scheduleFeature));
motion.addEventListener('change', () => setRotation(!motion.matches));
document.addEventListener('visibilitychange', scheduleFeature);

$('#catalog-prev').addEventListener('click', () => scrollRail(-1));
$('#catalog-next').addEventListener('click', () => scrollRail(1));
gameList.addEventListener('scroll', updateRailArrows, { passive: true });
new ResizeObserver(updateRailArrows).observe(gameList);

$('#details-close').addEventListener('click', () => details.close());
details.addEventListener('click', (event) => {
  if (event.target === details) details.close();
});
details.addEventListener('close', () => {
  if (player.hidden && detailsOrigin && !detailsOrigin.closest('[hidden]')) {
    detailsOrigin.focus({ preventScroll: true });
  }
  detailsOrigin = null;
  scheduleFeature();
});
$('#details-scores').addEventListener('click', () => details.close());
$('#share-close').addEventListener('click', () => $('#share-dialog').close());
$('#account-dialog').addEventListener('close', scheduleFeature);

$('#search-open').addEventListener('click', openSearch);
$('#search-close').addEventListener('click', closeSearch);
$('#menu-open').addEventListener('click', () => setMenu($('#mobile-nav').hidden));
window.matchMedia('(min-width: 801px)').addEventListener('change', (event) => {
  if (event.matches) setMenu(false);
});

function toggleSaved(button, game) {
  const saved = readShelf('saved');
  const wasSaved = saved.includes(game.slug);
  writeShelf('saved', wasSaved ? saved.filter((slug) => slug !== game.slug) : [game.slug, ...saved]);
  const shelf = button.closest('#my-arcade .game-grid');
  const neighbor = button.closest('.game-card')?.nextElementSibling?.dataset.slug;
  for (const control of document.querySelectorAll('[data-save]')) {
    if (control.dataset.save === game.slug) updateSaveButton(control, game, !wasSaved);
  }
  if (!$('#my-arcade').hidden) renderLibrary();
  if (shelf) {
    const target = shelf.querySelector('[data-save="' + game.slug + '"]') ||
      (neighbor && shelf.querySelector('[data-save="' + neighbor + '"]')) ||
      shelf.querySelector('[data-save]') || $('#saved-title');
    target.focus({ preventScroll: true });
  }
  announce(game.title + (wasSaved ? ' removed from saved games.' : ' saved.'), !details.open);
}

document.addEventListener('click', (event) => {
  const save = event.target.closest('[data-save]');
  const info = event.target.closest('[data-details]');
  const share = event.target.closest('[data-share]');
  const play = event.target.closest('a[data-game]');
  const modified = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  if (save && games.has(save.dataset.save)) {
    toggleSaved(save, games.get(save.dataset.save));
  } else if (info) {
    openDetails(games.get(info.dataset.details), info);
  } else if (share && games.has(share.dataset.share)) {
    void shareGame(games.get(share.dataset.share), share);
  } else if (play && !modified) {
    event.preventDefault();
    launchGame(games.get(play.dataset.game), details.open ? detailsOrigin : play);
  } else if (!modified) {
    const nav = event.target.closest('a[href^="#"]');
    if (!nav) return;
    setMenu(false);
    if (nav.hash === location.hash) {
      event.preventDefault();
      syncRoute();
    }
  }
});

$('#shuffle').addEventListener('click', () => {
  const entries = [...gameList.querySelectorAll('.game-card')];
  const card = entries[Math.floor(Math.random() * entries.length)];
  if (card) launchGame(games.get(card.dataset.slug), $('#shuffle'));
});
search.addEventListener('input', () => {
  selectedGenre = search.value.trim() ? '' : [...games.values()].find((game) => genreHash(game.genre) === location.hash)?.genre ?? '';
  renderView(true);
  window.scrollTo(0, 0);
});
$('#search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!search.value.trim()) location.hash = 'games';
  else $('#games').focus();
});
$('#clear-search').addEventListener('click', () => {
  history.pushState(null, '', '#games');
  syncRoute();
  openSearch();
});
document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape' && !$('#search-form').hidden) {
    closeSearch();
  } else if (event.key === 'Escape' && !$('#mobile-nav').hidden) {
    setMenu(false);
    $('#menu-open').focus();
  } else if (
    event.key === '/' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
    !event.target.closest('input, textarea, [contenteditable="true"]')
  ) {
    event.preventDefault();
    openSearch();
  }
});
window.addEventListener('hashchange', () => syncRoute());
const masthead = $('.masthead');
function tintMasthead() {
  masthead.classList.toggle('is-scrolled', window.scrollY > 24);
}
window.addEventListener('scroll', tintMasthead, { passive: true });
tintMasthead();

function syncShelves() {
  if (!catalogReady) return;
  const saved = new Set(readShelf('saved'));
  for (const button of document.querySelectorAll('[data-save]')) {
    const game = games.get(button.dataset.save);
    if (game) updateSaveButton(button, game, saved.has(game.slug));
  }
  if (!$('#my-arcade').hidden) renderLibrary();
  if (!spotlight.hidden) renderContinue();
}
window.addEventListener('storage', (event) => {
  if (!event.key || event.key.startsWith('aumora-arcade:')) syncShelves();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) syncShelves();
});

function catalogEntries(slugs) {
  if (!Array.isArray(slugs)) return [];
  return [...new Set(slugs)].map((slug) => games.get(slug)).filter(Boolean);
}

try {
  const response = await fetch('/games.json');
  if (!response.ok) throw new Error('Catalog unavailable');
  const catalog = await response.json();
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.games)) throw new Error('Invalid catalog');
  for (const entry of catalog.games) {
    if (
      !entry || typeof entry.slug !== 'string' || !slugPattern.test(entry.slug) ||
      typeof entry.title !== 'string' || !entry.title.trim() || games.has(entry.slug)
    ) continue;
    games.set(entry.slug, {
      ...entry,
      genre: (typeof entry.genre === 'string' && entry.genre.trim()) || 'Arcade',
      description: typeof entry.description === 'string' ? entry.description : '',
    });
  }
  if (!games.size) throw new Error('No playable entries');
  catalogOrder = [...new Set([...catalogEntries(catalog.posterOrder), ...games.values()])];
  quickPicks = catalogEntries(catalog.quickPicks);
  if (!quickPicks.length) quickPicks = catalogOrder.slice(0, 4);
  const arrivals = [...games.values()]
    .filter((game) => validDate(game.addedOn))
    .sort((a, b) => b.addedOn.localeCompare(a.addedOn) || a.title.localeCompare(b.title));
  renderCards($('#arrival-list'), arrivals);
  for (const link of document.querySelectorAll('[data-nav="new"]')) link.hidden = !arrivals.length;
  setupSpotlight(catalog.spotlights);
  setupGenres();
  setupPromotion(catalog.promotion);
  setupLeaderboards([...games.values()]);
  catalogReady = true;
} catch {
  $('#catalog-error').hidden = false;
  $('#search-open').hidden = true;
  for (const link of document.querySelectorAll('#catalog-error .fallback-links a')) {
    const game = { slug: link.pathname.split('/')[2], title: link.textContent };
    games.set(game.slug, game);
    linkGame(link, game);
  }
} finally {
  $('#loading').hidden = true;
}
syncRoute();
