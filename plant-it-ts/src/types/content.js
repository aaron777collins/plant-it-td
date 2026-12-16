// Types for art-thread content: particles.json, strings.json, sprites.js. Typedef-only module.

/**
 * One particle effect preset (particles.json `effects[id]`). Units: px at a 64 px tile, degrees, seconds.
 * The interpreter in src/fx/particles.js reads these; see the prototype's src/fx/particles.js for every field.
 * @typedef {object} ParticleSpec
 * @property {number} [count]     burst size
 * @property {number} [rate]      per second, for emitters
 * @property {number} [duration]  emitter lifetime, seconds
 * @property {string} [mode]  status-look marker ('code' | 'cling'): such entries (status_chilled / status_poisoned)
 *   are read as StatusOverlaySpec by the enemies layer, never spawned as particles
 * @property {string} [shape]     circle|square|star|streak|seed|leaf|ring|text|sprite:<id>
 * @property {string[]} [colors]  'pestMainColor' -> the event's colour (death splats take the pest colour)
 * @property {number | number[]} [speed]
 * @property {number} [spread]    degrees (360 = all directions)
 * @property {number} [angle]     degrees
 * @property {number} [gravity]
 * @property {number | number[]} [life]
 * @property {number | number[]} [size]
 * @property {number | number[]} [alpha]
 * @property {number} [shake]     screen shake, px
 * @property {string} [sprite]    one-shot sprite flash
 * @property {number} [spriteLife] seconds
 * @property {string} [dropCurrency]  sprite dropped where the pest died
 * @property {number} [flashSprite]   seconds of white hit flash on the pest
 * @property {{value?: string, color?: string, life?: number, rise?: number}} [text]  one-shot floating text
 * @property {number | string} [area]  spawn jitter radius px; 'splashRadius' -> 0.7 x opts.splash tiles
 * @property {number | string} [offsetX]  px offset inside the 64 px sprite box; 'head' -> the emitter passes the head pos
 * @property {number | string} [offsetY]
 * @property {number[]} [emitAt]  point [x, y] inside a 64 px sprite box the burst comes from
 * @property {boolean} [inward]   start on a ring of `radius` px and converge on the point (charge-up)
 * @property {number} [radius]    inward-emitter ring radius, px
 * @property {{color?: string, radius?: number, radiusTo?: string, life?: number, width?: number, alpha?: number | number[]}} [ring]  one-shot expanding ring; radiusTo: 'range' | 'splashRadius'
 */

/**
 * How one tower attacks (particles.json `towerAttacks[towerId]`).
 * @typedef {object} TowerAttackSpec
 * @property {string} [onFire]       effect id at the muzzle
 * @property {{sprite?: string, speed?: number, size?: number, trail?: string, flightTime?: number, arcHeight?: number, spin?: number, shadow?: boolean, rotateToHeading?: boolean}} [projectile]  cosmetics + trail id (the sim owns motion)
 * @property {string} [onHit]        effect id at impact
 * @property {string} [pulse]        aura_pulse ring effect
 * @property {string} [cloud]        lingering cloud effect
 * @property {string} [telegraph]    marker before impact (mortar)
 * @property {string} [hotspotSprite]
 * @property {string} [biteFrame]
 * @property {string} [statusOverlay]  id of a status-look effect (status_chilled / status_poisoned); the enemies layer draws it
 * @property {string} [statusTint]     CSS colour of that tint
 * @property {string} [decal]          ground sprite left at the impact (fx_scorch)
 * @property {string} [focus]          charge effect while a charged shot winds up
 * @property {string} [ambient]      idle loop
 * @property {{telegraph?: number, shut?: number, reopen?: number}} [timing]  Snapjaw bite choreography seconds
 *   (telegraph -> shut -> ease back open); bindAudio schedules the jaw_reopen one-shot at shut
 */

/**
 * One nearby-sound emitter spec (particles.json `nearbySounds.<scope>.<id>`; the art thread owns the data,
 * audio/README.md item 2). The sfx module applies the rest: volume = maxVolume x (1 - d/r)^2,
 * one voice per sound id (closest wins), max 4 positional voices, ~0.3 s fades.
 * @typedef {object} NearbySoundSpec
 * @property {string} owner        what the sound belongs to (building id, tile kind, tower id, ...)
 * @property {string} sound        sfx.js nearby sound id (PIT.sfx.nearby.ids())
 * @property {number} radiusPx     audible radius in world px (64 px per tile); 0 = non-positional bed
 * @property {number} maxVolume    volume at zero distance, before the sfx module's trims/scaling
 * @property {boolean} [positional]  default true; false = non-positional (lawn_wind)
 * @property {Record<string, string>} [perEnemy]  pest id -> sound id (pest_crawl only)
 * @property {string} [_how]       art-thread note; not read
 */

/**
 * The particles.json `nearbySounds` block: garden + match emitter specs (and the setting key they honour).
 * @typedef {object} NearbySounds
 * @property {string} [_note]
 * @property {{key: string, default: boolean}} [setting]
 * @property {Record<string, NearbySoundSpec>} garden
 * @property {Record<string, NearbySoundSpec>} match
 */

/**
 * @typedef {object} ParticleData
 * @property {Record<string, ParticleSpec>} effects
 * @property {Record<string, TowerAttackSpec>} towerAttacks
 * @property {NearbySounds} nearbySounds  ambient emitter specs for the garden + match screens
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

/**
 * A pest status look (the effect `towerAttacks[id].statusOverlay` points at). mode 'code' (chilled): tint + shiver +
 * periodic cold breaths. mode 'cling' (poisoned): orbiting spore sprites + periodic shedding. The enemies layer draws
 * it; fx.tickMatch emits the breath/shed puffs. Real biology, no glow/ice (Aaron).
 * @typedef {object} StatusOverlaySpec
 * @property {'code' | 'cling'} [mode]
 * @property {{color: string, alpha: number}} [tint]
 * @property {{px: number, hz: number}} [shiver]  x offset: sin(t*hz*2pi)*px (mode 'code')
 * @property {number} [breathEvery]   seconds between breathEffect puffs (mode 'code')
 * @property {string} [breathEffect]  effect id
 * @property {string} [speedMult]     note: the slow amount comes from balance, not art
 * @property {string} [sprite]        clinging sprite id (mode 'cling')
 * @property {number} [perStack]      sprites per poison stack
 * @property {number} [maxShown]
 * @property {{rx: number, ry: number, offsetY: number, speedDeg: number}} [orbit]  tiles + degrees
 * @property {number | number[]} [size]  px
 * @property {{amp: number, hz: number}} [pulse]  size pulse
 * @property {number} [popIn]   seconds, scale 0->1 with overshoot
 * @property {number} [popOut]  seconds, shrink out when a stack expires
 * @property {number} [shedEvery]   seconds between shedEffect puffs (mode 'cling')
 * @property {string} [shedEffect]  effect id
 * @property {string} [_how]  art-thread note; not read
 */

/** @typedef {Record<string, any>} StringTable  strings.json; read only through src/data/strings.js t(). */

/** @typedef {Record<string, string>} SpriteTable  sprite id -> SVG markup (window.SPRITES). */

export {};
