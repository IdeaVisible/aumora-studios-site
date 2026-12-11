import assert from 'node:assert/strict';
import test from 'node:test';
import { createArcadeHandler } from '../server/arcade.mjs';
import { scoreFor } from '../server/leaderboards.mjs';
import catalog from '../public/games.json' with { type: 'json' };
import { memoryStore } from './memory-store.mjs';

const origin = 'https://games.aumorastudios.test';
const games = new Set(['ninjury']);
const boards = new Map(catalog.games.map(({ slug, leaderboard }) => [slug, leaderboard]));
const login = { email: 'player@example.test', password: 'a long test-only password' };
const progress = { version: 1, data: { checkpoint: 3 } };

function fixture(store = memoryStore()) {
  const handle = createArcadeHandler(store, games, boards);
  return {
    store,
    send(action, options = {}) {
      const { method = 'GET', body, session, player, requestOrigin = origin } = options;
      return handle(
        new Request(origin + '/api/arcade/?op=' + action, {
          method,
          headers: {
            origin: requestOrigin,
            'x-vercel-forwarded-for': '192.0.2.1',
            ...(body && { 'content-type': 'application/json' }),
            ...(session && { cookie: session }),
            ...(player && { 'x-arcade-player': player }),
          },
          ...(body && { body: JSON.stringify(body) }),
        }),
      );
    },
  };
}

async function signIn(api, action, credentials = login) {
  const response = await api.send(action, { method: 'POST', body: credentials });
  assert.equal(response.status, 200);
  const { user } = await response.json();
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /; Path=\/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax$/);
  return { player: user.id, session: cookie.split(';')[0] };
}

test('guests can use static previews and the cloud API requires an account', async () => {
  const preview = fixture(null);
  assert.deepEqual(await (await preview.send('session')).json(), { available: false, user: null });
  assert.equal((await preview.send('sign-up', { method: 'POST', body: login })).status, 503);
  const live = fixture();
  assert.deepEqual(await (await live.send('session')).json(), { available: true, user: null });
  assert.equal((await live.send('save&game=ninjury')).status, 401);
  assert.equal(
    (
      await live.send('sign-up', {
        method: 'POST',
        body: login,
        requestOrigin: 'https://other.test',
      })
    ).status,
    403,
  );
  assert.equal(live.store.records.size, 0);
});

test('local credentials are hashed, can sign back in and get revocable sessions', async () => {
  const api = fixture();
  const first = await signIn(api, 'sign-up');
  const record = [...api.store.records.entries()].find(([key]) => key.includes('/accounts/'))[1];
  assert.match(record.value.hash, /^[a-f0-9]{64}$/);
  assert.match(record.value.salt, /^[a-f0-9]{32}$/);
  assert.ok(!JSON.stringify(record).includes(login.password));
  assert.equal(
    (
      await api.send('sign-up', {
        method: 'POST',
        body: { ...login, email: login.email.toUpperCase() },
      })
    ).status,
    409,
  );
  const wrong = await api.send('sign-in', {
    method: 'POST',
    body: { ...login, password: 'wrong' },
  });
  assert.equal(wrong.status, 401);
  const second = await signIn(api, 'sign-in');
  assert.equal(second.player, first.player);
  assert.notEqual(second.session, first.session);
  const logout = await api.send('sign-out', { ...first, method: 'POST' });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await (await api.send('session', first)).json()).user, null);
  assert.equal((await (await api.send('session', second)).json()).user.id, first.player);
});

test('cloud saves enforce ownership, atomic revisions and reset markers', async () => {
  const api = fixture();
  const first = await signIn(api, 'sign-up');
  const game = 'save&game=ninjury';
  const put = (identity, revision, value) =>
    api.send(game, { ...identity, method: 'POST', body: { revision, progress: value } });

  const concurrent = await Promise.all([put(first, null, progress), put(first, null, progress)]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  const winner = concurrent.find((r) => r.ok);
  const { revision } = await winner.json();
  const second = await signIn(api, 'sign-up', { ...login, email: 'second@example.test' });
  assert.equal(
    (await api.send(game, { session: second.session, player: first.player })).status,
    401,
  );
  assert.equal((await (await api.send(game, second)).json()).progress, null);
  assert.deepEqual((await (await api.send(game, first)).json()).progress, progress);
  const reset = await put(first, revision, null);
  assert.equal(reset.status, 200);
  assert.equal((await put(first, revision, progress)).status, 409);
  const marker = await (await api.send(game, first)).json();
  assert.equal(marker.progress, null);
  assert.equal(marker.revision, (await reset.json()).revision);
});

test('rate limits persist across function instances', async () => {
  const api = fixture();
  const attempt = { method: 'POST', body: { ...login, password: 'wrong' } };
  for (let count = 0; count < 10; count++) {
    assert.equal((await api.send('sign-in', attempt)).status, 401);
  }
  const coldInstance = fixture(api.store);
  assert.equal((await coldInstance.send('sign-in', attempt)).status, 429);
});

test('every title has a leaderboard calculated from its saved progress', () => {
  const examples = {
    'clankers-incoming': [{ records: [20, 3, 0] }, 23],
    morticulture: [{ cleared: 2 }, 2],
    ninjury: [{ bestTimes: { 'lantern-canal': 42.5, 'glass-gardens': 90 } }, 2],
    obsoleap: [{ cleared: 100 }, 100],
    vroompew: [{ bestDistance: 6400 }, 6400],
    reflesh: [{ times: [12, 0, 40] }, 2],
    'scrap-astra': [{ score: 2020 }, 2020],
    'temple-topple': [{ best: { 1: { stars: 3 }, 2: { stars: 1 } } }, 4],
    'xeno-bellum-auto': [{ cleared: { 1: true, 2: 2, 3: false } }, 2],
  };
  assert.equal(boards.size, Object.keys(examples).length);
  for (const [game, [data, expected]] of Object.entries(examples)) {
    assert.equal(scoreFor(data, boards.get(game)), expected, game);
    assert.equal(scoreFor(null, boards.get(game)), 0, game);
  }
});

test('public boards respect saved scores, retain the best result and let players withdraw', async () => {
  const api = fixture();
  const board = 'leaderboard&game=ninjury';
  const { player, session } = await signIn(api, 'sign-up');
  const submit = (body) => api.send(board, { player, session, method: 'POST', body });
  assert.deepEqual(await (await api.send(board)).json(), { scores: [], myRank: null });
  assert.equal((await api.send(board, { method: 'POST', body: { name: 'Tester' } })).status, 401);
  assert.equal((await submit({ name: 'Tester', value: 100 })).status, 422);
  const save = await api.send('save&game=ninjury', {
    player,
    session,
    method: 'POST',
    body: {
      revision: null,
      progress: { version: 1, data: { bestTimes: { 'lantern-canal': 42, 'glass-gardens': 90 } } },
    },
  });
  assert.equal(save.status, 200);
  assert.equal((await submit({ name: login.email })).status, 400);
  const published = await (await submit({ name: 'Tester', value: 100 })).json();
  assert.deepEqual(published, { scores: [{ rank: 1, name: 'Tester', value: 2 }], myRank: 1 });
  const publicView = await (await api.send(board)).json();
  assert.deepEqual(publicView, { scores: published.scores, myRank: null });
  const { revision } = await save.json();
  const lowerSave = await api.send('save&game=ninjury', {
    player,
    session,
    method: 'POST',
    body: { revision, progress: { version: 1, data: { bestTimes: { 'lantern-canal': 42 } } } },
  });
  assert.equal(lowerSave.status, 200);
  assert.deepEqual(await (await submit({ name: 'New name' })).json(), {
    scores: [{ rank: 1, name: 'New name', value: 2 }],
    myRank: 1,
  });
  assert.deepEqual(await (await submit({ remove: true })).json(), { scores: [], myRank: null });
});
