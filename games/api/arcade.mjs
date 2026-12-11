import catalog from '../public/games.json' with { type: 'json' };
import { createArcadeHandler } from '../server/arcade.mjs';
import { blobStore } from '../server/blob-store.mjs';

const gameIds = new Set(catalog.games.map((game) => game.slug));
const boards = new Map(catalog.games.map((game) => [game.slug, game.leaderboard]));
const store =
  process.env.BLOB_STORE_ID && process.env.VERCEL_ENV === 'production' ? blobStore : null;

export default { fetch: createArcadeHandler(store, gameIds, boards) };
