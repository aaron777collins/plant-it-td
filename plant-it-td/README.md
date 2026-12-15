# Plant It Tower Defense!

> **⚠ This code is a playable prototype, not the final game.** Aaron's direction: rebuild it as a clean, modular codebase with a premium look. Start at [docs/HANDOFF.md](docs/HANDOFF.md), then [docs/REBUILD.md](docs/REBUILD.md): it lists what to keep, what to rewrite, and the target architecture.

Plant-themed tower defense with an idle garden. Short matches (10 waves, ~6 min) earn **Seeds**; the
**garden** turns Seeds into plants that unlock towers and make **Water** forever, even while the tab is closed.
The whole game builds into **one self-contained HTML file** (no server, no CDN, works from `file://`).

```bash
npm run sync     # pull latest design numbers + art from the shared project folder (../design, ../assets)
npm run build    # -> dist/plant-it-td.html   (the game: one file, ~310 KB)
npm run dev      # -> dist/dev.html, one <script> per module, rebuilds on save (best for debugging)
npm run check    # self-test: data, maps, save round-trip, garden rules, a headless match per stage
npm run sim      # balance sim: bots play sample courses at permanent level 1 and 10 (npm run sim -- 1-30)
```
No `npm install` needed: Node 18+ only. Open `dist/plant-it-td.html?debug` for `PIT.cheat.*` helpers.

**Next AI: read [docs/IMPLEMENTATION_GUIDE.md](docs/IMPLEMENTATION_GUIDE.md), then work through [docs/TODO.md](docs/TODO.md).**
Courses are generated and infinite (`src/gen/course.js`). Deploys to GitHub Pages via `.github/workflows/pages.yml`.

| Path | What |
|---|---|
| `src/` | Game code, one module per file, concatenated in `build.manifest.json` order |
| `assets/balance.json` | All numbers (copy of `../design/balance.json`; design doc: https://claude.ai/artifact/CMDstv8UBpCuB8EeSokYck) |
| `assets/sprites.js`, `strings.json`, `palette.*` | Art + text from the art thread (`../assets/`) |
| `assets/css/` | `00-palette.css` (synced) + `10-game.css` (ours) |
| `tools/` | build, sync, selftest, balance-sim, Node harness |
| `docs/` | Implementation guide, data schema |
