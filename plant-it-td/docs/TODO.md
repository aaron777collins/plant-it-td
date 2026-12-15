# Plant It Tower Defense! — complete TODO list to ship

> **⚠ This code is a playable prototype, not the final game.** Aaron's direction: rebuild it as a clean, modular codebase with a premium look. Read [docs/REBUILD.md](REBUILD.md) before anything else: it lists what to keep, what to rewrite, and the target architecture.

Everything the implementing AI must do to take the skeleton to a finished game live on GitHub Pages.
Work top to bottom; each phase ends in a playable build. Tick boxes as you go and keep this file current.

- **Start at:** [HANDOFF.md](HANDOFF.md) (index of every asset, sound, mockup and data file) and [REBUILD.md](REBUILD.md).
- **Write the game in:** `plant-it-ts/` (typed JS scaffold; rules in its `docs/ARCHITECTURE.md`, stubs in `docs/TODO-CODE.md`).
- **Audio integration:** `audio/README.md`, section "TODO(audio)" (nearby sounds, settings toggles, remaining UI sounds).
- **Read first:** [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) (rules + architecture), [DATA_SCHEMA.md](DATA_SCHEMA.md).
- **Numbers:** `design/balance.json` + design doc https://claude.ai/artifact/CMDstv8UBpCuB8EeSokYck
- **Art/text:** `assets/` (README lists every sprite id; `source/demo-map.html` shows terrain usage). **UI visual standard: the premium PNGs (`assets/premium-match.png`, `assets/premium-garden.png`, `assets/premium-before-after.png`) — the HTML mockups are way off; the PNGs win.**
- Legend: ✅ already done in the skeleton (verify, don't rebuild) · ☐ to do · **(Q)** needs an owner decision (default in brackets).

## Aaron's decisions (all folded in below; code has `// TODO(...)` markers that name the matching item)
| Decision | Where | Status |
|---|---|---|
| Idle garden is the long game; matches are short and earn Seeds | Phase 3 | ✅ |
| Boss is the **Mole** (not Mole King) | data/art | ✅ |
| Saves: browser by default + export/import (file + code) | Phase 7 | ✅ |
| Courses are **generated and infinite**, with terrain (water, sand, stone, rocks, bushes, decor) | Phase 2 | ✅ (bridges ☐) |
| **Multiple entrances + forked routes**, ramping up (1 entrance to course 5, 2 from 6, 3 from 15; alternate-entrance waves from 6, split waves from 10, forks from 8) | Phase 2 | ✅ generator/sim · ☐ UI |
| Particles are generated in code, never baked into art; attack visuals for every plant | Phase 5, ATTACKS.md | ✅ |
| **No magic, only real biology** (frost = menthol cold, sun = focused heat, Mortar tier 3 = seed shrapnel) | all text + visuals | ✅ code · ☐ audit |
| Speed up to **3x**; **music on by default** on every device | Phase 4/5 | ✅ |
| Offline earnings cap **24 h** (`garden.offlineCapSeconds`) | Phase 3 | ✅ |
| Thornling nerfed a little (damage 9) | balance.json | ✅ (data) |
| **Perfect wave restores 1 Heart** (up to the start); **warning chime** at 1 Heart (was a heartbeat) | Phase 1/5 | ✅ sim + event · ☐ sound/visual polish |
| Rain Barrel max 4 until course 6; the UI says "Unlocks at course 6" | Phase 3 | ✅ |
| Spore Puffer: poison per shot + short spore cloud (0.6 r, 1.5 s) | Phase 1 | ✅ |
| Garden Snail: plain armor (no shell hiding) | data/strings | ✅ |
| **3 upgrade tracks per tower** (Power / Reach / Special, paid in Water) so players specialise | Phase 3/4 | ✅ rules · ☐ real UI |
| Milestones every 5 courses from 6: next **pot skin / decoration** + next **blueprint** (garden building) | Phase 3 | ☐ |
| No custom domain, no PWA for now | Phase 9/10 | ✅ decided |
| **Rebuild modular with a premium look**: the current code is a reference prototype (REBUILD.md) | Phase 0 | ☐ |
| Priced buttons must update live when currency changes (bug found in prototype) | Phase 0 store | ✅ stop-gap · ☐ store |
| Match map: pan (middle/right drag, touch drag) and zoom (wheel, pinch) | Phase 0 renderer | ✅ prototype |

Definition of done for every item: works on desktop Chrome/Firefox/Safari and a phone, `npm run check` passes,
no console errors, no hard-coded balance numbers, all player text from strings.json.

---

## Phase 0: Repo and tooling
- ✅ Zero-dependency build: `node tools/build.mjs` → `dist/plant-it-td.html` (one file, offline).
- ✅ `npm run sync` (pull design + art), `npm run check` (self-test), `npm run sim` (bots), `npm run dev` (per-file scripts).
- ✅ GitHub Actions workflow `.github/workflows/pages.yml` (test → build → deploy). Not yet pushed anywhere.
- ☐ Create the GitHub repo (owner: Aaron's account, e.g. `plant-it-td`), push this folder, default branch `main`.
- ☐ Commit `assets/balance.json`, `assets/sprites.js`, `strings.json`, `palette.*` (synced copies) so CI can build without the shared folder.
- ☐ Add `LICENSE` **(Q: license? [all rights reserved])** and a short `CONTRIBUTING.md` pointing at this file.
- ☐ Add `npm run serve` (tiny `node:http` static server) for testing on a phone over LAN.
- ☐ Optional: add a size budget check to `build.mjs` (warn > 1 MB) and print the gzip size.

## Phase 0b: Modular rebuild with a premium look (Aaron) — details in [REBUILD.md](REBUILD.md)
- ✅ Module build scaffold: `plant-it-ts/` (ES modules + JSDoc types, esbuild → one offline HTML, tsc strict, eslint boundaries, vitest)
- ☐ Port data, generator, match sim, garden/progression, storage, particles, audio; keep `check` + `sim` green
- ✅ Reactive store (`core/store.js`) + reference priced button · ✅ actions (plant-it-ts `actions/actions.js` + boot wiring) · ☐ every priced control on the pattern in the new UI
- ☐ Design tokens from the art kits (`theme.css`, `match-ui-kit.css` `--pk-*`); no hard-coded colours
- ☐ UI components: Capsule, WaveRibbon, SeedPacketCard, TowerPanel, StatMeter, UpgradeButton, SegmentedControl, PlotTile, TrackButton, Modal, Toast
- ☐ Match screen rebuilt — **visual standard: `assets/premium-match.png`** (the HTML mockup `match-ui-mockup.html` + `match-ui-kit.css` are a way-off secondary structure reference; the PNG wins on any disagreement): HUD capsules, wave ribbon, packet dock, tower panel, dashed range + gold base ring
- ☐ Garden rebuilt — **visual standard: `assets/premium-garden.png`** (+ `assets/premium-before-after.png`; the HTML mockup `garden-ui-mockup.html` + `garden-ui-kit.css` `pk-g-` kit are a secondary structure reference — the PNG wins): ONE painted scene (STYLE_GUIDE.md: not a tiled lawn; tiles are for match maps only) with trees, stone patio, 150px beds with progress-ring tags, "Finish now" popover, ghost blueprint buildings, tower side panel with tracks, big Defend button. It must never read as a menu. (Aaron: `premium-garden.png` is the STARTING goal only — his final garden vision goes beyond it; hit the baseline, then iterate upward.)
- ✅ Renderer split into layers + camera kept (plant-it-ts `src/render/`: terrain/towers/enemies/projectiles/overlays + fx world layer, pre-rendered per-course background, fit/zoom/pan camera, 39 layer tests)
- ☐ Gesture rules kept (plant-it-ts `core/input.js` attachInput stub — pointer state machine)
- ☐ Press feedback everywhere: animation + sound + tweened counters
- ☐ Loading screen (sprout grows as sprites rasterize, "Tap anywhere to start" unlocks audio) + title — visual standard: `assets/title-screen.png` + `assets/loading-screen.png` (`title-screen.html` with `?title` is the secondary structure reference)
- ☐ Course biomes: per-biome grass recolour + decor DONE in the plant-it-ts renderer (spriteCache biome opts; terrain decor cells + 1-in-14 grass sprinkle from biomes.json) · ☐ ambient particles + backdrop tint still to wire (match screen) (preview `demo-biomes.png`)
- ☐ Playwright smoke test with desktop + phone screenshots
- ☐ Delete prototype UI/CSS as each new screen replaces it

## Phase 1: Core loop correctness (sim + data)
- ✅ Fixed-step loop, fast-forward via time scale, pause.
- ✅ Damage/armor rule, poison (ignores armor, stacks), slow, armor break, stun hooks.
- ✅ Enemy traits: flying (straight line), regen (slug), burrow (mole untargetable), boss flag.
- ✅ Tower tiers (2 upgrades) + tier-3 perks: multishot, slow 50%, poison 5 stacks, splash radius, execute, seed shrapnel (type `burn_patch`; drawn as pellets, never fire).
- ✅ Targeting modes first/last/strong/close; Mortar min range; melee (Snapjaw) instant hits.
- ✅ Wave flow: build phase → spawn → clear → bonus → 8 s countdown or Send early (+10%).
- ☐ Projectile `pierce` field is in data but unused: implement (projectile continues through N enemies).
- ✅ Spore Puffer: poison per shot **plus** `spore_cloud` effect (Aaron: "per shot, slight linger for aoe"): zone `m.clouds` (radius 0.6, 1.5 s, +1 poison stack/s to ground pests inside). Event `td:cloud` drives the visual.
- ✅ Garden Snail = plain armor (Aaron: hiding would be too easy to farm at high fps). strings.json fixed by the art thread.
- ✅ Perfect wave (no leaks) restores `economy.heartsPerPerfectWave` (1) Heart up to the start (`waves.js`, event `match:heartRestored`).
- ✅ `economy.lastHeartWarning`: `match:lastHeart {on}` when hearts hit 1 / leave 1 / match ends (`enemies.lastHeartCheck`).
- ✅ Frostmint `aura_pulse` (hits every pest in range) and Sunburst `charged_beam` (charge, then splash where the target stood) in `towers.update`.
- ☐ Selftest: Sunburst charge can miss a fast pest; aura pulse skips burrowed Moles; cloud never hits flyers.
- ☐ Aphid `swarm` trait: spawn in tight clumps (small random offset along path) so splash matters.
- ✅ Enemy separation: deterministic sideways offset per pest (±0.11 tiles, perpendicular to travel) in plant-it-ts `src/render/layers/enemies.js` (`lateralOffset`); the sim never sees it.
- ☐ Pause sim automatically when the tab is hidden during a match.
- ☐ Selftest cases for every perk and trait (one tiny deterministic scenario each).

## Phase 2: Procedural courses (infinite) — Aaron: "generate the courses dynamically, it's basically infinite"
- ✅ `src/gen/course.js`: course n → deterministic layout + waves + multipliers + name + theme, same for every player.
- ✅ Path: self-avoiding walk edge → edge, no touching runs, length shrinks slowly with n (floor 22).
- ✅ Terrain by theme: water, sand, stone (noise blobs); rocks/boulders, bushes/trees/stumps/logs (blocked); flowers,
     tall grass, mushrooms, pebbles, flowerbeds (buildable decor); lily pads; edge masks + inner-corner notches.
- ✅ Waves per the design spec (`balance.courses`): budget base + perWave, intro waves, seeded themes (no repeat),
     weighted pest picks with armor growth, pest cap, boss + adds on wave 10.
- ✅ Difficulty: softcapped curves for HP / Sunlight / Seeds (`courses.hpMult` etc.), course 1 at 0.7 HP,
     milestone unlocks on courses 1-6, Bloom course every 10th (×2 Seeds), biome cycles every course.
- ✅ Course select pages through courses around the player's frontier with mini-map previews.
- ✅ Selftest generates 1000 courses: valid path, ≥ 20 buildable tiles near the path, boss wave, deterministic.
- ☐ **Balance the infinite curve with the design thread** (`node tools/balance-sim.mjs 1-30`). Latest run: docs/balance-sim-latest.txt. Past course 10 the HP
     curve softcaps (1.07×/course) and Overgrowth/Compost keep the player growing forever.
- ☐ Difficulty smoothing: the seeded theme roll makes spikes (course 5 and 13 in the sim). Cap one pest type's share
     of a wave and/or re-roll a course whose threat score is far from the curve (keep it deterministic).
- ☐ Bridges: let the generator run the path across water (a stream crossing). Draw that path cell with
     `tile_bridge_h_<mask>` / `tile_bridge_v_<mask>` (mask = the cell's water neighbours, n,e,s,w order, same as water;
     see `/mnt/project-files/assets/source/demo-map.html`). Put the cell in `grid.bridges` so water masks treat it as water.
- ✅ **Multiple entrances + forks** (Aaron). `genRoutes` in course.js: extra entrances join the main path partway, forks
     leave and rejoin; `course.routes[]`, `course.entrances`; rules from `balance.courses.entrances` (design). Layouts are
     re-rolled until every entrance fits. Waves get `group.lane` (alternate-entrance waves from course 6, split waves from 10,
     boss always on the main road). `grid.routes`, `grid.routesFrom(lane)`, `grid.allPath`; pests alternate between forks.
- ☐ Forks appear on ~20% of courses ≥ 8 (design asked 35%): the 16×10 map is tight. Try a longer search or allow a fork
     that runs along the map edge.
- ☐ Entrance UI: before each wave, pulse the entrance(s) it will use (wave.lanes) and show it in the wave preview.
- ☐ Course-select preview: mark every entrance and the gate; show "2 entrances" / "fork" tags.
- ☐ Flyers from an extra entrance fly in a straight line to the gate. Check this reads well (maybe add a dotted flight line).
- ☐ Bloom course presentation (every 10th: ✅ ×2 Seeds and card label) — add a special look, bigger boss intro.
- ☐ **Milestone rewards** (`courses.milestoneRewards`): at courses 6, 10, 15, 20, 25, then every 5, the first clear grants
     the next cosmetic (pot skins `pot_skin:<id>`, then decorations) **and** the next blueprint. When blueprints run out:
     cosmetic + 3× that course's Seeds. Save in `state.unlocked.cosmetics[]` / `state.unlocked.blueprints[]`. Reward popup
     strings: `milestone.*`. Course-select shows a gift icon on milestone courses. (Stub: `progression.grantMilestone`.)
- ☐ Replays: `courses.replay.seedMult` (1.0 now) — apply if the design lowers replay Seeds.
- ☐ Per-theme grass/path variants when the art thread draws them (`tile_grass_<theme>` is already looked up).
- ☐ Course-select UX: jump to course N, "next unplayed", best stars summary, milestone icons.
- ☐ Seed salt is frozen (`SALT` in course.js). Never change it after launch (it would change every course).

## Phase 3: Idle garden (the long game)
- ✅ Plots (start 4, buy to 12 with Seeds), seed packets gated by course clears, repeat plant 2× cost / 1.5× time.
- ✅ Wall-clock growth, first mature plant unlocks its tower, mature plants make Water forever, Rain Barrel.
- ✅ Tower levels 1-10 for Water, cap 4 + 3 × mature plants of that species.
- ✅ Overgrowth: levels 11+ (uncapped) once 2 plants of the species are mature, ×1.04 damage each, Water cost 1333×1.3^(L−10).
- ✅ Compost: endless Seeds sink, +10% Water rate per level, cost 200×1.35^(k−1).
- ☐ Compost heap sprite + strings (currently a plain row in the Rain Barrel panel), Overgrowth visual on towers (leafier pot?).
- ✅ Rain Barrel max level 4 until `rainBarrel.unlockFullAt` (course_6) is cleared; the UI says "Unlocks at course 6"
     (`garden.barrelUnlocksAt` string ☐ add to strings.json if missing).
- ✅ **Research tracks** (`research[]`, 3 per tower): Power = `state.levels` (cap from plants, Overgrowth), Reach = range +5%/lvl,
     Special = one stat per tower (armorPierce, slowAmount, cloudRadius(+0.3 s), chargeSeconds, fireRate, splashRadius).
     `progression.trackLevel/trackCost/buyTrack/applyTracks`; levels in `state.tracks`. Garden shows minimal buttons.
- ☐ **Upgrade screen UI**: one card per tower, 3 columns (icons `icon_track_power`, `icon_track_reach`, `icon_track_<towerId>`),
     names + descriptions + science from strings.json `tracks`, level pips, cost, "capped by plants" hint, Overgrowth ∞.
- ☐ Balance bots should buy tracks too (balance-sim currently levels Power only).
- ☐ **Blueprint buildings** (garden): build with Seeds (`buildCostSeeds`), sprites `building_<id>`. Effects:
     beehive `growTimeMult` 0.85, drip_irrigation `waterRateMult` 1.15, worm_bin `compostCostMult` 0.9,
     cold_frame `extraPlots` +1, greenhouse `extraPlots` +2. Apply in garden.js (growSeconds, waterRate, compostNextCost,
     plot count). Show the science line. Owned buildings appear in the garden scene.
- ☐ **Pot skins**: `window.POT_SKINS` (sprites.js) recolours a tower's pot by replacing the default pot/rim colours in its
     SVG before rasterising (snippet in assets/README.md). Pick a skin per tower in the upgrade screen (previews
     `ui_skin_<id>`); save in `state.skins[towerId]`; `PIT.sprites` needs a variant key (`tower_x@skin`).
- ☐ **Decorations** (`deco_scarecrow`, `deco_birdbath`, `deco_trellis_arch`, `deco_sundial`): place on free garden tiles; cosmetic only.
- ✅ Watering can (1 Water per minute left), offline catch-up (first **24 h**, `garden.offlineCapSeconds`), withered state cleared on visit.
- ✅ Welcome-back summary on load.
- ☐ Plot stage art: map growth to `ui_plot_*` + `plot_<id>_0..3` exactly as the art README describes; add the tilled state.
- ☐ "New tower unlocked!" celebration when a plant matures (event `unlock:tower`), with the tower card.
- ☐ Watering-can confirm when the cost is large (> 10% of current Water).
- ☐ Uproot / replant flow (currently `garden.uproot` exists, no UI) **(Q: allowed? refund?)** [allowed, no refund].
- ☐ Garden layout as a drawn garden (plots on a soil bed) instead of cards; Rain Barrel as a building in the scene.
- ☐ Water counter animation and per-plant "+water" drips.
- ☐ Notifications are out of scope for a static page; show "ready in" times clearly instead.

## Phase 4: Match UI and controls
- ✅ HUD (hearts, sunlight, wave), tower tray with costs, placement ghost + range ring, tower panel (upgrade, sell, target).
- ✅ Keyboard: 1-5 towers, Space next wave, Esc cancel, F speed, P pause, U upgrade, S sell.
- ☐ Touch: tap-to-preview, tap-again-to-place; long-press a tower for its panel; pinch is not needed (map fits).
- ☐ Tower panel: position next to the selected tower without covering it; close on outside tap; show next-tier preview stats.
- ☐ Tray tooltip/info card (role, damage, hits air?, effect) from strings.towers.*.
- ☐ Wave preview: icons of the next wave's pests (flying/armored tags) before you send it.
- ✅ 1x/2x/3x speed (Aaron), cycles on the button / F key, choice remembered in settings.speedDefault. Check 3x stays smooth on a phone.
- ☐ Pause menu (resume, restart, settings, quit) instead of only the quit modal.
- ☐ Responsive layout check: 360×640 phone portrait (letterbox + bottom tray), landscape tablets, 4K desktop.
- ☐ Range rings for all towers while placing (toggle in settings: `settings.showRange` string exists).

## Phase 5: Juice, art integration, audio
- ☐ **Garden building ambients (Aaron): Beehive bees and Bird Feeder birds.** Each loop (visual + sound) must be switchable off (audio side ✅ in `sfx.js`: `ambient.set/proximity/forSprite`, `settings.ambient`, `settings.ambientMute`; ☐ wire it + Settings UI + visual toggle) in Settings (`settings.ambientBees`, `settings.ambientBirds`, default on) **and** positional: the buzz/chirps are only audible when the cursor (or last tap) is near that building, fading out with distance. The visual loop stays unless its setting is off. Apply the same rule to any future noisy building.
- ✅ Sprite cache (SVG → canvas), path autotiling, terrain masks/notches, decor variety, spawn burrow + garden gate tiles.
- ✅ Separate generated particle system `src/fx/particles.js` (Aaron: no particles baked into art). World layer (battlefield)
     + screen layer (`#fx` overlay for the garden/menus), data-driven presets, pooled, Reduce-motion aware.
- ✅ Attack visuals for every plant (muzzle, trail, impact, status, tower animation): see [ATTACKS.md](ATTACKS.md).
- ✅ Effects are data: `assets/particles.json` (art thread) is inlined as `PIT.PARTICLES`; `PIT.fx` interprets it the same way
     as `/assets/attack-demo.html`. Old code presets remain as fallbacks. Done: rings, sprite flashes (fx_explosion, fx_splat),
     CHOMP! text, screen shake, Seeds/Sunlight drop icon, 3 s spore cloud, rate-based trails, fx_target telegraph, mortar arc
     (arcHeight/spin/shadow), Snapjaw bite frame, fx_frozen / fx_poisoned overlays + tints, hit flash, 65.5 px tiles (no seams).
- ✅ Frostmint `aura_pulse` (every pest in range) and Sunburst `charged_beam` (0.5 s charge, lands where the target stood) in the sim,
     matching the art. `proj_sunray` is unused now.
- ✅ Ambient: Frostmint cold mist flakes, Spore Puffer spores, dew drips on grown plants (`plant_grown_dew`), Rain Barrel drips/rain.
- ☐ **No-magic audit** (Aaron): read every string, tooltip, effect and sound name; anything that reads as magic (sparkle, glow,
     fire, spell) becomes biology (dew, heat shimmer, menthol, seed shrapnel). `towers.<id>.science` lines are in strings.json; show them
     in the tower info card and upgrade screen.
- ☐ Tier-3 look on towers (leafier pot, no magic glow), armor-crack overlay after Snapjaw, execute flash. (Mortar shadow ✅.)
- ☐ Sunburst: tilt the flower head toward the target during the charge (art `how` text); the shimmer + hotspot are ✅.
- ☐ Particle perf pass on a phone (cap is 600; drop trails first when frame time > 20 ms).
- ✅ Procedural SFX placeholder; the sound thread owns `src/audio/sfx.js` (synced from `/mnt/project-files/audio/`).
- ☐ Enemy walk animation (bob/squash) and a burrow mound sprite for the Mole (hit flash, death bits, slow tint and poison
     bubbles are ✅ particles).
- ✅ Leak feedback: `pest_reach_end` particles + shake (reducedMotion aware).
- ✅ Last-heart warning: hearts pill pulses (CSS `.last-heart`), toast `hud.lastHeart`.
- ✅ Last-heart sound: a high two-tone warning chime on `match:lastHeart {on:true}`. It repeats every 4 s, a bit softer, until `{on:false}` or `match:end` (Aaron changed it from a heartbeat; sound thread).
- ☐ Red edge vignette while on the last heart (respect reducedMotion). Also a "+♥" pop on the hearts pill for `match:heartRestored` (✅ floating text).
- ☐ Wave banners: "Pests incoming!", "A Mole is digging this way!" (strings.hud).
- ☐ Title screen: port `/mnt/project-files/assets/title-screen.html` (logo, tagline, animated scene).
- ☐ Results: star pop-in, seed count-up, unlock callouts, "Next patch" goes to course n+1 (✅ wired).
- ✅ Music: small generative loop, `PIT.sfx.music` (sound thread). Separate volume slider ✅. Music is ON by default on every device, mobile included (Aaron); it starts on the first tap (browser autoplay rule).
- ✅ Tune SFX recipes; sounds for plant, mature, unlock, button, boss arrival (sound thread, synced from audio/sfx.js).
- ☐ Results screen: `PIT.sfx.play('star', {n})` on each star pop-in and `play('tick', {n})` during the Seeds count-up (with the TODO(ui) animation). Panel open/close and Send early sounds are ✅ wired.

## Phase 6: Onboarding and progression feel
- ☐ First-run tutorial from `strings.tutorial`: plant Frostmint → Defend! → place a Thornling → Start → results → back to garden.
- ☐ Contextual tips from `strings.tips` on the results screen after a loss.
- ☐ Make sure course 1 is winnable on the first try with Thornling only (sim bot `thornling_only` at level 1 must win course 1).
- ☐ Pest codex (unlocked when first seen): name, description, tag, best counter.
- ☐ Stats screen (matches, wins, kills, seeds earned, furthest course).
- ✅ Old Endless mode removed (design: infinite courses replace it).

## Phase 7: Saves (Aaron: saves in the browser, plus export/import to transfer)
- ✅ Autosave to localStorage (10 s, tab hide, page hide, after actions), versioned with migrations.
- ✅ Settings: Download save file, Copy save code, Load save file, Paste save code; import validates, summarizes, confirms.
- ✅ Corrupt save is kept under `plant-it-td.save.corrupt` instead of being lost.
- ☐ Add strings for the save UI (currently English fallbacks in `screen_settings.js`).
- ☐ Save code checksum (detect truncated paste with a clear message).
- ☐ Handle localStorage unavailable (private mode / quota): show a banner "progress won't be saved, use Export".
- ☐ Multi-tab guard: warn if the game is open in two tabs (BroadcastChannel) so saves don't overwrite each other.
- ☐ Clock-skew guard: if `now < lastSeen` (clock moved back) don't grant negative/huge offline time.
- ☐ Migration test fixtures: keep one save JSON per released save version under `tools/fixtures/` and test migrate().

## Phase 8: Quality
- ☐ Accessibility: buttons have labels/aria, focus outlines, colorblind-safe range/HP colors, text ≥ 14px, reduced motion.
- ☐ Performance: 60 fps on a mid phone at course 30 wave 10 at 2x; pool projectiles/particles if needed; cap DPR at 2 (✅).
- ☐ Replace the CSS `filter` slow tint (slow on Safari) with a tinted overlay sprite.
- ☐ Browser test pass: Chrome, Firefox, Safari (macOS + iOS), Android Chrome; file:// and https://.
- ☐ Error boundary: catch exceptions in the loop, show a "Something broke, your garden is saved" panel with Export.
- ☐ Extend `npm run check` to load the built HTML in headless Chrome when available (smoke: boot, start course 1, no errors).

## Phase 9: GitHub Pages launch
- ✅ Workflow `.github/workflows/pages.yml`: runs selftest, builds, publishes `index.html` (+ `plant-it-td.html` download).
- ☐ Repo Settings → Pages → Source: **GitHub Actions**. Push to `main`, confirm the deploy job is green.
- ☐ Open `https://<user>.github.io/<repo>/` on desktop and phone; play course 1; export and import a save across devices.
- ☐ Page metadata: `<meta name="description">`, Open Graph title/image (inline data-URI image or a separate `og.png`
     in `_site/` — the only allowed extra file, the game itself stays single-file), favicon from `favicon` sprite.
- ✅ Decided: no custom domain (Aaron). Default `github.io` URL.
- ☐ Version stamp: show `vX.Y.Z` + build date on the title screen (✅ version shown); bump `build.manifest.json` version per release.
- ☐ Release notes in `CHANGELOG.md`; tag releases (`v1.0.0`) so players can find old builds.
- ☐ Note: localStorage is per-origin. Moving from file:// or another host to Pages means players must Export/Import once (say so in the README).

## Phase 10: After launch (nice to have)
- ✅ Decided: no PWA for now (Aaron). Revisit later.
- ☐ Daily challenge course (seed = date) with modifiers.
- ☐ More towers (design doc: piercing sniper, support tree) and pests.
- (moved) Cosmetic pots/skins are now milestone rewards: see Phase 3.
