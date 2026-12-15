// Types for the persisted save. Bump SAVE_VERSION in src/core/storage.js and add a migration for any change.

/**
 * @typedef {object} Plot
 * @property {string | null} plantId
 * @property {number} plantedAt   epoch ms
 * @property {number} growSeconds actual grow time when planted (repeat-plant multiplier applied)
 * @property {boolean} mature
 * @property {boolean} [withered] cosmetic: neglected past the offline cap; pauses water until a garden visit
 */

/**
 * @typedef {object} Settings
 * @property {number} music        0..1 (default on everywhere, Aaron)
 * @property {number} sfx          0..1
 * @property {number} ambient      0..1, 0 = off (bees, birds)
 * @property {string[]} ambientMute  sources turned off one by one, e.g. ['bees']
 * @property {boolean} nearbySounds   positional ambient sounds near the cursor (audio/README.md TODO(audio)), default true
 * @property {boolean} gardenCritters  bees/birds/critters animate in the garden (visual + their sounds), default true
 * @property {1 | 2 | 3} speedDefault
 * @property {boolean} reducedMotion
 * @property {boolean} screenShake
 */

/**
 * @typedef {object} SaveData
 * @property {number} version
 * @property {number} savedAt    epoch ms (offline progress is computed from this, capped at 24 h)
 * @property {{seeds: number, water: number}} wallet
 * @property {Plot[]} plots
 * @property {number} barrelLevel
 * @property {number} compostLevel
 * @property {Record<string, number>} levels   Power track per tower
 * @property {Record<string, number>} tracks   Reach/Special tracks by research id
 * @property {Record<string, number>} overgrowth
 * @property {Record<string, {stars: number, best: number}>} courses   by course id
 * @property {string[]} loadout
 * @property {{towers: string[], cosmetics: string[], blueprints: string[], flags: string[]}} unlocked
 *   flags = milestone grants ("loadout_slot_5", "rain_barrel_max_6", "plant:<id>" for the record)
 * @property {string[]} buildings   built blueprint buildings
 * @property {Record<string, string>} skins  towerId -> pot skin id
 * @property {Settings} settings
 * @property {{tutorialDone: boolean, seenTips: string[]}} flags
 */

export {};
