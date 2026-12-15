// Types for design/balance.json (owned by the design thread). Typedef-only module: import types with
//   /** @import { Balance, TowerDef } from '../types/balance.js' */
// Keep these in step with balance.json. When the design thread adds a field, add it here first,
// then read it through src/data/balance.js. Never hard-code a number that belongs in balance.json.
// Field meanings: docs/DATA_SCHEMA.md (prototype) and the design doc.

/** @typedef {'ground' | 'air'} TargetKind */
/** @typedef {'seeds' | 'water'} MetaCurrency  Garden currencies (persist in the save). */
/** @typedef {'sunlight'} MatchCurrency  Match-only currency (reset every match). */
/** @typedef {MetaCurrency | MatchCurrency} Currency */

/**
 * On-hit status effect. `type` picks the handler in sim/td/effects.js.
 * @typedef {object} EffectDef
 * @property {'slow' | 'poison' | 'armor_break' | 'spore_cloud' | 'stun'} type
 * @property {number} [amount]        slow fraction, poison dps, armor removed...
 * @property {number} [duration]      seconds
 * @property {number} [maxStacks]
 * @property {boolean} [ignoresArmor]
 * @property {number} [radius]        tiles (spore_cloud)
 * @property {number} [tickEvery]     seconds (spore_cloud)
 * @property {number} [appliesPoisonStacks]
 */

/**
 * @typedef {object} ProjectileDef
 * @property {number} speed         tiles / second
 * @property {number} splashRadius  tiles, 0 = single target
 * @property {number} pierce        how many pests one shot can pass through
 */

/**
 * @typedef {object} TierDef  Upgrade tier bought in a match with Sunlight.
 * @property {number} cost
 * @property {number} [damageMult]
 * @property {number} [rangeAdd]
 * @property {number} [fireRateMult]
 */

/** @typedef {'projectile' | 'aura_pulse' | 'charged_beam'} AttackKind  See docs/ATTACKS.md in the prototype. */

/**
 * Tower definition as balance.json writes it. createGameData() normalises every tower into this shape before
 * anything reads it: `minRange`, `attack`, `chargeSeconds`, `splashRadius` and `unlockedBy` are filled in, and a
 * projectile with speed 0 (instant hit: Snapjaw, Sunburst Daisy) becomes null with its splashRadius hoisted.
 * @typedef {object} TowerDef
 * @property {string} id
 * @property {string} name
 * @property {string} role
 * @property {number} cost            Sunlight to place
 * @property {number} range           tiles
 * @property {number} minRange        tiles (mortar); 0 = none (normalised)
 * @property {number} fireRate        shots / second
 * @property {number} damage
 * @property {TargetKind[]} targets
 * @property {ProjectileDef | null} projectile   null = instant hit (normalised: speed 0 projectiles are null)
 * @property {number} splashRadius    tiles; hoisted from projectile by normalisation even when projectile is null
 * @property {EffectDef[]} effects
 * @property {AttackKind} attack      'projectile' (default) | 'aura_pulse' | 'charged_beam' (normalised)
 * @property {number} chargeSeconds   charged_beam wind-up (normalised, 0 when absent)
 * @property {{type: string, amount: number}} [tier3Perk]
 * @property {string | null} unlockedBy  plant id, null = starter (normalised)
 * @property {TierDef[]} tiers
 */

/**
 * One enemy trait. balance.json mixes plain strings ("boss", "swarm") with objects (regen/burrow knobs);
 * createGameData() normalises every trait to this object shape.
 * @typedef {object} EnemyTrait
 * @property {string} type        'boss' | 'swarm' | 'armored' | 'flying' | 'regen' | 'burrow' | ...
 * @property {number} [amount]    regen: fraction of max HP per second
 * @property {number} [delay]     regen: seconds without being hit before it starts
 * @property {number} [every]     burrow: seconds above ground per cycle
 * @property {number} [duration]  burrow: seconds underground per cycle
 */

/**
 * Enemy definition, normalised by createGameData(): traits are always objects, `flying` includes the 'flying'
 * trait, `isBoss` is derived, `armor`/`leak` default to 0/1.
 * @typedef {object} EnemyDef
 * @property {string} id
 * @property {string} name
 * @property {number} hp
 * @property {number} speed    tiles / second
 * @property {number} armor    flat damage reduction per hit
 * @property {boolean} flying  (normalised: true when the `flying` trait is present)
 * @property {boolean} isBoss  (normalised: derived from the `boss` trait)
 * @property {number} reward   Sunlight on kill
 * @property {number} leak     hearts lost when it reaches the bed
 * @property {EnemyTrait[]} traits
 */

/**
 * @typedef {object} PlantDef  Garden plant; growing it unlocks a tower and produces Water.
 * @property {string} id
 * @property {string} name
 * @property {number} seedCost
 * @property {number} growSeconds
 * @property {number} waterPerHour
 * @property {number} [waterPerSecond]
 * @property {string} unlocksTower
 * @property {string | null} unlockReq  course id required, null = available
 * @property {boolean} [startsMature]
 */

/**
 * @typedef {object} ResearchDef  Permanent per-tower upgrade track bought in the garden.
 * @property {string} id
 * @property {string} name
 * @property {'power' | 'reach' | 'special'} track
 * @property {string} towerId
 * @property {string} stat         which tower stat it modifies
 * @property {number} perLevel
 * @property {number} maxLevel
 * @property {boolean} [capFromPlants]
 * @property {number[]} costs
 * @property {MetaCurrency} currency
 * @property {string} [desc]
 */

/**
 * Entrance/fork ramp knobs. balance.courses.entrances (design) wins; balance.procedural.routes overrides the
 * defaults in src/data/gameData.js. Merged in sim/gen/rules.js.
 * @typedef {object} RouteRulesDef
 * @property {number[][]} [maxEntrancesByCourse]   [fromCourse, total entrances]
 * @property {{start: number, base: number, perCourse: number, max: number}} [altEntranceWaveChance]
 * @property {{start: number, base: number, perCourse: number, max: number}} [splitWaveChance]
 * @property {number} [forkFromCourse]
 * @property {number} [forkChance]
 * @property {number} [maxForks]
 * @property {number} [splitBudgetMult]
 */

/**
 * Map/terrain knobs (ours, not the design's course rules). Defaults live in src/data/gameData.js DEFAULTS;
 * balance.json may override any key (balance.procedural).
 * @typedef {object} ProceduralDef
 * @property {number} straightBias           path prefers long straight runs (0..1)
 * @property {number} minBuildableNearPath   re-roll until at least this many buildable cells sit near the path
 * @property {Record<string, Partial<Record<'water' | 'sand' | 'stone' | 'rock' | 'bush' | 'flowers', number>>>} themes  per-biome terrain density overrides
 * @property {RouteRulesDef} [routes]
 */

/**
 * Economy, garden, courses and infinite blocks are large and still moving; they are typed loosely on purpose.
 * Tighten a block here when you implement the module that reads it.
 * @typedef {object} Balance
 * @property {string} version
 * @property {Record<string, any>} economy
 * @property {TowerDef[]} towers
 * @property {EnemyDef[]} enemies
 * @property {PlantDef[]} plants
 * @property {Record<string, any>} garden
 * @property {ResearchDef[]} research
 * @property {Record<string, any>} courses
 * @property {Record<string, any>} infinite
 * @property {ProceduralDef} [procedural]   terrain + route knobs (defaults in src/data/gameData.js)
 */

export {};
