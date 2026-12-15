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
 * @property {number} tier       1..tiers.length+1
 * @property {TargetMode} mode
 * @property {number} cooldown   seconds until next shot
 * @property {number} charge     charged_beam progress, seconds
 * @property {number} kills
 * @property {number} spent      Sunlight spent (for sell value)
 */

/**
 * @typedef {object} StatusEffect
 * @property {string} type
 * @property {number} amount
 * @property {number} timeLeft
 * @property {number} stacks
 */

/**
 * @typedef {object} Enemy  Live pest (match state).
 * @property {number} uid
 * @property {string} id
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} route    index into the grid's routes
 * @property {number} dist     tiles travelled along its route
 * @property {Vec} pos         world position in tiles (derived from route + dist)
 * @property {StatusEffect[]} status
 * @property {boolean} burrowed
 */

/**
 * @typedef {object} Projectile
 * @property {number} uid
 * @property {number} towerUid
 * @property {Vec} pos
 * @property {number} targetUid
 * @property {Vec} aim         last known target position
 * @property {number} pierceLeft
 */

/** @typedef {'build' | 'wave' | 'between' | 'won' | 'lost'} MatchPhase */

/**
 * The whole match state. Owned by sim/td/match.js. Plain data: serialisable, no DOM, no functions.
 * @typedef {object} MatchState
 * @property {number} courseN
 * @property {MatchPhase} phase
 * @property {number} time       sim seconds
 * @property {number} sunlight
 * @property {number} hearts
 * @property {number} waveIndex
 * @property {number} betweenT   seconds until the next wave auto-starts
 * @property {number} leaksThisWave
 * @property {Tower[]} towers
 * @property {Enemy[]} enemies
 * @property {Projectile[]} projectiles
 * @property {Array<{pos: Vec, r: number, timeLeft: number, towerUid: number}>} clouds
 * @property {string[]} loadout
 * @property {number} nextUid
 * @property {number} routeTurn  alternates forks
 * @property {number} rngState
 */

export {};
