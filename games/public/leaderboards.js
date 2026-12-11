import { arcadeRequest, currentPlayer } from './arcade-account.js';

const section = document.querySelector('#leaderboards');
const gameSelect = document.querySelector('#leaderboard-game');
const play = document.querySelector('#leaderboard-play');
const metric = document.querySelector('#leaderboard-metric');
const rows = document.querySelector('#leaderboard-rows');
const table = rows.closest('table');
const status = document.querySelector('#leaderboard-status');
const form = document.querySelector('#leaderboard-form');
const signIn = document.querySelector('#leaderboard-sign-in');
const remove = document.querySelector('#leaderboard-remove');
const nameInput = document.querySelector('#leaderboard-name');
const post = document.querySelector('#leaderboard-submit');
const formatter = new Intl.NumberFormat();
let entries = new Map();
let selected;
let generation = 0;
let busy = false;

export function setupLeaderboards(games) {
  entries = new Map(games.filter((game) => game.leaderboard).map((game) => [game.slug, game]));
  for (const game of entries.values()) {
    const option = document.createElement('option');
    option.value = game.slug;
    option.textContent = game.title;
    gameSelect.append(option);
  }
}

function render(game, result) {
  rows.replaceChildren(
    ...result.scores.map((entry) => {
      const row = document.createElement('tr');
      if (entry.rank === result.myRank) row.classList.add('my-score');
      for (const value of [
        String(entry.rank),
        entry.name,
        formatter.format(entry.value) + (game.leaderboard.suffix || ''),
      ]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }),
  );
  table.hidden = !result.scores.length;
  remove.hidden = !result.myRank;
  const myEntry = result.scores.find((item) => item.rank === result.myRank);
  if (myEntry) nameInput.value = myEntry.name;
  status.textContent = result.myRank
    ? 'Your rank is #' + result.myRank + '.'
    : result.scores.length
      ? ''
      : 'No scores yet. Can you set the first one?';
}

export function showLeaderboard(slug, refresh = false) {
  if (section.hidden) {
    selected = null;
    return;
  }
  const game = entries.get(slug) ?? entries.values().next().value;
  if (!game || (selected === game && !refresh)) return;
  selected = game;
  const request = ++generation;
  gameSelect.value = game.slug;
  play.href = '/#play/' + game.slug;
  play.dataset.game = game.slug;
  play.setAttribute('aria-label', 'Play ' + game.title);
  metric.textContent = game.leaderboard.label;
  table.hidden = true;
  remove.hidden = true;
  status.textContent = 'Loading scores…';
  void currentPlayer().then((player) => {
    if (generation !== request) return;
    form.hidden = !player;
    signIn.hidden = !!player;
  });
  void arcadeRequest('leaderboard', { game: game.slug })
    .then((result) => {
      if (generation === request && selected === game) render(game, result);
    })
    .catch(() => {
      if (generation === request && selected === game) {
        status.textContent = 'Scores are unavailable. Try reopening the board.';
      }
    });
}

async function submitScore(deleting) {
  if (busy || !selected) return;
  const game = selected;
  const player = await currentPlayer();
  if (busy || !player || game !== selected) return;
  const request = ++generation;
  busy = true;
  post.disabled = remove.disabled = true;
  status.textContent = deleting ? 'Removing your entry…' : 'Posting your score…';
  try {
    const result = await arcadeRequest('leaderboard', {
      method: 'POST',
      game: game.slug,
      player,
      body: deleting ? { remove: true } : { name: nameInput.value },
    });
    if (generation === request && selected === game) {
      render(game, result);
      if (deleting) status.textContent = 'Your entry was removed.';
      else if (!result.myRank) status.textContent = 'That score is outside the top 25.';
    }
  } catch (error) {
    if (generation === request && selected === game) status.textContent = error.message;
  } finally {
    busy = false;
    post.disabled = remove.disabled = false;
  }
}

gameSelect.addEventListener('change', () => {
  location.hash = 'leaderboards/' + gameSelect.value;
});
signIn.addEventListener('click', () => document.querySelector('#account-open').click());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  void submitScore(false);
});
remove.addEventListener('click', () => void submitScore(true));
document.addEventListener('arcade-account-change', () => {
  showLeaderboard(selected?.slug, true);
});
