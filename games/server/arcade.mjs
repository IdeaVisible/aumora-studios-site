import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
import { cleanDisplayName, leaderboard, scoreFor, updateLeaderboard } from './leaderboards.mjs';

const derive = promisify(scrypt);
const kdf = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const cookie = '__Host-aumora-games-session';
const sessionDays = 30;
const sessionSeconds = sessionDays * 86400;
const rateWindow = 10 * 60 * 1000;
const saveLimit = 3 * 1024 * 1024;
const playerId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const gameId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const saveConflict = 'This save changed on another device. Reopen the game to load it.';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function reply(value, status = 200, headers = {}) {
  return Response.json(value, {
    status,
    headers: { 'cache-control': 'private, no-store', ...headers },
  });
}

async function jsonBody(request, limit) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new RequestError(415, 'Send JSON to this endpoint.');
  }
  if (!request.body || Number(request.headers.get('content-length')) > limit) {
    throw new RequestError(413, 'The request is too large.');
  }
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const next = await reader.read();
    if (next.done) break;
    bytes += next.value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new RequestError(413, 'The request is too large.');
    }
    chunks.push(next.value);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks, bytes).toString('utf8'));
    if (isRecord(body)) return body;
  } catch {
    // Both malformed JSON and a non-object body use the same response.
  }
  throw new RequestError(400, 'Invalid request.');
}

function credentials(body, creating) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body.password;
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    (creating ? password.length < 12 : !password.length) ||
    Buffer.byteLength(password) > 256
  ) {
    throw new RequestError(
      400,
      creating
        ? 'Use a valid email address and a password of at least 12 characters.'
        : 'Enter your email and password.',
    );
  }
  return { email, password };
}

async function takeAttempt(store, scope, limit) {
  const window = Math.floor(Date.now() / rateWindow);
  const key = 'arcade/v1/attempts/' + window + '/' + digest(scope) + '.json';
  for (let attempt = 0; attempt < 4; attempt++) {
    const previous = await store.read(key);
    const count = previous?.value.count ?? 0;
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid attempt counter.');
    if (count >= limit) throw new RequestError(429, 'Too many attempts. Try again in 10 minutes.');
    if (await store.write(key, previous?.revision ?? null, { count: count + 1 }, 1)) return;
  }
  throw new RequestError(429, 'Please wait a moment before trying again.');
}

function sessionKey(request) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, token] = part.trim().split('=');
    if (name === cookie && /^[a-f0-9]{64}$/.test(token ?? '')) {
      return 'arcade/v1/sessions/' + digest(token) + '.json';
    }
  }
  return null;
}

function sessionCookie(token, age) {
  return cookie + '=' + token + '; Path=/; Max-Age=' + age + '; Secure; HttpOnly; SameSite=Lax';
}

async function userSession(store, request) {
  const key = sessionKey(request);
  if (!key) return null;
  const session = (await store.read(key))?.value;
  if (!session) return null;
  if (
    !isRecord(session) ||
    typeof session.id !== 'string' ||
    !playerId.test(session.id) ||
    typeof session.email !== 'string' ||
    !Number.isSafeInteger(session.expiresAt)
  ) {
    throw new Error('Invalid session record.');
  }
  return session.expiresAt > Date.now() ? { id: session.id, email: session.email } : null;
}

async function startSession(store, user) {
  const token = randomBytes(32).toString('hex');
  const key = 'arcade/v1/sessions/' + digest(token) + '.json';
  const expiresAt = Date.now() + sessionSeconds * 1000;
  if (!(await store.write(key, null, { ...user, expiresAt }, sessionDays))) {
    throw new Error('Session could not be created.');
  }
  return reply({ user }, 200, { 'set-cookie': sessionCookie(token, sessionSeconds) });
}

async function authenticate(store, request, creating) {
  const { email, password } = credentials(await jsonBody(request, 4096), creating);
  const forwarded = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ?? '';
  const address = isIP(forwarded) ? forwarded : 'unknown';
  await takeAttempt(store, 'address:' + address, 30);
  await takeAttempt(store, 'account:' + email, 10);
  const key = 'arcade/v1/accounts/' + digest(email) + '.json';
  if (creating) {
    const id = randomUUID();
    const salt = randomBytes(16);
    const hash = await derive(password, salt, 32, kdf);
    const record = { format: 1, id, salt: salt.toString('hex'), hash: hash.toString('hex') };
    if (!(await store.write(key, null, record))) {
      throw new RequestError(409, 'An account already uses this email. Try signing in.');
    }
    return startSession(store, { id, email });
  }

  const account = (await store.read(key))?.value;
  if (
    account &&
    (account.format !== 1 ||
      typeof account.id !== 'string' ||
      !playerId.test(account.id) ||
      typeof account.salt !== 'string' ||
      !/^[a-f0-9]{32}$/.test(account.salt) ||
      typeof account.hash !== 'string' ||
      !/^[a-f0-9]{64}$/.test(account.hash))
  ) {
    throw new Error('Invalid account record.');
  }
  const salt = Buffer.from(account?.salt ?? '0'.repeat(32), 'hex');
  const hash = await derive(password, salt, 32, kdf);
  const matches = timingSafeEqual(hash, Buffer.from(account?.hash ?? '0'.repeat(64), 'hex'));
  if (!account || !matches) throw new RequestError(401, 'That email or password didn’t match.');
  return startSession(store, { id: account.id, email });
}

function isProgress(progress) {
  return (
    isRecord(progress) &&
    Number.isSafeInteger(progress.version) &&
    progress.version > 0 &&
    Object.hasOwn(progress, 'data')
  );
}

async function readSave(store, key) {
  const record = await store.read(key);
  if (!record) return { revision: null, updatedAt: null, progress: null, legacy: false };
  const { value, revision } = record;
  if (
    !isRecord(value) ||
    value.format !== 1 ||
    typeof value.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.updatedAt)) ||
    (value.progress !== null && !isProgress(value.progress))
  ) {
    throw new RequestError(409, 'This cloud save could not be read. The original was kept.');
  }
  return { revision, updatedAt: value.updatedAt, progress: value.progress, legacy: false };
}

async function requirePlayer(store, request) {
  const user = await userSession(store, request);
  if (!user || request.headers.get('x-arcade-player') !== user.id) {
    throw new RequestError(401, 'Sign in to your arcade account again.');
  }
  return user;
}

function getGame(gameIds, game) {
  if (!game || !gameId.test(game) || !gameIds.has(game)) {
    throw new RequestError(404, 'Game not found.');
  }
  return game;
}

const saveKey = (player, game) => 'arcade/v1/saves/' + player + '/' + game + '.json';

async function saveRequest(store, gameIds, request, params) {
  const user = await requirePlayer(store, request);
  const game = getGame(gameIds, params.get('game'));
  const key = saveKey(user.id, game);
  if (request.method === 'GET') return reply(await readSave(store, key));
  const body = await jsonBody(request, saveLimit);
  if (
    (body.revision !== null && (typeof body.revision !== 'string' || body.revision.length > 128)) ||
    (body.progress !== null && !isProgress(body.progress))
  ) {
    throw new RequestError(400, 'Invalid save.');
  }
  const previous = await readSave(store, key);
  if (previous.revision !== body.revision) throw new RequestError(409, saveConflict);
  const updatedAt = new Date().toISOString();
  const revision = await store.write(key, previous.revision, {
    format: 1,
    updatedAt,
    progress: body.progress,
  });
  if (!revision) throw new RequestError(409, saveConflict);
  return reply({ revision, updatedAt });
}

async function boardRequest(store, gameIds, boards, request, params) {
  const game = getGame(gameIds, params.get('game'));
  const policy = boards.get(game);
  if (!policy) throw new RequestError(404, 'Leaderboard not found.');
  if (request.method === 'GET') {
    const user = await userSession(store, request);
    return reply(await leaderboard(store, game, user?.id));
  }
  const user = await requirePlayer(store, request);
  const body = await jsonBody(request, 1024);
  let entry = null;
  if (body.remove !== true) {
    const name = cleanDisplayName(body.name);
    if (!name) throw new RequestError(400, 'Choose a display name of 2 to 24 characters.');
    const { progress } = await readSave(store, saveKey(user.id, game));
    const value = scoreFor(progress?.data, policy);
    if (!value) {
      throw new RequestError(422, 'Earn progress in this game while signed in, then try again.');
    }
    entry = { name, value };
  }
  await takeAttempt(store, 'board:' + user.id, 30);
  const result = await updateLeaderboard(store, game, user.id, entry);
  if (!result) throw new RequestError(409, 'The leaderboard is busy. Try again in a moment.');
  return reply(result);
}

export function createArcadeHandler(store, gameIds, boards = new Map()) {
  return async function handle(request) {
    const url = new URL(request.url);
    const method = request.method;
    const action = url.searchParams.get('op') ?? 'session';
    try {
      if (method !== 'GET' && method !== 'POST') {
        return reply({ error: 'Method not allowed.' }, 405, { allow: 'GET, POST' });
      }
      if (method === 'POST' && request.headers.get('origin') !== url.origin) {
        throw new RequestError(403, 'Open the arcade to make this change.');
      }
      if (action === 'session' && method === 'GET') {
        return reply({
          available: !!store,
          user: store ? await userSession(store, request) : null,
        });
      }
      if (!store) throw new RequestError(503, 'Accounts are unavailable. You can play as a guest.');
      if (action === 'save') return await saveRequest(store, gameIds, request, url.searchParams);
      if (action === 'leaderboard')
        return await boardRequest(store, gameIds, boards, request, url.searchParams);
      if (method === 'POST') {
        if (action === 'sign-up' || action === 'sign-in') {
          return await authenticate(store, request, action === 'sign-up');
        }
        if (action === 'sign-out') {
          const key = sessionKey(request);
          if (key) await store.remove(key);
          return reply({ user: null }, 200, { 'set-cookie': sessionCookie('', 0) });
        }
      }
      throw new RequestError(404, 'Arcade endpoint not found.');
    } catch (error) {
      if (error instanceof RequestError) return reply({ error: error.message }, error.status);
      console.error('Arcade storage operation failed.');
      return reply({ error: 'Arcade storage is unavailable. Try again shortly.' }, 503);
    }
  };
}
