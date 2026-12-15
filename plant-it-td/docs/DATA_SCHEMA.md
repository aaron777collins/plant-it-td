# Data schema

Units everywhere: **seconds, tiles (map is 16×10), tiles/second, shots/second**. Ids are lowercase snake_case.
Sprite id = `<kind>_<dataId>` (`tower_thornling`, `enemy_mole`, `plot_frostmint_2`, `ui_packet_snapjaw`).

## balance.json (owned by the design thread, read via `PIT.B`)
Normalised in `src/data/balance.js` (defaults filled, traits turned into objects, lookups added).

| Key | Shape | Used by |
|---|---|---|
| `economy` | `startSunlight, startHearts, sellRefund, waveClearBonus{base,perWave}, callEarlyBonus, nextWaveDelay, minDamageFraction, seedReward{base,perWave,perStar,stageMult}, stars{"1":"win","2":15,"3":20}, loadoutSlots, permanentDamagePerLevel` | match, waves, progression |
| `towers[]` | `id, name, role, cost, range, minRange?, fireRate, damage, targets["ground","air"], projectile{speed (0 = melee), splashRadius, pierce, arc?} , effects[{type: slow/poison/stun/armor_break, amount, duration, maxStacks?, ignoresArmor?}], tier3Perk{type, amount, …}, unlockedBy (plant id or null), tiers[{cost, damageMult?, rangeAdd?, fireRateMult?}]` | td/towers, projectiles |
| `enemies[]` | `id, name, hp, speed, armor, flying, reward, leak, traits[ "swarm" \| "armored" \| {type:"regen",amount,delay} \| {type:"burrow",every,duration} \| "boss" ]` | td/enemies, effects |
| `plants[]` | `id (= tower id), name, seedCost, growSeconds, waterPerHour, waterPerSecond, unlocksTower, unlockReq (stage id or null), startsMature?` | garden |
| `garden` | `startPlots, maxPlots, plotCosts[], plotCurrency, repeatPlantCostMult, repeatPlantGrowMult, levelCapBase, levelCapPerPlant, levelCapMax, offlineCapSeconds, wateringCanWaterPerMinute, rainBarrel{baseWaterPerHour, perLevel, maxLevel, costs[], currency}, plotStages[]` | garden, offline |
| `research[]` | one per tower: `id, towerId, stat:"damageMult", perLevel, maxLevel, costs[] (cost of level L = costs[L-2]), currency` | progression |
| `courses` | course generator rules (design), see Courses below | gen/course |
| `infinite` | Overgrowth + Compost, see below | progression, garden |
| `stages[]` | design's hand-checked reference courses 1-7 (not used by the game) | (none) |

Formulas implemented (keep in sync with the design doc):
- Enemy HP = `hp × wave.hpWaveMult × stage.hpMult` (bosses skip `hpWaveMult`).
- Damage taken = `max(hit − armor, minDamageFraction × hit)`; poison ignores armor; armor_break lowers armor.
- Kill reward and wave bonus × `stage.sunlightMult`; start Sunlight = `startSunlight × stage.sunlightMult`.
- Seeds = `(base + perWave × wavesCleared + perStar × stars) × stage.seedMult`, paid on losses too.
- Tower damage in a match = `damage × (1 + perLevel × (level − 1)) × tier damageMult`.
- Level cap = `min(levelCapMax, levelCapBase + levelCapPerPlant × mature plants of that species)`.

## Courses (generated, `src/gen/course.js`)
`PIT.courses.get(n)` → `{ id:'course_n', n, name, theme, seed, rows[10×16], pathLength, hpMult, sunlightMult, seedMult, unlocks, waves[] }`.
Layout chars: `.` grass · `*` decor grass · `,` sand · `:` stone (all buildable) · `#` path · `S` spawn · `E` gate ·
`~` water · `x` rock/boulders · `b` bush/tree/stump/log (blocked). One non-branching path S→E; flyers go straight S→E.
Rules: `balance.courses` (design): `hpMult/sunlightMult/seedMult {growth, softcapCourse, growthAfter, course1Mult?}`,
`hpWaveGrowth, waveBudget{base,perWave}, threatMult{enemy:mult}, maxTypeShareOfBudget, spawnGroupGapSeconds, introWaves, pestPool[{enemy,fromCourse,weight}], themes[{id,weightMult,fromCourse?}],
typesPerWave, maxPestsPerWave, spawnWindowSeconds, boss, bossWave, bossWaveAddsShare, armorWeightGrowthPerCourse,
biomes[[id,name]], milestones{n:unlock}, bloomCourseEvery, bloomSeedMult, map.pathTiles[min,max]`.
Map/terrain knobs: `balance.procedural` (`straightBias, minBuildableNearPath, themes`). `"stage_k"` refs read as `"course_k"`.
`balance.infinite`: `overgrowth{fromLevel, requiresPlants, damageMultPerLevel, costBase, costGrowth, currency}`,
`compost{waterRateMultPerLevel, costBase, costGrowth, currency}`.

## Save (localStorage key `plant-it-td.save`, see `src/core/storage.js`)
```
{ v, createdAt, lastSeen,
  wallet: { seeds, water },
  garden: { plots: [{ plantId, plantedAt, growSeconds, mature, withered, tilled }], rainBarrel, compost },
  unlocked: { towers: [ids], flags: ["plant:spore_puffer", "loadout_slot_5", …] },
  levels: { towerId: 1..10, then Overgrowth 11..∞ }, loadout: [towerIds],
  stages: { 'course_<n>': { stars, bestWave, clears } },
  stats: { matches, wins, kills, seedsEarned, harvests },
  settings: { sfx, music, speedDefault, reducedMotion } }
```
Export/import = base64 of that JSON (Settings screen: download file / copy code / load file / paste code).
Changing the shape: bump `PIT.SAVE_VERSION` and add a step in `storage.migrate()`. Never break old saves.

### Tower `attack` (optional, default `"projectile"`)
- `"projectile"`: fires `projectile` at targets (speed 0 or null = instant hit, e.g. Snapjaw).
- `"aura_pulse"`: no projectile. Once per `1/fireRate` it hits every pest in `range` it can target (Frostmint).
- `"charged_beam"`: locks the target's position, waits `chargeSeconds`, then splashes `splashRadius` there (Sunburst Daisy).
- `splashRadius` may sit in `projectile` or on the tower. balance.js keeps it as `t.splashRadius` even when `projectile` is null.
