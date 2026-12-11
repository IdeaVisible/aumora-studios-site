# Browser game saves

Games store progress in local storage on their origin. The embedded player attaches the existing browser save bridge to the selected same-origin game frame. Standalone games on the same origin can open their corresponding local save. Each title keeps its own save key.

Favorite games and recent launches are device-local. Browser saves created on other websites are scoped to those origins. Use a game’s import and export controls when available to transfer progress.
