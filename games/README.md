# Aumora Studios Games

The browser games arcade lives in this directory of the studio website repository. The Vercel project for games.aumorastudios.com uses this directory as its root and serves public/ with the arcade API. The studio website builds from the repository root.

The catalog, featured games and art are configured in public/games.json. Each game is served from public/games/<slug>/ with its own relative assets and notices. A game also opens in the catalog player at /#play/<slug>.

To run the account, saves and leaderboard tests, run npm test from this directory. A static server rooted at public/ can preview the catalog and guest player.

Production cloud saves and leaderboards use an OIDC connection to the private arcade Blob store. The function checks BLOB_STORE_ID at runtime. Preview deployments use guest play. Browser-local saves and favorite lists are scoped to the site origin.
