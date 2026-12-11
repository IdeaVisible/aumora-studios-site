const boardSize = 25;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const sortsFirst = (left, right) =>
  right.value - left.value ||
  left.achievedAt.localeCompare(right.achievedAt) ||
  left.player.localeCompare(right.player);
const displayName = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} _'-]{1,23}$/u;

export function scoreFor(data, policy) {
  if (!isRecord(data) || !Object.hasOwn(data, policy.field)) return 0;
  const field = data[policy.field];
  if (policy.mode === 'value') {
    return Number.isSafeInteger(field) && field > 0 && field <= policy.maximum ? field : 0;
  }
  if (!Array.isArray(field) && !isRecord(field)) return 0;
  const values = Object.values(field);
  if (values.length > policy.items) return 0;
  if (policy.mode === 'count') {
    return values.filter(
      (value) =>
        value === true || (typeof value === 'number' && Number.isFinite(value) && value > 0),
    ).length;
  }
  let total = 0;
  for (const item of values) {
    const value = policy.itemField && isRecord(item) ? item[policy.itemField] : item;
    if (!Number.isSafeInteger(value) || value < 0 || value > policy.itemMaximum) return 0;
    total += value;
  }
  return total <= policy.maximum ? total : 0;
}

function publicRows(scores, player) {
  return {
    scores: scores.map(({ name, value }, i) => ({ rank: i + 1, name, value })),
    myRank: scores.findIndex((entry) => entry.player === player) + 1 || null,
  };
}

async function readBoard(store, game) {
  const key = 'arcade/v1/boards/' + game + '.json';
  const record = await store.read(key);
  if (!record) return { key, revision: null, scores: [] };
  const { value, revision } = record;
  if (
    value?.format !== 1 ||
    !Array.isArray(value.scores) ||
    value.scores.length > boardSize ||
    !value.scores.every(
      (row) =>
        isRecord(row) &&
        typeof row.player === 'string' &&
        typeof row.name === 'string' &&
        displayName.test(row.name) &&
        Number.isSafeInteger(row.value) &&
        row.value > 0 &&
        typeof row.achievedAt === 'string',
    ) ||
    new Set(value.scores.map((row) => row.player)).size !== value.scores.length
  ) {
    throw new Error('Invalid leaderboard record.');
  }
  return { key, revision, scores: value.scores.slice().sort(sortsFirst) };
}

export async function leaderboard(store, game, player) {
  return publicRows((await readBoard(store, game)).scores, player);
}

export function cleanDisplayName(value) {
  const name = typeof value === 'string' ? value.normalize('NFC').trim() : '';
  return displayName.test(name) ? name : null;
}

export async function updateLeaderboard(store, game, player, entry) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { key, revision, scores } = await readBoard(store, game);
    const existing = scores.find((row) => row.player === player);
    if (!entry && !existing) return publicRows(scores, player);
    const next = scores.filter((row) => row.player !== player);
    if (entry) {
      const improved = !existing || entry.value > existing.value;
      if (!improved && entry.name === existing.name) return publicRows(scores, player);
      next.push({
        player,
        name: entry.name,
        value: improved ? entry.value : existing.value,
        achievedAt: improved ? new Date().toISOString() : existing.achievedAt,
      });
    }
    next.sort(sortsFirst);
    next.length = Math.min(next.length, boardSize);
    if (entry && !next.some((row) => row.player === player)) return publicRows(scores, player);
    if (await store.write(key, revision, { format: 1, scores: next })) {
      return publicRows(next, player);
    }
  }
  return null;
}
