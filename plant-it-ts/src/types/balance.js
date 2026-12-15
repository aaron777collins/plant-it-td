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
 * @typedef {object} TowerDef
 * @property {string} id
 * @property {string} name
 * @property {string} role
 * @property {number} cost            Sunlight to place
 * @property {number} range           tiles
 * @property {number} [minRange]      tiles (mortar)
 * @property {number} fireRate        shots / second
 * @property {number} damage
 * @property {TargetKind[]} targets
 * @property {ProjectileDef | null} projectile
 * @property {EffectDef[]} effects
 * @property {AttackKind} [attack]    default 'projectile'
 * @property {number} [chargeSeconds] charged_beam only
 * @property {{type: string, amount: number}} [tier3Perk]
 * @property {string | null} unlockedBy  plant id, null = starter
 * @property {TierDef[]} tiers
 */

/**
 * @typedef {object} EnemyDef
 * @property {string} id
 * @property {string} name
 * @property {number} hp
 * @property {number} speed    tiles / second
 * @property {number} armor    flat damage reduction per hit
 * @property {boolean} flying
 * @property {number} reward   Sunlight on kill
 * @property {number} leak     hearts lost when it reaches the bed
 * @property {string[]} traits e.g. 'boss', 'burrow'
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
 * @property {Record<string, any>} [procedural]   terrain + route knobs (defaults in src/data/balance.js)
 */

export {};
