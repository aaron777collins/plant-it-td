# Session progress log (AI working notes)

Running log of what has been done and what is left, so work survives context compactions.
Keep this file updated at the end of every work session / before compaction. Update BEFORE committing.

## Repo and deploy status

- GitHub repo: https://github.com/aaron777collins/plant-it-td (public, branch `main`, created 2026-12-14).
- GitHub Pages: enabled with source = GitHub Actions (`gh api repos/aaron777collins/plant-it-td/pages -X POST -f build_type=workflow`).
  Workflow: `.github/workflows/pages.yml` (npm ci + sync + check in plant-it-ts, then publish dist HTML as index.html).
- Live site: https://www.aaroncollins.info/plant-it-td/ (the github.io URL redirects there; account has the custom domain).
  First deploy verified green (run 49452073164), site returns the game HTML.
- Every push to main redeploys. Keep `npm run check` green before pushing (CI runs it).
- Local: `C:\Users\Aaron\repos\Plant It` is the git root. `plant-it-ts/` is the game. `plant-it-td/` the frozen prototype (read-only reference).

## Commits so far

1. `e804c5a` Initial import (whole project: design, assets, audio, prototype, ts scaffold).
2. `ab21d37` data: normalise balance.json in GameData + validate cross-references + tests.
   NOTE: this commit passed tests+build locally but FAILED CI typecheck (4 pre-existing strict errors in
   tests/pure.test.js) — I had run `npm test`, not `npm run check`. Lesson applied: always `npm run check`.
3. `f38bbea` docs: session progress log (inherited the CI red).
4. `3e9775b` sim/gen: course generator (rules/routes/terrain+bridges/waves/naming) + typed courses block
   (CoursesDef/WaveTheme/BuildingBlueprint/PestEntry/RampSpec) + tests/gen.test.js (7 tests, 300-course sweep)
   + the pure.test.js strict fixes. CI green; site redeployed (run 49456949598).

## Done

- Read all design docs (HANDOFF, REBUILD, TODO, IMPLEMENTATION_GUIDE, DATA_SCHEMA, STYLE_GUIDE, audio README, assets README).
- Verified baseline: `npm run check` green (20 tests), build 903.8 KB.
- Repo created, Pages enabled, CI deploy verified green.
- **Data layer** (commit ab21d37): `src/data/gameData.js` now normalises balance.json (port of prototype
  `src/data/balance.js`): tower projectile null for speed 0 + splashRadius hoisted + attack/chargeSeconds/minRange/
  unlockedBy defaults; enemy traits normalised to objects + flying/isBoss derived; plants unlockReq stage_->course_,
  waterPerSecond fallback; DEFAULTS for routes/procedural. `validate()` extended (cross-references, ascending costs,
  pestPool/introWaves/boss enemies, starter tower, courses section). `traitOf(def, type)` helper exported.
  `src/types/balance.js`: EnemyTrait typedef, EnemyDef/TowerDef/ProceduralDef/RouteRulesDef updated.
  `src/app/boot.js`: `traits.includes('boss')` -> `.isBoss`. Tests: +5 in tests/pure.test.js (25 total green).
- `src/core/math.js`: added `at(a, i)` helper (index access for known-good indices under noUncheckedIndexedAccess).
- `src/types/world.js`: TerrainKind extended with `'bush'`; WaveSpawn gained optional `lane`.

## Done (cont.): sim/gen — course generator (commit `3e9775b`, CI green)

- `src/types/balance.js`: NEW typedefs CoursesDef (fully typed courses block: wavesPerCourse, bossWave, boss,
  hpMult/sunlightMult/seedMult {growth, softcapCourse, growthAfter}, hpWaveGrowth, waveBudget, bossWaveAddsShare,
  maxPestsPerWave, maxTypeShareOfBudget, spawnGroupGapSeconds, threatMult, spawnWindowSeconds, typesPerWave,
  pestPool: PestEntry[], introWaves, themes: WaveTheme[], noSameThemeTwiceInARow, armorWeightGrowthPerCourse,
  biomes, milestones, bloomCourseEvery, bloomSeedMult, entrances: RouteRulesDef, milestoneRewards w/ BuildingBlueprint[])
  + WaveTheme, BuildingBlueprint, PestEntry, RampSpec typedefs. Balance.courses is now CoursesDef (was loose any).
- `src/sim/gen/rules.js`: courseRules(data, n) (NO rng — deterministic by n), routeRules (courses.entrances wins
  over data.routes), curve() softcap formula (verified identical to prototype), THEME_TERRAIN densities, isMilestoneCourse.
- `src/sim/gen/routes.js`: genPath (self-avoiding walk, straightBias, 200 attempts or throw), link (weighted
  Dijkstra), clean, genExtraRoutes (entrances join 30-75% along main; forks rejoin >=5 later; junctions >=3 apart),
  buildRoutes (entrance x fork combos), generateRoutes -> RouteLayout {entrances (Tile per index), bed, routes, pathCells}.
- `src/sim/gen/terrain.js`: generateTerrain -> {cells, decor}: path marking, value-noise water/sand/stone quantile
  blobs, rock/bush/flowers scatter with DECOR sprite ids, BRIDGES on path cells whose water noise exceeds threshold
  (the prototype's TODO(bridges) implemented). BUILDABLE = {grass, decor, sand, stone}. countBuildableNear (reach 2.5,
  corner-corner like the prototype's buildableNearPath — NOTE: prototype's SCORING fn excluded stone; ours includes it).
- `src/sim/gen/waves.js`: generateWaves (budget -> theme-weighted picks without replacement, intro waves 1-2 fixed
  pool, boss wave 10 = mole + 45% budget, share/cap/lanes, gap = spawnWindow/count, group gaps 2-6s) + assignLanes
  (split from course 10: all entrances, count x splitBudgetMult 0.8, bosses lane 0; alt-entrance from 6). Wave index
  0-based; per-wave hpWaveMult NOT stored — enemies.js must apply `+(hpWaveGrowth ** index).toFixed(4)` at spawn.
- `src/sim/gen/naming.js`: courseName — biome name + loop number past first cycle (`Backyard Meadow 2` at n=8).
- `src/sim/gen/course.js`: generateCourse = rules -> best-of-20 {routes+terrain, score = (buildable>=min?10:0)+entrances,
  break at 10+entrances} -> waves -> Course {n, id, name, theme, width, height, terrain, decor, entrances, bed,
  routes, waves, mult{hp,sunlight,seeds}}. createCourseCache (bounded, evicts oldest).
- `tests/gen.test.js` (7 tests, all green): 300-course sweep (playable, boss wave last, entrance counts 1/2/3 by band,
  routes 1 for n<=5, route structure = entrance->bed adjacent/no-revisit, wave shape/lanes/caps/bonus, grid rects),
  determinism + cache memo/eviction, difficulty curve + softcap, bloom seeds x2 (courses 10/20), naming cycle,
  forks + alt/split lanes at n=12/30, bad course numbers throw.
- Measured over 300 courses: path 28..38 tiles (design range), min buildable near path 59 (bar 20, generator bar 30),
  forks on 70/293 (~24%) courses >= 8 — design wants 35% (open TODO item from the prototype, unchanged).
- Full `npm run check` green: typecheck + lint + 32 tests + build 906.6 KB.

## In progress: NOTHING — sim/gen is complete and committed. Next up: sim/td.

## Then (order matters; each step: implement + tests + check + commit + push)

1. **sim/td** (port plant-it-td/src/td/*): grid.js (geometry from Course routes: O(log n) pointAt via binary
   search on cumulative distances, flyPointAt straight line, buildable from terrain cells + BUILDABLE, occupancy,
   routesFrom(lane)); effects.js (damage with armor/minDamageFraction/armorPierce, applyEffect slow/poison
   (stacks, maxStacks, ignoresArmor)/armor_break/stun, status ticking, speedMult); enemies.js (spawn HP =
   def.hp * course.mult.hp * round(hpWaveGrowth^index,4) [bosses skip wave growth], route pick via routeTurn +
   routesFrom, update: regen/burrow traits, movement with slow mult, leak -> hearts + td:leak + lastHeartCheck,
   dead compaction); projectiles.js (fire/impact/update: homing vs arc, splash, pierce field IS in data but
   unused in prototype — TODO.md says implement it: projectile continues through N enemies; spore_cloud pushes
   cloud + td:cloud; execute perk; burn_patch -> patches zones); towers.js (place/upgrade/sell with economy
   helpers + Result reasons 'loadout'|'tile'|'sunlight'|'max'; update per attack kind: projectile/aura_pulse/
   charged_beam; statsFor with tiers cumulative damageMult + tier3Perk handling multishot/slow/poison_max_
   stacks/splash_radius); waves.js update (spawn schedule per group delay/gap, clear -> bonus * sunlightMult *
   early mult, perfect wave heals heartsPerPerfectWave cap startHearts + match:heartRestored, between timer
   nextWaveDelay, end after last wave -> won); match.js (createMatch from ctx+course+save: sunlight =
   round(startSunlight * course.mult.sunlight), hearts startHearts, loadout from save filtered unlocked +
   loadoutSlots (incl. loadout_slot_5 flag), rng seeded from course seed + attempt count; stepMatch order:
   waves -> enemies -> towers -> projectiles -> clouds/patches -> status -> end check; lastHeart on/off;
   match:end payload). ALSO: types/world.js MatchState needs fields (heartsStart, wavesCleared, calledEarly,
   wave runtime {t, groups:[{spawned,next}], leaks, early}, patches, kills, lastHeart, result) — extend the
   typedef FIRST (architecture rule). Enemy typedef needs alive?, dir, lastHitT, untargetable/burrowed, lane.
   economy.seedsFor: port prototype seedsFor incl. milestone bonusSeeds (see progression). Tests: headless match
   course 1..30 finishes; damage/armor/poison rules; perfect-wave heal; last-heart events; spore cloud; thornling
   only wins course 1. Port `describe.todo` entries from tests/pure.test.js.
2. **sim/garden** (port plant-it-td/src/garden/*): garden.js (packet cost/grow with repeat mults + beehive
   growTimeMult via buildings.buildingMult; plant/rush/rushCost water per minute; buyPlot with plotCosts +
   extraPlots sum; barrel level/costs/max (maxLevelBeforeUnlock until course_6 cleared — save.courses['course_6']
   .stars); compost (infinite.compost cost growth, waterRateMult); waterRate = (barrelRate + mature non-withered
   plants waterPerSecond) * compostMult * buildingMult('waterRateMult'); tickGrowth matures plots + returns
   matured indices). progression.js (trackLevel done; trackCost via costs[L-2] for power with levelCap from
   mature plants + Overgrowth past levelCapMax (infinite.overgrowth: fromLevel 11, costBase 1333 * 1.3^(L-10));
   buyTrack; towerBaseStats = deepClone tower def * damageMultFromLevel + applyTracks (rangeMult, armorPierce,
   slowAmount cap 0.9, cloudRadius +0.3s/level, chargeSeconds min 0.1, fireRate, splashRadius); recordMatch
   (stars via economy.starsFor, seeds via seedsFor, best stars/wave, first clear -> milestones.grantMilestone +
   course unlock flags from courses.milestones, stats). buildings.js (buildingMult/Sum over save.buildings from
   courses.milestoneRewards.blueprints; build costs buildCostSeeds). milestones.js (isMilestone via
   milestoneRewards.courses/thenEvery; grantMilestone: next cosmetic + blueprint by index, else bonusSeeds =
   2x a 3-star 10-wave seedReward of that course). offline.js TODO: plants matured while away count from
   maturity time (prototype selftest case). Tests: port selftest garden/infinite/rewards sections (plant costs,
   2x repeat, level cap 4+3x, overgrowth unlock at 2 mature, compost +10%, barrel cap, offline 24h cap math,
   seed reward examples: course 1 3-star = 65, loss wave 5 = 32; star thresholds 20/15).
3. **actions + app boot**: createActions (read store -> sim fn -> commit + emit + persist debounced; ui:deny on
   fail); offline earnings on boot + welcome-back; autosave (10s/visibilitychange); match actions drive a live
   Match instance held outside the store (app/state.js MatchHud published per frame).
4. **render + UI + fx + audio wiring** (the big remainder): spriteCache, renderer layers, particles port,
   input gestures, UI components (copy priceButton.js pattern), screens from the mockups (match-ui-mockup.html,
   garden-ui-mockup.html, title-screen.html), STYLE_GUIDE motion specs. Then the built game is playable end to
   end and dist/plant-it-td.html replaces the stub-stop build.

## Pitfalls / conventions learned

- Tile objects use `{tx, ty}` (NOT x/y) — routes/entrances/bed. Terrain grids are `[y][x]` arrays of TerrainKind.
- vitest does NOT typecheck; `npm run check` (typecheck first) is the gate. Run it after every edit batch.
- JSON-imported blocks infer `number[][]`/`string[][]`, not tuples: casting to `[number, number][]` needs a
  double cast through `/** @type {any} */`. noUncheckedIndexedAccess also bites tuple-array indexing (`BIOMES[0]`).
- Standalone arrow helpers (`const f = (p) => ...`) need JSDoc `@param` even when the call site is typed
  (TS7006); callbacks on `any`-typed receivers also need param annotations.
- `data.enemy(id)` THROWS on unknown ids (mustGet) — validate() guarantees balance.json references resolve, so
  generator code can call it without undefined checks.
- The `write` tool truncates very long files (~>10KB?) — write big files in two chunks (write then edit-append)
  or build with several edits. It fails with "JSON Parse error: Unterminated string".
- `noUncheckedIndexedAccess` is ON: every array index read is T|undefined. Use `at()` from core/math for
  known-good indices, or local cast helpers (row(y)). Comparisons (`x !== 'grass'`) are fine without casts.
- tsconfig: strict, noUnusedLocals ON (unused params OFF). eslint enforces layer boundaries (sim cannot import
  ui/render/audio/fx/app; ui cannot import sim).
- Tests: vitest, tests/*.test.js. Fixtures: `import balance from '../vendor/balance.json'` + createGameData.
- balance.json has NO `procedural` block — defaults come from gameData DEFAULTS (straightBias 0.6,
  minBuildableNearPath 30, route ramps). courses.entrances holds the design's entrance/split/fork rules.
- Enemy traits in balance.json mix strings and objects; GameData normalises to objects. isBoss/flying derived.
- Tower splashRadius lives on projectile OR tower; normalisation hoists it to tower and nulls speed-0 projectiles.
- Wave HP growth: apply `+(hpWaveGrowth ** index).toFixed(4)` at spawn (prototype rounded it per wave).
- Prototype reference code is at ../plant-it-td/src (td/, gen/course.js, garden/, core/storage.js) — port, don't
  copy blindly: ts architecture uses Result types, pure functions, injected GameData, typed events.
- Commands (in plant-it-ts): `npm run check` (typecheck+lint+test+build), `npm run typecheck`, `npm test`,
  `npm run todos` (regenerates docs/TODO-CODE.md from todo() stubs — run after implementing stubs and tick items
  in ../plant-it-td/docs/TODO.md too).
- Do not edit design/balance.json or assets/ (owned by design/art threads); change via vendor sync if needed.
- Aaron's bar: premium feel, no magic (biology only), no hard-coded numbers, all text via t()/strings.json,
  one offline HTML file, saves never break (version + migrations).