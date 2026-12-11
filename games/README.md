# Aumora Studios Games

The browser games arcade lives in this directory of the studio website repository. The Vercel project for games.aumorastudios.com uses this directory as its root and serves public/. The studio website builds from the repository root.

The catalog, featured games and art are configured in public/games.json. Each game is served from public/games/<slug>/ with its own relative assets and notices. A game also opens in the catalog player at /#play/<slug>.

Serve public/ with a static web server for local preview. Game progress, favorites and recent plays are saved in the current browser on the site’s origin.
