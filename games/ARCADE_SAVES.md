# Aumora Studios Games arcade saves

Arcade games use a shared progression store. A game opened at its direct URL uses localStorage. The embedded player uses either localStorage for guests or private cloud saves for signed-in accounts. The shell and the `/games/<slug>/` URLs share the HTTPS origin `games.aumorastudios.com`. Browsers keep saves from a previous domain on that origin. YouTube Playables and CrazyGames use their own SDK storage.

## Add a game

Register its slug in `public/games.json` and use the same ID in the game's config. Framework games already bind their existing `SaveStore` to arcade storage through `StandalonePlatform`. Supply a schema version, defaults, validator and any migrations to that store. It returns playable defaults and disables writes if loading fails.

Other games can import the dependency-free `@aumora/framework/arcade-saves` module into their own build. Plain HTML games on the arcade can use `import { ArcadeSaves } from "/arcade-saves.js"` in a module script. For example, a game with a permanent bank and a best-wave record can write them together when a wave settles.

```ts
import { ArcadeSaves } from '@aumora/framework/arcade-saves';

type Progress = { bank: number; bestWave: number };
const saves = ArcadeSaves.forGame('moon-patrol', {
  version: 1,
  valid: (v): v is Progress =>
    typeof v === 'object' && v !== null &&
    'bank' in v && typeof v.bank === 'number' && Number.isSafeInteger(v.bank) && v.bank >= 0 &&
    'bestWave' in v && typeof v.bestWave === 'number' && Number.isSafeInteger(v.bestWave) && v.bestWave >= 0,
});

const progress = (await saves.load()) ?? { bank: 0, bestWave: 0 };
async function finishWave(payout: number, wave: number) {
  progress.bank += payout;
  progress.bestWave = Math.max(progress.bestWave, wave);
  await saves.save(progress);
}
```

Wait for load before enabling progression actions. Handle rejected operations in the game's existing error or status UI. `load()` returns null for a new or explicitly cleared slot. `save(data)` snapshots JSON-compatible data at the call, queues it in order and skips unchanged snapshots. `exists()` checks the slot without changing the active revision. `exportJSON()` returns a portable JSON string or null. `importJSON(text)` verifies the game, format and schema before writing. `delete()` explicitly resets one slot and can clear damaged data. These operations all return promises. The one-argument `forGame(slug)` uses schema 1 for simple JSON progress.

## Storage and migration

Each game has one key, `aumora:save:v1:<slug>`. A record contains `format` (currently 1), `gameId`, the game's schema `version`, ISO `updatedAt`, an opaque `revision` and `data`. Format and game version evolve independently. Reset writes a small deletion marker so an old backup cannot resurrect a cleared slot. The catalog heart and recent list use the independent `aumora-arcade:saved` and `aumora-arcade:recent` keys.

Earlier builds stored `{"version":N,"data":…}` under `aumora:<slug>`. When the new key is absent, the game validates the old envelope and runs its established migrations in order. It writes the new record only after validation succeeds and keeps the original bytes. A current key always takes precedence. A tab that was already running the older game can still write to the legacy key. Its later changes stay there and do not merge automatically. Unreadable records, unsupported formats and future game versions block normal writes. If quota prevents promotion, the player can still use the validated legacy progress, the handle exposes `warning`, and the next milestone retries. To change a game schema, bump its version, provide a migration keyed by each preceding version, and add a fixture for the old data.

For older games with custom storage keys, the bundled client accepts a `readLegacy()` schema option. It returns a `{ version, data }` envelope or null. The client calls it only when the provider finds an unused slot, validates it with the game's migration chain and uses the same conditional write as a normal save. Existing shared saves and deletion markers take precedence. The game leaves the custom keys available as a backup.

## Iframe protocol

`public/player.js` binds the selected catalog entry to its iframe before inserting the frame and detaches it on retry, switch or close. Messages use `protocol: "aumora:arcade-saves:1"`, `gameId`, a unique request `id` and `op`. The child addresses the exact parent origin. Both ends check the sending window and origin. The host also checks the selected game, live frame document and game entry path. `READY` returns an opaque document session. Later requests and their matching `RESULT` replies carry that session. Reloading creates a new session.

| Operation | Result |
| --- | --- |
| READY | Session for this document |
| LOAD | Current progress, revision, timestamp and legacy or corruption status |
| EXISTS | Whether this game has a record, including protected progress |
| SAVE | Conditional write with the expected revision and game envelope. Returns a new revision and timestamp |
| DELETE | Conditional reset with the expected revision |

Replies carry either `result` or `error`. A missing compatible host at startup falls back to the game's own origin. After connection, a timeout rejects the request because the host may already have committed it. Reload to reconcile an uncertain write or a conflict. Web Locks coordinate same-origin tabs where supported. The provider also checks the expected revision immediately before the localStorage replacement. Browsers without Web Locks have best-effort cross-tab exclusion. Revision checks prevent common stale overwrites, but simultaneous sessions do not merge gameplay.

## What each title restores

| Game | Progress and checkpoints |
| --- | --- |
| Clankers Incoming! · v4 | Banked Scrap, blueprint ranks, completed runs, tower XP, best wave, selected sector and each sector's wave record. Level and unlocked sectors derive from XP and records. A wave-boundary or workshop checkpoint includes sector/wave, hull, run Scrap, kills, earned XP, installed modules, field tuning, draft offers, saved mines and ability cooldowns. Combat restarts from its committed boundary. Ending a run banks the payout and clears its checkpoint together. Earlier saves migrate through v2 and v3. |
| Pew Pew Vroom Vroom · v5 | Lifetime score, best distance, runs, legacy tier, gears (`salvage`), components, cores, four workshop tracks, selected and unlocked weapons, checkpoint, total kills and bosses, boss mask, music and effects. UTC contract counters, claim mask, daily challenge completion, daily run/enemy goals, last loyalty claim day and streak travel with the wallet. Run physics and enemies are session state. The existing migrations carry workshop and campaign progress forward. When migrating v2, the game starts lifetime score at zero and retains the old envelope as a backup. |
| Scrap Astra Battle · v7 | Credits, Astral Cores, hangar ranks, cleared paths, level checkpoints with upgrades and void power, best progress, wins, runs, lifetime score, daily counters/claim/streak, accessibility/audio/speed settings and the archived legacy run. The existing expedition checkpoint retains route, level/wave, pilot, purchased and earned upgrades, seeded turn state, queued salvage actions, claim IDs, debrief payout state and bounded battle/salvage snapshots. This lets the existing Continue action restore a turn, including its previously saved opponent and salvage-board data. Training, render objects, projectiles and effects stay in memory. The original v1–v6 migration chain is reused. |
| Ninjury · v1 | Selected district, best finish time per district, mute and touch-button preferences. The first load collects the old `ninjury.*` values and checks `nz.district.*` for missing or unreadable fields. Checkpoints within a course still belong to the active run. |
| Xeno Bellum Auto · v3 | Commander campaign progress, brood and deployment orders, Biomass, Helix, strains, research, checkpoints, claimed rewards, battle reports and settings. Accepts the old `xeno-bellum-auto.v2` and `xeno-bellum-auto.v1` profiles through the migration chain. The game recovers interrupted battles through the existing withdrawal report. Reset and undo use the shared record. |

## Build, verify and extend

The source workspace owns `shared/arcade-saves/`, the validators in each game, and the existing persistence and platform adapters. The game bundles include their own client for independent direct play. The parent workspace's `export:web` command emits `public/arcade-saves.js` from the same TypeScript sources. Clankers' standalone build uses its game-owned `arcade-public/art` pack, copied from the published WebPs. Refresh that pack when changing the game's art. Development retains its original PNGs.

Ninjury, Obsoleap and Xeno Bellum Auto each carry a classic `arcade-saves-client.js` script. In the framework workspace, `buildSaveClient()` from `tools/export-web/save-host.mjs` builds it from the same shared TypeScript sources. Each game defines its migration rules. Obsoleap migrates its `obsoleap.decommission.v1` campaign checkpoint and tracks the highest number of campaign rooms cleared across replays.

Run `npm run check` in the source workspace. Run `node tests/arcade-saves.browser.mjs` for real purchases, migrations and restores in an isolated Chrome profile. An optional argument selects another publication directory or served arcade URL. Run `node tests/arcade-accounts.browser.mjs` for the responsive arcade, account sync and score publishing against a local API.

`SaveProvider` exposes `read(gameId)`, `exists(gameId)` and `write(gameId, expectedRevision, progressOrNull)`. For games launched from the arcade, the save host selects a local or cloud provider when the frame connects. The account API checks an HTTP-only session cookie and uses conditional writes to private Vercel Blob. Guests and direct game URLs use browser storage.

Use **Sign in** at the top of the arcade to create an account or sign in with an email and password. The email is a login name. Keep the password in a password manager. From the account panel, players can opt in to copy device progress into empty cloud slots the next time they launch a supported game. Game validators check the source data. Existing cloud saves and reset markers take priority, and the original local save remains on the device.

Local progress belongs to the browser profile and origin. Clearing site data, private browsing, storage policies and quota can affect availability. Older domains or another device require explicit transfer. Trusted same-origin games share a browser security boundary even though the protocol scopes every operation. Meaningful milestones are saved during play. Closing a tab before a write is acknowledged can lose the latest in-flight action.

The **Leaderboard** link in the player opens one board for that title. Each board extracts its score from the player's cloud save when they select **Post my score**. Ninjury calls its levels districts. The overall board counts how many districts the player has finished. The public table shows a display name of the player's choice and their best posted score. **Remove my entry** withdraws the published score and the cloud save stays available.
