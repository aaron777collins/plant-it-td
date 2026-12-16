# Session progress log (AI working notes)

> **⚠ UI STANDARD (Aaron, 2026-12-15):** the goal is the premium PNG mockups — `assets/premium-match.png`,
> `assets/premium-garden.png`, `assets/premium-before-after.png`, `title-screen.png`, `loading-screen.png`.
> Plans that targeted the HTML mockups were **way off**; the HTML is a secondary structure/token reference and
> the PNGs win any disagreement. **Aaron's nuance:** the PNGs are the goal to START from — the garden's final
> vision goes beyond `premium-garden.png` (still crude in his eyes). Match the baseline, then iterate upward.
> See the UI-phase item under "Then".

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
5. `9a48dfa` sim/td: full match sim (grid/targeting/effects/enemies/projectiles/towers/waves/match) + progression
   towerBaseStats/loadoutSlots/damageMultFromLevel/applyTracks + economy.seedsFor resolved + tests/td.test.js
   (15 tests: courses 1..30 headless finish, determinism, rules) + types/world.js rewrite. 47 tests green.
6. `815ea58` sim/garden: idle garden rules (garden/buildings/milestones/progression-REST/offline) + tests/
   garden.test.js (26 tests porting the prototype selftest garden/rewards/research sections). 73 tests green.
7. `9f6386d` actions+boot: full action layer + composition-root wiring (offline gains, growth tick, autosave,
   visibility flush) + tests/actions.test.js (12). 85 tests green; build 935.8 KB.
8. `de113a4` fx+spriteCache: particle system port + sprite raster cache + boot wiring (#fx canvas, tickMatch
   hook) + content types. 113 tests green.
9. `8f3c6b1` render layers: terrain/towers/enemies/projectiles/overlays + render/interp.js + View.biomes +
   tests/render-*.test.js (39). 152 tests green; build 956.1 KB.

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

## Done (cont.): sim/td — the full match sim (commit pending hash, CI green, 47 tests)

- `src/types/world.js` REWRITTEN: Tower {pos, tier, mode, stats, cooldown, charging, aim, kills, spent, tx, ty};
  TowerStats (full combat snapshot); StatusEffect {type, amount, timeLeft, towerUid?}; Enemy (untargetable,
  burrowClock, lastHitT, reward, isBoss, route, dist, progress); Projectile (arc, z, pierceLeft, hitUids);
  Cloud/Patch; WaveGroupRuntime {enemy,count,gap,delay,lane,spawned,next}; WaveRuntime {index,t,groups,leaks,
  early,spawnedAll}; MatchPhase 'build'|'spawning'|'clearing'|'between'|'won'|'lost'|'over'; MatchResult;
  MatchState (courseN…result, nextUid, routeTurn, lastHeart, calledEarly). `src/types/save.js`: Plot.withered?,
  unlocked.flags. `src/core/storage.js` freshSave matches. `src/types/events.js`: +garden:build, +milestone,
  ui:deny reasons += 'max'|'invalid'. `src/types/balance.js`: ProjectileDef.arc/pierce docs; TowerDef.tier3Perk
  now {type, amount?, duration?, bossImmune?} (data uses duration on slow/burn_patch, bossImmune on execute).
- `src/sim/td/targeting.js`: pickTarget/pickTargets (progress-based first/last — comparable across forked route
  lengths; strong=hp; close=dist), canTarget (alive, !untargetable, air/ground, range + minRange blind spot),
  inRadius (alive+surfaced, air/ground flags). pure.test.js targeting case updated to progress semantics.
- `src/sim/td/grid.js`: RouteGeometry {entrance, points, cum, length, flyLength, spawn}; createGrid(course) with
  O(log n) pointAt binary search, flyPointAt (straight entrance->bed), buildable (terrain BUILDABLE + occupancy),
  setOccupied, routesFrom(lane) (forks alternate via state.routeTurn % rs.length at spawn).
- `src/sim/td/effects.js`: armorOf (armor_break), damage (armor - armorPierce, floor minDamageFraction, ignoresArmor
  for poison, td:hit + td:kill via killEnemy), applyEffect (slow strongest-wins, poison stacks->replace closest to
  expiry, armor_break strongest-wins, stun immune for boss/stun_immune, spore_cloud = no-op here), tickStatus
  (poison dmg capped at stack timeLeft), updateStatus, speedMult (stun 0, slow 1-amount).
- `src/sim/td/enemies.js`: spawnEnemy (HP = def.hp * course.mult.hp * +(hpWaveGrowth^waveIndex).toFixed(4); bosses
  skip growth; reward = def.reward * course.mult.sunlight; td:spawn), place (pos/dir/progress), killEnemy (reward,
  kill credit, idempotent), leakEnemy (hearts -= def.leak, wave.leaks++, td:leak, lastHeartCheck), lastHeartCheck
  (economy.lastHeartWarning -> match:lastHeart {on}), updateEnemies (regen/burrow traits, speed x speedMult, leak at
  progress>=1, dead compaction >64), aliveCount.
- `src/sim/td/projectiles.js`: fireProjectile (homing targetUid or arc targetUid -1; flight = dist/speed), impactAt
  (splash via inRadius with tower targets; else pierce: target first + nearest within PIERCE_RADIUS 0.45 up to
  pierceLeft, hitUids no-double-dip; execute perk kill; burn_patch -> patches; spore_cloud -> clouds + td:cloud;
  td:impact unless quiet), updateProjectiles (arc lobs to locked point with z=sin; homing chases; arrivals resolve;
  splash/pierce shots explode even if target died; compaction >128).
- `src/sim/td/towers.js`: statsFor (base x cumulative tier damageMult/rangeAdd/fireRateMult + tier3Perk: multishot/
  slow(+slowBonus)/poison_max_stacks/splash_radius(+splashBonus)/execute/burn_patch; poison maxStacks resolved into
  effects once), canPlace/placeTower/upgradeTower/sellTower (Result reasons 'loadout'|'tile'|'sunlight'|'max';
  td:place/upgrade/sell; sell frees tile; refunds floor(spent x sellRefund)), setTargetMode, updateTowers (charging
  ticks + lands at locked point; aura_pulse -> fireAura quiet hits; charged_beam one charge at a time; cooldown=0
  stays ready with no targets; td:shoot), fireAura.
- `src/sim/td/waves.js`: waveAt/waveTotal, startWave (groups from Wave.spawns with delay/gap/lane, early flag from
  calledEarly, match:wave), callEarly (build = plain start; between = +callEarlyBonus on that wave's bonus),
  updateWaves (while-loop spawn schedule; clearing -> clearWave: perfect wave (leaks 0) heals heartsPerPerfectWave
  capped at heartsStart + match:heartRestored + lastHeartCheck; bonus = wave.bonus x course.mult.sunlight x early
  mult; wavesCleared; between timer nextWaveDelay; last wave -> 'won').
- `src/sim/td/match.js`: createMatch (towerStats via progression.towerBaseStats for every unlocked tower; sunlight
  = round(startSunlight x course.mult.sunlight); hearts startHearts; loadout filtered unlocked, slice loadoutSlots;
  match:start), startNextWave (-> callEarly), quitMatch (loss with waves cleared), stepMatch (order: waves ->
  towers -> projectiles -> updateStatus -> enemies -> zones(clouds/patches) -> hearts<=0 'lost' -> lastHeart off on
  end -> finishMatch; phase 'over' = no-op), updateZones (patch dps x dt ground-only; cloud tickEvery applies
  stacks poison ground-only), finishMatch (stars economy.starsFor, seeds economy.seedsFor x course.mult.seeds,
  MatchResult on state, match:end {courseN, won, stars, seeds, wavesCleared}; persistence is the app layer via
  progression.recordMatch).
- `src/sim/garden/progression.js` PARTIAL (unblocks td): trackLevel (power default 1, tracks 0), loadoutSlots
  (economy.loadoutSlots + loadout_slot_5 flag), damageMultFromLevel (linear to 10 then x1.04/level overgrowth),
  applyTracks (rangeMult/armorPierce/slowAmount cap 0.9/cloudRadius +0.3s/level/chargeSeconds min 0.1/fireRate/
  splashRadius; skips power), towerBaseStats -> TowerStats snapshot (structuredClone of projectile/effects).
  STILL TODO: trackCost, buyTrack, recordMatch.
- `src/sim/td/economy.js` seedsFor TODO resolved: (base 20 + perWave 3 x waves + perStar 5 x stars) x course
  seedMult; stageMult 1.2 intentionally unused (prototype multiplied by course seedMult which includes bloom);
  milestone bonusSeeds lives in recordMatch. Pinned: course 1 3-star = 65, loss wave 5 = 32.
- `tests/td.test.js` (15 tests): courses 1..30 headless finish (spread tower placement along path samples);
  course 1 win + determinism fingerprint (two identical runs); loss pays seeds; quit pays; armor/min-fraction/
  armorPierce/poison-bypass; poison stack replacement; slow strongest-wins; stun boss-immune; pierce multi-hit;
  spore cloud creation + event + impact poison; perfect-wave heal + bonus x mult + early bonus; lastHeart event;
  seedsFor 65/32/130; place/upgrade/sell + tile occupancy + loadout denial.
- FINDING (test scenario, not sim): clustered towers at the entrance let fliers/boss through — setupMatch now
  places towers on the buildable tile nearest evenly-sampled path cells. Mole boss leaks 10 hearts (def.leak) and
  burrows (untargetable) — a level-1-tower test run wins course 1 but not 3-star; proving 3-star feasibility is the
  balance-bot todo. Loadout is capped at 4 slots (5 with flag) — tests can't place all 6 tower kinds at once.
- Full `npm run check` green: typecheck + lint + 47 tests + build 906.7 KB. TODO-CODE.md regenerated (88 items).

## Done (cont.): sim/garden — the idle meta (commit `815ea58`, 73 tests)

- `sim/garden/garden.js`: packet() (2x seeds / 1.5x grow per repeat planting, beehive growTimeMult), packetUnlocked
  (unlockReq = course cleared), plant(), growthProgress/secondsLeft/stageName (tilled/seedling/sprout/budding/ready/
  mature/withered), tickGrowth (wall clock; returns matured indices; idempotent), barrelRate/MaxLevel/NextCost/
  upgradeBarrel (cap 4 until course_6 cleared or rain_barrel_max_6 flag; costs[L-1], Water), compostMult/
  NextCost/buyCompost (Worm Bin discount), waterRate = (barrel + mature non-withered plants) x compost x Drip,
  nextPlotCost/buyPlot (extraPlots sum extends; past maxPlots = last listed cost, prototype GUESS TODO(design)),
  rush/rushCost (1 Water per remaining minute; sets plantedAt so the next tickGrowth matures — actions ticks right
  after committing), unlocksTowerFor.
- `sim/garden/buildings.js`: buildingMult/Sum over save.buildings (milestoneRewards blueprints), build() with
  invalid/locked/max/seeds results.
- `sim/garden/milestones.js`: isMilestone (listed courses then every 5), milestoneIndex, grantMilestone (next
  cosmetic + blueprint by index; blueprints exhausted -> bonusSeeds = 2x a 3-star 10-wave seedReward of that course;
  the prototype computed this but never PAID it — design says 3x, so recordMatch pays it into the wallet).
- `sim/garden/progression.js` (REST from the td commit): trackLevel (Power = save.levels, starts 1; Reach/Special =
  save.tracks, start 0), maturePlantsFor, levelCap (base 4 + 3/mature, max 10; Overgrowth = Infinity past the cap
  once cap can reach fromLevel-1 with requiresPlants mature), trackCost (power costs[L-2]; overgrowth
  costBase x costGrowth^(L-(fromLevel-1))), buyTrack, loadoutSlots (+loadout_slot_5 flag), damageMultFromLevel
  (linear 0.08/level to L10, then x1.04 per Overgrowth level), applyTracks (skips the power stat 'damageMult';
  rangeMult/armorPierce/slowAmount/cloudRadius/chargeSeconds/fireRate/splashRadius), towerBaseStats (fresh snapshot
  for match start), recordMatch (pays Seeds, best stars/wave, course milestone flags from courses.milestones,
  first-clear = won && rec.stars === 0 -> grantMilestone; bonusSeeds PAID — design fix).
- `sim/garden/offline.js`: offlineEarnings (simple rate x cap; the welcome-back headline number) + offlineGains
  (full: per-plot water from max(savedAt, maturity moment), plots past grow time wither when away > cap (cosmetic;
  a garden visit clears it), growth matures, and it CREDITS floored Water into the wallet itself so actions only
  commits the returned save — no double-add allowed).
- tests/garden.test.js (26): repeat 2x/1.5x, locked packets, stages + tickGrowth idempotence, barrel cap/costs/
  currency, waterRate 24/h prototype math + withered/compost/drip, compost 200 -> 270 + Worm Bin 0.9, plots/costs/
  extension, rush costs + failure reasons, trackLevel/buyTrack/costs/max/poor, towerBaseStats (Reach 2 = +10%
  range; Power L2 = +8% damage), Spore Load 0.6->0.7 / 1.5->1.8, levelCap 4/7/Inf + overgrowth cost, damageMult
  linear->x1.04, loadoutSlots 4/5, milestone courses + grants (course 6 = glazed_blue+beehive+barrel flag; course
  30 = birdbath + bonus Seeds PAID), recordMatch best/flag/loss semantics, building effects, offline 36h->24h cap
  (570 Water prototype scenario) + short absence (15 Water, maturing tail, no wither).
- Full `npm run check` green: typecheck + lint clean (removed 2 unused eslint-disable directives in gen.test.js) +
  73 tests + build 906.7 KB. TODO-CODE.md regenerated: 88 -> 66 items (garden stubs implemented).

## Done (cont.): actions + boot — the only writers (commit `9f6386d`, 85 tests)

- `src/actions/actions.js` (282 lines): every action = read store -> sim Result -> commit + emit + debounced
  persist (2 s trailing; `flush()` on hide/import); failures emit `ui:deny {reason}` and change nothing. The live
  Match lives in the closure OUTSIDE the store (the sim mutates it at 30 Hz; the match screen will publish a
  MatchHud per frame via `liveMatch()`).
- Match lifecycle: `startMatch(n)` checks the unlock rule (course n needs course n-1 stars > 0; course 1 always
  open; IMPLEMENTATION_GUIDE), generates via a bounded `createCourseCache`, seeds `createRng(hashCourse(n) +
  (attempt-1)*7919)` so replays differ but stay deterministic; tower actions resolve uid -> Tower (the sim takes
  Tower objects, not uids); `nextWave` presses Start ('build' phase needs the player; 'between' auto-counts);
  `quitMatch` = loss that still pays. An `events.on('match:end')` subscription RECORDS every finished match via
  `recordMatch` (wallet, course record, milestone flags, bonusSeeds) — `MatchResult.seeds` ends up INCLUDING the
  bonus per its typedef — and emits `milestone`.
- Garden actions: plant/rush/buyPlot/upgradeBarrel/buyCompost/buyTrack (research found by id across all towers)/
  build/setSkin (null resets)/setLoadout (slots+duplicates+locked checks)/updateSettings/exportSave/importSave
  (import clears the live match + flushes at once). `rush` runs growthTick right after (matures immediately, per
  the garden.js contract) and emits `garden:rush` with the exact water delta. `tick` (boot interval) matures due
  plots, emits `garden:mature`, and unlocks the tower on a species' FIRST mature plant (`unlock:tower`).
  `visitGarden` clears withered and is a no-op (no commit) when nothing is withered.
- `src/app/boot.js`: applies `offlineGains` right after load (Water is credited into the wallet by the sim fn
  itself) and passes a welcome-back summary through Services (`defaults` + `welcome`) to actions; 1 s growth tick;
  visibilitychange -> `actions.flush()` + stop music, and on return re-emits `screen` so bindAudio resumes the
  right track.
- tests/actions.test.js (12): in-memory backend + fixed clock + deny/currency recorders. Covers the plant ->
  tick -> mature -> unlock flow, every denial reason, rush costs + instant maturity, wallet deltas (60/80/200),
  track/build/skin/loadout validation, startMatch gating, a HEADLESS course-1 WIN recorded + persisted through
  flush (spread placement, towers cheat sunlight), quit-as-loss paying seeds, tower action validation (tile,
  occupied, unknown uid, mode cycle, sell frees the tile), settings merge + persist, export/import round-trip +
  bad-code deny + live-match clearing, welcome pass-through, visitGarden no-op.
- Full `npm run check` green: typecheck + lint + 85 tests + build 935.8 KB.

## Done (cont.): fx + sprite cache (`de113a4`) + render layers (`8f3c6b1`) — 152 tests

- `src/fx/particles.js` (739 lines): `createParticles(spec, opts)` — pooled world (tiles, ×64 inside) + screen
  (CSS px) layers; particles.json interpreter (emitAt bursts, inward/radius, `area: 'splashRadius'`, timed
  emitters, dropCurrency, shake, text, sprite particles); PRESETS fallback table. Layer-facing API:
  `animT(uid)`, `flashing(uid)`, `attackSpec(id)` (merged AttackView: muzzle/trail/impact/pulse/cloud/ambient/
  anim/extra/biteFrame/telegraph/statusOverlay/statusTint/decal/spec.projectile), `statusOverlay(kind)`,
  `shakeOffset()`, `tickMatch(state, dt)` (status breaths/sheds, shrapnel pellets, trails), `markHit/markShoot`,
  `spriteAt`, `reset()`. `bindParticles(events, fx, spec, opts)` wires events → looks (muzzle + pulse +
  effect-telegraph on td:shoot; markShoot starts the anim clock the towers layer plays; cloud never double-emits
  with the sim's td:cloud).
- `src/render/spriteCache.js`: lazy rasters (size × dpr≤2), LRU 500, keys id|skin|biome|size|flip; pot-skin +
  biome grass recolour by SVG string replace; null while decoding; `dataUrl` for DOM `<img>`; `preload` never
  hangs on missing art.
- Render layers (all 5 done): terrain pre-renders the static map per course (path autotiling incl. start/end
  sides, bridges = water-blend base + plank h/v tiles, masked water/sand/stone + notches, 1-in-7 lilypads, biome
  grass recolour + biome decor cells and 1-in-14 grass sprinkle, frame + shadow; rebuilds while sprites decode,
  `dataUrl` distinguishes missing from pending). towers: anim at the pot base, bite-frame swap, charge glow +
  lean, tier pips, dashed range + gold base ring, green/red placement ghost. enemies: `src/render/interp.js`
  smooths 30 Hz positions (lerp between the last two committed samples; teleports + clock resets snap — the sim
  stores no prev positions), left-facing flip, walk bob + flying hover/shadow, status tints via cached
  source-atop copies + shiver + clinging fx_spore orbits, burrow mound, HP bars, ±0.11-tile lateral separation
  (TODO.md "enemy separation"), y-sort. projectiles: particles.json looks, sim-owned arc `z`, spin, shadow,
  fx_target telegraph markers, patch + cloud zones. overlays: entrance warning pulses + per-lane pest previews
  (the prototype never built this — its TODO(entrances) in screen_match.js), fork chevrons, last-heart edge glow.
- Boot wiring done: spriteCache(sprites, potSkins, biomes), particle binding, `fx.tickMatch(live.state, dt)` per
  sim step, `#fx` canvas + `fx.drawOverlay()`. `View` gained an optional `biomes` field — the match screen must
  pass `content.biomes()` so terrain recolours/sprinkles per course.theme.

## In progress: NOTHING — the render side is done. Next: the UI phase (19 stubs left: 1 input + 12 components + 6 screens).

## Then (order matters; each step: implement + tests + check + commit + push)

1. **UI phase** — the visual standard is the PREMIUM PNG MOCKUPS (Aaron): `assets/premium-match.png`
   and `assets/premium-garden.png` (before/after reference: `assets/premium-before-after.png`). The HTML
   mockups (`match-ui-mockup.html`, `garden-ui-mockup.html`, `title-screen.html`) and their kit CSS are
   SECONDARY structure/token references only (`--pk-*`/`pk-g-*` tokens, `pk-`/`pk-g-` classes) — Aaron:
   "the HTML didn't necessarily match" the premium PNGs, so **when they disagree, the PNG wins**. Also
   pinned: title/loading = `assets/title-screen.png` + `assets/loading-screen.png`; status looks =
   `assets/status-closeup.png`; map/terrain looks = `assets/demo-map-*.png`, `path-demo.png`,
   `end-*.png`, `demo-biomes.png`. All text via t()/strings.json; press feedback everywhere: animation
   + sound + tweened counters:
   - `core/input.js` attachInput: gesture state machine over pointer events (middle/right/two-finger drag =
     pan, wheel/pinch = zoom at cursor 1..3, arrows pan, +/- zoom, 0 reset; tap = select/place; DOM-light).
   - 12 `ui/components/`: Capsule, WaveRibbon, SeedPacketDock, TowerPanel, StatMeter, SegmentedControl,
     RoundButton, TrackButton, PlotTile, Building, Modal, Toast (copy the priceButton.js pattern; `--pk-*`
     and `pk-g-*` kit tokens, no hard-coded colours).
   - 6 `ui/screens/`: title (+ loading: sprout grows as sprites rasterize, "tap anywhere" unlocks audio,
     `?title` skips; visual standard `assets/title-screen.png` + `assets/loading-screen.png`),
     mapSelect (frontier paging + mini-map previews + entrance/fork/milestone tags),
     **match** (the big one — visual standard `assets/premium-match.png`: canvas +
     `createRenderer(...).draw(view, cam)` per frame — pass `biomes` in the View; gestures via input.js;
     HUD publishes a MatchHud per frame from actions.liveMatch() (app/state.js); tower panel; speed
     1x/2x/3x + pause; biome ambient particles + backdrop tint from biomes.json), garden
     (visual standard `assets/premium-garden.png`: ONE painted scene per STYLE_GUIDE — not a tiled lawn;
     150px beds + progress rings, building ghosts, tower side panel with tracks, big Defend button;
     must never read as a menu), results (stars/seeds/milestone), settings.
   - `src/main.js` error card replacement (friendly message + save export button).
   - Wire `bindAudio` (already implemented) into screens; audio/README "Event -> sound map" is the contract.
2. **Post-UI checks**: Playwright smoke (desktop + phone screenshots); delete prototype UI/CSS as each new
   screen replaces it; biome ambient/tint verification.
3. **balance bot + end-to-end verification**: port the prototype's tools/balance-sim.mjs to a headless runner,
   compare against docs/balance-sim-latest.txt, verify courses with realistic level/track growth; then play the
   whole game end to end in a browser and dist/plant-it-td.html replaces the stub-stop build.

## Pitfalls / conventions learned

- Tile objects use `{tx, ty}` (NOT x/y) — routes/entrances/bed. Terrain grids are `[y][x]` arrays of TerrainKind.
- vitest does NOT typecheck; `npm run check` (typecheck first) is the gate. Run it after every edit batch.
- JSON-imported blocks infer `number[][]`/`string[][]`, not tuples: casting to `[number, number][]` needs a
  double cast through `/** @type {any} */`. noUncheckedIndexedAccess also bites tuple-array indexing (`BIOMES[0]`).
- Standalone arrow helpers (`const f = (p) => ...`) need JSDoc `@param` even when the call site is typed
  (TS7006); callbacks on `any`-typed receivers also need param annotations.
- JSDoc casts: `const v = /** @type {any} */ (expr)` works; inline `(/** @type {any} */ expr).prop` does NOT
  suppress strict-null errors. `expect(...)` never narrows types — use `if (!res.ok) return;` guards for Result
  unions in tests. Typed helper returns (e.g. `@returns {Enemy}`) beat `any` for callback param inference.
- `data.enemy(id)` THROWS on unknown ids (mustGet) — validate() guarantees balance.json references resolve, so
  generator code can call it without undefined checks.
- The `write`/`edit` tool payloads truncate around ~4KB ("JSON Parse error: Unterminated string") — keep each
  write/edit under ~2.5-3KB: build big files in chunks (write, then edit-append anchored at the tail).
- `noUncheckedIndexedAccess` is ON: every array index read is T|undefined. Use `at()` from core/math for
  known-good indices, or local cast helpers (row(y)). Comparisons (`x !== 'grass'`) are fine without casts.
- tsconfig: strict, noUnusedLocals ON (unused params OFF). eslint enforces layer boundaries (sim cannot import
  ui/render/audio/fx/app; ui cannot import sim).
- Tests: vitest, tests/*.test.js. Fixtures: `import balance from '../vendor/balance.json'` + createGameData.
- balance.json has NO `procedural` block — defaults come from gameData DEFAULTS (straightBias 0.6,
  minBuildableNearPath 30, route ramps). courses.entrances holds the design's entrance/split/fork rules.
- Enemy traits in balance.json mix strings and objects; GameData normalises to objects. isBoss/flying derived.
- balance.json plants carry PRE-ROUNDED `waterPerSecond` (0.001667, not 6/3600): GameData's `??=` keeps the JSON
  value, so test expectations must sum `data.plant(id).waterPerSecond`, never waterPerHour/3600 (1e-7 mismatches).
- `save.savedAt || now` treats 0 as unset — tests must use a non-zero epoch for savedAt or the offline window
  collapses to zero.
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
- `CanvasImageSource` unions hide `.width`/`.height` (VideoFrame) — cast to `OffscreenCanvas | HTMLCanvasElement`
  when re-rasterising a cached sprite (the enemies layer's tinted copies).
- Destructuring number-literal matrices (`for (const [a, b] of [[1, 2], ...])`) gives `T | undefined` elements —
  annotate `/** @type {Array<[number, number]>} */`. Index reads inside `while` conditions need `?.` + a guard
  on the extracted consts (noUncheckedIndexedAccess doesn't care about loop bounds).
- `npm run todos` scans COMMENTS — never write a literal `TODO(x)` marker in new file headers (it inflates
  TODO-CODE.md; rephrase prototype gaps, e.g. "the prototype's entrance-warning gap").
- The sim stores no previous positions: smooth motion is render-side (`src/render/interp.js` lerps the last two
  committed samples with the loop's alpha; >2-tile gaps and sim-clock resets snap). Layers keep module-level
  interp instances — fine because matches reset the clock.
- particles.json towerAttacks: sunburst/frostmint have NO `projectile` entry = nothing flies (the sim's
  projectile still times the hit); mortar `telegraph: 'fx_target'` is a SPRITE (layers draw the marker — check
  `sprites.dataUrl(tg) !== null`), sunburst `telegraph: 'sun_charge'` is an EFFECT (fx emits it on td:shoot).
- Status looks (`_how` notes in particles.json): chilled = tint the sprite source-atop (#9fe8ff @0.45) + shiver
  1.5px @11Hz, NO ice overlay sprite; poisoned = purple tint + clinging fx_spore orbiting (rx 0.3 / ry 0.2
  tiles, 35 deg/s, size 9-12px, max 6); breaths/sheds are fx's tickMatch job, never the layers'.
## Session 2026-12-16 (late): orchestration run — all stubs cleared, game playable end to end

Orchestrated with 8 XS worker sub-agents (`opencode run --model relay/...iq4_xs --attach`), each package
brief-gated on `npm run check` + stub verification; XL agent (this session) briefed, dispatched, reviewed,
fixed and shipped. Commits `399db9d..864ed96` on main:

- 01 input: pointer gesture state machine (`src/core/input.js`) + happy-dom tests (tap/pan/zoom/pinch->pan/keys).
- 02 app error card: friendly boot failure card + save export/copy (`src/app/errorCard.js`, main.js).
- 03 sim gaps: aphid swarm clumps, tab-hidden auto-pause (loop.setPaused), bridges sweep test, selftest ports
  (Sunburst miss, aura skips burrowed, cloud vs flyers, perk/trait scenarios), plotCost default confirmed.
- 04/05a/05b components: all 12 stub widgets implemented (capsule, roundButton, segmented, statMeter, toast,
  modal, trackButton, plotTile, building, waveRibbon, seedPacketDock, towerPanel) + per-component CSS.
- 06 screens: title, settings (nearbySounds/gardenCritters toggles), mapSelect (frontier paging, previews,
  bloom badges), results (stars, count-up).
- 07 screens: match (canvas + camera + input + HUD + tower panel + quit modal) and garden (painted scene,
  plots, buildings, side panel, Defend). Timed out at ~95%; XL finished it (modal onPress optional).
- 08 audio: nearby ambience wiring (`src/audio/nearby.js`: listener/emitters per audio/README.md item 2),
  UI sound calls (star/tick/coin, send_early, open/close, toggle, wither/compost/drip).
- XL integration fixes: whole course-card click starts the course (+ stopPropagation guard); global
  `[hidden]{display:none!important}` (pause overlay kept intercepting clicks); `.pk-modal-overlay`
  pointer-events:auto (match root is click-through); tools/smoke.py Playwright smoke test.

Verified: `npm run check` green (20 files, 215 tests), build ~1046 KB, Playwright smoke PASS with zero
console errors: title -> mapSelect -> match (Space send, P pause, packet select, canvas tap) -> quit modal ->
results -> garden. 0 `todo()` stubs remain (4 TODO(...) comments left by design in audio/save adapters).

Not done (post-ship polish, see docs/TODO.md): loading screen, tutorial, pest codex, stats screen, daily
challenge, ambient particle/backdrop wiring on match, browser matrix pass, milestone reward UI.
