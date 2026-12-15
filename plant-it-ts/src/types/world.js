// Types for generated courses and the live match. Typedef-only module.

/** @typedef {{x: number, y: number}} Vec */
/** @typedef {{tx: number, ty: number}} Tile */

/**
 * Terrain kind per cell. The legend (which sprites, buildable or not) lives in src/sim/gen/terrain.js (TERRAIN).
 * 'decor' = grass with flowers/tall grass/mushrooms/pebbles (buildable); 'bush' = tree/bush/stump/log (blocked);
 * 'bridge' = path cell over water (walkable, not buildable; counted as water for autotile masks).
 * @typedef {'grass' | 'path' | 'water' | 'sand' | 'stone' | 'rock' | 'bush' | 'decor' | 'bridge'} TerrainKind
 */

/**
 * @typedef {object} Route  One way from an entrance to the bed.
 * @property {number} entrance  index into Course.entrances
 * @property {Tile[]} cells     ordered path cells, entrance first
 */

/**
 * @typedef {object} WaveSpawn
 * @property {string} enemy
 * @property {number} count
 * @property {number} gap     seconds between pests
 * @property {number} delay   seconds after wave start
 * @property {number} [lane]  entrance index (set by the generator's assignLanes; bosses always 0)
 */

/**
 * @typedef {object} Wave
 * @property {number} index
 * @property {WaveSpawn[]} spawns
 * @property {number[]} lanes  entrances used this wave
 * @property {boolean} split   true = pests split across all lanes
 * @property {number} bonus    Sunlight for clearing
 * @property {boolean} boss
 */

/**
 * A generated course. Pure data: same number -> same course for every player (seeded, frozen SALT).
 * @typedef {object} Course
 * @property {number} n
 * @property {string} id
 * @property {string} name
 * @property {string} theme
 * @property {number} width
 * @property {number} height
 * @property {TerrainKind[][]} terrain   [y][x]
 * @property {string[][]} decor          [y][x] sprite id or ''
 * @property {Tile[]} entrances
 * @property {Tile} bed
 * @property {Route[]} routes
 * @property {Wave[]} waves
 * @property {{hp: number, sunlight: number, seeds: number}} mult
 */

/** @typedef {'first' | 'last' | 'strong' | 'close'} TargetMode */

/**
 * @typedef {object} Tower  Placed tower (match state).
 * @property {number} uid
 * @property {string} id
 * @property {number} tx
 * @property {number} ty
 * @property {Vec} pos         tile centre (tx + 0.5, ty + 0.5) in tiles
 * @property {number} tier       1..tiers.length+1
 * @property {TargetMode} mode
 * @property {TowerStats} stats  snapshot: permanent base x in-match tier + perk; recomputed on place/upgrade
 * @property {number} cooldown   seconds until next shot
 * @property {{left: number, x: number, y: number} | null} charging  charged_beam: time left + locked impact point
 * @property {number} aim        radians, toward the last target (renderer)
 * @property {number} kills
 * @property {number} spent      Sunlight spent (for sell value)
 */

/**
 * Full combat stats of a tower: balance def x permanent levels/tracks (progression.towerBaseStats) x in-match
 * tier + tier-3 perk (towers.statsFor). Everything the attack code needs; no lookups per step.
 * @typedef {object} TowerStats
 * @property {string} id
 * @property {number} damage
 * @property {number} fireRate        shots per second (0 = passive)
 * @property {number} range           tiles
 * @property {number} minRange        tiles (mortar blind spot)
 * @property {number} splashRadius    tiles
 * @property {import('./balance.js').TargetKind[]} targets
 * @property {import('./balance.js').AttackKind} attack
 * @property {number} chargeSeconds   charged_beam wind-up
 * @property {import('./balance.js').ProjectileDef | null} projectile
 * @property {import('./balance.js').EffectDef[]} effects
 * @property {{type: string, amount?: number, duration?: number, bossImmune?: boolean} | null} perk  tier 3 only
 * @property {number} shots           projectiles per volley (multishot perk)
 * @property {number} poisonMaxStacks
 * @property {number} armorPierce     armor ignored per hit (Hardened Thorns track)
 * @property {number} slowBonus       extra slow amount from perk/tracks
 * @property {number} splashBonus     extra splash from tracks
 */

/**
 * One active status on an enemy. Poison stacks are separate entries (effects.js owns the rules).
 * @typedef {object} StatusEffect
 * @property {'slow' | 'poison' | 'armor_break' | 'stun'} type
 * @property {number} amount   slow: fraction (0..1); poison: dps; armor_break: armor points removed; stun: 0
 * @property {number} timeLeft seconds remaining
 * @property {number} [towerUid]  poison: source tower (kill credit for poison deaths)
 */

/**
 * @typedef {object} Enemy  Live pest (match state).
 * @property {number} uid
 * @property {string} id
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} route    index into the grid's routes
 * @property {number} dist     tiles travelled along its route
 * @property {number} progress 0..1 (targeting: first/last)
 * @property {Vec} pos         world position in tiles (derived from route + dist)
 * @property {number} dir      facing, radians (renderer)
 * @property {boolean} alive
 * @property {boolean} flying
 * @property {boolean} untargetable  burrowed (Mole): keeps moving, cannot be targeted
 * @property {number} burrowClock    seconds since spawn (burrow cycle phase)
 * @property {number} lastHitT       match time of last damage taken (regen delay)
 * @property {number} reward   Sunlight paid on kill (def.reward x course sunlightMult)
 * @property {boolean} isBoss
 * @property {StatusEffect[]} status
 */

/**
 * @typedef {object} Projectile
 * @property {number} uid
 * @property {number} towerUid   shooter (stats/kill credit via the tower); -1 for patch/cloud damage (none)
 * @property {Vec} pos           current position, tiles
 * @property {Vec} aim           last known target position (homing updates it while the target lives)
 * @property {number} targetUid  -1 = arc shot / target lost
 * @property {number} speed      tiles / second
 * @property {boolean} arc       lobbed (mortar): flies to `aim` and explodes there, can miss
 * @property {number} t          seconds in flight
 * @property {number} flight     total flight seconds (arc)
 * @property {number} sx         launch x (arc origin)
 * @property {number} sy         launch y
 * @property {number} z          height above the ground (arc render only)
 * @property {number} pierceLeft pests this shot can still pass through (ProjectileDef.pierce)
 * @property {number[]} hitUids  uids already hit (pierce must not double-dip)
 * @property {boolean} alive
 */

/**
 * Spore cloud (Spore Puffer tier-3 / special-track zone): every `tickEvery` s each ground pest inside takes
 * `stacks` poison stacks from the tower's poison effect.
 * @typedef {object} Cloud
 * @property {Vec} pos
 * @property {number} r          tiles
 * @property {number} timeLeft   seconds
 * @property {number} towerUid
 * @property {number} tickEvery
 * @property {number} acc        seconds since the last tick
 * @property {number} stacks     poison stacks applied per tick
 * @property {import('./balance.js').EffectDef} poison  the tower's poison effect (dps/duration)
 */

/**
 * Seed-shrapnel patch (Pinecone Mortar tier-3 "burn_patch" perk — data type stays burn_patch, theme rule: real
 * biology, no fire): pellets keep hitting the zone for its duration.
 * @typedef {object} Patch
 * @property {Vec} pos
 * @property {number} r          tiles
 * @property {number} dps
 * @property {number} timeLeft
 * @property {number} towerUid
 */

/**
 * One spawn group of the running wave: {enemy, count, gap, delay, lane} from the generated Wave, plus runtime
 * progress. `next` = match time of the next pest in this group.
 * @typedef {object} WaveGroupRuntime
 * @property {string} enemy
 * @property {number} count
 * @property {number} gap
 * @property {number} delay
 * @property {number} lane
 * @property {number} spawned
 * @property {number} next
 */

/**
 * The wave currently running (waves.js). `early` = the player called this wave early (+callEarlyBonus on clear).
 * @typedef {object} WaveRuntime
 * @property {number} index
 * @property {number} t          seconds since the wave started
 * @property {WaveGroupRuntime[]} groups
 * @property {number} leaks      pests that reached the bed this wave (0 = perfect -> heart restore)
 * @property {boolean} early
 * @property {boolean} spawnedAll
 */

/**
 * What a finished match paid (progression.recordMatch) — the results screen shows it.
 * @typedef {object} MatchResult
 * @property {number} courseN
 * @property {boolean} won
 * @property {0 | 1 | 2 | 3} stars
 * @property {number} seeds      total Seeds paid (incl. milestone bonusSeeds)
 * @property {number} bonusSeeds milestone bonus on top of the seed reward
 * @property {number} wavesCleared
 * @property {number} heartsLeft
 * @property {number} heartsStart
 * @property {number} kills
 * @property {{course: number, cosmetic: string | null, blueprint: string | null} | null} milestone
 */

/**
 * 'build' = before wave 1 (player starts it) | 'spawning' | 'clearing' (all spawned, pests alive) |
 * 'between' (countdown to the next wave) | 'won' | 'lost' | 'over' (result recorded; screen shows results).
 * @typedef {'build' | 'spawning' | 'clearing' | 'between' | 'won' | 'lost' | 'over'} MatchPhase
 */

/**
 * The whole match state. Owned by sim/td/match.js (mutated in stepMatch for speed; still deterministic).
 * Plain data: serialisable, no DOM, no functions.
 * @typedef {object} MatchState
 * @property {number} courseN
 * @property {MatchPhase} phase
 * @property {number} time       sim seconds
 * @property {number} sunlight
 * @property {number} hearts
 * @property {number} heartsStart
 * @property {number} waveIndex  index of the wave running/next (course.waves[waveIndex])
 * @property {WaveRuntime | null} wave
 * @property {number} wavesCleared
 * @property {number} betweenT   seconds until the next wave auto-starts
 * @property {boolean} calledEarly
 * @property {Tower[]} towers
 * @property {Enemy[]} enemies
 * @property {Projectile[]} projectiles
 * @property {Cloud[]} clouds
 * @property {Patch[]} patches
 * @property {string[]} loadout
 * @property {number} kills
 * @property {boolean} lastHeart  the 1-heart warning is on (audio chime + HUD vignette)
 * @property {number} nextUid
 * @property {number} routeTurn  alternates fork routes per spawn
 * @property {MatchResult | null} result
 */

export {};