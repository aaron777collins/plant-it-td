// Types for art-thread content: particles.json, strings.json, sprites.js. Typedef-only module.

/**
 * One particle effect preset (particles.json `effects[id]`). Units: px at a 64 px tile, degrees, seconds.
 * The interpreter in src/fx/particles.js reads these; see the prototype's src/fx/particles.js for every field.
 * @typedef {object} ParticleSpec
 * @property {number} [count]     burst size
 * @property {number} [rate]      per second, for emitters
 * @property {number} [duration]  emitter lifetime, seconds
 * @property {'circle' | 'square' | 'star' | 'streak' | 'seed' | 'sprite' | 'ring' | 'text'} [shape]
 * @property {string[]} [colors]
 * @property {[number, number]} [speed]
 * @property {number} [spread]    degrees
 * @property {number} [angle]     degrees
 * @property {number} [gravity]
 * @property {[number, number]} [life]
 * @property {[number, number]} [size]
 * @property {number} [shake]
 * @property {string} [sprite]
 * @property {string} [text]
 */

/**
 * How one tower attacks (particles.json `towerAttacks[towerId]`).
 * @typedef {object} TowerAttackSpec
 * @property {string} [onFire]       effect id at the muzzle
 * @property {object} [projectile]   look of the projectile in flight
 * @property {string} [onHit]        effect id at impact
 * @property {string} [pulse]        aura_pulse ring effect
 * @property {string} [cloud]        lingering cloud effect
 * @property {string} [telegraph]    marker before impact (mortar)
 * @property {string} [hotspotSprite]
 * @property {string} [biteFrame]
 * @property {Record<string, string>} [statusOverlay]  status type -> effect id
 * @property {string} [ambient]      idle loop
 */

/**
 * @typedef {object} ParticleData
 * @property {Record<string, ParticleSpec>} effects
 * @property {Record<string, TowerAttackSpec>} towerAttacks
 */

/**
 * assets/biomes.json: per course biome, the grass recolour applied to every tile_* sprite (same string replace as
 * POT_SKINS), extra decor, a whole-map ambient particle effect and a backdrop tint. Biome ids = balance.courses.biomes.
 * @typedef {object} BiomeSpec
 * @property {string[]} [grass]    replacement for the 3 base grassColors
 * @property {string[]} [decor]    extra decor tile ids
 * @property {string} [ambient]    particles.json effect id
 * @property {string} [tint]       CSS colour
 */
/** @typedef {{grassColors: string[], biomes: Record<string, BiomeSpec>} & Record<string, any>} BiomeData */

/** @typedef {Record<string, any>} StringTable  strings.json; read only through src/data/strings.js t(). */

/** @typedef {Record<string, string>} SpriteTable  sprite id -> SVG markup (window.SPRITES). */

export {};
