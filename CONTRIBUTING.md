# Contributing

This repository contains the *Plant It Tower Defense!* game project.

Before changing anything, read:

1. `plant-it-td/docs/HANDOFF.md` — index of every asset, sound and data file.
2. `plant-it-td/docs/REBUILD.md` — what to port from the prototype vs rewrite.
3. `plant-it-ts/docs/ARCHITECTURE.md` — layers, conventions and testing rules.
4. `plant-it-td/docs/TODO.md` — the phase-by-phase plan; tick boxes there as you go.

Rules that are not negotiable:

- All work happens in `plant-it-ts/` (modular JSDoc-typed JS). `plant-it-td/` is a read-only reference prototype.
- Zero runtime dependencies; the build must stay a single offline HTML file.
- No hard-coded balance numbers — everything comes from `design/balance.json` through `GameData`.
- All player-facing text comes from `assets/strings.json` through `t()`.
- `npm run check` (typecheck + lint + tests + build) must pass before every commit.
- No console errors on desktop Chrome/Firefox/Safari or phone browsers.