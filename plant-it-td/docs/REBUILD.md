# Read this first: the prototype is a reference, not the final game

**Owner's direction (Aaron):** this codebase is a *playable mockup*. It proves the rules, numbers, generator,
attacks and save flow work end to end. **The shipped game must be rebuilt as a clean, modular codebase with a
premium look.** Do not polish the prototype's UI in place, and do not treat its screens as the target design.

What "premium" means here: it should feel like a polished commercial mobile game. Think chunky outlined UI,
soft gradients, depth shadows, satisfying motion and sound on every press, and a garden that reads as a real
garden at a glance (never as a menu). The art thread's kits define the look; follow them, not the prototype CSS.

**Scope (Aaron):** the prototype is frozen. Nobody will keep building it out. The final AI owns *all* the complex
implementation, building it from the assets, sounds, mockups, data and TODOs indexed in [HANDOFF.md](HANDOFF.md).
The prototype code is there to read and port from, and to prove the rules work.

## What to keep (port, with tests)
These parts are solid and covered by `npm run check` / `npm run sim`. Port them module by module and keep the
tests green after each move.

| Keep | Files | Why |
|---|---|---|
| Data loading + defaults | `src/data/balance.js` | All numbers come from balance.json |
| Course generator (seeded, infinite, entrances, forks, terrain) | `src/gen/course.js` | Frozen SALT: same course N for every player |
| Match simulation (fixed 30 Hz, DOM-free) | `src/td/*` | Runs headless in Node; bots balance against it |
| Garden, offline, progression, tracks, milestones | `src/garden/*` | Rules match the design doc |
| Save format + migrate + export/import | `src/core/storage.js` | Keep `version` and migrations |
| Particle spec interpreter | `src/fx/particles.js` | Reads the art thread's particles.json |
| Procedural audio | `src/audio/sfx.js` | Owned by the sound thread |
| Self-test, balance sim | `tools/selftest.mjs`, `tools/balance-sim.mjs` | Port the harness to the new module system |

## What to rebuild from scratch
- **All UI screens** (`src/ui/*`): title, garden, map select, match HUD, tray, tower panel, results, settings.
- **All UI CSS** (`assets/css/10-game.css`, `30-garden.css`): replace with the art thread's kits
  (`assets/theme.css`, `assets/match-ui-kit.css` `pk-` classes; `assets/garden-ui-kit.css` `pk-g-` classes).
  **The visual standard (Aaron) is the premium PNGs — `assets/premium-match.png`, `assets/premium-garden.png`,
  `assets/premium-before-after.png`. The HTML mockups (`match-ui-mockup.html`, `garden-ui-mockup.html`) are way
  off from them: a secondary structure reference only — the PNGs win on any disagreement.**
- **Renderer** (`src/render/renderer.js`): keep the camera idea (fit, zoom 1 to 3, pan) and the draw order, but
  split it into layers (terrain, path, decor, towers, enemies, projectiles, fx, overlays) as separate modules.
- **Input** (`src/core/input.js`): keep the gesture rules (tap vs pan, middle/right drag, wheel, pinch).

## Target architecture (now scaffolded in `plant-it-ts/`)
Aaron chose **JavaScript with JSDoc types** (not TypeScript files). The scaffold implements this section; its
`docs/ARCHITECTURE.md` is the binding version of these rules.

- **ES modules** in `src/` (`import`/`export`, one concern per file, no globals except one debug handle).
  Bundled into the single HTML file at build time. A dev-only bundler such as esbuild is allowed for this;
  the output must still be one self-contained file with no runtime dependencies and no network.
  (This replaces hard rule 2 in IMPLEMENTATION_GUIDE.md: "no bundler" applied to the prototype only.)
- **Layers, one direction only:** `data` → `sim` (td, garden, gen; pure, DOM-free, testable in Node) →
  `state store` → `view` (renderer, UI components) → `input` → back to sim through **actions** only.
- **Reactive state store.** UI subscribes to the values it shows (wallet, sunlight, hearts, tower tier...).
  Nothing in the UI computes "can I afford this?" once at build time. Every priced control derives
  its enabled/affordable state from the store, so it updates the moment the currency changes.
  - Known prototype bug that this fixes for good: the upgrade button didn't light up when Sunlight rose
    while the panel was open. The prototype has a stop-gap (`PIT.ui.price` / `refreshPrices`); the rebuild should
    not need one.
- **UI components:** small functions/classes per widget (Capsule, WaveRibbon, SeedPacketCard, TowerPanel,
  StatMeter, UpgradeButton, SegmentedControl, PlotTile, TrackButton, Modal, Toast), each with its own CSS file.
  Screens compose components; no screen builds raw DOM for more than layout.
- **Design tokens:** one tokens file (colours, radii, outline width, shadow stack, fonts) taken from the art kit
  (`--pk-*`). No hard-coded colours in components.
- **Motion + feedback:** every press has a press animation, a sound (`sfx.play`), and where it fits a particle.
  Currency counters tween; purchases pop; locked items show what unlocks them.
- **Tests:** unit tests per sim module, the headless match/self-test, the balance sim, and a Playwright smoke test
  (title → garden → plant → match → upgrade → results) with screenshots on desktop and phone sizes.

## Order of work
1. Set up the module build (still outputs `dist/plant-it-td.html`), port `data` + `gen` + `td` + `garden`, keep
   `check` and `sim` green.
2. State store + actions. Port save/load onto it.
3. Renderer layers + camera + input.
4. UI components from the art kits, then screens: match HUD/tray/panel → garden scene → map select → results →
   title → settings.
5. Delete the prototype UI and CSS once each new screen replaces it.
6. Continue with docs/TODO.md phases (content, polish, Pages).
