# Implementation guide (read this first)

> **⚠ This code is a playable prototype, not the final game.** Aaron's direction: rebuild it as a clean, modular codebase with a premium look. Start at [HANDOFF.md](HANDOFF.md), then [REBUILD.md](REBUILD.md). The final game is written in `/mnt/project-files/plant-it-ts/`; audio integration steps are in `/mnt/project-files/audio/README.md` ("TODO(audio)"): it lists what to keep, what to rewrite, and the target architecture.

You are finishing **Plant It Tower Defense!**. The complete checklist to ship (through GitHub Pages) is
[TODO.md](TODO.md); this guide explains how the code works. The skeleton already runs end to end: title → garden → stage
select → match → results → garden, with saves, offline progress, and save export/import. Your job is to
finish the features marked below, polish, and tune. Keep every rule in this file unless the owner changes it.

Sources of truth:
- **Design doc** (rules, numbers, intent): https://claude.ai/artifact/CMDstv8UBpCuB8EeSokYck
- **Numbers**: `/mnt/project-files/design/balance.json` → `npm run sync` → `assets/balance.json`
- **Art + text**: `/mnt/project-files/assets/` (sprites.js, strings.json, palette.*, title-screen.html mock, asset-sheet.html)
- **Data shapes**: [DATA_SCHEMA.md](DATA_SCHEMA.md)

## 1. Hard rules
1. **One HTML file.** Output is `dist/plant-it-td.html`, opened from `file://` with no network. No CDN, no fetch,
   no web fonts, no external images, no ES `import` at runtime. Everything goes through `tools/build.mjs`.
2. **No runtime dependencies.** Plain JS (ES2020), Node 18+ for tools. The prototype has no bundler; the rebuild may use a dev-only bundler (see REBUILD.md) as long as the output is still one offline HTML file.
3. **Numbers live in balance.json.** Never hard-code a cost, HP, speed or reward in `src/`. If you need a new
   number, add it to balance.json (with the design thread / owner) and read it through `PIT.B`.
4. **Simulation is DOM-free.** `src/core` (except input), `src/data`, `src/garden`, `src/td` must not touch
   `document`/`window` APIs beyond `PIT`. They run in Node for `npm run check` and `npm run sim`.
5. **Particles are code, never art.** Add effects as presets in `src/fx/particles.js`.
6. **Sim talks to UI through events** (`PIT.events`, list at top of `src/core/events.js`). Sound, particles and
   toasts listen; the sim never calls them directly.
7. **Never break saves.** Change the save shape only with a `PIT.SAVE_VERSION` bump + migration step.
8. **No `alert`/`confirm`/`prompt`.** Use `PIT.ui.modal` and `PIT.ui.toast`.
9. **All player text through `PIT.util.t('dot.path', vars, 'Fallback')`** from strings.json. Missing keys: add them
   to `/mnt/project-files/assets/strings.json` (art thread owns it) and keep a fallback in code.
10. Run `npm run check` before you hand off. Add a test for every bug you fix.

## 2. Architecture
```
build.manifest.json  ordered script list → tools/build.mjs inlines CSS + sprites + JSON + scripts into one HTML
src/core      namespace, util (fmt, t, el), rng, events, validate, storage (save/export/import), loop, input
src/data      balance.js (normalises balance.json into PIT.B, incl. procedural defaults)
src/gen       course.js: infinite deterministic courses (path, terrain, waves, scaling) from a course number
src/garden    garden.js (plots, growth, water, barrel, watering can), progression.js (unlocks, levels, stars,
              seeds), offline.js (catch-up on load)
src/td        grid (path), effects (damage/armor/status), targeting, enemies, projectiles, towers (tiers/perks),
              waves (spawn/flow), match (state machine + finish/rewards)
src/render    sprites (SVG → cached canvas), renderer (canvas battlefield, tower attack animations)
src/fx        particles.js: generated particle system + per-plant attack visuals (see docs/ATTACKS.md)
src/ui        ui.js (screen manager, modal, toast), screens: title, garden, mapselect, match, results, settings
src/audio     sfx.js (WebAudio synth recipes, no audio files)
src/main.js   boot: validate → load save → offline → init → loop systems → autosave → title
```
- **Namespace:** everything hangs off `window.PIT`. A file may only use namespaces from files *above* it in the
  manifest at load time. New file → add it to `build.manifest.json`.
- **Loop:** fixed 30 Hz sim (`PIT.loop`), render each animation frame. Fast-forward = `PIT.loop.timeScale`
  (more steps per frame, same dt), so speed never changes balance.
- **State:** `PIT.state` = the save (meta progress). `PIT.match` = live match (never saved; quitting pays the
  loss reward). `PIT.B` = read-only data.
- **Garden** is DOM (cards). **Battlefield** is canvas (`#world`, 16×10 tiles, 64 px logical per tile). The garden
  keeps ticking during matches (the garden update is always registered on the loop).
- **Coordinates:** sim uses tile units (tower at tile (3,4) sits at x=3.5,y=4.5). Renderer multiplies by `TILE`.

## 3. Game rules as implemented (check against the design doc)
- Currencies: Sunlight + Hearts (match only), Seeds + Water (permanent). There is **no harvest/pollen**.
- Plants are perennial. First mature plant of a species unlocks its tower; every mature plant makes Water.
  Repeat plants cost 2× seeds and grow 1.5× longer. Level cap = 4 + 3 × mature plants (max 10).
- Watering can finishes a plant for 1 Water per minute left. Rain Barrel adds base Water (max lv 4 until the
  stage 6 unlock, **guess**). Offline: first 12 h after leaving count; plants still standing past the cap show
  withered until the garden is opened.
- Courses are generated and infinite: `PIT.courses.get(n)`; course n unlocks when course n−1 has a star.
  Course rules/numbers come from the design's `balance.courses`; map/terrain knobs from `balance.procedural`.
- Match: 10 waves, next wave 8 s after a wave clears, or now with Send early (+10% on that wave's bonus).
  Stars by hearts left (20 = 3, 15+ = 2, win = 1). Seeds paid on losses.
- Tiers: 3 per match (tier 2 = `tiers[0]`, tier 3 = `tiers[1]` + `tier3Perk`). Sell = 70% of spent.
- Infinite meta: Overgrowth tower levels past 10 (needs 2 mature plants) and Compost (Seeds → +Water rate).
  There is no Endless mode; courses themselves are infinite.

## 4. Work list (in priority order)
Each item names the file to start in. `grep -rn "TODO(" src` lists the inline markers.

**P0: make it a complete, fair game**
1. **Balance pass with the design thread.** `npm run sim` / `node tools/balance-sim.mjs 1-30 day1`. Course 1 must be
   winnable with starter towers; set where the infinite curve walls. Tune in balance.json only.
2. **First-time experience** (`screen_garden.js`, `screen_match.js`): `strings.tutorial` has the lines. Show:
   plant your Frostmint → Defend! → place a Thornling → Start. Skip once `stats.matches > 0`.
3. **Touch placement** (`screen_match.js onTap`): tap = preview ghost + range, second tap on the same tile =
   place, tap elsewhere = move preview. Desktop keeps hover + click.
4. **Map dressing** (`renderer.buildBackground`): path autotiling, flower grass, burrow (`tile_path_start`) and
   garden gate (`tile_path_start_<side>`, `tile_path_end_<side>`) are done. Left: per-stage themes (`map.theme`: veggie rows, greenhouse glass,
   compost, hedge, rotwood) once the art thread makes theme tiles.
5. **Unlock feedback**: stage `unlocks` (new packet, 5th slot, barrel max) shown on the results screen;
   "New tower!" moment when a plant matures (event `unlock:tower`).

**P1: feel**
6. Tower panel placement: keep it off the tower you selected (flip sides), and close on outside tap.
7. Enemy hit flash, death splat (`fx_splat` sprite), leak screen-shake (respect `reducedMotion`), wave banner
   ("Pests incoming!", "A Mole is digging this way!" from strings.hud).
8. Mole burrow visual (dirt mound when `untargetable`), slug regen sparkle, poison bubbles, slow tint.
9. Garden juice: plant/grow animations, water drip counter, packet picker with tower stats preview.
10. Music: tiny generative loop in `sfx.js`, volume from `settings.music`.
11. Title screen: port `/mnt/project-files/assets/title-screen.html` into `screen_title.js` + CSS.

**P2: depth / later**
12. Stage map as a drawn path instead of a list (`screen_mapselect.js`).
13. Furthest-course leaderboard (local), stats screen.
14. Optional: auto-pause on tab hide during a match (`visibilitychange`).

## 5. How to…
- **Add a tower/enemy/plant:** add it to balance.json (design thread), add sprites `tower_<id>` / `enemy_<id>` /
  `plot_<id>_0..3` / `ui_packet_<id>` (art thread), `npm run sync`, `npm run check`. New effect or perk type →
  `td/effects.js apply()` or `td/towers.js statsFor()` + a selftest case.
- **Change course generation:** edit `src/gen/course.js` (path, terrain, waves) or the knobs in
  `balance.procedural`. `npm run check` generates 1000 courses and fails on any unplayable one. Never change `SALT`
  after launch. Preview: `dist/plant-it-td.html?debug`, then `PIT.td.match.start(37); PIT.ui.show('match')`.
- **Add a screen:** `src/ui/screen_x.js` defining `PIT.ui.screens.x = { enter, exit?, update?, render? }`, add to the
  manifest, open with `PIT.ui.show('x', params)`.
- **Debug:** open `dist/plant-it-td.html?debug` and use `PIT.cheat.seeds(1000)`, `.water()`, `.grow()`,
  `.unlockAll()`, `.win()`, `.away(hours)`. `npm run dev` gives one script per file for readable stack traces.

## 6. Open questions (defaults already in code)
- Loadout 4 slots + 5th from stage 5, or bring everything? (code: 4 + 1)
- Offline cap 12 h or 24 h? (balance.json `garden.offlineCapSeconds`)
- Rain Barrel max before the stage 6 unlock (code guess: 4).
- Where the infinite difficulty curve walls the player, and what happens past it.

## 7. Definition of done
`npm run check` passes · `dist/plant-it-td.html` opens offline in Chrome, Firefox, Safari (desktop + phone) ·
no console errors · a new player can win stage 1 on their first try · save survives reload, export → import
into a fresh browser works · file size stays under ~1 MB.
